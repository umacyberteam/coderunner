export const LANGUAGES = {
  javascript: { label: "JavaScript", monaco: "javascript", extension: "js", filename: "main.js" },
  typescript: { label: "TypeScript", monaco: "typescript", extension: "ts", filename: "main.ts" },
  python: { label: "Python", monaco: "python", extension: "py", filename: "main.py" },
  php: { label: "PHP", monaco: "php", extension: "php", filename: "main.php" },
  java: { label: "Java", monaco: "java", extension: "java", filename: "Main.java" }
} as const;

export type LanguageId = keyof typeof LANGUAGES;
export function isLanguage(value: unknown): value is LanguageId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LANGUAGES, value);
}
