"use client";

import type { MiloWaitlistStats } from "@/lib/milo-waitlist.server";
import Link from "next/link";
import React, { useState, useEffect } from "react";
import {
  Activity,
  ArrowUpRight,
  Clapperboard,
  Cpu,
  ListChecks,
  RefreshCcw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";

interface ModelItem {
  id: string;
  name: string;
  family?: string;
  provider?: string;
  context_window?: number;
  cost_tier?: string;
  available?: boolean;
}

interface AdminStats {
  creatorApplications: number | null;
  miloWaitlist: MiloWaitlistStats | null;
  totalUsers: number;
  totalComputers: number;
  activeComputers: number;
  weeklyRequests: number;
}

export default function AdminDashboardView() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [models, setModels] = useState<ModelItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<string>("all");
  const [isLoadingModels, setIsLoadingModels] = useState(true);

  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const load = async (url: string) => {
      const response = await fetch(url, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Dashboard request failed");
      return response.json();
    };

    load("/api/admin/stats")
      .then((data: AdminStats) => {
        if (!signal.aborted) setStats({
          miloWaitlist: data.miloWaitlist ?? null,
          creatorApplications: data.creatorApplications ?? null,
          totalUsers: data.totalUsers ?? 0,
          totalComputers: data.totalComputers ?? 0,
          activeComputers: data.activeComputers ?? 0,
          weeklyRequests: data.weeklyRequests ?? 0,
        });
      })
      .catch(error => {
        if (!signal.aborted) console.error("Failed to fetch admin stats", error);
      })
      .finally(() => {
        if (!signal.aborted) setLoadingStats(false);
      });

    load("/api/models")
      .then(data => {
        if (!signal.aborted) setModels(Array.isArray(data.models) ? data.models : []);
      })
      .catch(error => {
        if (!signal.aborted) console.error("Failed to fetch models catalog", error);
      })
      .finally(() => {
        if (!signal.aborted) setIsLoadingModels(false);
      });

    return () => controller.abort();
  }, [refresh]);

  const refreshAll = () => {
    setLoadingStats(true);
    setIsLoadingModels(true);
    setStats(null);
    setRefresh(value => value + 1);
  };

  const filteredModels = models.filter((model) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      model.id.toLowerCase().includes(q) ||
      (model.name || "").toLowerCase().includes(q);
    if (selectedProvider === "all") return matchesSearch;
    if (selectedProvider === "free") {
      return (
        matchesSearch &&
        (model.cost_tier === "free" || model.id.toLowerCase().includes("free"))
      );
    }
    return (
      matchesSearch &&
      model.id.toLowerCase().startsWith(selectedProvider.toLowerCase())
    );
  });

  const isRefreshing = loadingStats || isLoadingModels;

  return (
    <div
      style={{
        flex: 1,
        width: "100%",
        maxWidth: 1200,
        margin: "0 auto",
        padding: "38px 28px 80px",
        background: "transparent",
        color: "var(--text-primary)",
        fontFamily:
          "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        .pa-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 26px;
        }
        .pa-card {
          background: #09090b;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 16px;
          padding: 20px 22px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pa-card.accent {
          border-color: rgba(255, 255, 255, 0.22);
          background: #0c0c10;
        }
        .pa-panel {
          background: #09090b;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 18px;
          padding: 24px 26px;
          margin-bottom: 22px;
        }
        .pa-input {
          width: 100%;
          height: 38px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 10px;
          padding: 0 14px 0 38px;
          color: #ffffff;
          font-size: 0.84rem;
          font-family: inherit;
          outline: none;
        }
        .pa-input:focus {
          border-color: rgba(255, 255, 255, 0.36);
        }
        .pa-tab {
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: transparent;
          color: #a1a1aa;
          padding: 6px 13px;
          border-radius: 9999px;
          font-size: 0.78rem;
          font-weight: 500;
          cursor: pointer;
          text-transform: capitalize;
          font-family: inherit;
          transition: all 0.16s ease;
        }
        .pa-tab.active {
          background: #ffffff;
          border-color: #ffffff;
          color: #09090b;
          font-weight: 600;
        }
        .pa-table-wrap {
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          overflow: hidden;
        }
        .pa-table-scroll {
          max-height: 440px;
          overflow-y: auto;
          overflow-x: auto;
        }
        .pa-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
        }
        .pa-table th {
          padding: 12px 15px;
          font-size: 0.72rem;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #71717a;
          background: rgba(255, 255, 255, 0.025);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .pa-table td {
          padding: 13px 15px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
          vertical-align: middle;
        }
        .pa-table tr:last-child td {
          border-bottom: none;
        }
        @media (max-width: 1020px) {
          .pa-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 600px) {
          .pa-stats {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Page Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 28,
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.72rem",
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#71717a",
              marginBottom: 8,
            }}
          >
            <ShieldCheck size={13} style={{ color: "#ffffff" }} />
            <span>Superadmin Telemetry</span>
          </div>
          <h1
            style={{
              fontSize: "clamp(1.65rem, 2.5vw, 2.05rem)",
              fontWeight: 600,
              letterSpacing: "-0.035em",
              margin: "0 0 6px",
              color: "#ffffff",
            }}
          >
            Admin Console
          </h1>
          <p style={{ margin: 0, fontSize: "0.88rem", color: "#8b8b93" }}>
            Verified platform telemetry and active model routing catalog.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          disabled={isRefreshing}
          style={{
            height: 38,
            padding: "0 16px",
            borderRadius: 9999,
            border: "1px solid rgba(255,255,255,0.16)",
            background: "transparent",
            color: "#ffffff",
            fontSize: "0.82rem",
            fontWeight: 500,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          <RefreshCcw size={13} className={isRefreshing ? "animate-spin" : ""} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      <div className="pa-stats">
        <div className="pa-card accent">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.78rem",
              color: "#8b8b93",
            }}
          >
            <span>Registered Users</span>
            <Users size={14} />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em", color: "#ffffff" }}>
            {loadingStats ? "..." : stats?.totalUsers.toLocaleString() ?? "—"}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            Accounts in Supabase Auth
          </div>
        </div>

        <div className="pa-card" aria-live="polite">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "#bfc8ff", fontSize: "0.78rem" }}>
            <span>Milo waitlist</span>
            <ListChecks size={16} aria-hidden="true" />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em" }}>
            {loadingStats ? "..." : stats?.miloWaitlist?.total.toLocaleString() ?? "—"}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#a1a1aa" }}>
            {loadingStats ? "Loading signups..." : stats?.miloWaitlist
              ? `+${stats.miloWaitlist.last7Days.toLocaleString()} in the last 7 days`
              : "Count unavailable. Try refreshing."}
          </div>
        </div>

        <div className="pa-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.78rem",
              color: "#8b8b93",
            }}
          >
            <span>Weekly Requests</span>
            <Activity size={14} />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em", color: "#ffffff" }}>
            {loadingStats ? "..." : stats?.weeklyRequests.toLocaleString() ?? "—"}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            Logged requests since Mon UTC
          </div>
        </div>

        <div className="pa-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.78rem",
              color: "#8b8b93",
            }}
          >
            <span>Nodes &amp; Models</span>
            <Cpu size={14} />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em", color: "#ffffff" }}>
            {loadingStats ? "..." : stats ? `${stats.activeComputers} / ${stats.totalComputers}` : "—"}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            {isLoadingModels
              ? "Loading catalog..."
              : `Online nodes · ${models.length} catalog models`}
          </div>
        </div>
      </div>

      <Link href="/admin/creators" prefetch={false} className="pa-card" style={{ flexDirection: "row", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <Clapperboard size={24} color="#ff965d" aria-hidden />
        <div style={{ flex: "1 1 155px" }}>
          <strong>Creator Program</strong>
          <p style={{ color: "#b3b3bc", fontSize: 14 }} aria-live="polite">
            {loadingStats ? "Loading applications…" : stats?.creatorApplications == null ? "Application count unavailable"
              : `${stats.creatorApplications.toLocaleString()} ${stats.creatorApplications === 1 ? "application" : "applications"}`}
          </p>
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "#ffad80", fontSize: 14 }}>
          View applicants <ArrowUpRight size={16} aria-hidden />
        </span>
      </Link>
      <Link href="/admin/safety" style={{ display: "inline-block", padding: "12px 0", color: "#98bbff" }}>Safety review and appeals →</Link>
      {/* Live Models Catalog (Read-only verified inventory) */}
      <section className="pa-panel">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.06rem", fontWeight: 600, margin: "0 0 4px", color: "#ffffff" }}>
              Models Catalog
            </h2>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#71717a" }}>
              Live read-only view of routed model endpoints returned by `/api/models`.
            </p>
          </div>
          <span style={{ fontSize: "0.8rem", color: "#a1a1aa" }}>
            Showing <strong style={{ color: "#ffffff" }}>{filteredModels.length}</strong> of{" "}
            {models.length}
          </span>
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 240 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 14,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#71717a",
              }}
            />
            <input
              type="text"
              className="pa-input"
              placeholder="Search model ID or display name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "All Providers" },
              { id: "free", label: "Free Tier" },
              { id: "oc", label: "OpenCode (oc)" },
              { id: "antigravity", label: "Antigravity" },
              { id: "aug", label: "AUG" },
              { id: "tllm", label: "TLLM" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pa-tab ${selectedProvider === p.id ? "active" : ""}`}
                onClick={() => setSelectedProvider(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pa-table-wrap">
          {isLoadingModels ? (
            <div style={{ padding: 36, textAlign: "center", color: "#71717a", fontSize: "0.85rem" }}>
              Loading models catalog...
            </div>
          ) : filteredModels.length === 0 ? (
            <div style={{ padding: 36, textAlign: "center", color: "#71717a", fontSize: "0.85rem" }}>
              No models match your filter criteria.
            </div>
          ) : (
            <div className="pa-table-scroll">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Model ID</th>
                    <th>Display Name</th>
                    <th>Context</th>
                    <th>Cost Tier</th>
                    <th style={{ textAlign: "right" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredModels.slice(0, 120).map((model) => {
                    const isFree =
                      model.cost_tier === "free" ||
                      model.id.toLowerCase().includes("free");
                    return (
                      <tr key={model.id}>
                        <td
                          style={{
                            fontFamily: "var(--font-geist-mono), monospace",
                            color: "#ffffff",
                            fontWeight: 500,
                          }}
                        >
                          {model.id}
                        </td>
                        <td style={{ color: "#d4d4d8" }}>{model.name || model.id}</td>
                        <td style={{ color: "#71717a" }}>
                          {model.context_window
                            ? `${Math.round(model.context_window / 1024)}k`
                            : "N/A"}
                        </td>
                        <td>
                          <span
                            style={{
                              display: "inline-block",
                              fontSize: "0.72rem",
                              padding: "3px 9px",
                              borderRadius: 9999,
                              border: isFree
                                ? "1px solid rgba(255,255,255,0.28)"
                                : "1px solid rgba(255,255,255,0.1)",
                              background: isFree
                                ? "rgba(255,255,255,0.08)"
                                : "transparent",
                              color: isFree ? "#ffffff" : "#a1a1aa",
                            }}
                          >
                            {model.cost_tier || (isFree ? "free" : "standard")}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <span
                            style={{
                              display: "inline-block",
                              fontSize: "0.72rem",
                              padding: "3px 9px",
                              borderRadius: 9999,
                              border: "1px solid rgba(255,255,255,0.16)",
                              color: model.available === false ? "#71717a" : "#e4e4e7",
                            }}
                          >
                            {model.available === false ? "Disabled" : "Active"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
