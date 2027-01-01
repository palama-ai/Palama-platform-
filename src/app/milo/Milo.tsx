import { useId } from "react";
import s from "./milo.module.css";

export default function Milo({ happy = false }: { happy?: boolean }) {
  const id = useId();
  return (
    <svg className={s.mascot} viewBox="0 0 220 140" aria-hidden="true">
      <defs>
        <linearGradient id={id + "shell"} x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".34" stopColor="#f3f6ff" />
          <stop offset=".74" stopColor="#c5d6ff" />
          <stop offset="1" stopColor="#869fe9" />
        </linearGradient>
        <linearGradient id={id + "screen"} x2=".32" y2="1">
          <stop stopColor="#27365b" /><stop offset=".55" stopColor="#0d172e" /><stop offset="1" stopColor="#101d42" />
        </linearGradient>
      </defs>
      <g transform="rotate(-6 105 72)">
        <rect x="7" y="19" width="190" height="114" rx="57" fill={`url(#${id}shell)`} stroke="#fff" strokeWidth="2" />
        <rect x="10" y="22" width="184" height="107" rx="53.5" fill="none" stroke="#fff" opacity=".38" strokeWidth="2" />
        <rect x="31" y="46" width="145" height="61" rx="30.5" fill={`url(#${id}screen)`} stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
        <g className={s.eyes} fill="#f8fcff">
          {happy ? <path d="M69 80q10-20 20 0m30 0q10-20 20 0" fill="none" stroke="#f8fcff" strokeWidth="7" strokeLinecap="round" /> :
            <><ellipse cx="83" cy="76" rx="6" ry="13" /><ellipse cx="126" cy="76" rx="6" ry="13" /></>}
        </g>
      </g>
      <path d="M179 19l4-14m12 24 14-12m-6 27 13-1" stroke="#ff884a" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
