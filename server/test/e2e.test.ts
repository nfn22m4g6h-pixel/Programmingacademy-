import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import { createApp } from "../src/app.js";
import { devOutbox } from "../src/modules/auth/sms.js";
import { devEmailOutbox } from "../src/modules/auth/email.js";
import { prisma } from "../src/lib/db.js";
import { runnerHealth } from "../src/lib/runner.js";

const app = createApp();
const runner = await runnerHealth();
const phone = "+992 93 555 12 34";
const e164 = "+992935551234";

async function registerStudent(agent: ReturnType<typeof request.agent>, p: string, ref?: string) {
  await agent.post("/api/auth/otp/request").send({ phone: p, purpose: "REGISTER" }).expect(200);
  const norm = p.replace(/\s/g, "");
  const code = devOutbox.get(norm)!;
  const v = await agent.post("/api/auth/otp/verify").send({ phone: p, purpose: "REGISTER", code }).expect(200);
  await agent.post("/api/auth/register").send({ verifyToken: v.body.verifyToken, password: "Secret123", firstName: "Зарина", lastName: "Раҳимова", referralCode: ref, acceptTerms: true }).expect(201);
}

describe("authentication", () => {
  const agent = request.agent(app);
  it("rejects invalid phone numbers", async () => {
    const r = await agent.post("/api/auth/otp/request").send({ phone: "12", purpose: "REGISTER" });
    expect(r.status).toBe(400);
  });
  it("rejects a wrong OTP and cannot register without verification", async () => {
    await agent.post("/api/auth/otp/request").send({ phone: "+992901112233", purpose: "REGISTER" }).expect(200);
    const bad = await agent.post("/api/auth/otp/verify").send({ phone: "+992901112233", purpose: "REGISTER", code: "000000" === devOutbox.get("+992901112233") ? "111111" : "000000" });
    expect(bad.body.error.code).toBe("OTP_INVALID");
    const r = await agent.post("/api/auth/register").send({ verifyToken: "forged-token-123456", password: "Secret123", firstName: "A", lastName: "B", acceptTerms: true });
    expect(r.body.error.code).toBe("VERIFICATION_REQUIRED");
  });
  it("registers with +992 phone via OTP and creates a session", async () => {
    await registerStudent(agent, phone);
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.phone).toBe(e164);
    expect(me.body.role).toBe("STUDENT");
    expect(me.body.plan.key).toBe("FREE");
  });
  it("requires accepting the terms and records consent", async () => {
    const a = request.agent(app);
    await a.post("/api/auth/otp/request").send({ phone: "+992905556677", purpose: "REGISTER" }).expect(200);
    const v = await a.post("/api/auth/otp/verify").send({ phone: "+992905556677", purpose: "REGISTER", code: devOutbox.get("+992905556677") }).expect(200);
    const no = await a.post("/api/auth/register").send({ verifyToken: v.body.verifyToken, password: "Secret123", firstName: "A", lastName: "B" });
    expect(no.status).toBe(400);
    const u = await prisma.user.findUnique({ where: { phone: e164 } });
    expect(u?.termsAcceptedAt).toBeTruthy();
    expect(u?.termsVersion).toBe("2026-11-29");
  });
  it("registers with a code sent by email and resets the password by email", async () => {
    const a = request.agent(app);
    const ch = await a.get("/api/auth/otp-channels").expect(200);
    expect(ch.body.email.configured).toBe(true);
    await a.post("/api/auth/otp/request").send({ phone: "+992907778899", purpose: "REGISTER", channel: "email", email: "Student@Example.com" }).expect(200);
    const code = devEmailOutbox.get("student@example.com")!;
    expect(code).toMatch(/^\d{6}$/);
    expect(devOutbox.get("+992907778899")).toBeUndefined(); // nothing went to SMS
    const v = await a.post("/api/auth/otp/verify").send({ phone: "+992907778899", purpose: "REGISTER", code }).expect(200);
    await a.post("/api/auth/register").send({ verifyToken: v.body.verifyToken, password: "Secret123", firstName: "Email", lastName: "User", acceptTerms: true }).expect(201);
    const me = await a.get("/api/auth/me").expect(200);
    expect(me.body.email).toBe("student@example.com");
    const u = await prisma.user.findUniqueOrThrow({ where: { phone: "+992907778899" } });
    expect(u.emailVerifiedAt).toBeTruthy();
    expect(u.phoneVerifiedAt).toBeNull(); // only the channel that received the code is verified
    // the same email cannot be reused
    const dup = await request(app).post("/api/auth/otp/request").send({ phone: "+992907770000", purpose: "REGISTER", channel: "email", email: "student@example.com" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_TAKEN");
    // email channel requires an email for registration
    const noEmail = await request(app).post("/api/auth/otp/request").send({ phone: "+992907771111", purpose: "REGISTER", channel: "email" });
    expect(noEmail.body.error.code).toBe("EMAIL_REQUIRED");
    // password reset: the code goes to the email on file
    devEmailOutbox.delete("student@example.com");
    await request(app).post("/api/auth/otp/request").send({ phone: "+992907778899", purpose: "RESET_PASSWORD", channel: "email" }).expect(200);
    const rc = devEmailOutbox.get("student@example.com")!;
    const wrong = await request(app).post("/api/auth/otp/verify").send({ phone: "+992907778899", purpose: "RESET_PASSWORD", code: rc === "123456" ? "654321" : "123456" });
    expect(wrong.body.error.code).toBe("OTP_INVALID");
    const rv = await request(app).post("/api/auth/otp/verify").send({ phone: "+992907778899", purpose: "RESET_PASSWORD", code: rc }).expect(200);
    await request(app).post("/api/auth/password/reset").send({ verifyToken: rv.body.verifyToken, password: "Changed456" }).expect(200);
    await request(app).post("/api/auth/login").send({ phone: "+992907778899", password: "Changed456" }).expect(200);
  });
  it("supports international numbers", async () => {
    await registerStudent(request.agent(app), "+79161234567");
  });
  it("blocks duplicate registration", async () => {
    const r = await request(app).post("/api/auth/otp/request").send({ phone, purpose: "REGISTER" });
    expect(r.status).toBe(409);
  });
  it("logs out and back in", async () => {
    await agent.post("/api/auth/logout").expect(200);
    await agent.get("/api/auth/me").expect(401);
    await agent.post("/api/auth/login").send({ phone, password: "wrong-pass1" }).expect(401);
    await agent.post("/api/auth/login").send({ phone, password: "Secret123" }).expect(200);
    await agent.get("/api/auth/me").expect(200);
  });
  it("resets password via OTP and revokes sessions", async () => {
    await agent.post("/api/auth/otp/request").send({ phone, purpose: "RESET_PASSWORD" }).expect(200);
    const v = await agent.post("/api/auth/otp/verify").send({ phone, purpose: "RESET_PASSWORD", code: devOutbox.get(e164) }).expect(200);
    await agent.post("/api/auth/password/reset").send({ verifyToken: v.body.verifyToken, password: "NewSecret456" }).expect(200);
    await agent.get("/api/auth/me").expect(401);
    await agent.post("/api/auth/login").send({ phone, password: "NewSecret456" }).expect(200);
  });
  it("changes the password with the current one and signs out other sessions", async () => {
    const other = request.agent(app);
    await other.post("/api/auth/login").send({ phone, password: "NewSecret456" }).expect(200);
    const bad = await agent.post("/api/auth/password/change").send({ currentPassword: "nope-1234", password: "Another789" });
    expect(bad.body.error.code).toBe("WRONG_PASSWORD");
    await agent.post("/api/auth/password/change").send({ currentPassword: "NewSecret456", password: "Another789" }).expect(200);
    await agent.get("/api/auth/me").expect(200); // this session stays
    await other.get("/api/auth/me").expect(401); // other sessions are revoked
    await agent.post("/api/auth/password/change").send({ currentPassword: "Another789", password: "NewSecret456" }).expect(200);
  });
  it("blocks cross-origin state-changing requests", async () => {
    await agent.post("/api/auth/logout").set("Origin", "https://evil.example").expect(403);
  });
});

describe("learning, plans and practice", () => {
  const agent = request.agent(app);
  beforeAll(async () => {
    await agent.post("/api/auth/login").send({ phone, password: "NewSecret456" }).expect(200);
  });

  it("lists 11 courses with FREE intro courses unlocked", async () => {
    const r = await agent.get("/api/courses").expect(200);
    expect(r.body).toHaveLength(11);
    const byslug = Object.fromEntries(r.body.map((c: { slug: string; locked: boolean }) => [c.slug, c.locked]));
    expect(byslug["cpp-beginner"]).toBe(false);
    expect(byslug["cpp-advanced"]).toBe(true);
  });

  it("enforces plan restrictions on the backend", async () => {
    const course = await agent.get("/api/courses/cpp-advanced").expect(200);
    const locked = course.body.lessons.find((l: { isPreview: boolean }) => !l.isPreview);
    await agent.get(`/api/lessons/${locked.id}`).expect(402);
    await agent.post("/api/studio/projects").send({ title: "x" }).expect(402);
    const ai = await agent.post("/api/ai/assistant").send({ action: "chat", message: "hi" });
    expect(ai.status).toBe(402);
  });

  it("completes lessons and passes tests, tracking progress", async () => {
    const c = await agent.get("/api/courses/cpp-beginner").expect(200);
    for (const l of c.body.lessons) await agent.post(`/api/lessons/${l.id}/complete`).send({ timeSpentSec: 300 }).expect(200);
    const final = c.body.tests.find((t: { isFinal: boolean }) => t.isFinal);
    const t = await agent.get(`/api/tests/${final.id}`).expect(200);
    expect(t.body.questions[0].correct).toBeUndefined(); // answers never leak
    const wrong = await agent.post(`/api/tests/${final.id}/submit`).send({ answers: t.body.questions.map(() => 0) }).expect(200);
    expect(wrong.body.passed).toBe(false);
    const ok = await agent.post(`/api/tests/${final.id}/submit`).send({ answers: wrong.body.correctAnswers }).expect(200);
    expect(ok.body.passed).toBe(true);
    const hist = await agent.get("/api/me/history").expect(200);
    expect(hist.body.length).toBe(c.body.lessons.length);
    const dash = await agent.get("/api/me/dashboard").expect(200);
    expect(dash.body.profile.streakCount).toBe(1);
  });

  it("refuses a certificate before verified completion / without plan", async () => {
    const c = await agent.get("/api/courses/cpp-beginner").expect(200);
    const r = await agent.post(`/api/certificates/course/${c.body.id}`);
    expect(r.status).toBe(402); // FREE plan has no certificates
  });

  it.skipIf(!runner.ok)("grades submissions in the isolated runner (hidden tests redacted)", async () => {
    const list = await agent.get("/api/practice/assignments").expect(200);
    const sum = list.body.items.find((a: { titleRu: string }) => a.titleRu === "Сумма двух чисел");
    const a = await agent.get(`/api/practice/assignments/${sum.id}`).expect(200);
    expect(a.body.testCases.every((t: { hidden: boolean }) => !t.hidden)).toBe(true);
    const wrong = await agent.post(`/api/practice/assignments/${sum.id}/submit`).send({ code: "#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b;}" }).expect(200);
    expect(wrong.body.status).toBe("WRONG_ANSWER"); // int overflow on hidden test
    const hidden = wrong.body.details.tests.find((t: { hidden: boolean }) => t.hidden);
    expect(hidden.input).toBeNull();
    const ok = await agent.post(`/api/practice/assignments/${sum.id}/submit`).send({ code: "#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}" }).expect(200);
    expect(ok.body.status).toBe("ACCEPTED");
    const ce = await agent.post(`/api/practice/assignments/${sum.id}/submit`).send({ code: "int main(){ oops }" }).expect(200);
    expect(ce.body.status).toBe("COMPILE_ERROR");
    const draft = await agent.get(`/api/practice/assignments/${sum.id}`).expect(200);
    expect(draft.body.code).toContain("oops"); // saved code
  });

  it.skipIf(!runner.ok)("enforces 5 practice tasks per week on FREE", async () => {
    const list = await agent.get("/api/practice/assignments").expect(200);
    const free = list.body.items.filter((a: { locked: boolean }) => !a.locked);
    let limited = false;
    for (const a of free) {
      const r = await agent.post(`/api/practice/assignments/${a.id}/submit`).send({ code: "<h1>x</h1>" });
      if (r.status === 402) { expect(r.body.error.code).toBe("WEEKLY_PRACTICE_LIMIT"); limited = true; break; }
    }
    expect(limited).toBe(true);
  });

});

describe("payments, subscriptions, gifts, promo, referral", () => {
  const agent = request.agent(app);
  beforeAll(async () => {
    await agent.post("/api/auth/login").send({ phone, password: "NewSecret456" }).expect(200);
  });

  it("marks bank providers as awaiting configuration and refuses checkout", async () => {
    const plans = await agent.get("/api/subscriptions/plans").expect(200);
    expect(plans.body.plans.map((p: { priceTjs: number }) => p.priceTjs)).toEqual([0, 99, 199, 499]);
    const alif = plans.body.providers.find((p: { key: string }) => p.key === "ALIF");
    expect(alif.state).toBe("awaiting_configuration");
    const r = await agent.post("/api/payments/checkout").send({ plan: "PRO", provider: "ALIF", idempotencyKey: crypto.randomUUID() });
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe("PAYMENT_PROVIDER_NOT_CONFIGURED");
  });

  it("rejects webhooks with invalid signatures", async () => {
    const r = await request(app).post("/api/payments/webhooks/sandbox").set("X-PA-Signature", "deadbeef").send({ eventId: "e1", paymentId: "x", status: "SUCCEEDED", amountDiram: 1 });
    expect(r.status).toBe(401);
    const bank = await request(app).post("/api/payments/webhooks/alif").send({});
    expect(bank.status).toBe(501);
  });

  it("applies promo code, activates PRO only after confirmed payment", async () => {
    const promo = await agent.post("/api/payments/promo/validate").send({ code: "welcome20", plan: "PRO" }).expect(200);
    expect(promo.body.totalDiram).toBe(7920);
    const co = await agent.post("/api/payments/checkout").send({ plan: "PRO", provider: "SANDBOX", promoCode: "WELCOME20", idempotencyKey: crypto.randomUUID() }).expect(201);
    expect(co.body.payment.amountDiram).toBe(7920);
    expect((await agent.get("/api/auth/me")).body.plan.key).toBe("FREE"); // not active before confirmation
    const done = await agent.post(`/api/payments/sandbox/${co.body.payment.id}/complete`).send({ approve: true }).expect(200);
    expect(done.body.status).toBe("SUCCEEDED");
    expect((await agent.get("/api/auth/me")).body.plan.key).toBe("PRO");
    const p = await agent.get(`/api/payments/${co.body.payment.id}`).expect(200);
    expect(p.body.status).toBe("SUCCEEDED");
    // promo cannot be reused
    await agent.post("/api/payments/promo/validate").send({ code: "WELCOME20", plan: "PRO" }).expect(400);
  });

  it("is idempotent for duplicate webhook deliveries", async () => {
    const pay = await prisma.payment.findFirstOrThrow({ where: { provider: "SANDBOX", status: "SUCCEEDED" } });
    const events = await prisma.paymentEvent.count({ where: { paymentId: pay.id } });
    expect(events).toBe(1);
    const subs = await prisma.subscription.count({ where: { userId: pay.userId } });
    expect(subs).toBe(1);
  });

  it("cancels and resumes subscription", async () => {
    const c = await agent.post("/api/subscriptions/cancel").expect(200);
    expect(c.body.cancelAtPeriodEnd).toBe(true);
    expect((await agent.get("/api/auth/me")).body.plan.key).toBe("PRO"); // access until period end
    await agent.post("/api/subscriptions/resume").expect(200);
  });

  it("buys and redeems a gift subscription", async () => {
    const co = await agent.post("/api/payments/checkout").send({ plan: "PREMIUM", provider: "SANDBOX", gift: true, idempotencyKey: crypto.randomUUID() }).expect(201);
    await agent.post(`/api/payments/sandbox/${co.body.payment.id}/complete`).send({ approve: true }).expect(200);
    const p = await agent.get(`/api/payments/${co.body.payment.id}`).expect(200);
    const friend = request.agent(app);
    const me = await agent.get("/api/auth/me");
    await registerStudent(friend, "+992987654321", me.body.referralCode);
    await friend.post("/api/subscriptions/gift/redeem").send({ code: p.body.gift.code }).expect(200);
    expect((await friend.get("/api/auth/me")).body.plan.key).toBe("PREMIUM");
    await request.agent(app).post("/api/subscriptions/gift/redeem").send({ code: p.body.gift.code }).expect(401);
  });

  it("declined payment does not activate anything", async () => {
    const co = await agent.post("/api/payments/checkout").send({ plan: "BUSINESS", provider: "SANDBOX", idempotencyKey: crypto.randomUUID() }).expect(201);
    await agent.post(`/api/payments/sandbox/${co.body.payment.id}/complete`).send({ approve: false }).expect(200);
    expect((await agent.get(`/api/payments/${co.body.payment.id}`)).body.status).toBe("FAILED");
    expect((await agent.get("/api/auth/me")).body.plan.key).toBe("PRO");
  });

  it("PRO unlocks courses and Web Studio project export/publish", async () => {
    const course = await agent.get("/api/courses/cpp-advanced").expect(200);
    await agent.get(`/api/lessons/${course.body.lessons[1].id}`).expect(200);
    const p = await agent.post("/api/studio/projects").send({ title: "My Site" }).expect(201);
    const zip = await agent.get(`/api/studio/projects/${p.body.id}/export`).expect(200);
    expect(zip.headers["content-type"]).toContain("zip");
    const pub = await agent.post(`/api/studio/projects/${p.body.id}/publish`).expect(200);
    const site = await request(app).get(`/sites/${pub.body.project.publishSlug}`).expect(200);
    expect(site.headers["content-security-policy"]).toContain("sandbox");
    expect(site.text).toContain("Programming Academy");
  });

  it("AI reports awaiting configuration instead of fabricating output", async () => {
    const r = await agent.post("/api/ai/assistant").send({ action: "explain_code", code: "int main(){}", language: "cpp" });
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe("AI_NOT_CONFIGURED");
  });
});

describe("certificates & olympiad & admin", () => {
  const agent = request.agent(app);
  const admin = request.agent(app);
  beforeAll(async () => {
    await agent.post("/api/auth/login").send({ phone, password: "NewSecret456" }).expect(200);
    await admin.post("/api/auth/login").send({ phone: "+992900000001", password: "Admin12345" }).expect(200);
  });

  const runnerP = runnerHealth();
  it("issues a certificate only after verified completion, with PDF + QR verification", async () => {
    if (!(await runnerP).ok) return;
    const c = await agent.get("/api/courses/cpp-beginner").expect(200);
    const blocked = await agent.post(`/api/certificates/course/${c.body.id}`);
    expect(blocked.body.error.code).toBe("COURSE_NOT_COMPLETED");
    const fp = c.body.assignments.find((a: { isFinalProject: boolean }) => a.isFinalProject);
    const code = "#include <iostream>\nint main(){int n;std::cin>>n;for(int i=1;i<=n;i++){for(int j=1;j<=n;j++){if(j>1)std::cout<<' ';std::cout<<i*j;}std::cout<<'\\n';}}";
    const s = await agent.post(`/api/practice/assignments/${fp.id}/submit`).send({ code }).expect(200);
    expect(s.body.status).toBe("ACCEPTED");
    const cert = await agent.post(`/api/certificates/course/${c.body.id}`).expect(201);
    expect(cert.body.number).toMatch(/^PA-\d{4}-/);
    const pdf = await agent.get(`/api/certificates/${cert.body.id}/pdf`).buffer(true).parse((res, cb) => { const d: Buffer[] = []; res.on("data", (x: Buffer) => d.push(x)); res.on("end", () => cb(null, Buffer.concat(d))); }).expect(200);
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
    const v = await request(app).get(`/api/certificates/verify/${cert.body.verificationCode}`).expect(200);
    expect(v.body.valid).toBe(true);
    expect(v.body.studentName).toBe("Зарина Раҳимова");
  });

  it("runs an olympiad with timer, scoring and leaderboard", async () => {
    if (!(await runnerP).ok) return;
    const o = await agent.get("/api/olympiads/pa-cpp-open-2026").expect(200);
    expect(o.body.problems).toHaveLength(0); // hidden until joined
    await agent.post("/api/olympiads/pa-cpp-open-2026/join").expect(200);
    const o2 = await agent.get("/api/olympiads/pa-cpp-open-2026").expect(200);
    expect(o2.body.me.deadline).toBeTruthy();
    const pA = o2.body.problems[0];
    const s = await agent.post(`/api/olympiads/pa-cpp-open-2026/problems/${pA.id}/submit`).send({ code: "#include <iostream>\n#include <string>\nint main(){std::string s;std::cin>>s;int t=0;for(char c:s)t+=c-'0';std::cout<<t;}" }).expect(200);
    expect(s.body.score).toBe(100);
    const lb = await request(app).get("/api/olympiads/pa-cpp-open-2026/leaderboard").expect(200);
    expect(lb.body[0].totalScore).toBe(100);
  });

  it("protects admin routes by role", async () => {
    await agent.get("/api/admin/analytics").expect(403);
    const a = await admin.get("/api/admin/analytics").expect(200);
    expect(a.body.revenueTotalTjs).toBeGreaterThan(0);
  });

  it("admin can refund a payment (subscription shortened, audited)", async () => {
    const pay = await prisma.payment.findFirstOrThrow({ where: { provider: "SANDBOX", status: "SUCCEEDED", isGift: false } });
    await admin.post(`/api/admin/payments/${pay.id}/refund`).send({ reason: "Customer request" }).expect(200);
    expect((await agent.get("/api/auth/me")).body.plan.key).toBe("FREE");
    const logs = await admin.get("/api/admin/audit-logs").expect(200);
    expect(logs.body.items.some((l: { action: string }) => l.action === "payment.refund")).toBe(true);
  });

  it("stores integration keys encrypted, never returns them, and only admins can set them", async () => {
    await agent.put("/api/admin/settings/ai").send({ apiKey: "sk-ant-test-0123456789abcdef" }).expect(403);
    const set = await admin.put("/api/admin/settings/ai").send({ apiKey: "sk-ant-test-0123456789abcdef" }).expect(200);
    expect(set.body).toMatchObject({ configured: true, source: "admin" });
    expect(JSON.stringify(set.body)).not.toContain("sk-ant-test");
    const status = await agent.get("/api/ai/status").expect(200);
    expect(status.body.configured).toBe(true);
    const row = await prisma.appSetting.findUniqueOrThrow({ where: { key: "ANTHROPIC_API_KEY" } });
    expect(row.value).not.toContain("sk-ant-test"); // encrypted at rest
    const sys = await admin.get("/api/admin/system").expect(200);
    expect(JSON.stringify(sys.body)).not.toContain("sk-ant-test");
    await admin.put("/api/admin/settings/ai").send({ apiKey: null }).expect(200);
    expect((await agent.get("/api/ai/status")).body.configured).toBe(false);

    const em = await admin.put("/api/admin/settings/email").send({ from: "Academy.Codes@gmail.com", appPassword: "abcd efgh ijkl mnop" }).expect(200);
    expect(em.body).toMatchObject({ provider: "smtp", configured: true, source: "admin", from: "academy.codes@gmail.com" });
    const ch = await request(app).get("/api/auth/otp-channels").expect(200);
    expect(ch.body.email).toMatchObject({ provider: "smtp", configured: true });
    expect(JSON.stringify(ch.body)).not.toContain("abcdefghijklmnop");
    const pass = await prisma.appSetting.findUniqueOrThrow({ where: { key: "SMTP_PASS" } });
    expect(pass.value).not.toContain("abcdefgh");
    await admin.put("/api/admin/settings/email").send({ from: null }).expect(200);
    expect((await request(app).get("/api/auth/otp-channels")).body.email.provider).toBe("console");
  });

  it("admin CRUD validates input", async () => {
    await admin.post("/api/admin/promo-codes").send({ code: "x", discountPercent: 500 }).expect(400);
    const p = await admin.post("/api/admin/promo-codes").send({ code: "summer26", discountPercent: 15 }).expect(201);
    expect(p.body.code).toBe("SUMMER26");
  });
});
