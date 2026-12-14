"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Gauge,
  Laptop,
  LogOut,
  Monitor,
  Power,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { DashboardShell } from "./_components/DashboardShell";

interface UsageLimitPayload {
  used_percent: number | null;
  remaining_percent: number | null;
  is_exceeded: boolean;
  unknown?: boolean;
  resets_at: string;
}

interface AnalyticsPayload {
  limit: UsageLimitPayload;
  totalCalls: number;
  dailyDistribution: Array<{ day: string; calls: number }>;
  hourlyDistribution: Array<{ hour: string; calls: number }>;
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

interface ReleaseInfo {
  version: string;
  download_url?: string;
}

interface BillingPayload {
  plan: {
    key: string;
    name: string;
    is_paid: boolean;
    active: boolean;
    status: string;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
  };
}

function buildSmoothAreaPaths(
  points: Array<{ x: number; y: number }>,
  height: number
) {
  if (points.length === 0) return { linePath: "", areaPath: "" };
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x} ${p.y}`,
      areaPath: `M ${p.x} ${height} L ${p.x} ${p.y} L ${p.x} ${height} Z`,
    };
  }
  let line = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    line += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x} ${height} L ${first.x} ${height} Z`;
  return { linePath: line, areaPath: area };
}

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

  // Real Telemetry & Devices State
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [releaseInfo, setReleaseInfo] = useState<ReleaseInfo | null>(null);
  const [billing, setBilling] = useState<BillingPayload | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Interactive UI State
  const [chartWindow, setChartWindow] = useState<"7d" | "24h">("7d");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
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

  // 2. Load real telemetry + devices + desktop release
  const loadDashboardTelemetry = useCallback(async () => {
    try {
      const [analyticsRes, devicesRes, releaseRes, billingRes] = await Promise.all([
        fetch("/api/usage/analytics", { cache: "no-store" }),
        fetch("/api/devices", { cache: "no-store" }),
        fetch("/api/releases/latest", { cache: "no-store" }),
        fetch("/api/billing/status", { cache: "no-store" }),
      ]);

      if (analyticsRes.ok) {
        const aData = await analyticsRes.json();
        const q = aData?.quota || {};
        setAnalytics({
          limit: {
            used_percent: typeof q.used_percent === "number" ? q.used_percent : null,
            remaining_percent: typeof q.remaining_percent === "number" ? q.remaining_percent : null,
            is_exceeded: !!q.is_exceeded,
            unknown: !!q.unknown,
            resets_at: q.resets_at || new Date().toISOString(),
          },
          totalCalls: Number(aData.totalCalls || 0),
          dailyDistribution: Array.isArray(aData.dailyDistribution)
            ? aData.dailyDistribution.map((d: any) => ({
                day: String(d.day),
                calls: Number(d.calls || 0),
              }))
            : [],
          hourlyDistribution: Array.isArray(aData.hourlyDistribution)
            ? aData.hourlyDistribution.map((h: any) => ({
                hour: String(h.hour),
                calls: Number(h.calls || 0),
              }))
            : [],
        });
      }

      if (devicesRes.ok) {
        const dData = await devicesRes.json();
        setDevices(Array.isArray(dData.devices) ? dData.devices : []);
      }

      if (releaseRes.ok) {
        const rData = await releaseRes.json();
        if (rData?.version) {
          setReleaseInfo({
            version: String(rData.version),
            download_url: rData.download_url || "",
          });
        }
      }

      if (billingRes.ok) {
        const bData = await billingRes.json();
        if (bData?.plan?.name) {
          setBilling({
            plan: {
              key: String(bData.plan.key || "access"),
              name: String(bData.plan.name),
              is_paid: !!bData.plan.is_paid,
              active: !!bData.plan.active,
              status: String(bData.plan.status || "none"),
              current_period_end: bData.plan.current_period_end || null,
              cancel_at_period_end: !!bData.plan.cancel_at_period_end,
            },
          });
        }
      }
    } catch {
      // No synthetic fallbacks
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

  // 3. Weekly Reset Countdown (Every Monday 00:00 UTC)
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
      const data = res.ok ? await res.json() : { profile: user, devices };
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
          background: "#050507",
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

  // Usage Limit Calculations (Strict Percentage Only - Zero Token Mention)
  const limit = analytics?.limit;
  const usedPct = limit && limit.used_percent !== null ? limit.used_percent : null;
  const remainingPct = limit && limit.remaining_percent !== null ? limit.remaining_percent : null;
  const isExceeded = !!limit?.is_exceeded || (usedPct !== null && usedPct >= 100);
  const isWarning = !isExceeded && usedPct !== null && usedPct >= 80;
  const barFillPct = usedPct !== null ? Math.min(100, Math.max(0, usedPct)) : 0;

  let resetDateLabel = "Monday 00:00 UTC";
  try {
    if (limit?.resets_at) {
      resetDateLabel = new Date(limit.resets_at).toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
    }
  } catch {}

  const dailyRows =
    analytics?.dailyDistribution && analytics.dailyDistribution.length > 0
      ? analytics.dailyDistribution
      : [
          { day: "Mon", calls: 0 },
          { day: "Tue", calls: 0 },
          { day: "Wed", calls: 0 },
          { day: "Thu", calls: 0 },
          { day: "Fri", calls: 0 },
          { day: "Sat", calls: 0 },
          { day: "Sun", calls: 0 },
        ];

  const hourlyRows =
    analytics?.hourlyDistribution && analytics.hourlyDistribution.length > 0
      ? analytics.hourlyDistribution
      : Array.from({ length: 24 }, (_, i) => ({
          hour: `${String(i).padStart(2, "0")}:00`,
          calls: 0,
        }));

  const chartSeries =
    chartWindow === "7d"
      ? dailyRows.map((d) => ({ label: d.day, calls: d.calls }))
      : hourlyRows.map((h) => ({ label: h.hour, calls: h.calls }));

  const chartTotal = chartSeries.reduce((sum, item) => sum + item.calls, 0);
  const maxSeriesVal = Math.max(...chartSeries.map((p) => p.calls), 1);

  const svgWidth = 640;
  const svgHeight = 148;
  const padX = 14;
  const padY = 16;
  const usableW = svgWidth - padX * 2;
  const usableH = svgHeight - padY * 2;

  const svgPoints = chartSeries.map((pt, idx) => {
    const x =
      chartSeries.length > 1
        ? padX + (idx / (chartSeries.length - 1)) * usableW
        : svgWidth / 2;
    const ratio = chartTotal > 0 ? pt.calls / maxSeriesVal : 0;
    const y = padY + usableH * (1 - ratio);
    return { x, y, ...pt };
  });

  const { linePath, areaPath } = buildSmoothAreaPaths(svgPoints, svgHeight);
  const hoveredPoint =
    hoveredIdx !== null && svgPoints[hoveredIdx] ? svgPoints[hoveredIdx] : null;

  const hasDevices = devices.length > 0;
  const peakEntry = chartSeries.reduce(
    (best, cur) => (cur.calls > best.calls ? cur : best),
    chartSeries[0] || { label: "-", calls: 0 }
  );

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
        .pb-flight-rail {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .pb-step-card {
          background: #0a0a0d;
          border: 1px solid rgba(255, 255, 255, 0.085);
          border-radius: 14px;
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          text-decoration: none;
          transition: border-color 0.16s ease, background 0.16s ease;
        }
        .pb-step-card:hover {
          border-color: rgba(255, 255, 255, 0.2);
          background: #0e0e12;
        }
        .pb-bento-main {
          display: grid;
          grid-template-columns: 1.6fr 1fr;
          gap: 16px;
          align-items: stretch;
        }
        .pb-limit-card {
          background: #060608;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .pb-limit-track {
          height: 8px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
        }
        .pb-chart-box {
          position: relative;
          height: 184px;
          width: 100%;
          border-radius: 14px;
          background: #060608;
          border: 1px solid rgba(255, 255, 255, 0.06);
          padding: 12px 12px 26px;
          overflow: hidden;
        }
        .pb-seg-switch {
          display: inline-flex;
          padding: 3px;
          border-radius: 9999px;
          background: #060608;
          border: 1px solid rgba(255, 255, 255, 0.09);
        }
        .pb-seg-btn {
          border: none;
          background: transparent;
          color: #71717a;
          font-size: 0.75rem;
          font-weight: 500;
          padding: 4px 11px;
          border-radius: 9999px;
          cursor: pointer;
          font-family: inherit;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .pb-seg-btn.active {
          background: #ffffff;
          color: #09090b;
          font-weight: 600;
        }
        .pb-metric-list {
          display: flex;
          flex-direction: column;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          background: #060608;
          overflow: hidden;
        }
        .pb-metric-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 13px 16px;
          font-size: 0.83rem;
        }
        .pb-metric-row + .pb-metric-row {
          border-top: 1px solid rgba(255, 255, 255, 0.06);
        }
        @media (max-width: 1020px) {
          .pb-bento-main {
            grid-template-columns: 1fr;
          }
          .pb-flight-rail {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Top Editorial Workspace Header */}
      <div className="pd-page-head">
        <div>
          <div className="pd-eyebrow">
            <span className="pd-live-dot" />
            <span>Workspace Operational · {user?.email}</span>
          </div>
          <h1 className="pd-h1">Welcome back, {fullName || "Account"}</h1>
          <p className="pd-sub">
            Monitor your weekly usage limit, desktop app activity, and connected devices.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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

      {/* 3-Card Flight-Deck Readiness Strip */}
      <div className="pb-flight-rail">
        <div className="pb-step-card">
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <CheckCircle2 size={16} style={{ color: "#22c55e", flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#ffffff" }}>
                Account Access
              </div>
              <div style={{ fontSize: "0.74rem", color: "#71717a" }}>
                {waitlistState?.isAdmin ? "Admin workspace unlocked" : "Early access approved"}
              </div>
            </div>
          </div>
          <span className="pd-pill active">Unlocked</span>
        </div>

        <div className="pb-step-card">
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <Gauge size={16} style={{ color: isExceeded ? "#fca5a5" : isWarning ? "#fbbf24" : "#ffffff", flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#ffffff" }}>
                Weekly Allowance
              </div>
              <div style={{ fontSize: "0.74rem", color: "#71717a" }}>
                {billing ? `${billing.plan.name} · ` : ""}
                {!analytics
                  ? "Checking usage limit..."
                  : remainingPct !== null
                    ? `${remainingPct}% available until Monday UTC`
                    : "Usage limit syncing"}
              </div>
            </div>
          </div>
          <span className={isExceeded ? "pd-pill danger" : "pd-pill active"}>
            {remainingPct !== null ? `${Math.round(remainingPct)}% Left` : "Active"}
          </span>
        </div>

        <Link href="/auth/desktop" className="pb-step-card">
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: hasDevices ? "#22c55e" : "#f59e0b",
                boxShadow: hasDevices ? "0 0 8px rgba(34,197,94,0.6)" : "0 0 8px rgba(245,158,11,0.55)",
                flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#ffffff" }}>
                Desktop Companion
              </div>
              <div style={{ fontSize: "0.74rem", color: "#71717a" }}>
                {telemetryLoading
                  ? "Checking machines..."
                  : hasDevices
                    ? `${devices.length} online node`
                    : "Sign in via Palama Desktop"}
              </div>
            </div>
          </div>
          <ArrowUpRight size={14} style={{ color: "#a1a1aa" }} />
        </Link>
      </div>

      {/* Main Bento Row: Usage Limit & Activity Curve (Left) | Workspace Summary & Release (Right) */}
      <div className="pb-bento-main">
        {/* Left: Weekly Usage Limit + Activity Curve */}
        <section className="pd-panel" style={{ justifyContent: "space-between" }}>
          <div className="pb-limit-card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Gauge size={15} style={{ color: "#a1a1aa" }} />
                <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#ffffff" }}>
                  Weekly Usage Limit
                </span>
                {billing && (
                  <span
                    style={{
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: billing.plan.active ? "#86efac" : "#a1a1aa",
                      border: `1px solid ${billing.plan.active ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.16)"}`,
                      borderRadius: 999,
                      padding: "3px 9px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {billing.plan.name}
                  </span>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className={isExceeded ? "pd-pill danger" : "pd-pill active"}>
                  {isExceeded
                    ? "Limit Reached"
                    : `Resets in ${resetCountdown.days}d ${resetCountdown.hours}h ${resetCountdown.minutes}m`}
                </span>
                {billing?.plan.active && !billing.plan.cancel_at_period_end && (
                  <Link href="/pricing?cancel=1" style={{fontSize:"0.8rem",textDecoration:"underline"}}>Cancel subscription</Link>
                )}
                <Link
                  href="/pricing"
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    color: "#000",
                    background: "#fff",
                    borderRadius: 999,
                    padding: "6px 14px",
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  {billing?.plan.active ? "Manage plan" : "Upgrade"}
                </Link>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span
                  style={{
                    fontSize: "2.25rem",
                    fontWeight: 600,
                    letterSpacing: "-0.045em",
                    color: "#ffffff",
                    lineHeight: 1,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {!analytics ? "..." : remainingPct !== null ? `${remainingPct}%` : "N/A"}
                </span>
                <span style={{ fontSize: "0.84rem", color: "#8b8b93" }}>
                  remaining this week
                </span>
              </div>

              <span style={{ fontSize: "0.8rem", color: "#a1a1aa", fontVariantNumeric: "tabular-nums" }}>
                {analytics ? `${usedPct ?? 0}% used this week` : "..."}
              </span>
            </div>

            <div className="pb-limit-track" title={usedPct !== null ? `${usedPct}% used` : undefined}>
              <div
                style={{
                  height: "100%",
                  width: `${barFillPct}%`,
                  borderRadius: 9999,
                  background: isExceeded ? "#ef4444" : isWarning ? "#f59e0b" : "#ffffff",
                  transition: "width 0.4s ease",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, fontSize: "0.76rem", color: "#71717a" }}>
              <span>Used: <strong style={{ color: "#e4e4e7" }}>{usedPct !== null ? `${usedPct}%` : "-"}</strong></span>
              <span>Remaining: <strong style={{ color: "#e4e4e7" }}>{remainingPct !== null ? `${remainingPct}%` : "-"}</strong></span>
              <span>Next reset: <strong style={{ color: "#e4e4e7" }}>{resetDateLabel}</strong></span>
            </div>
          </div>

          {/* Interactive SVG Area Chart */}
          <div>
            <div className="pd-panel-head" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="pd-panel-title">Activity Rhythm</h2>
                <p className="pd-panel-desc">
                  {chartWindow === "7d"
                    ? "Relative desktop usage cadence since Monday UTC"
                    : "Relative desktop usage across 24 UTC hours"}
                </p>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div className="pb-seg-switch">
                  <button
                    type="button"
                    className={`pb-seg-btn ${chartWindow === "7d" ? "active" : ""}`}
                    onClick={() => {
                      setChartWindow("7d");
                      setHoveredIdx(null);
                    }}
                  >
                    7D
                  </button>
                  <button
                    type="button"
                    className={`pb-seg-btn ${chartWindow === "24h" ? "active" : ""}`}
                    onClick={() => {
                      setChartWindow("24h");
                      setHoveredIdx(null);
                    }}
                  >
                    24H
                  </button>
                </div>
                <button
                  type="button"
                  className="pd-btn-ghost"
                  style={{ height: 30, width: 30, padding: 0 }}
                  onClick={loadDashboardTelemetry}
                  title="Refresh telemetry"
                >
                  <RefreshCw size={12} />
                </button>
              </div>
            </div>

            <div className="pb-chart-box" onMouseLeave={() => setHoveredIdx(null)}>
              <div
                style={{
                  position: "absolute",
                  inset: "16px 12px 28px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  pointerEvents: "none",
                }}
              >
                <div style={{ borderBottom: "1px dashed rgba(255,255,255,0.06)" }} />
                <div style={{ borderBottom: "1px dashed rgba(255,255,255,0.06)" }} />
                <div style={{ borderBottom: "1px dashed rgba(255,255,255,0.06)" }} />
              </div>

              {chartTotal === 0 ? (
                <>
                  <svg
                    viewBox="0 0 640 148"
                    preserveAspectRatio="none"
                    style={{ width: "100%", height: "100%", opacity: 0.25 }}
                  >
                    <path
                      d="M 0 120 C 120 116, 220 98, 320 108 C 430 116, 520 94, 640 106 L 640 148 L 0 148 Z"
                      fill="rgba(255,255,255,0.07)"
                    />
                    <path
                      d="M 0 120 C 120 116, 220 98, 320 108 C 430 116, 520 94, 640 106"
                      fill="none"
                      stroke="rgba(255,255,255,0.35)"
                      strokeWidth={1.5}
                    />
                  </svg>

                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      padding: 18,
                      background: "radial-gradient(circle at center, rgba(6,6,8,0.88) 0%, rgba(6,6,8,0.45) 100%)",
                    }}
                  >
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9999,
                        background: "#111116",
                        border: "1px solid rgba(255,255,255,0.12)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#d4d4d8",
                        marginBottom: 8,
                      }}
                    >
                      <Activity size={14} />
                    </div>
                    <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#ffffff" }}>
                      No desktop activity recorded yet
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "#71717a", maxWidth: 280, marginTop: 3 }}>
                      Run tasks inside Palama Co-Worker on Windows to track live usage here.
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <svg
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    preserveAspectRatio="none"
                    style={{ width: "100%", height: "100%", overflow: "visible" }}
                  >
                    <defs>
                      <linearGradient id="palamaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                      </linearGradient>
                    </defs>

                    <path d={areaPath} fill="url(#palamaAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={2}
                      vectorEffect="non-scaling-stroke"
                    />

                    {hoveredPoint && (
                      <line
                        x1={hoveredPoint.x}
                        y1={padY}
                        x2={hoveredPoint.x}
                        y2={svgHeight}
                        stroke="rgba(255,255,255,0.28)"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}

                    {svgPoints.map((pt, idx) => {
                      const isHover = hoveredIdx === idx;
                      return (
                        <g key={pt.label}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHover ? 5 : pt.calls > 0 ? 3 : 0}
                            fill="#ffffff"
                            stroke="#060608"
                            strokeWidth={1.5}
                          />
                          <rect
                            x={pt.x - usableW / chartSeries.length / 2}
                            y={0}
                            width={usableW / chartSeries.length}
                            height={svgHeight}
                            fill="transparent"
                            style={{ cursor: "crosshair" }}
                            onMouseEnter={() => setHoveredIdx(idx)}
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {hoveredPoint && (
                    <div
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 12,
                        background: "#ffffff",
                        color: "#09090b",
                        padding: "4px 10px",
                        borderRadius: 9999,
                        fontSize: "0.73rem",
                        fontWeight: 600,
                        pointerEvents: "none",
                        boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
                      }}
                    >
                      {hoveredPoint.label} ·{" "}
                      {chartTotal > 0
                        ? `${Math.round((hoveredPoint.calls / chartTotal) * 100)}% share`
                        : "0%"}
                    </div>
                  )}
                </>
              )}

              <div
                style={{
                  position: "absolute",
                  left: 14,
                  right: 14,
                  bottom: 6,
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.68rem",
                  color: "#71717a",
                  pointerEvents: "none",
                }}
              >
                {chartWindow === "7d" ? (
                  dailyRows.map((d) => <span key={d.day}>{d.day}</span>)
                ) : (
                  <>
                    <span>00:00</span>
                    <span>06:00</span>
                    <span>12:00</span>
                    <span>18:00</span>
                    <span>23:00</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Workspace Overview & Desktop Release Summary */}
        <section className="pd-panel" style={{ justifyContent: "space-between" }}>
          <div>
            <div className="pd-panel-head" style={{ marginBottom: 14 }}>
              <div>
                <h2 className="pd-panel-title">Desktop Companion</h2>
                <p className="pd-panel-desc">Windows desktop build &amp; account state</p>
              </div>
              {releaseInfo?.version && (
                <span className="pd-pill active">{releaseInfo.version}</span>
              )}
            </div>

            <div className="pb-metric-list" style={{ marginBottom: 16 }}>
              <div className="pb-metric-row">
                <span style={{ color: "#71717a" }}>Account status</span>
                <strong style={{ color: "#ffffff" }}>
                  {isExceeded ? "Limit Reached" : "Active"}
                </strong>
              </div>
              <div className="pb-metric-row">
                <span style={{ color: "#71717a" }}>Peak {chartWindow === "7d" ? "day" : "hour"}</span>
                <strong style={{ color: "#ffffff" }}>
                  {chartTotal > 0 ? peakEntry.label : "-"}
                </strong>
              </div>
              <div className="pb-metric-row">
                <span style={{ color: "#71717a" }}>Registered devices</span>
                <strong style={{ color: "#ffffff", fontVariantNumeric: "tabular-nums" }}>
                  {telemetryLoading ? "..." : devices.length}
                </strong>
              </div>
              <div className="pb-metric-row">
                <span style={{ color: "#71717a" }}>Desktop client</span>
                <strong style={{ color: "#ffffff" }}>
                  {releaseInfo?.version || "Windows 10 / 11"}
                </strong>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href="/auth/desktop" className="pd-btn-primary" style={{ flex: 1 }}>
                <Laptop size={13} />
                <span>Authorize Desktop</span>
              </Link>
              <Link href="/download" className="pd-btn-ghost">
                <Download size={13} />
                <span>Installer</span>
              </Link>
            </div>

            <div
              style={{
                borderTop: "1px solid rgba(255,255,255,0.075)",
                paddingTop: 14,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ fontSize: "0.76rem", color: "#71717a" }}>Account Archive</span>
              <button
                type="button"
                className="pd-btn-ghost"
                style={{ height: 32, padding: "0 12px", fontSize: "0.76rem" }}
                onClick={handleExportData}
                disabled={exportingData}
              >
                <Download size={12} />
                <span>{exportingData ? "Exporting..." : "Export JSON"}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Panel: Registered Desktop Machines */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Registered Desktop Machines</h2>
            <p className="pd-panel-desc">Computers signed into Palama Co-Worker on your account</p>
          </div>
          <Link
            href="/dashboard/devices"
            className="pd-btn-ghost"
            style={{ height: 32, padding: "0 12px", fontSize: "0.76rem" }}
          >
            <span>Devices &amp; Security</span>
            <ArrowUpRight size={13} />
          </Link>
        </div>

        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>Platform</th>
                <th>Runtime</th>
                <th>Last Seen</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {telemetryLoading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "#71717a", padding: 28 }}>
                    Checking registered devices...
                  </td>
                </tr>
              ) : devices.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "#71717a", padding: 30 }}>
                    No live desktop machine sessions reported right now. Sign in via{" "}
                    <Link href="/auth/desktop" style={{ color: "#ffffff", textDecoration: "underline" }}>
                      Connect Desktop
                    </Link>{" "}
                    inside Palama Co-Worker on Windows.
                  </td>
                </tr>
              ) : (
                devices.map((dev) => {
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
                              background: "#121217",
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
                              ID: {dev.id.slice(0, 12)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ color: "#a1a1aa" }}>{dev.os}</td>
                      <td style={{ color: "#a1a1aa" }}>{dev.runtime}</td>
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
                          style={{ height: 30, padding: "0 11px", fontSize: "0.74rem" }}
                          disabled={busyId === dev.id}
                          onClick={() => handleToggleDeviceConnection(dev)}
                        >
                          {isDisconnected ? <RotateCcw size={12} /> : <Power size={12} />}
                          <span>{isDisconnected ? "Reconnect" : "Disconnect"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardShell>
  );
}
