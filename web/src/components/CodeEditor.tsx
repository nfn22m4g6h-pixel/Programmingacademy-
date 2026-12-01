import CodeMirror from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { StreamLanguage } from "@codemirror/language";
import { csharp } from "@codemirror/legacy-modes/mode/clike";
import { useTheme } from "../lib/hooks";

export type EditorLang = "cpp" | "csharp" | "javascript" | "typescript" | "html" | "css";

const ext = (l: EditorLang) => {
  switch (l) {
    case "cpp": return [cpp()];
    case "csharp": return [StreamLanguage.define(csharp)];
    case "typescript": return [javascript({ typescript: true })];
    case "javascript": return [javascript({ jsx: true })];
    case "html": return [html()];
    case "css": return [css()];
  }
};

export function CodeEditor({ value, onChange, language, height = "420px", readOnly = false }: { value: string; onChange?: (v: string) => void; language: EditorLang; height?: string; readOnly?: boolean }) {
  const { dark } = useTheme();
  return (
    <div className="overflow-hidden rounded-xl border border-navy-100 text-[13.5px] dark:border-navy-700">
      <CodeMirror value={value} height={height} theme={dark ? "dark" : "light"} extensions={ext(language)} onChange={onChange} readOnly={readOnly}
        basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true, autocompletion: true, bracketMatching: true, closeBrackets: true, indentOnInput: true, tabSize: 4 }} />
    </div>
  );
}
