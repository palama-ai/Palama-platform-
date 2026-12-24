import s from "./milo.module.css";

export default function Milo() {
  return (
    <svg className={s.mascot} viewBox="0 0 360 364" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="porcelain" x1=".25" y1="0" x2=".55" y2="1">
          <stop stopColor="#fff" /><stop offset=".62" stopColor="#eeefff" />
          <stop offset=".88" stopColor="#d4d6f6" /><stop offset="1" stopColor="#a7b4eb" />
        </linearGradient>
        <linearGradient id="limb" x1="0" y1="0" x2="1" y2=".3">
          <stop stopColor="#aab6eb" /><stop offset=".52" stopColor="#fff" /><stop offset="1" stopColor="#d9dcff" />
        </linearGradient>
        <linearGradient id="glass" x2=".15" y2="1">
          <stop stopColor="#071022" /><stop offset="1" stopColor="#1c2649" />
        </linearGradient>
        <g id="shoe">
          <path d="M-13 0Q-18 -15 0 -14Q13 -15 12 1" fill="url(#porcelain)" />
          <path d="M-13 -6Q-43 -5 -43 16Q-19 22 15 15L12 -4Q7 3 -13 -6Z" fill="url(#porcelain)" stroke="#e0e4ff" />
          <path d="M-43 14Q-19 18 15 11" stroke="white" strokeWidth="3" />
          <path d="M-27 -2l10 3m-3 -6 9 3" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </g>
      </defs>
      <path d="M154 207L138 326M213 196L221 325" stroke="url(#limb)" strokeWidth="11" />
      <use href="#shoe" transform="translate(138 326)" />
      <use href="#shoe" transform="translate(221 326) scale(-1 1)" />
      <g className={s.body}>
        <g className={s.wave}>
          <path d="M87 182Q44 179 34 141" stroke="url(#limb)" strokeWidth="10" />
          <g transform="translate(34 139) rotate(-18)">
            <path d="M-13 -5Q-22 -14 -20 -34Q-17 -42 -12 -34L-9 -24L-9 -42Q-4 -50 0 -42V-25L4 -42Q10 -48 13 -39L10 -20L18 -27Q27 -31 25 -20L13 -4Q0 6 -13 -5Z" fill="url(#porcelain)" />
            <path d="M-8 -2H9" stroke="#dbe0ff" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>
        <path d="M270 179Q308 206 305 247" stroke="url(#limb)" strokeWidth="10" />
        <path d="M294 242Q300 235 314 241Q328 250 319 276Q314 288 309 280Q300 290 298 279L300 263Q288 277 285 268Q283 260 294 242Z" fill="url(#porcelain)" />
        <path d="M296 240L313 238" stroke="white" strokeWidth="5" strokeLinecap="round" />
        <path d="M80 190L77 290L146 228Q154 221 154 209V168" stroke="url(#limb)" strokeWidth="10" strokeLinejoin="round" />
        <path d="M129 76H237C274 76 274 129 237 129H129C95 129 95 76 129 76Z" fill="url(#glass)" />
        <path d="M66 93L118 42Q133 25 171 25H247C310 25 339 82 316 139Q280 220 169 215Q158 215 166 205L197 173H104Q80 173 75 195Q68 172 84 157L110 133Q117 126 135 126H237C271 126 271 79 237 79H128Q94 79 68 96Q61 100 66 93Z" fill="url(#porcelain)" stroke="#eef0ff" strokeWidth="1.5" />
        <g className={s.eyes} fill="url(#porcelain)">
          <ellipse cx="159" cy="102" rx="8" ry="15" />
          <ellipse cx="203" cy="102" rx="8" ry="15" />
          <circle cx="161" cy="96" r="3" fill="white" />
          <circle cx="205" cy="96" r="3" fill="white" />
        </g>
      </g>
    </svg>
  );
}
