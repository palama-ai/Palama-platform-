"use client";

import React from "react";

export const MICROSOFT_STORE_URL = "https://apps.microsoft.com/detail/9PM0544GVWM6";
export const PALAMA_BROWSER_STORE_URL = "https://apps.microsoft.com/detail/9p7zl6gg3t5d?hl=en-US&gl=MA";

type BadgeSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<BadgeSize, { height: number; padX: number; icon: number; top: number; main: number; radius: number }> = {
  sm: { height: 42, padX: 14, icon: 22, top: 9.5, main: 15.5, radius: 7 },
  md: { height: 48, padX: 16, icon: 25, top: 10.5, main: 17.5, radius: 8 },
  lg: { height: 54, padX: 20, icon: 28, top: 11.5, main: 19.5, radius: 9 },
};

export function MicrosoftStoreBadge({
  href = MICROSOFT_STORE_URL,
  ariaLabel = "Get it from Microsoft",
  size = "md",
  fullWidth = false,
  className = "",
  style,
}: {
  href?: string;
  ariaLabel?: string;
  size?: BadgeSize;
  fullWidth?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const s = SIZE_MAP[size];

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={`ms-store-badge ${className}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(s.icon * 0.44),
        height: s.height,
        width: fullWidth ? "100%" : "auto",
        padding: `0 ${s.padX}px`,
        borderRadius: s.radius,
        background: "#000000",
        color: "#ffffff",
        border: "1px solid rgba(255, 255, 255, 0.24)",
        boxShadow: "0 6px 20px rgba(0, 0, 0, 0.22)",
        textDecoration: "none",
        fontFamily: "'Segoe UI', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        lineHeight: 1,
        transition: "transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease",
        userSelect: "none",
        flexShrink: 0,
        ...style,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-1px)";
        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.5)";
        e.currentTarget.style.boxShadow = "0 10px 26px rgba(0, 0, 0, 0.34)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.24)";
        e.currentTarget.style.boxShadow = "0 6px 20px rgba(0, 0, 0, 0.22)";
      }}
    >
      {/* Official 4-color Microsoft emblem */}
      <svg
        width={s.icon}
        height={s.icon}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, display: "block" }}
      >
        <rect x="1" y="1" width="10.2" height="10.2" fill="#F25022" />
        <rect x="12.8" y="1" width="10.2" height="10.2" fill="#7FBA00" />
        <rect x="1" y="12.8" width="10.2" height="10.2" fill="#00A4EF" />
        <rect x="12.8" y="12.8" width="10.2" height="10.2" fill="#FFB900" />
      </svg>

      <span
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          textAlign: "left",
        }}
      >
        <span
          style={{
            fontSize: s.top,
            fontWeight: 400,
            color: "#e4e4e7",
            letterSpacing: "0.01em",
            lineHeight: 1.05,
            marginBottom: 2,
          }}
        >
          Get it from
        </span>
        <span
          style={{
            fontSize: s.main,
            fontWeight: 600,
            color: "#ffffff",
            letterSpacing: "-0.02em",
            lineHeight: 1,
          }}
        >
          Microsoft
        </span>
      </span>
    </a>
  );
}

export default MicrosoftStoreBadge;
