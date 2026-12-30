"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, FileText, FolderClosed, Play, RotateCcw } from "lucide-react";
import Milo from "@/app/milo/Milo";
import s from "./LabHome.module.css";

type Props = {
  names: string[];
  urls: string[];
  copy: {
    headings: string[]; descriptions: string[]; soon: string; note: string;
    request: string; folders: string; example: string; reset: string;
  };
};

export default function ProductStage({ names, urls, copy }: Props) {
  const [sorted, setSorted] = useState(false);
  const clients = ["Forma", "Atlas", "Orbit"];
  const files = sorted ? clients : ["Atlas_02.pdf", "Forma_01.pdf", "Orbit_03.pdf", "Atlas_04.pdf"];
  const Item = sorted ? FolderClosed : FileText;
  return (
    <div className={s.stage}>
      {names.map((name, i) => (
        <article key={name} className={[s.desktop, s.browser, s.personal][i]}>
          <div className={s.caption}>
            <Link href={urls[i]}><bdi>{name}</bdi><ArrowUpRight size={18} /></Link>
            {i === 2 && <small>{copy.soon}</small>}
            <h3>{copy.headings[i]}</h3>
            <p>{copy.descriptions[i]}</p>
            {i === 0 && <button type="button" onClick={() => setSorted(!sorted)}>
              {sorted ? <RotateCcw size={15}/> : <Play size={15} fill="currentColor"/>}
              {sorted ? copy.reset : copy.example}
            </button>}
          </div>
          {i === 0 && <div className={s.example}>
            <div className={s.bar}><i/><i/><i/><bdi>Palama Co-Worker</bdi></div>
            <p>{copy.request}</p>
            <div aria-live="polite" aria-atomic="true">
              {sorted && <strong>{copy.folders}</strong>}
              <div className={s.files} key={String(sorted)}>
                {files.map(file => <div key={file}><Item strokeWidth={1.4} /><bdi>{file}</bdi></div>)}
              </div>
            </div>
          </div>}
          {i === 1 && <Image src="/browser/screenshot-assistant-markdown.png" width={1280} height={720} alt="Palama Browser assistant comparing trending TypeScript AI projects in a structured table" unoptimized />}
          {i === 2 && <div className={s.chat}><span>{copy.note}</span><Milo /></div>}
        </article>
      ))}
    </div>
  );
}
