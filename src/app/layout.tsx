import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CodeRunner — Run code in your browser",
  description: "A clean online programming runner for JavaScript, TypeScript, Python, PHP and Java."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
