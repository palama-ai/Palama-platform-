import type { ReactNode } from "react";

export default function Answer({ question, children }: { question: string; children: ReactNode }) {
  return (
    <div style={{ maxWidth: 760, margin: "40px auto 0", textAlign: "start" }}>
      <h2 style={{ fontSize: "clamp(1.3rem, 2vw, 1.65rem)", fontWeight: 550, lineHeight: 1.25 }}>{question}</h2>
      <p style={{ marginTop: 12, lineHeight: 1.7, color: "var(--answer-color, #bcbcc5)" }}>{children}</p>
    </div>
  );
}
