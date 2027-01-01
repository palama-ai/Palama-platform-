export default function Skyline() {
  return <svg viewBox="0 0 484 196" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <defs>
      <path id="roof" d="M0 41V17Q0 7 11 0Q22 7 22 17V41Z" />
      <g id="palmtree" fill="#172861">
        <path d="M-8 170Q12 80 0 0H5Q21 78 6 170Z"/>
        <path d="M3 5Q-27-40-71 1Q-32-10 3 5M1 5Q-10-55-49-54Q-16-33 1 5M0 5Q0-46 42-50Q13-27 0 5M0 6Q48-31 69 17Q42 0 0 6M0 6Q39 7 41 49Q28 23 0 6M0 5Q-32-4-53 38Q-22 13 0 5M0 4Q-15 14-15 48Q2 26 0 4"/>
      </g>
    </defs>
    <circle cx="263" cy="99" r="70" fill="#ff955c"/>
    <g fill="#fffdf8">
      <path d="M73 61H183a13 13 0 0 0-18-10 26 26 0 0 0-47-8 17 17 0 0 0-20 9Q80 46 73 61Z"/>
      <path d="M273 77h122a17 17 0 0 0-22-13 29 29 0 0 0-50 0 25 25 0 0 0-27 4q-16-3-23 9Z"/>
    </g>
    <path d="M42 196 206 107 224 113 294 94 332 113 403 85 484 100V196" fill="#b3bfff"/>
    <path d="M80 196Q207 111 303 129T484 93V196" fill="#8399ff"/>
    <path d="M62 196 148 161V140H208V119H255V152H359V132H430V115H484V196" fill="#4c63f5"/>
    <g transform="translate(326 66)">
      <path d="M0 130V19H38V130M9 17V0H28V17" fill="#ff955c"/>
      <path d="M-4 16H42V22H-4ZM8 0V-5H30V0" fill="#172861"/>
      <path d="M19-6V-31" stroke="#172861" strokeWidth="2"/>
      <circle cx="19" cy="-15" r="6" fill="#ff955c"/><circle cx="19" cy="-26" r="3" fill="#ff955c"/>
      <use href="#roof" transform="translate(8 38)" fill="#182864"/>
      <path d="M0 26H38V31H0M0 86H38V91H0" fill="#fff3d5"/>
    </g>
    <use href="#palmtree" transform="translate(435 54) rotate(8)"/>
    <path d="M116 196V169H176V158H262V147H312V174H389V146H484V196" fill="#78d8bd"/>
    <path d="M156 196V169H216V142H278V196M351 196V165H406V196M401 196V182H484V196" fill="#fff3d5"/>
    <path d="M210 137h74v8h-74M343 159h68v7h-68" fill="#ff955c"/>
    <g fill="#172861">
      <use href="#roof" x="235" y="156"/><use href="#roof" x="367" y="173"/>
      <path d="M187 177h9v14h-9M290 159h9v14h-9M145 148h7v10h-7"/>
    </g>
    <use href="#palmtree" transform="translate(134 105) rotate(-14) scale(.62)"/>
    <path d="M202 54q8-6 16 2 7-10 16-7M179 24q9-3 14 4 5-8 14-6M252 18q6-4 11 2 4-7 13-5" fill="none" stroke="#182864" strokeWidth="3.5" strokeLinecap="round"/>
  </svg>;
}
