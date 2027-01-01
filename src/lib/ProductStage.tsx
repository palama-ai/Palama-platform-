"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, FileText, FolderClosed, Play, RotateCcw } from "lucide-react";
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
  const files = ["Atlas_02.pdf", "Forma_01.pdf", "Orbit_03.pdf", "Atlas_04.pdf"];
  return (
    <div className={s.stage}>
      {names.map((name, i) => (
        <article key={name} className={[s.desktop, s.browser, s.personal][i]}>
          <Link className={s.productLink} href={urls[i]}>
            <div className={s.artwork}>
              <Image src={["/brand/desk.webp", "/brand/chaouen.webp", "/brand/milo-friends.webp"][i]}
                alt="" width={1536} height={1024} sizes="(max-width: 700px) 90vw, 30vw" />
            </div>
            <div className={s.caption}>
              <div className={s.productName}><bdi>{name}</bdi><ArrowUpRight size={18} /></div>
              <h3>{copy.headings[i]}</h3>
              <p>{copy.descriptions[i]}</p>
              {i === 2 && <small>{copy.soon}</small>}
            </div>
          </Link>
          {i === 0 && <div className={s.demo}>
            <button type="button" aria-expanded={sorted} onClick={() => setSorted(!sorted)}>
              {sorted ? <RotateCcw size={15}/> : <Play size={14} fill="currentColor"/>}
              {sorted ? copy.reset : copy.example}
            </button>
            {sorted && <div className={s.example} aria-live="polite">
              <p>{copy.request}</p>
              <strong>{copy.folders}</strong>
              {clients.map(client => <div key={client}>
                <FolderClosed size={17} /> <bdi>{client}</bdi>
                {files.filter(file => file.startsWith(client)).map(file =>
                  <span key={file}><FileText size={14}/><bdi>{file}</bdi></span>)}
              </div>)}
            </div>}
          </div>}
        </article>
      ))}
    </div>
  );
}
