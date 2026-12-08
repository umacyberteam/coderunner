"use client";

import dynamic from "next/dynamic";

const CodeRunner = dynamic(() => import("@/components/CodeRunner"), {
  ssr: false,
  loading: () => (
    <main className="app-shell dark" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <p style={{ color: "#a0a0a0" }}>Loading CodeRunner…</p>
    </main>
  )
});

export default function RunnerClient() {
  return <CodeRunner />;
}
