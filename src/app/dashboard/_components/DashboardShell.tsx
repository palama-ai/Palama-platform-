"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Laptop,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export type DashboardTab = "overview" | "devices";

interface DashboardShellProps {
  active: DashboardTab;
  user: { id?: string; email?: string | null } | null;
  displayName: string;
  onDisplayNameChange?: (name: string) => void;
  isAdmin?: boolean;
  onExportData?: () => void | Promise<void>;
  exporting?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({
  active,
  user,
  displayName,
  onDisplayNameChange,
  isAdmin = false,
  onExportData,
  exporting = false,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const supabase = createClient();

  const [showSettings, setShowSettings] = useState(false);
  const [nameDraft, setNameDraft] = useState(displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [copiedId, setCopiedId] = useState(false);

  const openSettings = () => {
    setNameDraft(displayName);
    setNameMsg(null);
    setPassMsg(null);
    setShowSettings(true);
  };

  const openCommandMenu = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("palama:open-search"));
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (!clean) return;
    setSavingName(true);
    setNameMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: clean } });
      if (error) throw error;
      onDisplayNameChange?.(clean);
      setNameMsg({ type: "ok", text: "Profile updated." });
    } catch (err: unknown) {
      setNameMsg({ type: "err", text: err instanceof Error ? err.message : "Failed to update name." });
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPassMsg({ type: "err", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: "err", text: "Passwords do not match." });
      return;
    }
    setSavingPass(true);
    setPassMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      setPassMsg({ type: "ok", text: "Password updated." });
    } catch (err: unknown) {
      setPassMsg({ type: "err", text: err instanceof Error ? err.message : "Failed to update password." });
    } finally {
      setSavingPass(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    router.push("/");
    router.refresh();
  };

  const handleCopyId = () => {
    if (!user?.id) return;
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const fallbackExport = async () => {
    if (onExportData) {
      await onExportData();
      return;
    }
    try {
      const res = await fetch("/api/account/export");
      const data = res.ok ? await res.json() : { profile: user };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `palama-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  const initial = (displayName || user?.email || "P").trim().charAt(0).toUpperCase();

  return (
    <div className="pc-root">
      <style>{`
        .pc-root {
          min-height: 100vh;
          width: 100%;
          position: relative;
          background:
            radial-gradient(ellipse 70% 35% at 50% 0%, rgba(255, 255, 255, 0.06) 0%, rgba(5, 5, 7, 0) 70%),
            #050507;
          color: #ededed;
          display: flex;
          flex-direction: column;
          font-family: var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .pc-dot-grid {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          background-image: radial-gradient(rgba(255, 255, 255, 0.075) 1px, transparent 1px);
          background-size: 24px 24px;
          mask-image: radial-gradient(ellipse 85% 65% at 50% 15%, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 0) 100%);
          -webkit-mask-image: radial-gradient(ellipse 85% 65% at 50% 15%, rgba(0, 0, 0, 1) 15%, rgba(0, 0, 0, 0) 100%);
        }
        .pc-header {
          position: sticky;
          top: 0;
          z-index: 40;
          height: 60px;
          width: 100%;
          background: rgba(5, 5, 7, 0.8);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .pc-header-inner {
          max-width: 1240px;
          height: 100%;
          margin: 0 auto;
          padding: 0 28px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .pc-header-left {
          display: flex;
          align-items: center;
          gap: 16px;
          min-width: 0;
        }
        .pc-brand {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: #ffffff;
          text-decoration: none;
          font-weight: 600;
          font-size: 0.92rem;
          letter-spacing: 0.04em;
          flex-shrink: 0;
        }
        .pc-divider {
          width: 1px;
          height: 16px;
          background: rgba(255, 255, 255, 0.12);
          flex-shrink: 0;
        }
        .pc-tabs {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .pc-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 13px;
          border-radius: 9999px;
          font-size: 0.83rem;
          font-weight: 500;
          color: #8b8b93;
          text-decoration: none;
          border: 1px solid transparent;
          transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
          white-space: nowrap;
        }
        .pc-tab:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.05);
        }
        .pc-tab.active {
          color: #09090b;
          background: #ffffff;
          font-weight: 600;
        }
        .pc-header-right {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .pc-cmd-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 34px;
          padding: 0 11px;
          border-radius: 9px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: #0b0b0e;
          color: #8b8b93;
          font-size: 0.78rem;
          font-family: inherit;
          cursor: pointer;
          transition: border-color 0.15s ease, color 0.15s ease;
        }
        .pc-cmd-btn:hover {
          border-color: rgba(255, 255, 255, 0.24);
          color: #ffffff;
        }
        .pc-kbd {
          font-family: var(--font-geist-mono), monospace;
          font-size: 0.68rem;
          padding: 1px 5px;
          border-radius: 5px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #a1a1aa;
        }
        .pc-pair-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 34px;
          padding: 0 13px;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.03);
          color: #e4e4e7;
          font-size: 0.8rem;
          font-weight: 500;
          text-decoration: none;
          transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
        }
        .pc-pair-btn:hover {
          border-color: rgba(255, 255, 255, 0.34);
          background: rgba(255, 255, 255, 0.07);
          color: #ffffff;
        }
        .pc-account-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 34px;
          padding: 0 12px 0 5px;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #0b0b0e;
          color: #ffffff;
          font-size: 0.81rem;
          font-weight: 500;
          font-family: inherit;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .pc-account-btn:hover {
          border-color: rgba(255, 255, 255, 0.28);
          background: #121216;
        }
        .pc-avatar {
          width: 24px;
          height: 24px;
          border-radius: 9999px;
          background: #ffffff;
          color: #09090b;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 0.72rem;
        }
        .pc-mobile-subnav {
          display: none;
          position: relative;
          z-index: 10;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(5, 5, 7, 0.92);
          padding: 8px 18px;
          gap: 6px;
          overflow-x: auto;
        }
        .pc-main {
          flex: 1;
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 1240px;
          margin: 0 auto;
          padding: 32px 28px 80px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        /* Stepped Neo-Industrial Dark Surfaces */
        .pd-page-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          padding-bottom: 4px;
        }
        .pd-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #71717a;
          margin-bottom: 8px;
        }
        .pd-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #22c55e;
          box-shadow: 0 0 8px rgba(34, 197, 94, 0.65);
          display: inline-block;
        }
        .pd-h1 {
          font-size: clamp(1.7rem, 2.8vw, 2.15rem);
          font-weight: 600;
          letter-spacing: -0.04em;
          color: #ffffff;
          margin: 0 0 5px;
          line-height: 1.08;
        }
        .pd-sub {
          font-size: 0.88rem;
          color: #8b8b93;
          margin: 0;
        }
        .pd-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .pd-stat-card {
          background: #0a0a0d;
          border: 1px solid rgba(255, 255, 255, 0.085);
          border-radius: 16px;
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          transition: border-color 0.16s ease, background 0.16s ease;
        }
        .pd-stat-card:hover {
          border-color: rgba(255, 255, 255, 0.18);
        }
        .pd-stat-card.accent {
          border-color: rgba(255, 255, 255, 0.2);
          background: linear-gradient(180deg, #111116 0%, #0a0a0d 100%);
        }
        .pd-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.76rem;
          font-weight: 500;
          color: #8b8b93;
        }
        .pd-stat-val {
          font-size: 1.8rem;
          font-weight: 600;
          letter-spacing: -0.04em;
          color: #ffffff;
          line-height: 1.08;
          font-variant-numeric: tabular-nums;
        }
        .pd-stat-meta {
          font-size: 0.76rem;
          color: #71717a;
        }
        .pd-panel {
          background: #0a0a0d;
          border: 1px solid rgba(255, 255, 255, 0.085);
          border-radius: 18px;
          padding: 22px 24px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          transition: border-color 0.18s ease;
        }
        .pd-panel:hover {
          border-color: rgba(255, 255, 255, 0.15);
        }
        .pd-panel-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }
        .pd-panel-title {
          font-size: 0.98rem;
          font-weight: 600;
          letter-spacing: -0.02em;
          color: #ffffff;
          margin: 0;
        }
        .pd-panel-desc {
          font-size: 0.8rem;
          color: #71717a;
          margin: 3px 0 0;
        }
        .pd-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 36px;
          padding: 0 16px;
          border-radius: 9999px;
          border: none;
          background: #ffffff;
          color: #09090b;
          font-size: 0.82rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          text-decoration: none;
          transition: background 0.15s ease, transform 0.15s ease;
        }
        .pd-btn-primary:hover:not(:disabled) {
          background: #e4e4e7;
          transform: translateY(-1px);
        }
        .pd-btn-primary:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .pd-btn-ghost {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 36px;
          padding: 0 14px;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.025);
          color: #e4e4e7;
          font-size: 0.81rem;
          font-weight: 500;
          font-family: inherit;
          cursor: pointer;
          text-decoration: none;
          transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
        }
        .pd-btn-ghost:hover:not(:disabled) {
          border-color: rgba(255, 255, 255, 0.32);
          color: #ffffff;
          background: rgba(255, 255, 255, 0.06);
        }
        .pd-btn-danger {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 32px;
          padding: 0 12px;
          border-radius: 9999px;
          border: 1px solid rgba(248, 113, 113, 0.28);
          background: rgba(248, 113, 113, 0.08);
          color: #fca5a5;
          font-size: 0.77rem;
          font-weight: 500;
          font-family: inherit;
          cursor: pointer;
        }
        .pd-btn-danger:hover:not(:disabled) {
          background: rgba(248, 113, 113, 0.16);
        }
        .pd-table-wrap {
          overflow-x: auto;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 12px;
          background: #070709;
        }
        .pd-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.83rem;
        }
        .pd-table th {
          padding: 11px 16px;
          font-size: 0.71rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #71717a;
          background: rgba(255, 255, 255, 0.02);
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        }
        .pd-table td {
          padding: 13px 16px;
          color: #e4e4e7;
          border-bottom: 1px solid rgba(255, 255, 255, 0.045);
          vertical-align: middle;
        }
        .pd-table tr:last-child td {
          border-bottom: none;
        }
        .pd-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 3px 10px;
          border-radius: 9999px;
          font-size: 0.73rem;
          font-weight: 500;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.04);
          color: #e4e4e7;
        }
        .pd-pill.active {
          border-color: rgba(255, 255, 255, 0.28);
          background: rgba(255, 255, 255, 0.09);
          color: #ffffff;
        }
        .pd-pill.danger {
          border-color: rgba(248, 113, 113, 0.28);
          background: rgba(248, 113, 113, 0.08);
          color: #fca5a5;
        }
        .pd-modal-bg {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.76);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        .pd-modal {
          width: 100%;
          max-width: 540px;
          max-height: 90vh;
          overflow-y: auto;
          background: #0d0d11;
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 20px;
          padding: 28px;
          color: #ededed;
        }
        .pd-input {
          width: 100%;
          height: 40px;
          background: #060608;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 10px;
          padding: 0 13px;
          color: #ffffff;
          font-size: 0.86rem;
          font-family: inherit;
          outline: none;
        }
        .pd-input:focus {
          border-color: rgba(255, 255, 255, 0.42);
        }
        .pd-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 960px) {
          .pc-header-inner {
            padding: 0 18px;
          }
          .pc-tabs,
          .pc-divider,
          .pc-pair-btn,
          .pc-cmd-btn {
            display: none;
          }
          .pc-mobile-subnav {
            display: flex;
          }
          .pc-main {
            padding: 22px 18px 64px;
          }
          .pd-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 560px) {
          .pd-stats-grid {
            grid-template-columns: 1fr;
          }
          .pd-panel {
            padding: 18px;
          }
        }
      `}</style>

      <div className="pc-dot-grid" aria-hidden="true" />

      {/* Unified Top Console Bar */}
      <header className="pc-header">
        <div className="pc-header-inner">
          <div className="pc-header-left">
            <Link href="/" className="pc-brand">
              <img src="/logo.png" alt="Palama" width={22} height={22} style={{ objectFit: "contain" }} />
              <span>PALAMA</span>
            </Link>

            <span className="pc-divider" />

            <nav className="pc-tabs" aria-label="Workspace">
              <Link href="/dashboard" className={`pc-tab ${active === "overview" ? "active" : ""}`}>
                Overview
              </Link>
              <Link href="/dashboard/devices" className={`pc-tab ${active === "devices" ? "active" : ""}`}>
                Devices
              </Link>
              <Link href="/pricing" className="pc-tab">
                Plans
              </Link>
              {isAdmin && (
                <Link href="/admin" className="pc-tab">
                  <ShieldCheck size={13} />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="pc-header-right">
            <button type="button" className="pc-cmd-btn" onClick={openCommandMenu} title="Open quick search">
              <Search size={13} />
              <span>Jump to</span>
              <span className="pc-kbd">Ctrl K</span>
            </button>

            <Link href="/auth/desktop" className="pc-pair-btn">
              <Laptop size={13} />
              <span>Pair Desktop</span>
            </Link>

            <button type="button" className="pc-account-btn" onClick={openSettings}>
              <span className="pc-avatar">{initial}</span>
              <span style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {displayName || "Account"}
              </span>
              <Settings size={13} style={{ color: "#8b8b93" }} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <nav className="pc-mobile-subnav" aria-label="Mobile Workspace">
        <Link href="/dashboard" className={`pc-tab ${active === "overview" ? "active" : ""}`}>
          Overview
        </Link>
        <Link href="/dashboard/devices" className={`pc-tab ${active === "devices" ? "active" : ""}`}>
          Devices
        </Link>
        <Link href="/pricing" className="pc-tab">
          Plans
        </Link>
        {isAdmin && (
          <Link href="/admin" className="pc-tab">
            Admin
          </Link>
        )}
      </nav>

      <main className="pc-main">{children}</main>

      {/* Account Settings Modal */}
      {showSettings && (
        <div className="pd-modal-bg" onClick={() => setShowSettings(false)}>
          <div className="pd-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 600, margin: 0, color: "#fff" }}>
                Account Settings
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9999,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "transparent",
                  color: "#a1a1aa",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveName} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 22 }}>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", color: "#a1a1aa", marginBottom: 6 }}>Email</label>
                <input className="pd-input" type="email" value={user?.email || ""} disabled />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", color: "#a1a1aa", marginBottom: 6 }}>Full name</label>
                <input
                  className="pd-input"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <button type="submit" className="pd-btn-primary" disabled={savingName}>
                  {savingName ? "Saving..." : "Save profile"}
                </button>
                <button type="button" className="pd-btn-ghost" onClick={handleCopyId}>
                  {copiedId ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedId ? "Copied ID" : `ID: ${user?.id?.slice(0, 8) || "-"}`}</span>
                </button>
              </div>
              {nameMsg && (
                <p style={{ margin: 0, fontSize: "0.82rem", color: nameMsg.type === "ok" ? "#e4e4e7" : "#fca5a5" }}>
                  {nameMsg.text}
                </p>
              )}
            </form>

            <div style={{ height: 1, background: "rgba(255,255,255,0.08)", margin: "18px 0" }} />

            <form onSubmit={handleSavePassword} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 22 }}>
              <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "#fff" }}>Change password</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <input
                  className="pd-input"
                  type="password"
                  placeholder="New password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <input
                  className="pd-input"
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <button type="submit" className="pd-btn-ghost" disabled={savingPass}>
                  {savingPass ? "Updating..." : "Update password"}
                </button>
              </div>
              {passMsg && (
                <p style={{ margin: 0, fontSize: "0.82rem", color: passMsg.type === "ok" ? "#e4e4e7" : "#fca5a5" }}>
                  {passMsg.text}
                </p>
              )}
            </form>

            <div style={{ height: 1, background: "rgba(255,255,255,0.08)", margin: "18px 0" }} />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <button type="button" className="pd-btn-ghost" onClick={fallbackExport} disabled={exporting}>
                <Download size={13} />
                <span>{exporting ? "Exporting..." : "Export account JSON"}</span>
              </button>
              <button type="button" className="pd-btn-danger" onClick={handleLogout}>
                <LogOut size={13} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
