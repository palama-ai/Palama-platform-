import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { isAdminUser } from "@/lib/security";
import AdminDashboardView from "@/app/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?next=/admin");
  }

  if (!isAdminUser(user)) {
    redirect("/dashboard");
  }

  return (
    <div
      style={
        {
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          background:
            "radial-gradient(ellipse 75% 38% at 50% -8%, rgba(255, 255, 255, 0.055) 0%, rgba(0, 0, 0, 0) 70%), #000000",
          color: "#ffffff",
          "--bg-base": "#000000",
          "--bg-elevated": "#09090b",
          "--bg-surface": "#121215",
          "--border-subtle": "rgba(255, 255, 255, 0.09)",
          "--border-hover": "rgba(255, 255, 255, 0.24)",
          "--text-primary": "#ffffff",
          "--text-secondary": "#d4d4d8",
          "--text-muted": "#71717a",
          "--signal": "#ffffff",
        } as React.CSSProperties
      }
    >
      <header
        style={{
          height: 64,
          padding: "0 28px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(0,0,0,0.78)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          position: "sticky",
          top: 0,
          zIndex: 30,
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            height: "100%",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 9,
                color: "#fff",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "0.94rem",
                letterSpacing: "0.04em",
              }}
            >
              <Image src="/logo.png" alt="Palama" width={22} height={22} style={{ objectFit: "contain" }} />
              <span>PALAMA</span>
            </Link>

            <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)" }} />

            <nav style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              {[
                { href: "/dashboard", label: "Overview", active: false },
                { href: "/dashboard/devices", label: "Devices", active: false },
                { href: "/admin", label: "Admin", active: true },
                { href: "/admin/product-intelligence", label: "Product Intelligence", active: false },
              ].map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    height: 34,
                    padding: "0 13px",
                    borderRadius: 9999,
                    fontSize: "0.84rem",
                    fontWeight: tab.active ? 600 : 500,
                    color: tab.active ? "#09090b" : "#8b8b93",
                    background: tab.active ? "#ffffff" : "transparent",
                    textDecoration: "none",
                  }}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: "0.8rem", color: "#71717a" }}>{user.email}</span>
            <Link
              href="/dashboard"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 34,
                padding: "0 13px",
                borderRadius: 9999,
                border: "1px solid rgba(255,255,255,0.14)",
                color: "#e4e4e7",
                textDecoration: "none",
                fontSize: "0.8rem",
                fontWeight: 500,
              }}
            >
              <ArrowLeft size={13} />
              <span>Workspace</span>
            </Link>
          </div>
        </div>
      </header>

      <AdminDashboardView />
    </div>
  );
}
