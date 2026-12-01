import { defineConfig } from "vitest/config";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("./.env.test", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);

export default defineConfig({
  test: { env, globalSetup: "./test/global-setup.ts", testTimeout: 60_000, hookTimeout: 120_000, fileParallelism: false },
});
