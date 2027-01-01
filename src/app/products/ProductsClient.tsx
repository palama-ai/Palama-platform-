import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import brand from "@/lib/Product.module.css";
import { MicrosoftStoreBadge } from "../components/ui/MicrosoftStoreBadge";
import s from "./ProductsClient.module.css";

const products = [
  { id: "co-worker", label: "Co-Worker", name: "Palama Co-Worker", category: "Desktop agent", href: "/download",
    description: "Give your Windows PC a task in plain English. Co-Worker can gather files, update a spreadsheet and show you what changed.",
    image: "/brand/desk.webp", action: "Explore Co-Worker" },
  { id: "browser", label: "Browser", name: "Palama Browser", category: "AI browser", href: "/browser",
    description: "Bring a second pair of eyes to your open tabs. Ask a question about a page or compare several sources in one table.",
    image: "/brand/chaouen.webp", action: "Explore Browser" },
  { id: "milo", label: "Milo", name: "Milo", category: "Personal assistant", href: "/milo",
    description: "A voice and chat assistant for everyday plans. Preview how Milo could pick up a conversation, remember a preference and remind you before you leave.",
    image: "/brand/milo-friends.webp", action: "Preview Milo" },
];

export default function ProductsClient() {
  return (
    <div className={brand.page}>
      <header className={s.header}>
        <h1>Our <span>products.</span></h1>
        <nav aria-label="Jump to product">
          {products.map(p => <a key={p.id} href={"#" + p.id}>{p.label}<ArrowDownRight size={17} /></a>)}
        </nav>
      </header>
      <div id="product-line">
        {products.map((p, index) => (
          <section key={p.id} id={p.id} className={s.panel} aria-labelledby={p.id + "-title"}>
            <div className={s.copy}>
              <div className={s.category}>{p.category} <span>{p.id !== "milo" ? "Windows" : "Coming soon"}</span></div>
              <h2 id={p.id + "-title"}>{p.name}</h2>
              <p>{p.description}</p>
              <div className={s.actions}>
                <Link href={p.href}>{p.action}<ArrowUpRight size={17} /></Link>
                {index === 0 && <MicrosoftStoreBadge size="sm" />}
              </div>
            </div>
            <div className={s.visual}>
              <Image src={p.image} alt="" fill priority={index === 0} sizes="(max-width: 850px) 95vw, 55vw" />
            </div>
          </section>
        ))}
      </div>
      <div className={s.end}>
        <h2>Start with a task.</h2>
        <Link href="/use-cases">Explore use cases <ArrowUpRight /></Link>
        <Link href="/pricing">Compare plans <ArrowUpRight /></Link>
      </div>
    </div>
  );
}
