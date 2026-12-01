import { Router } from "express";
import { z } from "zod";
import JSZip from "jszip";
import { prisma } from "../../lib/db.js";
import { requireAuth } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { requireFeature } from "../../lib/entitlements.js";
import { askClaude, assertAiQuota } from "../../lib/ai.js";
import { notFound, HttpError } from "../../lib/errors.js";
import { humanCode } from "../../lib/crypto.js";
import { BLANK, STUDIO_TEMPLATES } from "./templates.js";
import { config } from "../../config.js";

export const studioRouter = Router();
export const sitesRouter = Router();

export function buildDocument(p: { title: string; html: string; css: string; js: string }, inline = true) {
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const safeJs = p.js.replace(/<\/script/gi, "<\\/script");
  const safeCss = p.css.replace(/<\/style/gi, "<\\/style");
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
${inline ? `<style>\n${safeCss}\n</style>` : '<link rel="stylesheet" href="style.css">'}
</head>
<body>
${p.html}
${inline ? `<script>\n${safeJs}\n</script>` : '<script src="script.js"></script>'}
</body>
</html>`;
}

/** Extract ```html / ```css / ```js fenced blocks from a model response. */
export function extractCode(text: string) {
  const grab = (langs: string[]) => {
    for (const l of langs) {
      const m = text.match(new RegExp("```" + l + "\\s*\\n([\\s\\S]*?)```", "i"));
      if (m) return m[1].trim();
    }
    return "";
  };
  return { html: grab(["html"]), css: grab(["css"]), js: grab(["javascript", "js"]) };
}

studioRouter.use(requireAuth);

studioRouter.get("/templates", (_req, res) => res.json(STUDIO_TEMPLATES));

studioRouter.get("/projects", async (req, res) => {
  res.json(await prisma.project.findMany({ where: { userId: req.user!.id, kind: "STUDIO" }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, isPublished: true, publishSlug: true, updatedAt: true, showInPortfolio: true } }));
});

studioRouter.post("/projects", async (req, res) => {
  await requireFeature(req.user!.id, "webStudio");
  const body = parse(z.object({ title: z.string().trim().min(1).max(100) }), req.body);
  const count = await prisma.project.count({ where: { userId: req.user!.id } });
  if (count >= 100) throw new HttpError(400, "PROJECT_LIMIT");
  const p = await prisma.project.create({ data: { userId: req.user!.id, title: body.title, kind: "STUDIO", ...BLANK } });
  res.status(201).json(p);
});

const own = async (userId: string, id: string) => {
  const p = await prisma.project.findUnique({ where: { id } });
  if (!p || p.userId !== userId) throw notFound();
  return p;
};

studioRouter.get("/projects/:id", async (req, res) => res.json(await own(req.user!.id, String(req.params.id))));

studioRouter.put("/projects/:id", async (req, res) => {
  await own(req.user!.id, String(req.params.id));
  const body = parse(
    z.object({ title: z.string().trim().min(1).max(100).optional(), description: z.string().max(1000).optional(), html: z.string().max(200_000).optional(), css: z.string().max(200_000).optional(), js: z.string().max(200_000).optional(), showInPortfolio: z.boolean().optional() }),
    req.body,
  );
  res.json(await prisma.project.update({ where: { id: String(req.params.id) }, data: body }));
});

studioRouter.delete("/projects/:id", async (req, res) => {
  await own(req.user!.id, String(req.params.id));
  await prisma.project.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

studioRouter.post("/generate", async (req, res) => {
  const plan = await requireFeature(req.user!.id, "webStudio");
  const body = parse(z.object({ projectId: z.string(), prompt: z.string().trim().min(10).max(3000), locale: z.enum(["ru", "tg"]).default("ru") }), req.body);
  const p = await own(req.user!.id, body.projectId);
  await assertAiQuota(req.user!.id, plan);
  const started = Date.now();
  const system = `You are PA Web Studio, a website generator for students. Produce a complete, modern, responsive, accessible single-page website from the description.
Rules:
- Respond with EXACTLY three fenced code blocks in this order: \`\`\`html (body content only, no <html>/<head>/<body> tags), \`\`\`css, \`\`\`javascript.
- No external scripts, fonts, or frameworks; vanilla HTML/CSS/JS only. Use CSS variables, flexbox/grid, and a mobile-first layout.
- Use realistic placeholder text in ${body.locale === "tg" ? "Tajik (Cyrillic)" : "Russian"}. For images use CSS gradients or inline SVG, never remote URLs.
- Keep JavaScript small and well-commented so a student can learn from it.
- No text outside the three code blocks.`;
  const r = await askClaude({ userId: req.user!.id, feature: "STUDIO", action: "generate_site", system, prompt: body.prompt, maxTokens: 16000, effort: "low" });
  const code = extractCode(r.text);
  if (!code.html) throw new HttpError(502, "AI_BAD_OUTPUT", "The AI response did not contain HTML; please try again");
  const updated = await prisma.project.update({ where: { id: p.id }, data: { ...code, prompt: body.prompt } });
  res.json({ project: updated, durationMs: Date.now() - started, truncated: r.truncated });
});

studioRouter.get("/projects/:id/export", async (req, res) => {
  const p = await own(req.user!.id, String(req.params.id));
  const zip = new JSZip();
  zip.file("index.html", buildDocument(p, false));
  zip.file("style.css", p.css);
  zip.file("script.js", p.js);
  zip.file("README.txt", `${p.title}\nCreated with PA Web Studio — Programming Academy 2.4 International\n`);
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const fname = p.title.replace(/[^\w-]+/g, "_").slice(0, 40) || "site";
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${fname}.zip"`);
  res.send(buf);
});

studioRouter.post("/projects/:id/publish", async (req, res) => {
  await requireFeature(req.user!.id, "webStudio");
  const p = await own(req.user!.id, String(req.params.id));
  const slug = p.publishSlug ?? `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "site"}-${humanCode(6).toLowerCase()}`;
  const u = await prisma.project.update({ where: { id: p.id }, data: { isPublished: true, publishSlug: slug, publishedAt: new Date() } });
  res.json({ url: `${config.PUBLIC_API_URL}/sites/${u.publishSlug}`, project: u });
});

studioRouter.post("/projects/:id/unpublish", async (req, res) => {
  const p = await own(req.user!.id, String(req.params.id));
  res.json(await prisma.project.update({ where: { id: p.id }, data: { isPublished: false } }));
});

/** Self-hosted publishing. CSP `sandbox` puts the page in an opaque origin: it cannot read platform cookies or call the API as the user. */
sitesRouter.get("/:slug", async (req, res) => {
  const p = await prisma.project.findUnique({ where: { publishSlug: req.params.slug } });
  if (!p || !p.isPublished) return res.status(404).send("Not found");
  res.setHeader("Content-Security-Policy", "sandbox allow-scripts allow-forms allow-popups allow-modals; default-src 'self' 'unsafe-inline' data: blob:; img-src * data: blob:; connect-src 'none'");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.type("html").send(buildDocument(p));
});
