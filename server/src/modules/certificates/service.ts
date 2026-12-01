import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Certificate, CertificateKind } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { humanCode, randomToken } from "../../lib/crypto.js";
import { config } from "../../config.js";
import { notify } from "../../lib/notify.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const FONTS = path.resolve(here, "../../../assets/fonts");

export async function issueCertificate(d: { kind: CertificateKind; userId: string; courseId?: string; olympiadId?: string; studentName: string; titleRu: string; titleTg: string; placeRank?: number | null }) {
  const existing = await prisma.certificate.findFirst({ where: { userId: d.userId, ...(d.courseId ? { courseId: d.courseId } : { olympiadId: d.olympiadId }) } });
  if (existing) return { certificate: existing, created: false };
  const year = new Date().getFullYear();
  const certificate = await prisma.certificate.create({
    data: { ...d, number: `PA-${year}-${humanCode(8)}`, verificationCode: randomToken(18) },
  });
  await notify(d.userId, "CERTIFICATE", {
    titleRu: "Сертификат выдан",
    titleTg: "Сертификат дода шуд",
    bodyRu: `Сертификат № ${certificate.number}: ${d.titleRu}`,
    bodyTg: `Сертификати № ${certificate.number}: ${d.titleTg}`,
  }, "/certificates");
  return { certificate, created: true };
}

export const verifyUrl = (c: Pick<Certificate, "verificationCode">) => `${config.PUBLIC_WEB_URL}/verify/${c.verificationCode}`;

const NAVY = "#0B1F4B";
const GOLD = "#C9A227";

export async function renderCertificatePdf(c: Certificate): Promise<Buffer> {
  const qr = await QRCode.toBuffer(verifyUrl(c), { margin: 1, width: 300, color: { dark: NAVY, light: "#FFFFFF" } });
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0, info: { Title: `Certificate ${c.number}`, Author: "Programming Academy 2.4 International" } });
  doc.registerFont("serif", path.join(FONTS, "DejaVuSerif.ttf"));
  doc.registerFont("serif-bold", path.join(FONTS, "DejaVuSerif-Bold.ttf"));
  doc.registerFont("sans", path.join(FONTS, "DejaVuSans.ttf"));
  doc.registerFont("sans-bold", path.join(FONTS, "DejaVuSans-Bold.ttf"));
  const chunks: Buffer[] = [];
  doc.on("data", (b: Buffer) => chunks.push(b));
  const done = new Promise<Buffer>((r) => doc.on("end", () => r(Buffer.concat(chunks))));

  const W = doc.page.width;
  const H = doc.page.height;
  doc.rect(0, 0, W, H).fill("#FDFCF8");
  doc.lineWidth(10).strokeColor(NAVY).rect(18, 18, W - 36, H - 36).stroke();
  doc.lineWidth(1.5).strokeColor(GOLD).rect(34, 34, W - 68, H - 68).stroke();

  // PA emblem
  const cx = W / 2;
  doc.circle(cx, 92, 34).fill(NAVY);
  doc.circle(cx, 92, 34).lineWidth(2).strokeColor(GOLD).stroke();
  doc.font("serif-bold").fontSize(26).fillColor(GOLD).text("PA", cx - 40, 77, { width: 80, align: "center" });

  doc.font("sans-bold").fontSize(13).fillColor(NAVY).text("PROGRAMMING ACADEMY 2.4 INTERNATIONAL", 0, 140, { width: W, align: "center", characterSpacing: 2 });
  doc.font("sans").fontSize(9).fillColor(GOLD).text("LEARN. PRACTICE. CREATE.", 0, 160, { width: W, align: "center", characterSpacing: 3 });

  const heading = c.kind === "COURSE" ? "СЕРТИФИКАТ  ·  СЕРТИФИКАТ" : c.placeRank ? `ДИПЛОМ ${c.placeRank} СТЕПЕНИ  ·  ДИПЛОМИ ДАРАҶАИ ${c.placeRank}` : "ДИПЛОМ УЧАСТНИКА  ·  ДИПЛОМИ ИШТИРОКЧӢ";
  doc.font("serif-bold").fontSize(30).fillColor(NAVY).text(heading, 0, 192, { width: W, align: "center" });
  doc.font("serif").fontSize(12).fillColor("#444").text("Настоящим подтверждается, что  ·  Бо ин тасдиқ карда мешавад, ки", 0, 240, { width: W, align: "center" });
  doc.font("serif-bold").fontSize(34).fillColor(NAVY).text(c.studentName, 0, 266, { width: W, align: "center" });
  doc.moveTo(cx - 200, 312).lineTo(cx + 200, 312).lineWidth(1).strokeColor(GOLD).stroke();
  const line = c.kind === "COURSE" ? "успешно завершил(а) курс  ·  курсро бомуваффақият хатм кард" : "принял(а) участие в олимпиаде  ·  дар олимпиада иштирок кард";
  doc.font("serif").fontSize(12).fillColor("#444").text(line, 0, 326, { width: W, align: "center" });
  doc.font("serif-bold").fontSize(20).fillColor(NAVY).text(c.titleRu, 60, 350, { width: W - 120, align: "center" });
  if (c.titleTg !== c.titleRu) doc.font("serif").fontSize(13).fillColor("#555").text(c.titleTg, 60, 378, { width: W - 120, align: "center" });

  const date = c.issuedAt.toISOString().slice(0, 10).split("-").reverse().join(".");
  doc.font("sans").fontSize(10).fillColor("#333");
  doc.text(`Дата / Сана: ${date}`, 70, H - 120);
  doc.text(`№ ${c.number}`, 70, H - 104);
  doc.font("sans").fontSize(8).fillColor("#777").text(`Проверка / Санҷиш: ${verifyUrl(c)}`, 70, H - 86, { width: 420 });

  doc.image(qr, W - 160, H - 165, { width: 95 });
  doc.font("sans").fontSize(7).fillColor("#777").text("QR verification", W - 160, H - 66, { width: 95, align: "center" });

  doc.moveTo(cx - 90, H - 98).lineTo(cx + 90, H - 98).lineWidth(0.8).strokeColor(NAVY).stroke();
  doc.font("sans").fontSize(9).fillColor("#333").text("Директор академии / Директори академия", cx - 120, H - 92, { width: 240, align: "center" });

  doc.end();
  return done;
}
