"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { Features } from "@/app/components/ui/features-2";
import { BentoItem } from "@/app/components/ui/cybernetic-bento-grid";
export default function Page() {
  return (
    <div style={{ minHeight: "100vh" }}>
      {/* Hero */}
      <section style={{ paddingTop: "calc(var(--nav-height) + 72px)", paddingBottom: 64 }}>
        <div className="page-container" style={{ maxWidth: 960 }}>
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            style={{ marginBottom: 12 }}
          >
            <span style={{ fontSize: "0.7rem", letterSpacing: "0.15em", textTransform: "uppercase", color: "#555" }}>
              Community
            </span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.05 }}
            style={{ maxWidth: 800 }}
          >
            Developer Forum
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12 }}
            style={{ fontSize: "var(--text-xl)", color: "#a1a1aa", margin: "24px 0 48px", maxWidth: 600, lineHeight: 1.7 }}
          >
          Learn how to describe a desktop automation problem so another developer can reproduce it.
          </motion.p>
        </div>
      </section>

      {/* Bento Feature Block */}
      <section style={{ background: "#080808", paddingTop: 80, paddingBottom: 80, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="page-container">
          <div className="r-grid-2" style={{ marginBottom: 24 }}>
            <BentoItem>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: 12 }}>Reproduce a failure</h3>
              <p style={{ color: "#888", lineHeight: 1.6, fontSize: "0.9rem" }}>Start with one action that fails consistently in a clean workspace.</p>
            </BentoItem>
            <BentoItem>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: 12 }}>Share a working example</h3>
              <p style={{ color: "#888", lineHeight: 1.6, fontSize: "0.9rem" }}>Show a sample input, the instruction you gave and the result you verified.</p>
            </BentoItem>
          </div>
          <div className="r-grid-3">
            <BentoItem>
              <h3 style={{ fontSize: "1rem", fontWeight: 500, marginBottom: 8 }}>Environment</h3>
              <p style={{ color: "#666", lineHeight: 1.5, fontSize: "0.85rem" }}>Include the app version and display settings.</p>
            </BentoItem>
            <BentoItem>
              <h3 style={{ fontSize: "1rem", fontWeight: 500, marginBottom: 8 }}>Steps</h3>
              <p style={{ color: "#666", lineHeight: 1.5, fontSize: "0.85rem" }}>List what happened before the first wrong action.</p>
            </BentoItem>
            <BentoItem>
              <h3 style={{ fontSize: "1rem", fontWeight: 500, marginBottom: 8 }}>Privacy</h3>
              <p style={{ color: "#666", lineHeight: 1.5, fontSize: "0.85rem" }}>Use fictional records and remove private details.</p>
            </BentoItem>
          </div>
        </div>
      </section>

      {/* Deep Dive Text Section */}
      <section style={{ background: "#000", borderTop: "1px solid rgba(255,255,255,0.05)" }}>

    <div style={{ maxWidth: 800, margin: "0 auto", padding: "60px 24px", color: "#a1a1aa", fontSize: "1.1rem", lineHeight: 1.8 }}>

      {/* Introduction */}
      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 48, fontWeight: 600, letterSpacing: "-0.02em" }}>How do I debug an AI agent that clicks the wrong button?</h2>
      <p style={{ marginBottom: 24 }}>Replay the last successful step and check which window had focus immediately before the click. Compare the target at the original display scale with the same screen at 100% zoom to isolate a coordinate mismatch.</p>
      <p style={{ marginBottom: 24 }}>For example, a file picker can steal focus from a spreadsheet. If the agent keeps typing into the picker, record when it appeared and which field received the text.</p>

      {/* Deep Dive 1 */}
      <div style={{ background: "#111", borderLeft: "4px solid #fff", padding: "24px 32px", margin: "40px 0", borderRadius: "0 8px 8px 0" }}>
        <h4 style={{ color: "#fff", margin: "0 0 12px 0", fontSize: "1.2rem", fontWeight: 500 }}>A useful first question</h4>
        <p style={{ margin: 0, fontSize: "0.95rem" }}>
          Did the agent choose the wrong control, or did the interface change between observation and action?
        </p>
      </div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>How do I report a desktop automation bug?</h2>
      <p style={{ marginBottom: 24 }}>Describe the first action that diverged from your plan and provide the shortest sequence that reproduces it. Include a small example that another person can run without your account.</p>

      {/* List Section */}
      <ul style={{ marginBottom: 32, paddingLeft: 24 }}>
        <li style={{ marginBottom: 12 }}><strong>Setup</strong> — Windows version, application build and monitor layout.</li>
        <li style={{ marginBottom: 12 }}><strong>Input</strong> — A short prompt and a sample file with fictional data.</li>
        <li style={{ marginBottom: 12 }}><strong>Expected result</strong> — The exact change you wanted to see.</li>
        <li style={{ marginBottom: 12 }}><strong>Observed result</strong> — The first unexpected change, including any error message.</li>
      </ul>

      <p style={{ marginBottom: 24 }}>Here is a sample report for an export that appears to succeed even though the file is missing.</p>

      {/* Code Block / Technical Details */}
      <div style={{ background: "#050505", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: 24, margin: "48px 0", fontFamily: "monospace", fontSize: "0.9rem", color: "#4ade80", overflowX: "auto", whiteSpace: "pre-wrap" }}>
        <div style={{ color: "#888", marginBottom: 12 }}>Example bug report</div>
        <code>{`App: Spreadsheet editor on Windows 11
Input: Sample workbook with three rows
Steps: File → Export → CSV → Save
Expected: sample.csv in the output folder
Observed: Save dialog still open, no file created`}</code>
      </div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>Protecting sensitive data</h2>
      <p style={{ marginBottom: 24 }}>Crop screenshots to the affected controls. Remove names, addresses, account IDs, session links and any visible credentials.</p>
      <p style={{ marginBottom: 24 }}>If the issue only occurs in a private workspace, describe the layout in words and recreate it with sample data.</p>

      {/* Table Section */}
      <div className="r-table-wrap">
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ background: "#111", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <th style={{ padding: "16px 24px", color: "#fff", fontWeight: 500 }}>Symptom</th>
              <th style={{ padding: "16px 24px", color: "#fff", fontWeight: 500 }}>Check first</th>
              <th style={{ padding: "16px 24px", color: "#fff", fontWeight: 500 }}>Try next</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <td style={{ padding: "16px 24px" }}>Wrong field</td>
              <td style={{ padding: "16px 24px", color: "#fff" }}>Keyboard focus</td>
              <td style={{ padding: "16px 24px" }}>Close floating dialogs</td>
            </tr>
            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <td style={{ padding: "16px 24px" }}>Offset click</td>
              <td style={{ padding: "16px 24px", color: "#fff" }}>Display scaling</td>
              <td style={{ padding: "16px 24px" }}>Use one monitor</td>
            </tr>
            <tr>
              <td style={{ padding: "16px 24px" }}>Repeated step</td>
              <td style={{ padding: "16px 24px", color: "#fff" }}>Loading indicator</td>
              <td style={{ padding: "16px 24px" }}>Wait for a visible result</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>How do I stop an AI agent from repeating a task?</h2>
      <p style={{ marginBottom: 24 }}>Give the agent a visible stopping condition, such as a filename appearing in the destination folder. Ask it to check that condition before retrying the action.</p>
      <p style={{ marginBottom: 24 }}>For actions that could create duplicates, inspect the destination first. A slow confirmation screen can hide a successful submission.</p>

      {/* Quote */}
      <div style={{ textAlign: "center", margin: "64px 0" }}>
        <h3 style={{ fontSize: "1.5rem", color: "#fff", fontWeight: 400, fontStyle: "italic", lineHeight: 1.5, margin: "0 0 16px 0" }}>
          Save one copy as sample.csv, check the output folder and stop if the file already exists.
        </h3>
        <span style={{ color: "#888", fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "0.1em" }}>Example instruction</span>
      </div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>Comparing two runs</h2>
      <p style={{ marginBottom: 24 }}>Keep the input, app version and starting window the same. Change one factor, such as browser zoom, and record whether the problem still occurs.</p>
      <p style={{ marginBottom: 24 }}>A result like “failed twice at 125% zoom and succeeded twice at 100%” gives another developer a concrete lead.</p>

      <div style={{ height: 120 }}></div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>Where to look for tool errors</h2>
      <p style={{ marginBottom: 24 }}>If an action depends on a connected service, check whether that service is available and whether the account can perform the action manually.</p>
      <p style={{ marginBottom: 24 }}>Review the <Link className="underline" href="/platform/skills">agent skills and tools</Link> involved in the failing step. Note which tool received the request and whether it returned a result.</p>

      <div style={{ height: 120 }}></div>

      <h2 style={{ color: "#fff", fontSize: "2rem", marginBottom: 24, marginTop: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>Sharing the outcome</h2>
      <p style={{ marginBottom: 24 }}>Include the smallest change that fixed the problem so others can try it in their own environment.</p>
      <p style={{ marginBottom: 24 }}>If the problem persists, send the example to <Link className="underline" href="/contact">PalamaLab support</Link> with the steps you already tried.</p>

    </div>

      </section>


      {/* Deep Dive FAQs */}
      <section style={{ background: "#000" }}>

    <div style={{ maxWidth: 800, margin: "100px auto 160px", padding: "0 24px" }}>
      <h2 style={{ fontSize: "2rem", fontWeight: 600, color: "#fff", marginBottom: 48, textAlign: "center", letterSpacing: "-0.02em" }}>
        Frequently Asked Questions
      </h2>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* FAQ Item 1 */}
        <BentoItem className="w-full text-left">
          <h4 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 500, margin: "0 0 12px 0" }}>Should I include the entire conversation?</h4>
          <p style={{ color: "#888", margin: 0, lineHeight: 1.6 }}>
          Usually a short excerpt is enough. Include the task and the instruction immediately before the unexpected action.
          </p>
        </BentoItem>

        {/* FAQ Item 2 */}
        <BentoItem className="w-full text-left">
          <h4 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 500, margin: "0 0 12px 0" }}>Can I use a sample spreadsheet?</h4>
          <p style={{ color: "#888", margin: 0, lineHeight: 1.6 }}>
          Yes, keep the same column names and data types where possible. Replace personal information with fictional values.
          </p>
        </BentoItem>

        {/* FAQ Item 3 */}
        <BentoItem className="w-full text-left">
          <h4 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 500, margin: "0 0 12px 0" }}>What if the failure only happens sometimes?</h4>
          <p style={{ color: "#888", margin: 0, lineHeight: 1.6 }}>
          Record how often it happens across several attempts. Note any differences in window focus, loading time or screen layout.
          </p>
        </BentoItem>

        {/* FAQ Item 4 */}
        <BentoItem className="w-full text-left">
          <h4 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 500, margin: "0 0 12px 0" }}>Where can I check for an outage?</h4>
          <p style={{ color: "#888", margin: 0, lineHeight: 1.6 }}>
          Visit the <Link className="underline" href="/support/status">service status page</Link> for updates. If the issue affects only one app, include its version in your report.
          </p>
        </BentoItem>
      </div>
    </div>

      </section>

      {/* Features */}
      <Features featuresSubtitle="Features" />
    </div>
  );
}
