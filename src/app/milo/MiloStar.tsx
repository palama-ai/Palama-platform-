import s from "./milo.module.css";

function Embroidery({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="none" stroke="#fff4dc" strokeWidth="4.5">
      <path d="M-17-17H17V17H-17ZM0-24L24 0 0 24-24 0Z" />
      <path d="M0-7L6 0 0 7-6 0Z" fill="#fff4dc" stroke="none" />
    </g>
  );
}

export default function MiloStar() {
  return (
    <svg viewBox="0 0 660 615" aria-hidden="true" fill="#ffc410" stroke="#141827"
      strokeWidth="11" strokeLinejoin="round" strokeLinecap="round">
      <g className={s.wave}>
        <path d="M465 395C528 383 573 357 599 315C620 281 608 248 578 237C546 225 512 247 516 284C500 313 481 322 455 332Z" />
      </g>
      <g className={s.cheer} fill="#ff862b" stroke="none">
        <path d="M521 141L535 93C541 73 569 83 560 103L537 147C532 156 518 152 521 141Z" />
        <path d="M550 155L583 111C596 95 620 116 604 131L562 168C554 174 544 164 550 155Z" />
        <path d="M572 180L616 155C637 144 648 175 628 181L578 196C568 199 562 185 572 180Z" />
      </g>

      <path d="M229 516C194 543 194 575 236 579C264 582 307 575 313 556C319 538 302 519 288 505Z" />
      <path d="M394 478C395 512 367 525 381 549C393 570 466 578 484 560C504 539 473 512 451 501Z" />
      <path d="M132 286C115 298 74 311 77 351C80 387 121 396 157 408C178 415 178 421 182 456C186 494 190 539 240 538C277 537 310 511 342 482C353 472 360 470 374 479C410 504 469 533 499 502C527 474 510 423 490 364C486 351 489 344 495 330L524 263C549 207 520 166 470 171C441 173 420 181 406 185C396 188 392 184 382 172L366 154C275 163 187 215 132 286Z" />

      <g fill="#141827" stroke="none">
        <path d="M217 348C203 301 235 268 280 255C313 245 374 227 406 224C446 220 472 238 480 271C488 308 465 337 431 346L296 381C255 392 226 378 217 348Z" />
        <g className={s.look} fill="none" stroke="#fff7e9" strokeWidth="17">
          <path d="M271 331C278 292 319 283 338 311" />
          <path d="M380 300C386 264 427 258 445 285" />
        </g>
      </g>
      <path d="M222 401C215 370 158 375 145 418C133 459 170 489 215 474C245 465 262 437 248 413C242 403 231 397 222 401Z" />

      {/* The curved hem follows the top of the star. */}
      <path fill="#e91838" d="M133 129C151 96 222 55 259 60C275 61 284 69 298 83L377 164C309 181 214 232 140 279Z" />
      <g stroke="#fff4dc" strokeWidth="6" fill="none">
        <path d="M140 156Q212 102 291 85M146 243Q251 172 350 144" />
        <path strokeWidth="4" d="M166 155l5-6 6 1 4-6m44-26 5-5 6 1 5-5m-54 99 5-6 6 1 4-6m35-17 6-6 6 1 5-6m47-18 5-6 6 1 5-6" />
      </g>
      <Embroidery x={168} y={188} angle={-29} />
      <Embroidery x={219} y={156} angle={-26} />
      <Embroidery x={276} y={128} angle={-21} />
      <g className={s.tassel} fill="#3046ad" strokeWidth="8">
        <path d="M113 150C112 126 130 110 142 122C150 130 144 146 139 155Z" />
        <path d="M109 159C99 198 79 250 50 286Q49 295 65 296Q62 304 84 307Q86 317 104 314Q115 321 126 314Q140 320 151 312L137 158Z" />
        <path fill="none" d="M117 163Q105 236 65 296M124 165Q114 250 84 307M130 164L104 314M134 164L126 314" />
        <path d="M105 165C100 141 145 137 141 165Q123 154 105 165Z" />
      </g>
    </svg>
  );
}
