"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Ban,
  Download,
  Laptop,
  LogOut,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { DashboardShell } from "../_components/DashboardShell";

interface DeviceItem {
  id: string;
  name: string;
  os: string;
  runtime: string;
  status: "Active" | "Connected" | "Disconnected" | "Blocked" | "Idle";
  lastActive: string;
  isCurrent?: boolean;
}

interface BlockedItem {
  id: string;
  name: string;
  blocked_at: string;
  reason: string;
}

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

export default function DevicesPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [blockedDevices, setBlockedDevices] = useState<BlockedItem[]>([]);
  const [processingAction, setProcessingAction] = useState<string | null>(null);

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

      const devRes = await fetch("/api/devices", { cache: "no-store" });
      if (devRes.ok) {
        const json = await devRes.json();
        setDevices(Array.isArray(json.devices) ? json.devices : []);
        setBlockedDevices(Array.isArray(json.blocked_devices) ? json.blocked_devices : []);
      }
    } catch (err) {
      console.warn("Failed to load devices:", err);
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeviceAction = async (
    action: "block" | "unblock" | "disconnect" | "reconnect" | "delete",
    device: DeviceItem | BlockedItem
  ) => {
    const deviceId = device.id;
    const deviceName = device.name;
    setProcessingAction(`${action}-${deviceId}`);
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          deviceId,
          deviceName,
          reason: action === "block" ? "Blocked from Devices Security console" : undefined,
        }),
      });
      if (res.ok) {
        await loadData();
      } else {
        alert(`Failed to ${action} device.`);
      }
    } catch {
      alert(`Network error while performing ${action}.`);
    } finally {
      setProcessingAction(null);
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

  const activeCount = devices.filter(
    (d) => d.status === "Active" || d.status === "Connected"
  ).length;
  const disconnectedCount = devices.filter((d) => d.status === "Disconnected").length;

  return (
    <DashboardShell
      active="devices"
      user={user}
      displayName={profileName}
      onDisplayNameChange={setProfileName}
      isAdmin={isAdmin}
    >
      <div className="pd-page-head">
        <div>
          <div className="pd-eyebrow">
            <span className="pd-live-dot" />
            <span>Desktop Security</span>
          </div>
          <h1 className="pd-h1">Devices &amp; Security</h1>
          <p className="pd-sub">
            Manage registered Palama Co-Worker desktop sessions, disconnect machines, or block access.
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

      {/* Summary Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
        }}
      >
        <div className="pd-stat-card accent">
          <div className="pd-stat-top">
            <span>Registered Machines</span>
            <Monitor size={14} />
          </div>
          <div className="pd-stat-val">{devices.length}</div>
          <div className="pd-stat-meta">Linked to your Palama account</div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Active Sessions</span>
            <ShieldCheck size={14} />
          </div>
          <div className="pd-stat-val">{activeCount}</div>
          <div className="pd-stat-meta">{disconnectedCount} disconnected</div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Blocked Blacklist</span>
            <ShieldAlert size={14} />
          </div>
          <div className="pd-stat-val">{blockedDevices.length}</div>
          <div className="pd-stat-meta">Revoked machine access</div>
        </div>
      </div>

      {/* Registered Devices */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Registered Machines</h2>
            <p className="pd-panel-desc">
              Palama Co-Worker desktop installations authorized via your account
            </p>
          </div>
          <button
            type="button"
            className="pd-btn-ghost"
            style={{ height: 34, padding: "0 13px", fontSize: "0.78rem" }}
            onClick={loadData}
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>OS</th>
                <th>Runtime</th>
                <th>Status</th>
                <th>Last Seen</th>
                <th style={{ textAlign: "right" }}>Security Actions</th>
              </tr>
            </thead>
            <tbody>
              {devices.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "#71717a", padding: 32 }}>
                    No active desktop machine sessions reported right now. Open Palama Co-Worker on Windows and sign in via{" "}
                    <Link href="/auth/desktop" style={{ color: "#ffffff", textDecoration: "underline" }}>
                      Desktop Handoff
                    </Link>
                    .
                  </td>
                </tr>
              ) : (
                devices.map((dev) => {
                  const isDisconnected = dev.status === "Disconnected";
                  const isOnline = dev.status === "Active" || dev.status === "Connected";
                  return (
                    <tr key={dev.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: "#ffffff" }}>{dev.name}</div>
                        <div style={{ fontSize: "0.73rem", color: "#71717a" }}>ID: {dev.id}</div>
                      </td>
                      <td style={{ color: "#a1a1aa" }}>{dev.os}</td>
                      <td style={{ color: "#a1a1aa" }}>{dev.runtime}</td>
                      <td>
                        <span className={isOnline ? "pd-pill active" : isDisconnected ? "pd-pill danger" : "pd-pill"}>
                          {dev.status}
                        </span>
                      </td>
                      <td style={{ color: "#a1a1aa" }}>{dev.lastActive}</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          {isDisconnected ? (
                            <button
                              type="button"
                              className="pd-btn-ghost"
                              style={{ height: 30, padding: "0 11px", fontSize: "0.75rem" }}
                              onClick={() => handleDeviceAction("reconnect", dev)}
                              disabled={processingAction === `reconnect-${dev.id}`}
                            >
                              <RotateCcw size={12} />
                              <span>Reconnect</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="pd-btn-ghost"
                              style={{ height: 30, padding: "0 11px", fontSize: "0.75rem" }}
                              onClick={() => handleDeviceAction("disconnect", dev)}
                              disabled={processingAction === `disconnect-${dev.id}`}
                            >
                              <LogOut size={12} />
                              <span>Disconnect</span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="pd-btn-danger"
                            style={{ height: 30, padding: "0 11px", fontSize: "0.75rem" }}
                            onClick={() => {
                              if (confirm(`Block "${dev.name}" permanently?`)) {
                                handleDeviceAction("block", dev);
                              }
                            }}
                            disabled={processingAction === `block-${dev.id}`}
                          >
                            <Ban size={12} />
                            <span>Block</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Remove "${dev.name}"?`)) {
                                handleDeviceAction("delete", dev);
                              }
                            }}
                            disabled={processingAction === `delete-${dev.id}`}
                            title="Delete record"
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 9999,
                              border: "1px solid rgba(255,255,255,0.08)",
                              background: "transparent",
                              color: "#71717a",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Blocked Blacklist */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Blocked Devices Blacklist</h2>
            <p className="pd-panel-desc">Machines strictly denied authentication on your account</p>
          </div>
          <span className={blockedDevices.length > 0 ? "pd-pill danger" : "pd-pill"}>
            {blockedDevices.length} blocked
          </span>
        </div>

        {blockedDevices.length === 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#71717a", fontSize: "0.84rem" }}>
            <ShieldCheck size={16} style={{ color: "#ffffff" }} />
            <span>No blocked machines.</span>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {blockedDevices.map((blocked) => (
              <div
                key={blocked.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                  padding: "14px 18px",
                  background: "rgba(248, 113, 113, 0.05)",
                  borderRadius: 14,
                  border: "1px solid rgba(248, 113, 113, 0.22)",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#ffffff" }}>
                    {blocked.name}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "#a1a1aa", marginTop: 2 }}>
                    ID: {blocked.id} · Blocked {formatDateShort(blocked.blocked_at)} · {blocked.reason}
                  </div>
                </div>
                <button
                  type="button"
                  className="pd-btn-ghost"
                  style={{ height: 32, padding: "0 13px", fontSize: "0.76rem" }}
                  onClick={() => handleDeviceAction("unblock", blocked)}
                  disabled={processingAction === `unblock-${blocked.id}`}
                >
                  <RotateCcw size={12} />
                  <span>Unblock</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
