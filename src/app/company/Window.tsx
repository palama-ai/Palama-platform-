// An arched window over the Atlas, drawn in the shapes of the Darna mark.
export default function AtlasWindow() {
  const night = "#141827", blue = "#4c63f5", orange = "#ff955c", mint = "#78d8bd", ivory = "#f7f4ef";
  const panes = "M114 403V205Q114 97 286 28Q458 97 458 205V403Z";
  return (
    <svg viewBox="0 0 580 456" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="atlas-view"><path d={panes} /></clipPath>
        <pattern id="atlas-tiles" width="44" height="44" patternUnits="userSpaceOnUse" y="9">
          <path fill={ivory} d="M0 0h44v44H0z" />
          <path fill={blue} d="M22 0l6 8h8v8l8 6-8 6v8h-8l-6 8-6-8H8v-8l-8-6 8-6V8h8z" />
          <path fill={ivory} d="M22 12l10 10-10 10-10-10z" />
          <circle cx="22" cy="22" r="4" fill={orange}/>
          <path fill={night} d="M-6 0L0 6 6 0 0-6zm44 0 6 6 6-6-6-6zM-6 44l6 6 6-6-6-6zm44 0 6 6 6-6-6-6z"/>
        </pattern>
      </defs>
      <path d="M70 406V204Q70 75 286 1Q502 75 502 204V406Z" fill={blue}/>
      <path d="M94 406V204Q94 87 286 16Q478 87 478 204V406" stroke="#9fbfff" strokeWidth="5"/>
      <g clipPath="url(#atlas-view)">
        <path d={panes} fill="#ffd8b7" />
        <circle cx="294" cy="173" r="80" fill="#ff7c3e" />
        <g fill={ivory}>
          <path d="M110 162h128a12 12 0 0 0-12-12h-15a22 22 0 0 0-43 0h-46a12 12 0 0 0-12 12Z"/>
          <rect x="314" y="184" width="125" height="8" rx="4" />
          <rect x="168" y="172" width="44" height="5" rx="2.5" />
        </g>
        <path d="M92 256l89-68 60 40 81-69 69 58 90-25v165H92Z" fill="#a7a8ff"/>
        <path d="M241 228l81-69 66 56-51-21-18 12-12-14Z" fill={ivory}/>
        <path d="M103 245l100-28 55 29 84-34 133 44v140H103Z" fill={blue}/>
        <path d="M80 283h71v-14h30v-38h12v-8h15v8h14v48h74v-21h20v-11h42v39h130v100H80Z" fill="#ec643b"/>
        <path d="M135 303h95v-36h34v-8h10v8h8v-8h10v8h10v56h23v-30h46v-63h30v65h82v90H135Z" fill={orange}/>
        <path d="M265 281v13m15-13v13m-15 10v12m15-12v12m105-68v17M340 306v11m10-11v11" stroke={night} strokeWidth="5"/>
        <path d="M107 353l126-28 97 18 139-53v141H107Z" fill={night}/>
        <path d="M234 101q15-3 22 9 3-14 20-19m44 40q11-6 18 2 3-10 15-12" stroke={night} strokeWidth="4" strokeLinecap="round"/>
      </g>
      <g fill={night}>
        <path d="M433 359q38-79 3-176 16-5 18 2 26 107 7 174z"/>
        <path d="M445 195q-52-52-114-7 72-9 114 7m0-7q-10-63-72-75 49 42 72 75m-3 0q-2-68 63-81-39 36-63 81m3 3q40-59 111-38-61 7-111 38m0-1q76-31 102 37-65-35-102-37m0 1q-53 0-70 58 47-47 70-58"/>
      </g>
      <path d="M104 388Q61 337 7 339q24 64 97 49M94 372Q19 321 36 254q54 29 58 118M88 371q20-96 77-113-10 81-77 113" fill={mint} />
      <path d="M95 395q-13-61-46-111m45 109q8-55 50-107M87 383l-59-32" stroke={night} strokeWidth="3" strokeLinecap="round"/>
      <rect x="38" y="380" width="495" height="57" rx="11" fill={night}/>
      <rect x="46" y="383" width="479" height="45" rx="5" fill="url(#atlas-tiles)" />
      <g stroke={night} strokeWidth="6" strokeLinejoin="round">
        <path d="M211 363l-28-118q-2-15 12-15h176q14 0 17 14l27 119" fill={blue}/>
        <path d="M216 362l-26-115q-1-8 8-8h160q10 0 12 9l26 114" fill="#c7d4ff" stroke="none"/>
        <path d="M148 362h280q0 17-18 17H167q-19 0-19-17Z" fill={ivory}/>
      </g>
      <g transform="translate(267 281) scale(.29)">
        <path fill={blue} d="M0 138l11-78C16 23 45 0 82 0c39 0 66 26 66 62 0 40-31 68-76 68-27 0-27-36 0-36 42 0 55-46 10-67-24 10-30 24-33 37l-10 79c-3 26-41 24-39-5Z"/>
        <circle cx="80" cy="64" r="19" fill={orange}/>
      </g>
      <path d="M107 305h66l-10 72h-47z" fill={ivory} stroke={night} strokeWidth="5" strokeLinejoin="round"/>
      <path d="M114 324h51l-6 48h-39z" fill={orange}/>
      <path d="M143 327q-33-5-28-30 29 3 28 30m-1 0q-2-38 29-47 6 31-29 47" fill={mint} stroke={night} strokeWidth="4"/>
      <path d="M43 68q0 22 23 24-23 2-23 24-2-22-24-24 22-2 24-24M515 260q0 23 24 25-24 2-24 25-2-23-25-25 23-2 25-25" fill={orange}/>
      <circle cx="489" cy="63" r="14" fill={mint}/>
    </svg>
  );
}
