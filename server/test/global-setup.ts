import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

export default function setup() {
  const fileEnv = Object.fromEntries(readFileSync(new URL("../.env.test", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  const env = { ...process.env, ...fileEnv };
  if (!/_test\b|_test\?/.test(env.DATABASE_URL ?? "")) throw new Error("Refusing to reset a database whose name does not end in _test");
  execSync("npx prisma db execute --stdin --schema prisma/schema.prisma", { env, input: "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;", stdio: ["pipe", "ignore", "inherit"] });
  execSync("npx prisma migrate deploy", { env, stdio: "ignore" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "ignore" });
}
