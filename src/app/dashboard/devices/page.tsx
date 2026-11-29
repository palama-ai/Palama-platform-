"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  Laptop,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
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
  ip?: string;
}

interface BlockedItem {
  id: string;
  name: string;
  blocked_at: string;
  reason: string;
}

interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  last_used_at: string | null;
  revoked: boolean;
  created_at: string;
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
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);

  // Real Key Creation Modal State
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState("Palama Desktop");
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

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

      const [devRes, keysRes] = await Promise.all([
        fetch("/api/devices", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
      ]);

      if (devRes.ok) {
        const json = await devRes.json();
        setDevices(Array.isArray(json.devices) ? json.devices : []);
        setBlockedDevices(Array.isArray(json.blocked_devices) ? json.blocked_devices : []);
      }
      if (keysRes.ok) {
        const kJson = await keysRes.json();
        const rows: ApiKeyItem[] = Array.isArray(kJson.keys) ? kJson.keys : [];
        setApiKeys(rows.filter((k) => !k.revoked));
      }
    } catch (err) {
      console.warn("Failed to load devices and keys:", err);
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

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    setKeyError(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName.trim() || "Palama Desktop" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setKeyError(data.error || "Could not create key.");
        return;
      }
      setCreatedKeySecret(data.key);
      await loadData();
    } catch {
      setKeyError("Network error while creating key.");
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!confirm("Revoke this access key immediately?")) return;
    setProcessingAction(`revoke-${id}`);
    try {
      const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) await loadData();
    } finally {
      setProcessingAction(null);
    }
  };

  const handleCopySecret = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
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
          <div className="pd-eyebrow">Security &amp; Access</div>
          <h1 className="pd-h1">Devices &amp; Keys</h1>
          <p className="pd-sub">
            Manage real Palama Desktop authorization keys, registered machines, and hardware blocks.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="pd-btn-ghost"
            onClick={() => {
              setCreatedKeySecret(null);
              setKeyError(null);
              setNewKeyName("Palama Desktop");
              setShowKeyModal(true);
            }}
          >
            <Plus size={14} />
            <span>Create Access Key</span>
          </button>
          <Link href="/auth/desktop" className="pd-btn-primary">
            <Laptop size={14} />
            <span>Pair Desktop App</span>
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
            <span>Active Access Keys</span>
            <KeyRound size={14} />
          </div>
          <div className="pd-stat-val">{apiKeys.length}</div>
          <div className="pd-stat-meta">Issued for desktop &amp; API auth</div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Registered Machines</span>
            <Laptop size={14} />
          </div>
          <div className="pd-stat-val">{devices.length}</div>
          <div className="pd-stat-meta">Live agent &amp; Supabase node records</div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-top">
            <span>Blocked Blacklist</span>
            <ShieldAlert size={14} />
          </div>
          <div className="pd-stat-val">{blockedDevices.length}</div>
          <div className="pd-stat-meta">Revoked hardware access</div>
        </div>
      </div>

      {/* Authorized Access Keys */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Authorized Desktop &amp; API Keys</h2>
            <p className="pd-panel-desc">
              Cryptographic keys stored in Supabase used by Palama Desktop via `/auth/desktop`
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
                <th>Key Name</th>
                <th>Prefix</th>
                <th>Created</th>
                <th>Last Used</th>
                <th style={{ textAlign: "right" }}>Control</th>
              </tr>
            </thead>
            <tbody>
              {apiKeys.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#71717a", padding: 30 }}>
                    No active access keys yet. Pair Palama Desktop or generate a key above.
                  </td>
                </tr>
              ) : (
                apiKeys.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 600, color: "#ffffff" }}>{k.name}</td>
                    <td style={{ fontFamily: "var(--font-geist-mono), monospace", color: "#a1a1aa" }}>
                      {k.prefix}...
                    </td>
                    <td style={{ color: "#a1a1aa" }}>{formatDateShort(k.created_at)}</td>
                    <td style={{ color: "#a1a1aa" }}>{formatDateShort(k.last_used_at)}</td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="pd-btn-danger"
                        style={{ height: 30, padding: "0 12px", fontSize: "0.76rem" }}
                        disabled={processingAction === `revoke-${k.id}`}
                        onClick={() => handleRevokeKey(k.id)}
                      >
                        {processingAction === `revoke-${k.id}` ? "Revoking..." : "Revoke"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Registered Devices */}
      <section className="pd-panel">
        <div className="pd-panel-head">
          <div>
            <h2 className="pd-panel-title">Registered Machines</h2>
            <p className="pd-panel-desc">
              Live desktop runtimes and registered machines linked to your workspace
            </p>
          </div>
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
                  <td colSpan={6} style={{ textAlign: "center", color: "#71717a", padding: 30 }}>
                    No live desktop machine sessions detected right now. Launch Palama Desktop on your computer to report live session telemetry.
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

      {/* Create Real API / Desktop Key Modal */}
      {showKeyModal && (
        <div className="pd-modal-bg" onClick={() => setShowKeyModal(false)}>
          <div className="pd-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 600, color: "#ffffff" }}>
                Create Access Key
              </h3>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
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

            {!createdKeySecret ? (
              <form onSubmit={handleCreateKey} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.78rem", color: "#a1a1aa", marginBottom: 6 }}>
                    Key Label
                  </label>
                  <input
                    className="pd-input"
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g. Palama Desktop"
                    required
                  />
                </div>
                {keyError && (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "#fca5a5" }}>{keyError}</p>
                )}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="pd-btn-ghost" onClick={() => setShowKeyModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="pd-btn-primary" disabled={creatingKey}>
                    {creatingKey ? "Generating..." : "Generate Key"}
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "#a1a1aa" }}>
                  Copy this key now. For security, it will never be displayed again after you close this modal.
                </p>
                <code
                  style={{
                    display: "block",
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: "#050507",
                    border: "1px solid rgba(255,255,255,0.14)",
                    color: "#ffffff",
                    fontFamily: "var(--font-geist-mono), monospace",
                    fontSize: "0.82rem",
                    wordBreak: "break-all",
                  }}
                >
                  {createdKeySecret}
                </code>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    className="pd-btn-ghost"
                    onClick={() => handleCopySecret(createdKeySecret)}
                  >
                    {copiedSecret ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedSecret ? "Copied" : "Copy Key"}</span>
                  </button>
                  <button type="button" className="pd-btn-primary" onClick={() => setShowKeyModal(false)}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
