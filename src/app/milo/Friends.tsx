import MiloStar from "./MiloStar";
import s from "./milo.module.css";

const ink = "#141827";
const faces = {
  pink: ["#ff89b9","M22 150a128 125 0 1 0 256 0a128 125 0 1 0-256 0"],
  mint: ["#89e7c9","M84 28H216Q281 28 281 93V207Q281 272 216 272H84Q19 272 19 207V93Q19 28 84 28Z"],
  blue: ["#82a8ff","M108 51Q150 -13 192 51L280 202Q313 262 246 262H54Q-13 262 20 202Z"],
  lilac: ["#c9b4ff","M116 37Q150 -21 184 37Q192 54 212 46Q272 27 254 88Q246 108 263 116Q322 150 263 184Q246 192 254 212Q272 273 212 254Q192 246 184 263Q150 321 116 263Q108 246 88 254Q28 273 46 212Q54 192 37 184Q-22 150 37 116Q54 108 46 88Q28 27 88 46Q108 54 116 37Z"],
  white:["#ece9ff","M91 60H209a90 90 0 0 1 0 180H91a90 90 0 0 1 0-180Z"]
};

export type Friend = "star" | keyof typeof faces;

export default function Friends({name}: {name: Friend}) {
  if (name === "star") return <MiloStar />;

  const [color, path] = faces[name];
  return <svg viewBox="-12 -32 324 340" aria-hidden="true" fill={color} stroke={ink} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
    <path d={path}/>
    <g transform={name==="blue"?"translate(0 30)":""}>
      <rect x="66" y="108" width="168" height="84" rx="42" fill={ink}/>
      <g className={s.look} stroke="#fff9eb" strokeWidth="11" fill="none">
        {name==="lilac" ? <path d="M97 156q15 -30 30 0M173 156q15 -30 30 0"/> :
        name==="white" ? <path d="M98 137l29 13-29 13m104 -26-29 13 29 13"/> :
        <><ellipse cx="114" cy="150" rx="11" ry="23" fill="#fff9eb" stroke="none"/>
        {name==="pink"?<path d="M201 136l-28 14 28 14"/>:<ellipse cx="186" cy="150" rx="11" ry="23" fill="#fff9eb" stroke="none"/>}</>}
      </g>
      {name==="lilac" && <g fill="none" stroke="#ffbd22" strokeWidth="7"><circle cx="110" cy="150" r="38"/><circle cx="190" cy="150" r="38"/><path d="M148 149h4m-94 -6h13m158 0h13"/></g>}
    </g>
    {name==="pink" && <g fill="#ff4e88" transform="rotate(12 154 40)"><path d="M145 32Q78 -18 80 39T145 51M160 32Q227 -18 225 39T160 51"/><circle cx="152" cy="42" r="19"/></g>}
    {name==="mint" && <g transform="rotate(10 150 242)"><rect x="107" y="185" width="86" height="118" rx="15" fill="#303551"/><circle cx="123" cy="202" r="7" fill="#ff955c"/></g>}
    <circle cx={name==="mint"?102:61} cy="242" r="26"/>
    <circle cx={name==="mint"?198:239} cy="242" r="26"/>
  </svg>
}
