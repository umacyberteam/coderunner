"use client";

import Editor from "@monaco-editor/react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Play, SquareTerminal, Code2, ChevronDown, Plus, Trash2, Download, Save,
  RotateCcw, Sun, Moon, PanelRightClose, TerminalSquare, Check, Loader2, FileCode2
} from "lucide-react";
import { LANGUAGES, type LanguageId } from "@/server/languages";
import "@xterm/xterm/css/xterm.css";

type SourceFile = { id: string; name: string; content: string };
const STARTERS: Record<LanguageId, string> = {
  javascript: `// Welcome to CodeRunner\nconsole.log("Hello, World!");\n\nconst sum = (a, b) => a + b;\nconsole.log("2 + 3 =", sum(2, 3));`,
  typescript: `// Welcome to CodeRunner\ntype User = { name: string };\n\nconst user: User = { name: "World" };\nconsole.log(\`Hello, \${user.name}!\`);`,
  python: `# Welcome to CodeRunner\nname = "World"\nprint(f"Hello, {name}!")\n\nfor number in range(1, 4):\n    print("Count:", number)`,
  php: `<?php\n// Welcome to CodeRunner\n$name = "World";\necho "Hello, $name!" . PHP_EOL;\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}`
};
const newId = () => Math.random().toString(36).slice(2, 10);
const makeFile = (language: LanguageId): SourceFile => ({
  id: newId(), name: LANGUAGES[language].filename, content: STARTERS[language]
});

export default function CodeRunner() {
  const [language, setLanguage] = useState<LanguageId>("javascript");
  const [files, setFiles] = useState<SourceFile[]>([makeFile("javascript")]);
  const [activeId, setActiveId] = useState(files[0].id);
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("Ready when you are. Run your code to see the output here.");
  const [isRunning, setIsRunning] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [saved, setSaved] = useState(false);
  const [showStdin, setShowStdin] = useState(false);
  const terminalRef = useRef<HTMLDivElement>(null);
  const terminalInstance = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  const activeFile = files.find((file) => file.id === activeId) || files[0];
  const languageOptions = useMemo(() => Object.entries(LANGUAGES) as [LanguageId, typeof LANGUAGES[LanguageId]][], []);

  useEffect(() => {
    const terminal = new Terminal({
      cursorBlink: false, convertEol: true, disableStdin: true,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 12, theme: theme === "dark"
        ? { background: "#0b0d16", foreground: "#d8d9e5", cursor: "#9b7bff", selectionBackground: "#39305d" }
        : { background: "#fbfbfe", foreground: "#25263a", cursor: "#7654dc", selectionBackground: "#ded7ff" }
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(terminalRef.current!);
    fit.fit();
    terminalInstance.current = terminal;
    fitRef.current = fit;
    terminal.writeln("\x1b[90mReady when you are. Run your code to see the output here.\x1b[0m");
    const resize = () => fit.fit();
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); terminal.dispose(); };
  }, [theme]);

  const writeTerminal = useCallback((text: string) => {
    const terminal = terminalInstance.current;
    if (!terminal) return;
    terminal.clear();
    if (!text) { terminal.writeln("\x1b[90mProcess finished with no output.\x1b[0m"); return; }
    text.replace(/\r\n/g, "\n").split("\n").forEach((line) => terminal.writeln(line));
  }, []);

  const updateFile = (content: string) => {
    setFiles((current) => current.map((file) => file.id === activeId ? { ...file, content } : file));
    setSaved(false);
  };

  const changeLanguage = (next: LanguageId) => {
    const first = makeFile(next);
    setLanguage(next); setFiles([first]); setActiveId(first.id); setOutput("Language changed. Ready to run.");
    setSaved(false);
  };

  const runCode = async () => {
    if (isRunning || !activeFile) return;
    setIsRunning(true); setOutput("Running…");
    try {
      const response = await fetch("/api/execute", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, files: files.map(({ name, content }) => ({ name, content })), stdin })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not execute code.");
      const combined = [result.compileOutput, result.stdout, result.stderr].filter(Boolean).join("\n");
      const status = result.exitCode === 0 ? "Process finished with exit code 0" : `Process finished with exit code ${result.exitCode ?? "unknown"}`;
      setOutput([combined || "Process finished with no output.", status].join("\n"));
      writeTerminal(combined || status);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error.";
      setOutput(`Error: ${message}`); writeTerminal(`\x1b[31mError: ${message}\x1b[0m`);
    } finally { setIsRunning(false); }
  };

  const addFile = () => {
    if (files.length >= 10) { setOutput("Maximum of 10 files per project."); return; }
    const base = LANGUAGES[language].filename;
    const extension = base.split(".").pop();
    let index = files.length + 1;
    let name = `file${index}.${extension}`;
    while (files.some((file) => file.name === name)) name = `file${++index}.${extension}`;
    const file = { id: newId(), name, content: "" };
    setFiles((current) => [...current, file]); setActiveId(file.id);
  };

  const removeFile = (id: string) => {
    if (files.length === 1) return;
    const next = files.filter((file) => file.id !== id);
    setFiles(next);
    if (activeId === id) setActiveId(next[0].id);
  };

  const saveProject = () => {
    try {
      localStorage.setItem("coderunner-project", JSON.stringify({ language, files, stdin }));
      setSaved(true); setOutput("Project saved in this browser.");
    } catch { setOutput("Could not save project. Browser storage may be full or disabled."); }
  };

  const resetEditor = () => {
    const file = makeFile(language);
    setFiles([file]); setActiveId(file.id); setStdin(""); setOutput("Editor reset to starter code."); setSaved(false);
  };

  const downloadProject = async () => {
    const zip = new JSZip();
    files.forEach((file) => zip.file(file.name, file.content));
    if (stdin) zip.file("stdin.txt", stdin);
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "coderunner-project.zip";
    anchor.click(); URL.revokeObjectURL(url);
  };

  const toggleTheme = () => setTheme((current) => current === "dark" ? "light" : "dark");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("coderunner-project");
      if (!raw) return;
      const savedProject = JSON.parse(raw) as { language?: LanguageId; files?: SourceFile[]; stdin?: string };
      if (savedProject.language && savedProject.files?.length) {
        setLanguage(savedProject.language); setFiles(savedProject.files); setActiveId(savedProject.files[0].id);
        setStdin(savedProject.stdin || ""); setSaved(true);
      }
    } catch { /* Ignore invalid local project data. */ }
  }, []);

  return (
    <main className={`app-shell ${theme}`}>
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><Code2 size={19}/></div><span>Code<span className="brand-accent">Runner</span></span><span className="version-pill">BETA</span></div>
        <div className="topbar-center"><span className="status-dot"/><span>Online execution environment</span></div>
        <div className="top-actions">
          <button className="icon-button" title="Toggle theme" onClick={toggleTheme}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
          <button className="action-button subtle" onClick={saveProject}><Save size={15}/><span>{saved ? "Saved" : "Save"}</span>{saved && <Check size={13}/>}</button>
          <button className="action-button subtle" onClick={downloadProject}><Download size={15}/><span>Export</span></button>
        </div>
      </header>

      <section className="workspace-heading">
        <div><div className="eyebrow">PLAYGROUND <span>／</span> UNTITLED PROJECT</div><h1>Build something <span>brilliant.</span></h1><p>Write, run, and experiment with code — right in your browser.</p></div>
        <div className="heading-chip"><span className="pulse-dot"/> Sandbox powered</div>
      </section>

      <section className="workspace">
        <div className="pane editor-pane">
          <div className="pane-toolbar">
            <div className="pane-title"><FileCode2 size={15}/><span>EDITOR</span></div>
            <label className="language-select"><span className="language-dot"/><select value={language} onChange={(event) => changeLanguage(event.target.value as LanguageId)} aria-label="Programming language">{languageOptions.map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</select><ChevronDown size={14}/></label>
            <div className="toolbar-spacer"/>
            <button className="tool-icon" title="Add file" onClick={addFile}><Plus size={16}/></button>
            <button className="tool-icon" title="Reset editor" onClick={resetEditor}><RotateCcw size={15}/></button>
          </div>
          <div className="file-tabs">{files.map((file) => <div key={file.id} className={`file-tab ${file.id === activeId ? "active" : ""}`}><button onClick={() => setActiveId(file.id)}>{file.name}</button>{files.length > 1 && <button className="tab-close" title={`Remove ${file.name}`} onClick={() => removeFile(file.id)}><Trash2 size={12}/></button>}</div>)}</div>
          <div className="editor-wrap">
            <Editor height="100%" language={LANGUAGES[language].monaco} theme={theme === "dark" ? "vs-dark" : "light"} path={activeFile?.name} value={activeFile?.content || ""} onChange={(value) => updateFile(value || "")} options={{
              minimap: { enabled: false }, fontSize: 13, fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
              fontLigatures: true, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2,
              padding: { top: 18, bottom: 18 }, roundedSelection: true, renderLineHighlight: "all",
              suggestOnTriggerCharacters: true, quickSuggestions: true, wordWrap: "on"
            }}/>
          </div>
          <div className="editor-footer"><span>Ln {activeFile?.content.split("\n").length || 1}, Col 1</span><span>{LANGUAGES[language].label}</span><span>UTF-8</span><span>Spaces: 2</span></div>
        </div>

        <div className="pane output-pane">
          <div className="pane-toolbar output-toolbar">
            <div className="pane-title"><TerminalSquare size={15}/><span>CONSOLE</span></div>
            <div className="toolbar-spacer"/>
            <button className={`tool-icon ${showStdin ? "selected" : ""}`} title="Toggle STDIN" onClick={() => setShowStdin((value) => !value)}><PanelRightClose size={15}/></button>
            <button className="tool-icon" title="Clear output" onClick={() => { setOutput(""); writeTerminal(""); }}><Trash2 size={15}/></button>
          </div>
          <div className="console-meta"><span><i/> OUTPUT</span><span>PROCESS / 01</span></div>
          <div className="terminal-container" ref={terminalRef}/>
          {showStdin && <div className="stdin-area"><label htmlFor="stdin">STANDARD INPUT <span>STDIN</span></label><textarea id="stdin" value={stdin} onChange={(event) => setStdin(event.target.value)} placeholder="Enter input for your program, one line at a time…"/></div>}
          <div className="output-log" aria-live="polite">{output}</div>
          <div className="run-area"><div className="run-hint"><span className="keyboard-key">⌘</span><span className="keyboard-key">↵</span><span>to run</span></div><button className="run-button" onClick={runCode} disabled={isRunning}>{isRunning ? <><Loader2 size={16} className="spin"/> Running</> : <><Play size={15} fill="currentColor"/> Run code</>}</button></div>
        </div>
      </section>

      <footer className="footer"><div><span className="footer-brand">CodeRunner</span><span>Built for curious minds and late-night ideas.</span></div><span>© 2026 Arul NotDev. All rights reserved.</span></footer>
    </main>
  );
}
