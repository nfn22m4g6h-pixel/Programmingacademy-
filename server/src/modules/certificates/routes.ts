import { Router } from "express";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { notFound, forbidden, badRequest } from "../../lib/errors.js";
import { requireFeature } from "../../lib/entitlements.js";
import { courseCompletion } from "../../lib/progress.js";
import { issueCertificate, renderCertificatePdf, verifyUrl } from "./service.js";
import { audit } from "../../lib/audit.js";

export const certificatesRouter = Router();

certificatesRouter.get("/verify/:code", async (req, res) => {
  const c = await prisma.certificate.findUnique({ where: { verificationCode: req.params.code } });
  if (!c) throw notFound("CERTIFICATE_NOT_FOUND");
  res.json({ valid: !c.revokedAt, number: c.number, kind: c.kind, studentName: c.studentName, titleRu: c.titleRu, titleTg: c.titleTg, placeRank: c.placeRank, issuedAt: c.issuedAt, revokedAt: c.revokedAt });
});

certificatesRouter.use(requireAuth);

certificatesRouter.get("/", async (req, res) => {
  const list = await prisma.certificate.findMany({ where: { userId: req.user!.id }, orderBy: { issuedAt: "desc" } });
  res.json(list.map((c) => ({ ...c, verifyUrl: verifyUrl(c) })));
});

certificatesRouter.get("/eligibility", async (req, res) => {
  const enrollments = await prisma.enrollment.findMany({ where: { userId: req.user!.id }, include: { course: true } });
  const out = [];
  for (const e of enrollments) out.push({ course: { id: e.course.id, slug: e.course.slug, titleRu: e.course.titleRu, titleTg: e.course.titleTg }, ...(await courseCompletion(req.user!.id, e.courseId)) });
  res.json(out);
});

/** Issued ONLY after verified completion (all lessons, final tests passed, final project accepted). */
certificatesRouter.post("/course/:courseId", async (req, res) => {
  await requireFeature(req.user!.id, "certificates");
  const course = await prisma.course.findUnique({ where: { id: String(req.params.courseId) } });
  if (!course) throw notFound();
  const completion = await courseCompletion(req.user!.id, course.id);
  if (!completion.complete) throw badRequest("COURSE_NOT_COMPLETED", "Course requirements not yet met", completion);
  const profile = await prisma.profile.findUniqueOrThrow({ where: { userId: req.user!.id } });
  const r = await issueCertificate({ kind: "COURSE", userId: req.user!.id, courseId: course.id, studentName: `${profile.firstName} ${profile.lastName}`, titleRu: course.titleRu, titleTg: course.titleTg });
  if (r.created) await audit(req, "certificate.issue", "Certificate", r.certificate.id);
  res.status(r.created ? 201 : 200).json(r.certificate);
});

certificatesRouter.get("/:id/pdf", async (req, res) => {
  const c = await prisma.certificate.findUnique({ where: { id: String(req.params.id) } });
  if (!c) throw notFound();
  if (c.userId !== req.user!.id && req.user!.role !== "ADMIN") throw forbidden();
  if (c.revokedAt) throw badRequest("CERTIFICATE_REVOKED");
  const pdf = await renderCertificatePdf(c);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${c.number}.pdf"`);
  res.send(pdf);
});
