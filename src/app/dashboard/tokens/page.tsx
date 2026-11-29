"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Clock,
  Cpu,
  Download,
  Layers,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { DashboardShell } from "../_components/DashboardShell";

interface AnalyticsPayload {
  quota: {
    total_quota: number;
    used_tokens: number;
    remaining_tokens: number;
    used_percent: number | null;
    remaining_percent: number | null;
    is_exceeded: boolean;
    unknown?: boolean;
    week_start?: string;
    resets_at: string;
  };
  totalCalls: number;
  dailyDistribution: Array<{ day: string; tokens: number; calls: number }>;
  hourlyDistribution: Array<{ hour: string; tokens: number; pct: number }>;
  modelBreakdown: Array<{ name: string; tokens: number; calls: number; pct: number }>;
}

const formatCompact = (num: number) => {
  if (!num) return "0";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
};

export default function TokensPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [hoveredHour, setHoveredHour] = useState<string | null>(null);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const loadData = useCallback(async () => {
    try {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      if (!currentUser) {
        router.push("/auth/login");
        return;
      }

      try {
        const wRes = await fetch("/api/waitlist/status", { cache: "no-store" });
        if (wRes.ok) {
          const wData = await wRes.json();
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
          if (!wData.approved && !wData.isAdmin) {
            router.replace("/dashboard");
            return;
          }
          setIsAdmin(!!wData.isAdmin);
        }
      } catch {}

      setUser(currentUser);
      setProfileName(
        (currentUser.user_metadata?.full_name as string) ||
          currentUser.email?.split("@")[0] ||
          "Account"
      );

      const res = await fetch("/api/usage/analytics", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AnalyticsPayload;
        setAnalytics(json);
      }
    } catch (err) {
      console.warn("Failed to load tokens analytics:", err);
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const updateTimers = () => {
      const now = new Date();
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const sinceMonday = (d.getUTCDay() + 6) % 7;
      d.setUTCDate(d.getUTCDate() - sinceMonday);
      const nextReset = new Date(d.getTime() + 7 * 24 * 3600 * 1000);
      const msLeft = Math.max(0, nextReset.getTime() - now.getTime());

      const days = Math.floor(msLeft / (1000 * 60 * 60 * 24));
      const hours = Math.floor((msLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((msLeft % (1000 * 60)) / 1000);
      setCountdown({ days, hours, minutes, seconds });
    };

    updateTimers();
    const interval = setInterval(updateTimers, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleExportTokens = () => {
    const data = {
      user: user?.email,
      exported_at: new Date().toISOString(),
      quota: analytics?.quota,
      totalCalls: analytics?.totalCalls ?? 0,
      dailyDistribution: analytics?.dailyDistribution ?? [],
      hourlyDistribution: analytics?.hourlyDistribution ?? [],
      modelBreakdown: analytics?.modelBreakdown ?? [],
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `palama-tokens-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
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

  const quota = analytics?.quota;
  const usedTokens = quota?.used_tokens ?? 0;
  const totalQuota = quota?.total_quota ?? 0;
  const remainingTokens = quota?.remaining_tokens ?? 0;
  const usedPct = quota?.used_percent ?? null;
  const remainingPct = quota?.remaining_percent ?? null;
  const isCritical = remainingPct !== null && remainingPct <= 10;

  const hourlyRows = analytics?.hourlyDistribution || [];
  const maxHourlyTokens = Math.max(...hourlyRows.map((h) => h.tokens), 1);

  const dailyRows = analytics?.dailyDistribution || [];
  const maxDailyTokens = Math.max(...dailyRows.map((d) => d.tokens), 1);

  const modelRows = analytics?.modelBreakdown || [];

  return (
    <DashboardShell
      active="tokens"
      user={user}
      displayName={profileName}
      onDisplayNameChange={setProfileName}
      isAdmin={isAdmin}
    >
      <style>{`
        .pd-tokens-grid {
          display: grid;
          grid-template-columns: 1.45fr 1fr;
          gap: 16px;
        }
        .pd-hours-grid {
          display: grid;
          grid-template-columns: repeat(24, minmax(0, 1fr));
          gap: 6px;
          align-items: end;
          height: 170px;
          padding-top: 24px;
        }
        .pd-hour-col {
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          align-items: center;
          gap: 8px;
          position: relative;
        }
        .pd-hour-track {
          width: 100%;
          height: 126px;
          background: rgba(255, 255, 255, 0.035);
          border-radius: 5px;
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        @media (max-width: 960px) {
          .pd-tokens-grid {
            grid-template-columns: 1fr;
          }
          .pd-hours-grid {
            gap: 3px;
          }
        }
      `}</style>

      {/* Header */}
      <div className="pd-page-head">
        <div>
          <div className="pd-eyebrow">Compute Telemetry · Monday 00:00 UTC Reset</div>
          <h1 className="pd-h1">Token Analytics</h1>
          <p className="pd-sub">
            Weekly compute allocation, UTC reset schedule, and verified model request logs.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="pd-btn-ghost" onClick={loadData}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
          <button type="button" className="pd-btn-primary" onClick={handleExportTokens}>
            <Download size={14} />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Top 4 Stat Cards */}
      <div className="pd-stats-grid">
        <div className="pd-stat-card accent">
          <div className="pd-stat-top">
            <span>Weekly Used</span>
            <Cpu size={14} />
          </div>
          <div className="pd-stat-val">
            {analytics ? formatCompact(usedTokens) : "..."}
          </div>
          <div className="pd-stat-meta">
            {!analytics
              ? "Loading telemetry..."
              : quota?.unknown
                ? "Quota unavailable"
                : `${usedPct ?? 0}% of ${formatCompact(totalQuota)} weekly pool`}
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Remaining Tokens</span>
            <Activity size={14} />
          </div>
          <div className="pd-stat-val">
            {!analytics ? "..." : quota?.unknown ? "N/A" : formatCompact(remainingTokens)}
          </div>
          <div className="pd-stat-meta">
            {quota?.is_exceeded
              ? "Quota exceeded until Monday UTC"
              : remainingPct !== null
                ? `${remainingPct}% available`
                : "Awaiting quota read"}
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Weekly Requests</span>
            <BarChart3 size={14} />
          </div>
          <div className="pd-stat-val">
            {analytics ? formatCompact(analytics.totalCalls) : "..."}
          </div>
          <div className="pd-stat-meta">
            {modelRows.length} distinct model{modelRows.length === 1 ? "" : "s"} logged
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Weekly Reset</span>
            <Clock size={14} />
          </div>
          <div className="pd-stat-val" style={{ fontSize: "1.48rem" }}>
            {countdown.days}d {countdown.hours}h {countdown.minutes}m
          </div>
          <div className="pd-stat-meta">
            {countdown.seconds}s · Resets Monday 00:00 UTC
          </div>
        </div>
      </div>

      {/* Quota Utilization Bar */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Weekly Compute Allocation</h2>
            <p className="pd-panel-desc">
              {quota?.unknown
                ? "Quota status could not be loaded."
                : `${usedTokens.toLocaleString()} used of ${totalQuota.toLocaleString()} weekly tokens`}
            </p>
          </div>
          <span className={quota?.is_exceeded ? "pd-pill danger" : "pd-pill active"}>
            {quota?.is_exceeded
              ? "Exceeded"
              : usedPct !== null
                ? `${usedPct}% Used`
                : "Unknown"}
          </span>
        </div>

        <div
          style={{
            height: 10,
            borderRadius: 9999,
            background: "rgba(255, 255, 255, 0.08)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${Math.min(100, Math.max(0, usedPct ?? 0))}%`,
              borderRadius: 9999,
              background: isCritical || quota?.is_exceeded ? "#fca5a5" : "#ffffff",
              transition: "width 0.4s ease",
            }}
          />
        </div>
      </section>

      {/* Hourly + Daily Charts */}
      <div className="pd-tokens-grid">
        {/* 24-Hour Distribution */}
        <section className="pd-panel">
          <div className="pd-panel-head">
            <div>
              <h2 className="pd-panel-title">24-Hour UTC Distribution</h2>
              <p className="pd-panel-desc">Token consumption grouped by UTC hour across this week</p>
            </div>
          </div>

          {!analytics || analytics.totalCalls === 0 ? (
            <div
              style={{
                padding: "46px 20px",
                borderRadius: 12,
                border: "1px dashed rgba(255,255,255,0.1)",
                textAlign: "center",
                color: "#71717a",
                fontSize: "0.86rem",
              }}
            >
              No hourly usage recorded yet this week.
            </div>
          ) : (
            <div className="pd-hours-grid">
              {hourlyRows.map((h, idx) => {
                const heightPct = h.tokens > 0 ? Math.max(8, Math.round((h.tokens / maxHourlyTokens) * 100)) : 4;
                const isPeak = h.tokens === maxHourlyTokens && h.tokens > 0;
                const isHover = hoveredHour === h.hour;
                return (
                  <div
                    key={h.hour}
                    className="pd-hour-col"
                    onMouseEnter={() => setHoveredHour(h.hour)}
                    onMouseLeave={() => setHoveredHour(null)}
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
                          fontSize: "0.7rem",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          zIndex: 5,
                        }}
                      >
                        {h.hour} · {formatCompact(h.tokens)}
                      </div>
                    )}
                    <div className="pd-hour-track">
                      <div
                        style={{
                          width: "100%",
                          height: `${heightPct}%`,
                          borderRadius: 4,
                          background:
                            h.tokens === 0
                              ? "rgba(255,255,255,0.06)"
                              : isPeak || isHover
                                ? "#ffffff"
                                : "rgba(255,255,255,0.36)",
                          transition: "height 0.3s ease",
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontSize: "0.66rem",
                        color: isHover ? "#ffffff" : "#71717a",
                        opacity: idx % 4 === 0 ? 1 : 0,
                      }}
                    >
                      {h.hour.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Daily Mon-Sun Breakdown */}
        <section className="pd-panel">
          <div className="pd-panel-head">
            <div>
              <h2 className="pd-panel-title">Daily Consumption</h2>
              <p className="pd-panel-desc">Monday through Sunday UTC totals</p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
            {dailyRows.map((d) => {
              const widthPct = d.tokens > 0 ? Math.max(4, Math.round((d.tokens / maxDailyTokens) * 100)) : 0;
              return (
                <div key={d.day} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                    <span style={{ color: "#e4e4e7", fontWeight: 500 }}>{d.day}</span>
                    <span style={{ color: "#71717a" }}>
                      {formatCompact(d.tokens)} ({d.calls} req)
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      borderRadius: 9999,
                      background: "rgba(255,255,255,0.06)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${widthPct}%`,
                        borderRadius: 9999,
                        background: d.tokens === maxDailyTokens && d.tokens > 0 ? "#ffffff" : "rgba(255,255,255,0.5)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Model Usage Table */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Consumption by Model</h2>
            <p className="pd-panel-desc">Verified token usage aggregated directly from request logs</p>
          </div>
          <Layers size={16} style={{ color: "#71717a" }} />
        </div>

        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Requests</th>
                <th>Total Tokens</th>
                <th style={{ width: "30%" }}>Share</th>
              </tr>
            </thead>
            <tbody>
              {modelRows.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "#71717a", padding: 28 }}>
                    No model requests recorded for the current week yet.
                  </td>
                </tr>
              ) : (
                modelRows.map((m) => (
                  <tr key={m.name}>
                    <td style={{ fontWeight: 600, color: "#ffffff" }}>{m.name}</td>
                    <td style={{ color: "#a1a1aa" }}>{m.calls.toLocaleString()}</td>
                    <td style={{ color: "#e4e4e7", fontWeight: 500 }}>
                      {m.tokens.toLocaleString()}
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            flex: 1,
                            height: 6,
                            borderRadius: 9999,
                            background: "rgba(255,255,255,0.08)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${m.pct}%`,
                              borderRadius: 9999,
                              background: "#ffffff",
                            }}
                          />
                        </div>
                        <span style={{ fontSize: "0.78rem", color: "#a1a1aa", minWidth: 34, textAlign: "right" }}>
                          {m.pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardShell>
  );
}
