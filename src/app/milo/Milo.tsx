import s from "./milo.module.css";

export default function Milo() {
  return (
    <svg className={s.mascot} viewBox="0 0 360 224" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="porcelain" x1=".25" y1="0" x2=".55" y2="1">
          <stop stopColor="#fff" /><stop offset=".62" stopColor="#eeefff" />
          <stop offset=".88" stopColor="#d4d6f6" /><stop offset="1" stopColor="#a7b4eb" />
        </linearGradient>
        <linearGradient id="shell" x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".6" stopColor="#eeefff" />
          <stop offset="1" stopColor="#c3caf3" />
        </linearGradient>
        <linearGradient id="glass" x2=".15" y2="1">
          <stop stopColor="#071022" /><stop offset="1" stopColor="#1c2649" />
        </linearGradient>
      </defs>
      <g className={s.body}>
        <rect x="16" y="22" width="328" height="180" rx="90" fill="url(#shell)" />
        <rect x="70" y="76" width="220" height="72" rx="36" fill="url(#glass)" />
        <g className={s.eyes} fill="url(#porcelain)">
          <ellipse cx="158" cy="112" rx="8" ry="15" />
          <ellipse cx="202" cy="112" rx="8" ry="15" />
          <circle cx="160" cy="106" r="3" fill="white" />
          <circle cx="204" cy="106" r="3" fill="white" />
        </g>
      </g>
    </svg>
  );
}
