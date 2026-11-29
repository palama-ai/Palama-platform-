"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  Download,
  KeyRound,
  Laptop,
  LogOut,
  Monitor,
  Power,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { DashboardShell } from "./_components/DashboardShell";

interface QuotaData {
  total_quota: number;
  used_tokens: number;
  remaining_tokens: number;
  used_percent: number | null;
  remaining_percent: number | null;
  is_exceeded: boolean;
  unknown?: boolean;
  week_start?: string;
  resets_at: string;
}

interface AnalyticsPayload {
  quota: QuotaData;
  totalCalls: number;
  dailyDistribution: Array<{ day: string; tokens: number; calls: number }>;
  hourlyDistribution: Array<{ hour: string; tokens: number; pct: number }>;
  modelBreakdown: Array<{ name: string; tokens: number; calls: number; pct: number }>;
}

interface DeviceItem {
  id: string;
  name: string;
  os: string;
  runtime: string;
  status: string;
  lastActive: string;
  isCurrent?: boolean;
}

interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  last_used_at: string | null;
  revoked: boolean;
  created_at: string;
}

const formatCompact = (num: number) => {
  if (!num) return "0";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
};

const formatDateShort = (iso: string | null | undefined) => {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "Recently";
  }
};

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  // Auth & Profile
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [waitlistState, setWaitlistState] = useState<any>(null);
  const [checkingWaitlist, setCheckingWaitlist] = useState(false);
  const [fullName, setFullName] = useState("");
  const [exportingData, setExportingData] = useState(false);

  // Real Telemetry State
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // Weekly Reset Live Countdown
  const [resetCountdown, setResetCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
  });

  // 1. Authenticate user + verify waitlist gate
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const {
          data: { user: currentUser },
          error,
        } = await supabase.auth.getUser();
        if (error || !currentUser) {
          if (!cancelled) router.push("/auth/login");
          return;
        }
        try {
          const wRes = await fetch("/api/waitlist/status", { cache: "no-store" });
          if (wRes.ok) {
            const wData = await wRes.json();
            if (cancelled) return;
            if (!wData.emailVerified) {
              router.replace(
                `/auth/verify?email=${encodeURIComponent(wData.email || currentUser.email || "")}`
              );
              return;
            }
            if (!wData.onboardingCompleted && !wData.isAdmin) {
              router.replace("/onboarding");
              return;
            }
            setWaitlistState(wData);
          }
        } catch {}

        if (!cancelled) {
          setUser(currentUser);
          setFullName(
            (currentUser.user_metadata?.full_name as string) ||
              currentUser.email?.split("@")[0] ||
              "Account"
          );
          setLoading(false);
        }
      } catch {
        if (!cancelled) router.push("/auth/login");
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [router, supabase]);

  // 2. Load real analytics + devices + active API keys when approved
  const loadDashboardTelemetry = useCallback(async () => {
    try {
      const [analyticsRes, devicesRes, keysRes] = await Promise.all([
        fetch("/api/usage/analytics", { cache: "no-store" }),
        fetch("/api/devices", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
      ]);
      if (analyticsRes.ok) {
        const aData = (await analyticsRes.json()) as AnalyticsPayload;
        if (aData?.quota) setAnalytics(aData);
      }
      if (devicesRes.ok) {
        const dData = await devicesRes.json();
        setDevices(Array.isArray(dData.devices) ? dData.devices : []);
      }
      if (keysRes.ok) {
        const kData = await keysRes.json();
        const rows: ApiKeyItem[] = Array.isArray(kData.keys) ? kData.keys : [];
        setApiKeys(rows.filter((k) => !k.revoked));
      }
    } catch {
      // No fake fallback values
    } finally {
      setTelemetryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && (waitlistState?.approved || waitlistState?.isAdmin)) {
      loadDashboardTelemetry();
    }
  }, [user, waitlistState?.approved, waitlistState?.isAdmin, loadDashboardTelemetry]);

  // 2b. Poll waitlist status if currently on waitlist
  useEffect(() => {
    if (!waitlistState || waitlistState.approved || waitlistState.isAdmin) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/waitlist/status", { cache: "no-store" });
        if (!res.ok) return;
        const st = await res.json();
        if (cancelled) return;
        if (st.approved || st.isAdmin) {
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification("Welcome to Palama Co-Worker", {
                body: "Your waitlist spot has been approved! Your account is now unlocked.",
              });
            } catch {}
          }
          setWaitlistState(st);
        } else {
          setWaitlistState(st);
        }
      } catch {}
    };
    const interval = setInterval(poll, 20_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [waitlistState]);

  // 3. Weekly Reset Countdown (Resets every Monday 00:00 UTC)
  useEffect(() => {
    function tick() {
      const now = new Date();
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const sinceMonday = (d.getUTCDay() + 6) % 7;
      d.setUTCDate(d.getUTCDate() - sinceMonday);
      const nextReset = new Date(d.getTime() + 7 * 24 * 3600 * 1000);
      const msLeft = Math.max(0, nextReset.getTime() - now.getTime());

      const days = Math.floor(msLeft / (1000 * 60 * 60 * 24));
      const hours = Math.floor((msLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));

      setResetCountdown({ days, hours, minutes });
    }
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleDeviceConnection = async (device: DeviceItem) => {
    const action = device.status === "Disconnected" ? "reconnect" : "disconnect";
    setBusyId(device.id);
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          deviceId: device.id,
          deviceName: device.name,
        }),
      });
      if (res.ok) await loadDashboardTelemetry();
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!confirm("Revoke this key? Any desktop session using it will be signed out.")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) await loadDashboardTelemetry();
    } finally {
      setBusyId(null);
    }
  };

  // Sign out (used in waitlist gate header)
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    router.push("/");
    router.refresh();
  };

  // Export Data
  const handleExportData = async () => {
    setExportingData(true);
    try {
      const res = await fetch("/api/account/export");
      const data = res.ok ? await res.json() : { profile: user, devices, apiKeys, analytics };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `palama-data-${user?.id?.slice(0, 8) || "export"}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Export failed.");
    } finally {
      setExportingData(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#000000",
        }}
      >
        <RefreshCw size={26} className="animate-spin" style={{ color: "#71717a" }} />
      </div>
    );
  }

  // Tamper-proof Waitlist Gate (also enforced server-side on every API route)
  if (!waitlistState || (!waitlistState.approved && !waitlistState.isAdmin)) {
    const isRejected = waitlistState?.status === "rejected";
    const profile = waitlistState?.profile;
    return (
      <div
        style={{
          minHeight: "100vh",
          width: "100%",
          background: "radial-gradient(ellipse 70% 50% at 20% 0%, rgba(255,255,255,0.045) 0%, #000000 65%)",
          color: "#ffffff",
          display: "flex",
          flexDirection: "column",
          fontFamily: "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <style>{`
          .pw-gate-grid {
            display: grid;
            grid-template-columns: 1.15fr 0.85fr;
            gap: 64px;
            align-items: center;
            width: 100%;
            max-width: 1040px;
            margin: auto;
            padding: 48px 32px 72px;
          }
          @media (max-width: 860px) {
            .pw-gate-grid {
              grid-template-columns: 1fr;
              gap: 36px;
              padding: 36px 20px 56px;
            }
          }
          .pw-pulse {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #fff;
            display: inline-block;
            box-shadow: 0 0 0 0 rgba(255,255,255,0.5);
            animation: pw-pulse-ring 2.2s infinite;
          }
          @keyframes pw-pulse-ring {
            0% { box-shadow: 0 0 0 0 rgba(255,255,255,0.45); opacity: 1; }
            70% { box-shadow: 0 0 0 7px rgba(255,255,255,0); opacity: 0.65; }
            100% { box-shadow: 0 0 0 0 rgba(255,255,255,0); opacity: 1; }
          }
        `}</style>

        {/* Minimal Palama Top Bar */}
        <header
          style={{
            height: 68,
            padding: "0 28px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              color: "#fff",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "0.95rem",
              letterSpacing: "0.04em",
            }}
          >
            <img src="/logo.png" alt="Palama" width={22} height={22} style={{ objectFit: "contain" }} />
            <span>PALAMA</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.14)",
              color: "#d4d4d8",
              borderRadius: 9999,
              padding: "7px 14px",
              fontSize: "0.82rem",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <LogOut size={13} />
            <span>Sign out</span>
          </button>
        </header>

        {/* Editorial Sanctuary Stage */}
        <main className="pw-gate-grid">
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 9,
                fontSize: "0.72rem",
                fontWeight: 600,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                color: "#71717a",
                marginBottom: 18,
              }}
            >
              {!isRejected && <span className="pw-pulse" />}
              <span>{isRejected ? "Early Access Update" : "Early Access Queue"}</span>
            </div>

            <h1
              style={{
                fontSize: "clamp(2.3rem, 4.6vw, 3.6rem)",
                fontWeight: 600,
                lineHeight: 1.04,
                letterSpacing: "-0.045em",
                color: "#ffffff",
                margin: "0 0 18px",
              }}
            >
              {isRejected ? (
                <>Not selected<br />for this wave.</>
              ) : (
                <>You&apos;re in the<br />waitlist.</>
              )}
            </h1>

            <p
              style={{
                fontSize: "1rem",
                lineHeight: 1.65,
                color: "#a1a1aa",
                maxWidth: 460,
                margin: "0 0 32px",
              }}
            >
              {isRejected
                ? "Your application is currently closed for this cohort. Thank you for your interest in Palama Co-Worker."
                : "We admit seats in deliberate waves to preserve execution speed and reliability. Keep Palama Desktop installed, and your computer will notify you the moment access unlocks."}
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <button
                type="button"
                disabled={checkingWaitlist}
                onClick={async () => {
                  setCheckingWaitlist(true);
                  try {
                    const r = await fetch("/api/waitlist/status", { cache: "no-store" });
                    if (r.ok) setWaitlistState(await r.json());
                  } finally {
                    setCheckingWaitlist(false);
                  }
                }}
                style={{
                  padding: "12px 24px",
                  borderRadius: 9999,
                  border: "none",
                  background: "#ffffff",
                  color: "#09090b",
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <RefreshCw size={14} className={checkingWaitlist ? "animate-spin" : ""} />
                <span>{checkingWaitlist ? "Checking..." : "Refresh status"}</span>
              </button>

              <Link
                href="/download"
                style={{
                  padding: "12px 22px",
                  borderRadius: 9999,
                  border: "1px solid rgba(255,255,255,0.16)",
                  background: "transparent",
                  color: "#ffffff",
                  fontWeight: 500,
                  fontSize: "0.9rem",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Download size={14} />
                <span>Download desktop app</span>
              </Link>
            </div>
          </div>

          {/* Right Architectural Dossier */}
          <div
            style={{
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 18,
              padding: "28px 26px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: 18,
                borderBottom: "1px solid rgba(255,255,255,0.08)",
                marginBottom: 18,
              }}
            >
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#71717a",
                }}
              >
                Applicant Dossier
              </span>
              <span
                style={{
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  color: isRejected ? "#a1a1aa" : "#ffffff",
                  padding: "4px 10px",
                  borderRadius: 9999,
                  border: "1px solid rgba(255,255,255,0.16)",
                  background: "rgba(255,255,255,0.04)",
                }}
              >
                {isRejected ? "Closed" : "Reserved"}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              {[
                { label: "Account", value: user?.email || "-" },
                ...(profile?.full_name ? [{ label: "Name", value: profile.full_name }] : []),
                ...(profile?.role
                  ? [
                      {
                        label: "Discipline",
                        value:
                          profile.role === "other" && profile.role_other
                            ? profile.role_other
                            : profile.role,
                      },
                    ]
                  : []),
                ...(profile?.usage_type
                  ? [
                      {
                        label: "Workspace",
                        value:
                          profile.usage_type === "team"
                            ? `Team (${profile.team_size || "2+"} seats)`
                            : "Individual",
                      },
                    ]
                  : []),
                {
                  label: "Access State",
                  value: isRejected ? "Not Approved" : "In Review",
                },
              ].map((item, idx, arr) => (
                <div
                  key={item.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "13px 0",
                    borderBottom: idx < arr.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none",
                    fontSize: "0.86rem",
                  }}
                >
                  <span style={{ color: "#71717a" }}>{item.label}</span>
                  <span
                    style={{
                      color: "#f4f4f5",
                      fontWeight: 500,
                      textTransform: item.label === "Discipline" ? "capitalize" : "none",
                      textAlign: "right",
                      wordBreak: "break-all",
                    }}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const quota = analytics?.quota;
  const usedTokens = quota?.used_tokens ?? 0;
  const totalQuota = quota?.total_quota ?? 0;
  const remainingTokens = quota?.remaining_tokens ?? 0;
  const usedPct = quota?.used_percent ?? null;
  const remainingPct = quota?.remaining_percent ?? null;
  const isCriticalQuota = remainingPct !== null && remainingPct <= 10;

  const dailyRows = analytics?.dailyDistribution || [
    { day: "Mon", tokens: 0, calls: 0 },
    { day: "Tue", tokens: 0, calls: 0 },
    { day: "Wed", tokens: 0, calls: 0 },
    { day: "Thu", tokens: 0, calls: 0 },
    { day: "Fri", tokens: 0, calls: 0 },
    { day: "Sat", tokens: 0, calls: 0 },
    { day: "Sun", tokens: 0, calls: 0 },
  ];
  const maxDailyTokens = Math.max(...dailyRows.map((d) => d.tokens), 1);
  const desktopKeys = apiKeys.filter((k) => /desktop/i.test(k.name));
  const latestKey = desktopKeys[0] || apiKeys[0] || null;

  return (
    <DashboardShell
      active="overview"
      user={user}
      displayName={fullName}
      onDisplayNameChange={setFullName}
      isAdmin={!!waitlistState?.isAdmin}
      onExportData={handleExportData}
      exporting={exportingData}
    >
      <style>{`
        .po-bento {
          display: grid;
          grid-template-columns: 1.55fr 1fr;
          gap: 18px;
          align-items: stretch;
        }
        .po-hero-surface {
          background:
            radial-gradient(ellipse 80% 55% at 0% 0%, rgba(255,255,255,0.045) 0%, transparent 65%),
            rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.11);
          border-radius: 20px;
          padding: 28px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 24px;
        }
        .po-side-surface {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 20px;
          padding: 28px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 22px;
        }
        .po-big-figure {
          font-size: clamp(2.3rem, 4.2vw, 3.15rem);
          font-weight: 600;
          letter-spacing: -0.048em;
          line-height: 1.0;
          color: #ffffff;
          font-variant-numeric: tabular-nums;
        }
        .po-submetrics {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          padding: 16px 0;
        }
        .po-submetric {
          padding-right: 16px;
        }
        .po-submetric + .po-submetric {
          border-left: 1px solid rgba(255, 255, 255, 0.08);
          padding-left: 18px;
        }
        .po-bars-stage {
          position: relative;
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 12px;
          align-items: end;
          height: 150px;
          padding-top: 24px;
        }
        .po-gridline {
          position: absolute;
          left: 0;
          right: 0;
          border-top: 1px dashed rgba(255, 255, 255, 0.06);
          pointer-events: none;
        }
        .po-bar-col {
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          align-items: center;
          gap: 10px;
          position: relative;
          z-index: 2;
        }
        .po-bar-track {
          width: 100%;
          max-width: 34px;
          height: 106px;
          background: rgba(255, 255, 255, 0.035);
          border-radius: 7px;
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        @media (max-width: 980px) {
          .po-bento {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 600px) {
          .po-hero-surface,
          .po-side-surface {
            padding: 20px;
          }
          .po-submetrics {
            grid-template-columns: 1fr;
            gap: 12px;
          }
          .po-submetric + .po-submetric {
            border-left: none;
            border-top: 1px solid rgba(255, 255, 255, 0.06);
            padding-left: 0;
            padding-top: 12px;
          }
        }
      `}</style>

      {/* Editorial Workspace Header */}
      <div className="pd-page-head">
        <div>
          <div className="pd-eyebrow">Workspace Console · {user?.email}</div>
          <h1 className="pd-h1">Welcome back, {fullName || "Account"}</h1>
          <p className="pd-sub">
            Live weekly compute pool, authorized desktop keys, and verified usage telemetry.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/download" className="pd-btn-ghost">
            <Download size={14} />
            <span>Download App</span>
          </Link>
          <Link href="/auth/desktop" className="pd-btn-primary">
            <Laptop size={14} />
            <span>Connect Desktop</span>
          </Link>
        </div>
      </div>

      {/* Main Architectural Bento Stage */}
      <div className="po-bento">
        {/* Left: Compute Pool & 7-Day Telemetry */}
        <section className="po-hero-surface">
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
              <span style={{ fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: "#71717a" }}>
                Weekly Compute Pool
              </span>
              <span className={quota?.is_exceeded ? "pd-pill danger" : "pd-pill active"}>
                {quota?.is_exceeded
                  ? "Quota Exceeded"
                  : quota?.unknown
                    ? "Unavailable"
                    : `Resets in ${resetCountdown.days}d ${resetCountdown.hours}h ${resetCountdown.minutes}m`}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
              <span className="po-big-figure">
                {!analytics ? "..." : quota?.unknown ? "N/A" : formatCompact(remainingTokens)}
              </span>
              <span style={{ fontSize: "0.92rem", color: "#8b8b93" }}>
                {!analytics
                  ? "loading compute balance"
                  : quota?.unknown
                    ? "quota unavailable"
                    : `tokens remaining of ${formatCompact(totalQuota)} (${remainingPct ?? 100}%)`}
              </span>
            </div>

            {/* Clean Utilization Bar */}
            <div
              style={{
                height: 6,
                borderRadius: 9999,
                background: "rgba(255, 255, 255, 0.08)",
                overflow: "hidden",
                marginBottom: 22,
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.min(100, Math.max(0, usedPct ?? 0))}%`,
                  borderRadius: 9999,
                  background: isCriticalQuota || quota?.is_exceeded ? "#fca5a5" : "#ffffff",
                  transition: "width 0.35s ease",
                }}
              />
            </div>

            {/* 3 Architectural Inline Metrics */}
            <div className="po-submetrics">
              <div className="po-submetric">
                <div style={{ fontSize: "0.74rem", color: "#71717a", marginBottom: 4 }}>Used this week</div>
                <div style={{ fontSize: "1.22rem", fontWeight: 600, color: "#ffffff", letterSpacing: "-0.03em" }}>
                  {analytics ? formatCompact(usedTokens) : "..."}
                </div>
              </div>
              <div className="po-submetric">
                <div style={{ fontSize: "0.74rem", color: "#71717a", marginBottom: 4 }}>Weekly requests</div>
                <div style={{ fontSize: "1.22rem", fontWeight: 600, color: "#ffffff", letterSpacing: "-0.03em" }}>
                  {analytics ? analytics.totalCalls.toLocaleString() : "..."}
                </div>
              </div>
              <div className="po-submetric">
                <div style={{ fontSize: "0.74rem", color: "#71717a", marginBottom: 4 }}>Active keys</div>
                <div style={{ fontSize: "1.22rem", fontWeight: 600, color: "#ffffff", letterSpacing: "-0.03em" }}>
                  {telemetryLoading ? "..." : apiKeys.length}
                </div>
              </div>
            </div>
          </div>

          {/* 7-Day Telemetry Stage */}
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6, gap: 10, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: "0.94rem", fontWeight: 600, color: "#ffffff" }}>Daily Activity (UTC)</div>
                <div style={{ fontSize: "0.78rem", color: "#71717a" }}>
                  {analytics && analytics.totalCalls === 0
                    ? "Run tasks from Palama Desktop to populate daily request bars."
                    : "Monday through Sunday verified token stream"}
                </div>
              </div>
              <Link href="/dashboard/tokens" className="pd-btn-ghost" style={{ height: 32, padding: "0 12px", fontSize: "0.76rem" }}>
                <span>Full Analytics</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            <div className="po-bars-stage">
              <div className="po-gridline" style={{ top: 28 }} />
              <div className="po-gridline" style={{ top: 76 }} />
              {dailyRows.map((d) => {
                const barH = d.tokens > 0 ? Math.max(10, Math.round((d.tokens / maxDailyTokens) * 100)) : 4;
                const isPeak = d.tokens === maxDailyTokens && d.tokens > 0;
                const isHover = hoveredDay === d.day;
                return (
                  <div
                    key={d.day}
                    className="po-bar-col"
                    onMouseEnter={() => setHoveredDay(d.day)}
                    onMouseLeave={() => setHoveredDay(null)}
                  >
                    {isHover && (
                      <div
                        style={{
                          position: "absolute",
                          top: -4,
                          background: "#ffffff",
                          color: "#09090b",
                          padding: "3px 8px",
                          borderRadius: 6,
                          fontSize: "0.71rem",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          pointerEvents: "none",
                          zIndex: 6,
                        }}
                      >
                        {formatCompact(d.tokens)} · {d.calls} req
                      </div>
                    )}
                    <div className="po-bar-track">
                      <div
                        style={{
                          width: "100%",
                          height: `${barH}%`,
                          borderRadius: 5,
                          background:
                            d.tokens === 0
                              ? "rgba(255,255,255,0.08)"
                              : isPeak || isHover
                                ? "#ffffff"
                                : "rgba(255,255,255,0.42)",
                          transition: "height 0.35s ease, background 0.18s ease",
                        }}
                      />
                    </div>
                    <span style={{ fontSize: "0.74rem", color: isHover ? "#ffffff" : "#71717a", fontWeight: 500 }}>
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Desktop Companion & Active Model Mix */}
        <section className="po-side-surface">
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <span style={{ fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: "#71717a" }}>
                Desktop Companion
              </span>
              <span className={latestKey || devices.length > 0 ? "pd-pill active" : "pd-pill"}>
                {telemetryLoading
                  ? "Checking"
                  : latestKey || devices.length > 0
                    ? "Authorized"
                    : "Not Paired"}
              </span>
            </div>

            <div
              style={{
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 14,
                padding: "16px 18px",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 10 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.07)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                  }}
                >
                  <Monitor size={15} />
                </div>
                <div>
                  <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "#ffffff" }}>
                    Palama Desktop App
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
                    {telemetryLoading
                      ? "Loading authorization status..."
                      : latestKey
                        ? `Key ${latestKey.prefix}... · Last used ${formatDateShort(latestKey.last_used_at)}`
                        : "Connect via /auth/desktop to issue an access token"}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                <Link href="/auth/desktop" className="pd-btn-primary" style={{ height: 34, padding: "0 14px", fontSize: "0.78rem", flex: 1 }}>
                  <span>{latestKey ? "Pair Another App" : "Pair Desktop"}</span>
                </Link>
                <Link href="/dashboard/devices" className="pd-btn-ghost" style={{ height: 34, padding: "0 13px", fontSize: "0.78rem" }}>
                  <span>Manage</span>
                </Link>
              </div>
            </div>
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <span style={{ fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: "#71717a" }}>
                Models This Week
              </span>
              <span style={{ fontSize: "0.76rem", color: "#71717a" }}>
                {analytics ? `${analytics.modelBreakdown.length} used` : ""}
              </span>
            </div>

            {!analytics || analytics.modelBreakdown.length === 0 ? (
              <div style={{ fontSize: "0.82rem", color: "#71717a", lineHeight: 1.55 }}>
                No model requests recorded since Monday 00:00 UTC. Token usage by model appears automatically after your first agent task.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {analytics.modelBreakdown.slice(0, 4).map((m) => (
                  <div key={m.name} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.81rem" }}>
                      <span style={{ color: "#e4e4e7", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "65%" }}>
                        {m.name}
                      </span>
                      <span style={{ color: "#a1a1aa", fontVariantNumeric: "tabular-nums" }}>
                        {formatCompact(m.tokens)} ({m.pct}%)
                      </span>
                    </div>
                    <div style={{ height: 5, borderRadius: 9999, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${m.pct}%`, borderRadius: 9999, background: "#ffffff" }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Authorized Desktop Keys & Registered Nodes */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Authorized Desktop Keys &amp; Nodes</h2>
            <p className="pd-panel-desc">
              Real Supabase-backed access keys issued for Palama Desktop and registered machines.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="pd-btn-ghost"
              style={{ height: 34, padding: "0 13px", fontSize: "0.78rem" }}
              onClick={handleExportData}
              disabled={exportingData}
            >
              <Download size={13} />
              <span>{exportingData ? "Exporting..." : "Export JSON"}</span>
            </button>
            <Link href="/dashboard/devices" className="pd-btn-ghost" style={{ height: 34, padding: "0 13px", fontSize: "0.78rem" }}>
              <span>All Keys &amp; Security</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead>
              <tr>
                <th>Credential / Node</th>
                <th>Identifier</th>
                <th>Last Activity</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {telemetryLoading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#71717a", padding: 28 }}>
                    Loading authorized keys and nodes...
                  </td>
                </tr>
              ) : apiKeys.length === 0 && devices.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#71717a", padding: 30 }}>
                    No desktop access keys or paired nodes yet. Click{" "}
                    <Link href="/auth/desktop" style={{ color: "#ffffff", textDecoration: "underline" }}>
                      Connect Desktop
                    </Link>{" "}
                    to authorize your Palama Desktop app.
                  </td>
                </tr>
              ) : (
                <>
                  {apiKeys.map((k) => (
                    <tr key={k.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              background: "rgba(255,255,255,0.06)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#ffffff",
                            }}
                          >
                            <KeyRound size={14} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: "#ffffff" }}>{k.name}</div>
                            <div style={{ fontSize: "0.73rem", color: "#71717a" }}>
                              Created {formatDateShort(k.created_at)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontFamily: "var(--font-geist-mono), monospace", color: "#a1a1aa" }}>
                        {k.prefix}...
                      </td>
                      <td style={{ color: "#a1a1aa" }}>{formatDateShort(k.last_used_at)}</td>
                      <td>
                        <span className="pd-pill active">Active Key</span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="pd-btn-danger"
                          style={{ height: 30, padding: "0 12px", fontSize: "0.75rem" }}
                          disabled={busyId === k.id}
                          onClick={() => handleRevokeKey(k.id)}
                        >
                          {busyId === k.id ? "Revoking..." : "Revoke"}
                        </button>
                      </td>
                    </tr>
                  ))}

                  {devices.map((dev) => {
                    const isDisconnected = dev.status === "Disconnected";
                    const isOnline = dev.status === "Active" || dev.status === "Connected";
                    return (
                      <tr key={dev.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: 8,
                                background: "rgba(255,255,255,0.06)",
                                border: "1px solid rgba(255,255,255,0.1)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#ffffff",
                              }}
                            >
                              <Monitor size={14} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, color: "#ffffff" }}>{dev.name}</div>
                              <div style={{ fontSize: "0.73rem", color: "#71717a" }}>
                                {dev.os} · {dev.runtime}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontFamily: "var(--font-geist-mono), monospace", color: "#a1a1aa" }}>
                          {dev.id.slice(0, 12)}
                        </td>
                        <td style={{ color: "#a1a1aa" }}>{dev.lastActive}</td>
                        <td>
                          <span className={isOnline ? "pd-pill active" : isDisconnected ? "pd-pill danger" : "pd-pill"}>
                            {dev.status}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className={isDisconnected ? "pd-btn-ghost" : "pd-btn-danger"}
                            style={{ height: 30, padding: "0 12px", fontSize: "0.75rem" }}
                            disabled={busyId === dev.id}
                            onClick={() => handleToggleDeviceConnection(dev)}
                          >
                            {isDisconnected ? <RotateCcw size={12} /> : <Power size={12} />}
                            <span>{isDisconnected ? "Reconnect" : "Disconnect"}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardShell>
  );
}
