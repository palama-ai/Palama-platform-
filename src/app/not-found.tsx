"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import styles from "./not-found.module.css";

function Orbit() {
  return (
    <div className={styles.illustration} aria-hidden="true">
      <svg viewBox="0 0 920 390">
        <defs>
          <linearGradient id="metal" x2="0" y2="1">
            <stop stopColor="#fff" />
            <stop offset=".38" stopColor="#dae6ff" />
            <stop offset=".78" stopColor="#97acdb" />
            <stop offset="1" stopColor="#44547d" />
          </linearGradient>
          <path id="four" fillRule="evenodd" d="M0 178 121 0H194V168H230V219H194V270H134V219H0ZM63 168H134V61Z" />
        </defs>
        <g fill="url(#metal)" stroke="#c6dcff" strokeWidth=".7">
          <use href="#four" x="32" y="60" />
          <use href="#four" x="658" y="60" />
        </g>
      </svg>
      <Image
        src="/black-hole.png"
        alt=""
        width={1536}
        height={1024}
        sizes="(max-width: 880px) 66vw, 560px"
        className={styles.blackHole}
        loading="eager"
      />
    </div>
  );
}

export default function NotFound() {
  return (
    <section className={styles.space}>
      <Orbit />
      <h1><span className="sr-only">404. </span>Lost in orbit.</h1>
      <p>We couldn’t find the page you’re looking for.</p>
      <div className={styles.actions}>
        <Link href="/"><ArrowLeft size={18} />Back home</Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event("palama:open-search"))}>
          <Search size={17} />Search site
        </button>
      </div>
    </section>
  );
}
