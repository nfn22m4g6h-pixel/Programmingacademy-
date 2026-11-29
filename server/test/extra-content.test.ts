import { describe, it, expect } from "vitest";
import { EXTRA } from "../prisma/seed-data-extra.js";
import { COURSES } from "../prisma/seed-data.js";
import { grade, gradeHtml, runnerHealth, type RunnerLanguage } from "../src/lib/runner.js";

/** Reference solutions: every seeded task must be solvable and every expected answer correct. */
const SOLUTIONS: Record<string, string> = {
  "cpp-beginner": "#include <iostream>\nint main(){long long y;std::cin>>y;bool l=(y%4==0&&y%100!=0)||y%400==0;std::cout<<(l?\"YES\":\"NO\");}",
  "cpp-intermediate": "#include <iostream>\nint main(){int n,m;std::cin>>n>>m;for(int i=0;i<n;i++){long long s=0;for(int j=0;j<m;j++){long long x;std::cin>>x;s+=x;}if(i)std::cout<<' ';std::cout<<s;}}",
  "cpp-advanced": "#include <iostream>\nint main(){int n;std::cin>>n;std::cout<<((1LL<<n)-1);}",
  "csharp-beginner": "using System;class P{static void Main(){var s=Console.ReadLine().ToCharArray();Array.Reverse(s);Console.WriteLine(new string(s));}}",
  "csharp-intermediate": "using System;using System.Linq;class P{static void Main(){Console.WriteLine(string.Join(\" \",Console.ReadLine().Split(' ').Select(int.Parse).Distinct().OrderBy(x=>x)));}}",
  "csharp-advanced": "using System;using System.Collections.Generic;class P{static void Main(){var s=Console.ReadLine();var st=new Stack<char>();bool ok=true;foreach(var c in s){if(\"([{\".IndexOf(c)>=0)st.Push(c);else{if(st.Count==0){ok=false;break;}var o=st.Pop();if(\"([{\".IndexOf(o)!=\")]}\".IndexOf(c)){ok=false;break;}}}Console.WriteLine(ok&&st.Count==0?\"YES\":\"NO\");}}",
  javascript: "const l=require('fs').readFileSync(0,'utf8').trim().split('\\n');const n=+l[0];const g=new Map();for(let i=1;i<=n;i++){const[a,b]=l[i].split(' ');if(!g.has(+b))g.set(+b,[]);g.get(+b).push(a);}console.log([...g.keys()].sort((a,b)=>b-a).map(k=>k+': '+g.get(k).join(', ')).join('\\n'));",
  typescript: "import { readFileSync } from 'node:fs';const l: string[]=readFileSync(0,'utf8').trim().split('\\n');let s=0;for(const x of l.slice(1)){const p=x.split(' ');s+=p[0]==='rect'?+p[1]*+p[2]:+p[1]*+p[1];}console.log(s);",
  react: "const a=require('fs').readFileSync(0,'utf8').trim().split('\\n');function r(s,l){const[t,n]=l.split(' ');if(t==='inc')return s+1;if(t==='dec')return s-1;if(t==='reset')return 0;if(t==='add')return s+Number(n);return s;}console.log(a.reduce(r,0));",
  html: "<table><thead><tr><th>День</th><th>Курс</th></tr></thead><tbody><tr><td>Пн</td><td>HTML</td></tr></tbody></table><ol><li>HTML</li></ol>",
  css: "<style>:root{--gold:#C9A227}.btn{background:var(--gold);transition:transform .2s;animation:f .5s}.btn:hover{transform:translateY(-2px)}@keyframes f{from{opacity:0}to{opacity:1}}</style>",
};
const BROKEN = "int main(){}";

const runner = await runnerHealth();
describe("additional curriculum", () => {
  it("covers every course with 2 lessons, bilingual content and a solution", () => {
    for (const c of COURSES) {
      const e = EXTRA[c.slug];
      expect(e, c.slug).toBeDefined();
      expect(e.lessons).toHaveLength(2);
      for (const l of e.lessons) for (const f of [l.ru, l.tg, l.bodyRu, l.bodyTg]) expect(f.length).toBeGreaterThan(2);
      expect(SOLUTIONS[c.slug], c.slug).toBeDefined();
    }
  });

  for (const c of COURSES) {
    const task = EXTRA[c.slug]?.tasks[0];
    if (!task) continue;
    it.skipIf(c.lang !== "html" && !runner.ok)(`${c.slug}: reference solution is accepted, a wrong one is not`, async () => {
      const cases = task.tests.map((t) => ({ ...t, hidden: Boolean(t.hidden) }));
      const ok = c.lang === "html" ? gradeHtml(SOLUTIONS[c.slug], cases) : await grade(c.lang as RunnerLanguage, SOLUTIONS[c.slug], cases);
      expect(ok.status, JSON.stringify(ok.details).slice(0, 800)).toBe("ACCEPTED");
      const bad = c.lang === "html" ? gradeHtml("<p>x</p>", cases) : await grade(c.lang as RunnerLanguage, c.lang === "cpp" || c.lang === "csharp" ? (c.lang === "cpp" ? BROKEN : "class P{static void Main(){}}") : "console.log('x')", cases);
      expect(bad.status).not.toBe("ACCEPTED");
    }, 90_000);
  }
});

import { QUIZ_EXTRA } from "../prisma/seed-quiz-extra.js";
describe("extended quizzes", () => {
  it("gives every course >=3 mini-test and >=5 final questions, all well-formed", () => {
    for (const c of COURSES) {
      const x = QUIZ_EXTRA[c.slug];
      expect(x, c.slug).toBeDefined();
      expect(c.quiz.length + x.quiz.length, `${c.slug} quiz`).toBeGreaterThanOrEqual(3);
      expect(c.final.length + x.final.length, `${c.slug} final`).toBeGreaterThanOrEqual(5);
      for (const q of [...c.quiz, ...x.quiz, ...c.final, ...x.final]) {
        expect(q.optionsRu.length, q.qRu).toBe(q.optionsTg.length);
        expect(q.correct, q.qRu).toBeGreaterThanOrEqual(0);
        expect(q.correct, q.qRu).toBeLessThan(q.optionsRu.length);
        expect(new Set(q.optionsRu).size, `duplicate options: ${q.qRu}`).toBe(q.optionsRu.length);
      }
    }
  });
});
