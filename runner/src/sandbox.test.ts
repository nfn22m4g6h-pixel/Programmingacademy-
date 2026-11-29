import { describe, it, expect } from "vitest";
import { normalize, parseOutput, runInSandbox, dockerAvailable } from "./sandbox.js";

const b64 = (s: string) => Buffer.from(s).toString("base64");

describe("output parsing", () => {
  it("normalises whitespace", () => {
    expect(normalize("1 2  \r\n3\n\n")).toBe("1 2\n3");
  });
  it("parses verdicts", () => {
    const raw = `@@RESULT 0 0\n${b64("5\n")}\n@@ERR\n\n@@END\n@@RESULT 1 0\n${b64("4")}\n@@ERR\n\n@@END\n@@RESULT 2 137\n\n@@ERR\n\n@@END\n`;
    const r = parseOutput(raw, [{ input: "", expected: "5" }, { input: "", expected: "5" }, { input: "", expected: "1" }]);
    expect(r.results.map((x) => x.verdict)).toEqual(["OK", "WRONG_ANSWER", "TIME_LIMIT"]);
  });
  it("parses compile errors", () => {
    const r = parseOutput(`@@COMPILE_ERROR\n${b64("error: x")}\n`, []);
    expect(r.compileError).toBe("error: x");
  });
});

const docker = await dockerAvailable();
describe.skipIf(!docker)("docker sandbox (integration)", () => {
  it("runs C++ against tests", async () => {
    const code = "#include <iostream>\nint main(){long a,b;std::cin>>a>>b;std::cout<<a+b<<std::endl;}";
    const r = await runInSandbox({ language: "cpp", code, tests: [{ input: "2 3", expected: "5" }, { input: "10 -4", expected: "7" }] });
    expect(r.compileError).toBeNull();
    expect(r.results.map((x) => x.verdict)).toEqual(["OK", "WRONG_ANSWER"]);
  }, 60_000);
  it("reports compile errors", async () => {
    const r = await runInSandbox({ language: "cpp", code: "int main(){ return x; }", tests: [] });
    expect(r.compileError).toMatch(/x/);
  }, 60_000);
  it("kills infinite loops", async () => {
    const r = await runInSandbox({ language: "javascript", code: "while(true){}", tests: [{ input: "", expected: "" }], timeLimitMs: 1000 });
    expect(r.results[0].verdict).toBe("TIME_LIMIT");
  }, 60_000);
  it("has no network access", async () => {
    const code = "fetch('https://example.com').then(()=>console.log('NET')).catch(()=>console.log('NONET'))";
    const r = await runInSandbox({ language: "javascript", code, tests: [{ input: "", expected: "NONET" }], timeLimitMs: 3000 });
    // either the request fails fast (NONET) or DNS hangs until killed — it must never reach the network
    expect(r.results[0].stdout.trim()).not.toBe("NET");
  }, 60_000);
  it("runs C#", async () => {
    const code = "using System; class P { static void Main(){ var p=Console.ReadLine().Split(' '); Console.WriteLine(int.Parse(p[0])*int.Parse(p[1])); } }";
    const r = await runInSandbox({ language: "csharp", code, tests: [{ input: "6 7", expected: "42" }] });
    expect(r.compileError).toBeNull();
    expect(r.results[0].verdict).toBe("OK");
  }, 90_000);
  it("runs TypeScript", async () => {
    const r = await runInSandbox({ language: "typescript", code: "const n: number = 21; console.log(n * 2);", tests: [{ input: "", expected: "42" }] });
    expect(r.results[0].verdict).toBe("OK");
  }, 60_000);
});
