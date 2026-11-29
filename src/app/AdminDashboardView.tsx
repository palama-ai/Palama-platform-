"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  RefreshCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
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

interface WaitlistApplicant {
  user_id: string;
  email: string;
  full_name?: string | null;
  phone?: string;
  role?: string;
  role_other?: string | null;
  usage_type?: "solo" | "team";
  team_size?: string | null;
  use_case?: string | null;
  onboarding_completed?: boolean;
  email_confirmed?: boolean;
  status: "pending" | "approved" | "rejected";
  created_at?: string;
}

interface AdminStats {
  totalUsers: number;
  totalComputers: number;
  activeComputers: number;
  weeklyTokens: number;
  weeklyRequests: number;
}

const formatCompact = (num: number) => {
  if (!num) return "0";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
};

export default function AdminDashboardView() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [models, setModels] = useState<ModelItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<string>("all");
  const [isLoadingModels, setIsLoadingModels] = useState(true);

  const [notification, setNotification] = useState<string | null>(null);
  const [waitlistRows, setWaitlistRows] = useState<WaitlistApplicant[]>([]);
  const [waitlistFilter, setWaitlistFilter] = useState<
    "pending" | "approved" | "rejected" | "all"
  >("pending");
  const [waitlistSearch, setWaitlistSearch] = useState("");
  const [loadingWaitlist, setLoadingWaitlist] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchMetrics = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStats({
          totalUsers: data.totalUsers ?? 0,
          totalComputers: data.totalComputers ?? 0,
          activeComputers: data.activeComputers ?? 0,
          weeklyTokens: data.weeklyTokens ?? 0,
          weeklyRequests: data.weeklyRequests ?? 0,
        });
      }
    } catch (e) {
      console.error("Failed to fetch real admin stats:", e);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchModels = useCallback(async () => {
    setIsLoadingModels(true);
    try {
      const res = await fetch("/api/models", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setModels(Array.isArray(data.models) ? data.models : []);
      }
    } catch (e) {
      console.error("Failed to fetch models catalog:", e);
    } finally {
      setIsLoadingModels(false);
    }
  }, []);

  const fetchWaitlist = useCallback(async () => {
    setLoadingWaitlist(true);
    try {
      const res = await fetch("/api/admin/waitlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWaitlistRows(Array.isArray(data.applicants) ? data.applicants : []);
      }
    } catch (e) {
      console.error("Failed to fetch waitlist:", e);
    } finally {
      setLoadingWaitlist(false);
    }
  }, []);

  const refreshAll = () => {
    fetchMetrics();
    fetchModels();
    fetchWaitlist();
  };

  useEffect(() => {
    refreshAll();
  }, [fetchMetrics, fetchModels, fetchWaitlist]);

  const handleWaitlistAction = async (
    userId: string,
    action: "approve" | "pending" | "reject"
  ) => {
    setUpdatingUserId(userId);
    try {
      const res = await fetch("/api/admin/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setWaitlistRows((prev) =>
          prev.map((row) =>
            row.user_id === userId ? { ...row, status: data.status } : row
          )
        );
        showNotification(`Applicant updated to "${data.status}".`);
      } else {
        showNotification(data.error || "Failed to update waitlist status.");
      }
    } finally {
      setUpdatingUserId(null);
    }
  };

  const pendingCount = waitlistRows.filter((r) => r.status === "pending").length;
  const approvedCount = waitlistRows.filter((r) => r.status === "approved").length;
  const rejectedCount = waitlistRows.filter((r) => r.status === "rejected").length;

  const filteredWaitlist = waitlistRows.filter((row) => {
    if (waitlistFilter !== "all" && row.status !== waitlistFilter) return false;
    const q = waitlistSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (row.email || "").toLowerCase().includes(q) ||
      (row.full_name || "").toLowerCase().includes(q) ||
      (row.phone || "").toLowerCase().includes(q) ||
      (row.role || "").toLowerCase().includes(q)
    );
  });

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

  const isRefreshing = loadingStats || isLoadingModels || loadingWaitlist;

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

      {/* Monochrome Toast */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            style={{
              position: "fixed",
              top: 24,
              right: 24,
              zIndex: 9999,
              background: "#ffffff",
              color: "#09090b",
              padding: "11px 18px",
              borderRadius: 9999,
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.84rem",
              fontWeight: 600,
              boxShadow: "0 14px 40px rgba(0,0,0,0.6)",
            }}
          >
            <CheckCircle2 size={15} />
            <span>{notification}</span>
          </motion.div>
        )}
      </AnimatePresence>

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
            Verified platform telemetry, waitlist access control, and active model routing catalog.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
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

      {/* 4 Verified Real Metric Cards */}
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
            {loadingStats || !stats ? "..." : stats.totalUsers.toLocaleString()}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            Accounts in Supabase Auth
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
            <span>Waitlist Queue</span>
            <Clock size={14} />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em", color: "#ffffff" }}>
            {loadingWaitlist ? "..." : pendingCount}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            {loadingWaitlist
              ? "Loading applicant queue..."
              : `${approvedCount} approved · ${rejectedCount} closed`}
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
            <span>Weekly Usage</span>
            <Activity size={14} />
          </div>
          <div style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.04em", color: "#ffffff" }}>
            {loadingStats || !stats ? "..." : formatCompact(stats.weeklyTokens)}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            {loadingStats || !stats
              ? "Aggregating usage logs..."
              : `${stats.weeklyRequests.toLocaleString()} requests since Mon UTC`}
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
            {loadingStats || !stats
              ? "..."
              : `${stats.activeComputers} / ${stats.totalComputers}`}
          </div>
          <div style={{ fontSize: "0.76rem", color: "#71717a" }}>
            {isLoadingModels
              ? "Loading catalog..."
              : `Online nodes · ${models.length} catalog models`}
          </div>
        </div>
      </div>

      {/* Waitlist & Access Approvals Queue */}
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
              Waitlist &amp; Access Queue
            </h2>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#71717a" }}>
              Verify applicant profiles, phone numbers, and team setups before granting workspace access.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: "0.76rem" }}>
            <span
              style={{
                padding: "4px 11px",
                borderRadius: 9999,
                border: "1px solid rgba(255,255,255,0.16)",
                color: "#e4e4e7",
                background: "rgba(255,255,255,0.04)",
              }}
            >
              Pending: {pendingCount}
            </span>
            <span
              style={{
                padding: "4px 11px",
                borderRadius: 9999,
                border: "1px solid rgba(255,255,255,0.28)",
                color: "#ffffff",
                background: "rgba(255,255,255,0.1)",
              }}
            >
              Approved: {approvedCount}
            </span>
          </div>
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
              placeholder="Search email, name, phone, or discipline..."
              value={waitlistSearch}
              onChange={(e) => setWaitlistSearch(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(["pending", "approved", "rejected", "all"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={`pa-tab ${waitlistFilter === tab ? "active" : ""}`}
                onClick={() => setWaitlistFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="pa-table-wrap">
          {loadingWaitlist ? (
            <div style={{ padding: 32, textAlign: "center", color: "#71717a", fontSize: "0.85rem" }}>
              Loading waitlist applicants...
            </div>
          ) : filteredWaitlist.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", color: "#71717a", fontSize: "0.85rem" }}>
              No applicants match this filter.
            </div>
          ) : (
            <div className="pa-table-scroll">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Phone</th>
                    <th>Discipline</th>
                    <th>Workspace</th>
                    <th>Verified</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWaitlist.map((row) => (
                    <tr key={row.user_id}>
                      <td>
                        <div style={{ fontWeight: 600, color: "#ffffff" }}>
                          {row.full_name || "-"}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "#71717a" }}>
                          {row.email}
                        </div>
                        {row.use_case && (
                          <div
                            style={{
                              fontSize: "0.73rem",
                              color: "#a1a1aa",
                              marginTop: 4,
                              maxWidth: 260,
                            }}
                          >
                            &ldquo;{row.use_case}&rdquo;
                          </div>
                        )}
                      </td>
                      <td
                        style={{
                          color: "#d4d4d8",
                          fontFamily: "var(--font-geist-mono), monospace",
                          fontSize: "0.78rem",
                        }}
                      >
                        {row.phone || "-"}
                      </td>
                      <td style={{ color: "#d4d4d8", textTransform: "capitalize" }}>
                        {row.role === "other" && row.role_other
                          ? row.role_other
                          : row.role || "Pending setup"}
                      </td>
                      <td style={{ color: "#a1a1aa" }}>
                        {row.usage_type === "team"
                          ? `Team (${row.team_size || "2+"})`
                          : "Solo"}
                      </td>
                      <td>
                        <span
                          style={{
                            display: "inline-block",
                            fontSize: "0.72rem",
                            padding: "3px 9px",
                            borderRadius: 9999,
                            border: row.email_confirmed
                              ? "1px solid rgba(255,255,255,0.28)"
                              : "1px solid rgba(255,255,255,0.1)",
                            background: row.email_confirmed
                              ? "rgba(255,255,255,0.09)"
                              : "transparent",
                            color: row.email_confirmed ? "#ffffff" : "#71717a",
                          }}
                        >
                          {row.email_confirmed ? "Verified" : "Unverified"}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            display: "inline-block",
                            fontSize: "0.72rem",
                            padding: "3px 9px",
                            borderRadius: 9999,
                            textTransform: "capitalize",
                            border:
                              row.status === "approved"
                                ? "1px solid rgba(255,255,255,0.34)"
                                : row.status === "rejected"
                                  ? "1px solid rgba(248,113,113,0.3)"
                                  : "1px solid rgba(255,255,255,0.14)",
                            background:
                              row.status === "approved"
                                ? "rgba(255,255,255,0.12)"
                                : row.status === "rejected"
                                  ? "rgba(248,113,113,0.08)"
                                  : "rgba(255,255,255,0.04)",
                            color:
                              row.status === "approved"
                                ? "#ffffff"
                                : row.status === "rejected"
                                  ? "#fca5a5"
                                  : "#d4d4d8",
                          }}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          {row.status !== "approved" && (
                            <button
                              type="button"
                              disabled={updatingUserId === row.user_id}
                              onClick={() => handleWaitlistAction(row.user_id, "approve")}
                              style={{
                                height: 30,
                                padding: "0 12px",
                                borderRadius: 9999,
                                border: "none",
                                background: "#ffffff",
                                color: "#09090b",
                                fontSize: "0.74rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                              }}
                            >
                              <UserCheck size={12} />
                              <span>Approve</span>
                            </button>
                          )}
                          {row.status === "approved" && (
                            <button
                              type="button"
                              disabled={updatingUserId === row.user_id}
                              onClick={() => handleWaitlistAction(row.user_id, "pending")}
                              style={{
                                height: 30,
                                padding: "0 12px",
                                borderRadius: 9999,
                                border: "1px solid rgba(255,255,255,0.16)",
                                background: "transparent",
                                color: "#e4e4e7",
                                fontSize: "0.74rem",
                                fontWeight: 500,
                                cursor: "pointer",
                              }}
                            >
                              Move to Waitlist
                            </button>
                          )}
                          {row.status !== "rejected" && (
                            <button
                              type="button"
                              disabled={updatingUserId === row.user_id}
                              onClick={() => handleWaitlistAction(row.user_id, "reject")}
                              style={{
                                height: 30,
                                padding: "0 12px",
                                borderRadius: 9999,
                                border: "1px solid rgba(248,113,113,0.28)",
                                background: "rgba(248,113,113,0.08)",
                                color: "#fca5a5",
                                fontSize: "0.74rem",
                                fontWeight: 500,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                              }}
                            >
                              <UserX size={12} />
                              <span>Reject</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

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
