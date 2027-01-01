import { useId } from "react";
import type { PlanKey } from "@/lib/plans";

// Three windows on Morocco, drawn at the same scale as the PalamaLab doorway.
export default function PlanArt({ plan }: { plan: PlanKey }) {
  const id = useId();
  const arch = "M12 99V52Q12 20 58 3Q104 20 104 52V99Z";
  return (
    <svg viewBox="0 0 116 104" fill="none" aria-hidden="true">
      <defs><clipPath id={id}><path d={arch} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        {plan === "access" ? <>
          <path fill="#8ee1c9" d="M0 0h116v100H0z"/>
          <circle cx="70" cy="41" r="16" fill="#fff8dd"/>
          <path d="M8 59Q41 43 74 63T110 53V100H8Z" fill="#ffad78"/>
          <path d="M8 75Q39 77 72 62T110 56V100H8Z" fill="#ff8651"/>
          <path d="M8 81Q35 65 71 83L111 98V105H8Z" fill="#146357"/>
          <path d="M44 85Q35 56 42 41" stroke="#173833" strokeWidth="5" strokeLinecap="round"/>
          <path d="M41 45Q26 46 23 64Q39 60 41 45M41 45Q43 57 57 62Q56 50 41 45M41 45Q29 29 15 41Q27 48 41 45M41 45Q48 28 63 37Q55 45 41 45M41 45Q45 28 31 22Q29 37 41 45" fill="#173833"/>
          <path d="M37 98Q65 73 109 78V104H30Z" fill="#208574"/>
        </> : plan === "flow" ? <>
          <path fill="#b0d7ff" d="M0 0h116v100H0z"/>
          <circle cx="75" cy="40" r="17" fill="#ff9256"/>
          <path d="M0 60H116V99H0Z" fill="#4963ef"/>
          <path d="M2 65Q19 54 40 66T88 63T123 63V100H2Z" fill="#66dfc1"/>
          <path d="M55 18V75" stroke="#141827" strokeWidth="2.5" strokeLinecap="round"/>
          <path d="M51 23L21 65Q38 59 51 63Z" fill="#fffcf5"/>
          <path d="M59 27L80 65Q68 62 59 63Z" fill="#fff2cc"/>
          <path d="M22 68H85L73 81H33Z" fill="#182955"/>
          <path d="M2 80Q19 68 40 78T87 76T123 75V103H2Z" fill="#3043a6"/>
          <path d="M8 84Q31 82 46 90T91 88T117 86V101H8Z" fill="#142761"/>
          <path d="M70 81Q80 81 88 77M30 89L38 92" stroke="#def5fd" strokeWidth="2.5" strokeLinecap="round"/>
        </> : <>
          <path fill="#283682" d="M0 0h116v100H0z"/>
          <circle cx="52" cy="35" r="16" fill="#fff4d1"/>
          <circle cx="60" cy="29" r="15" fill="#283682"/>
          <path d="M77 32Q78 40 85 40Q78 41 77 49Q76 41 69 40Q76 39 77 32M33 46L34 50L38 51L34 52L33 56L32 52L28 51L32 50Z" fill="#ffb16b"/>
          <circle cx="61" cy="17" r="1.6" fill="white"/><circle cx="88" cy="53" r="1.6" fill="white"/>
          <path d="M0 75L22 57L48 77L72 54L114 78V105H0Z" fill="#8799fa"/>
          <path d="M4 94L51 50L99 100Z" fill="#ff955c"/>
          <path d="M51 50L46 88L99 100Z" fill="#d55437"/>
          <path d="M34 66L51 50L65 65L54 61L49 65L46 61Z" fill="#fff8ec"/>
          <path d="M6 96L31 75L56 95L90 67L122 94V105H0Z" fill="#19204b"/>
        </>}
      </g>
    </svg>
  );
}
