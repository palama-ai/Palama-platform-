// A single scalable backdrop. The sample document stays live, selectable HTML.
export default function Medina() {
  return (
    <svg viewBox="0 0 620 470" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <g id="case-palm" fill="currentColor">
          <path d="M-5 190Q18 70-2 0H6Q29 86 11 190Z" />
          <path d="M2 4Q-39-40-85-3Q-30-14 2 4M0 0Q-5-50-53-55Q-19-31 0 0M-2 2Q-6-52 37-69Q9-23-2 2M0 2Q32-57 81-30Q46-33 0 2M-1 1Q54-22 73 27Q39 3-1 1M0 1Q-34-5-48 52Q-20 20 0 1M0 1Q31-6 39 43Z"/>
        </g>
        <path id="case-arch" d="M0 45V18Q0 7 12 0Q24 7 24 18V45Z"/>
      </defs>
      <circle cx="515" cy="103" r="76" fill="#ff995c" />
      <path d="M0 67H173a10 10 0 0 0-10-10h-20a19 19 0 0 0-34-10 32 32 0 0 0-59 10H0ZM228 48h84a10 10 0 0 0-10-10h-8q-12-22-26 0h-30a10 10 0 0 0-10 10" fill="#fff" opacity=".77"/>
      <path d="M342 38q16-8 25 4 4-15 24-14m-4 35q9-6 19 2 3-11 17-12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
      <path d="M0 294l104-65 50 27 117-97 132 85 49-39 87 49 81-43v259H0Z" fill="#7598fc"/>
      <path d="M0 256l118 74 110-42 165-53 93 76 134-48v207H0Z" fill="#4c63f5"/>
      <path d="M0 365h55v-36h52v-26h61v55h102v-34h54v-45h53v58h48v-23h60v59h65v-82h70v180H0Z" fill="#f77944"/>
      <path d="M0 413h89v-38h128v-37h61v51h136v-31h70v34h65v-51h71v129H0Z" fill="#ffb97e"/>
      <g fill="#28347b">
        {[106,148,190,434,469,565,600].map(x => <use key={x} href="#case-arch" x={x} y="399" />)}
      </g>
      <g transform="translate(22 195)">
        <path fill="#ffc58f" d="M0 25H48V226H0ZM12 3H36V28H12Z" />
        <path fill="#ef6f37" d="M0 25H14V226H0ZM12 3H20V28H12Z"/>
        <path stroke="currentColor" strokeWidth="5" d="M-5 25H53M24-29V3M-2 99H50M-2 89H50"/>
        <circle cx="24" cy="-9" r="8" fill="#ff955c"/>
        <circle cx="24" cy="-25" r="5" fill="#ff955c"/>
        <use href="#case-arch" transform="translate(20 40) scale(.86)" fill="#28347b"/>
      </g>
      <g fill="currentColor">
        <use href="#case-palm" transform="translate(594 175) scale(-1.31 1.5)"/>
        <use href="#case-palm" transform="translate(19 352) scale(.93)"/>
        <path d="M-4 410q86 2 159 45l-2-21q99-25 171-5l17-14q85 5 116 40l53-22 113-33v70H0Z"/>
      </g>
      <path d="M0 402q42-30 88-10l-22 13q72-11 122 63H0ZM620 346q-59 9-81 71l-3-25q-32 14-52 80h136Z" fill="#78d8bd"/>
      <path d="M620 384q-27 14-38 55l-7-21q-24 13-40 54h85ZM0 424q45-5 96 46H0Z" fill="#16806c"/>
    </svg>
  );
}
