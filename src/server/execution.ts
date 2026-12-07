import { isLanguage, LANGUAGES, type LanguageId } from "./languages";

export class ExecutionError extends Error {
  constructor(message: string, public status = 400) { super(message); this.name = "ExecutionError"; }
}

type InputFile = { name: string; content: string };
type Payload = { language: LanguageId; files: InputFile[]; stdin?: string };

const MAX_CODE_BYTES = positiveInt(process.env.MAX_CODE_BYTES, 100_000);
const MAX_STDIN_BYTES = positiveInt(process.env.MAX_STDIN_BYTES, 16_000);
const RUN_TIMEOUT_MS = Math.min(30_000, positiveInt(process.env.RUN_TIMEOUT_MS, 10_000));
const DEFAULT_API = "https://emkc.org/api/v2/piston/execute";

function positiveInt(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
function bytes(value: string) { return Buffer.byteLength(value, "utf8"); }

function validatePayload(value: unknown): Payload {
  if (!value || typeof value !== "object") throw new ExecutionError("Invalid request body.");
  const body = value as Record<string, unknown>;
  if (!isLanguage(body.language)) throw new ExecutionError("Unsupported language.");
  if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > 10) {
    throw new ExecutionError("Provide between 1 and 10 source files.");
  }
  const files: InputFile[] = body.files.map((item) => {
    if (!item || typeof item !== "object") throw new ExecutionError("Invalid source file.");
    const file = item as Record<string, unknown>;
    if (typeof file.name !== "string" || typeof file.content !== "string") throw new ExecutionError("Invalid source file fields.");
    if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(file.name) || file.name.includes("..")) throw new ExecutionError("Invalid file name.");
    return { name: file.name, content: file.content };
  });
  if (files.reduce((sum, file) => sum + bytes(file.content), 0) > MAX_CODE_BYTES) {
    throw new ExecutionError(`Source code exceeds the ${MAX_CODE_BYTES.toLocaleString()} byte limit.`, 413);
  }
  const stdin = typeof body.stdin === "string" ? body.stdin : "";
  if (bytes(stdin) > MAX_STDIN_BYTES) throw new ExecutionError("STDIN is too large.", 413);
  return { language: body.language, files, stdin };
}

export async function executeCode(input: unknown) {
  const payload = validatePayload(input);
  const language = LANGUAGES[payload.language];
  const normalizedFiles = payload.files.map((file) => ({ name: file.name, content: file.content }));
  if (!normalizedFiles.some((file) => file.name === language.filename)) {
    normalizedFiles[0] = { ...normalizedFiles[0], name: language.filename };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RUN_TIMEOUT_MS + 2_000);
  try {
    const response = await fetch(process.env.PISTON_API_URL || DEFAULT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        language: payload.language,
        version: "*",
        files: normalizedFiles,
        stdin: payload.stdin,
        args: [],
        compile_timeout: RUN_TIMEOUT_MS,
        run_timeout: RUN_TIMEOUT_MS,
        compile_memory_limit: -1,
        run_memory_limit: -1
      })
    });
    if (!response.ok) {
      if (response.status === 429) throw new ExecutionError("The code execution service is busy. Please try again shortly.", 503);
      throw new ExecutionError(`Execution service returned HTTP ${response.status}.`, 502);
    }
    const data = await response.json() as {
      run?: { stdout?: string; stderr?: string; code?: number | null; signal?: string | null };
      compile?: { stdout?: string; stderr?: string; code?: number | null };
    };
    if (!data.run && !data.compile) throw new ExecutionError("Execution service returned an invalid response.", 502);
    return {
      stdout: data.run?.stdout || "",
      stderr: [data.compile?.stderr, data.run?.stderr].filter(Boolean).join("\n"),
      compileOutput: [data.compile?.stdout].filter(Boolean).join("\n"),
      exitCode: data.run?.code ?? data.compile?.code ?? null,
      signal: data.run?.signal ?? null
    };
  } catch (error) {
    if (error instanceof ExecutionError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ExecutionError("Execution service timed out. Try a smaller or faster program.", 504);
    }
    throw new ExecutionError("Execution service is unavailable. Please try again later.", 503);
  } finally {
    clearTimeout(timer);
  }
}
