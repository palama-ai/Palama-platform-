"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Laptop, LayoutDashboard, LogOut, Menu, Search, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import LanguageMenu from "@/lib/LanguageMenu";
import { type Language } from "@/lib/locales";
import Wordmark from "@/lib/Wordmark";
import { products } from "@/lib/productMarks";
import Skyline from "@/app/dashboard/_components/Skyline";
import { menuLinks } from "./menuLinks";
import s from "./Navigation.module.css";

export function Navigation() {
  const path = usePathname() ?? "/";
  if (/^\/(dashboard|auth|admin|onboarding)(\/|$)/.test(path)) return null;
  return <SiteMenu key={path} path={path} lang="en" search />;
}

export function SiteMenu({ path, lang, search = false }: { path: string; lang: Language; search?: boolean }) {
  const { t, groups, url } = menuLinks(lang);
  const [active, setActive] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [email, setEmail] = useState("");
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const showLinks = !(email && path.startsWith("/platform"));
  const close = () => { setActive(null); setDrawer(false); };

  useEffect(() => {
    const { auth } = createClient();
    const { data } = auth.onAuthStateChange((_, session) => setEmail(session?.user.email ?? ""));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const size = window.matchMedia("(max-width: 1080px)");
    const dismiss = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) close();
    };
    const escapeHover = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !header.current?.contains(event.target as Node)) close();
    };
    size.addEventListener("change", close);
    document.addEventListener("keydown", escapeHover);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      size.removeEventListener("change", close);
      document.removeEventListener("keydown", escapeHover);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [drawer]);

  const logout = async () => {
    close();
    await createClient().auth.signOut();
    window.location.assign(url("/"));
  };
  const accountLinks = email ? <>
    <bdi className={s.address}>{email}</bdi>
    <Link href="/dashboard"><LayoutDashboard size={17}/>{t.dashboard}</Link>
    <Link href="/dashboard/devices"><Laptop size={17}/>{t.devices}</Link>
    <button type="button" onClick={logout}><LogOut size={17}/>{t.logout}</button>
  </> : <>
    <Link href="/auth/login">{t.login}</Link>
    <Link href="/auth/signup" className={s.signup}>{t.signup}</Link>
  </>;

  return <header ref={header} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}
    className={[s.header, lang !== "en" && s.sticky, path === "/creators" && s.creators].filter(Boolean).join(" ")}
    onClick={e => { if ((e.target as Element).closest("a")) close(); }}
    onKeyDown={e => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (drawer) trigger.current?.focus();
      else if (active) header.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus();
      close();
    }}
    onPointerLeave={e => { if (e.pointerType === "mouse" && !drawer && active !== "account" && !header.current?.querySelector(":focus-visible")) setActive(null); }}>
    <div className={s.bar}>
      <Link className={s.logo} href={url("/")} aria-label="PalamaLab" onMouseEnter={() => !drawer && setActive(null)}><Wordmark/></Link>
      <div className={s.tools} onMouseEnter={() => !drawer && setActive(null)}>
        <div onFocus={() => !drawer && setActive(null)}>
          <LanguageMenu lang={lang} path={path}/>
        </div>
        {search && <button type="button" className={s.round} aria-label="Search Palama" title="Search (Ctrl+K)"
          onClick={() => {close(); window.dispatchEvent(new Event("palama:open-search"));}}><Search size={18}/></button>}
        <button className={s.toggle} type="button" ref={trigger} aria-expanded={drawer} aria-controls="site-menu"
          aria-label={drawer ? t.close : t.open} onClick={() => {
            if (drawer) close();
            else {setDrawer(true); setActive(groups.find(g=>g.path===path)?.path ?? "/products");}
          }}>{drawer ? <X size={21}/> : <Menu size={21}/>}</button>
      </div>
      <div id="site-menu" className={s.menu} data-open={drawer}>
        {showLinks && <nav className={s.groups}>
          {groups.map((group,i) => {
            const expanded = active === group.path;
            const current = group.path === path || (group.path === "/products" && group.main.some(entry=>entry.path === path))
              || (group.path === "/company" && /^\/(company|news|contact|creators)\b/.test(path));
            return <div className={s.group} key={group.path}
              onPointerEnter={e => {
                if (e.pointerType !== "mouse" || drawer || window.matchMedia("(max-width: 1080px)").matches) return;
                const language = header.current?.querySelector("details[open]");
                if (!language) setActive(group.path);
              }}>
              <div className={s.tab} data-active={expanded || current}>
                <Link href={url(group.path)} aria-current={path === group.path ? "page" : undefined}>{group.label}</Link>
                <button type="button" aria-label={group.label} aria-expanded={expanded} aria-controls={expanded ? "menu-panel-"+i : undefined}
                  onClick={() => setActive(expanded ? null : group.path)}
                  onKeyDown={e => { if (e.key === "ArrowDown") { e.preventDefault(); setActive(group.path); requestAnimationFrame(()=>document.querySelector<HTMLAnchorElement>("#menu-panel-"+i+" a")?.focus()); } }}>
                  <span>{group.label}</span><ChevronDown size={15} strokeWidth={2.5}/>
                </button>
              </div>
              {expanded && <div id={"menu-panel-"+i} className={s.bridge}>
                <div className={s.panel}>
                  <div className={s.main}>
                    {group.main.map(entry => {
                      const product = "index" in entry ? products[entry.index] : null;
                      return <Link href={url(entry.path)} key={entry.path}>
                        <span className={s.symbol}>{product
                          ? <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{product.icon}</svg>
                          : "icon" in entry && <entry.icon size={22}/>}</span>
                        <span><bdi>{"label" in entry ? entry.label : product?.name}</bdi>
                          {"description" in entry && <small>{entry.description}</small>}</span>
                        <ArrowUpRight size={17} aria-hidden/>
                      </Link>;
                    })}
                  </div>
                  <div className={s.aside}>
                    <strong>{group.heading}</strong>
                    {group.links.map(link=><Link key={link.path} href={url(link.path)}>{link.label}<ArrowUpRight size={15} aria-hidden/></Link>)}
                    <Skyline/>
                  </div>
                </div>
              </div>}
            </div>;
          })}
        </nav>}
        <div className={s.user} onMouseEnter={() => { if (!drawer && active !== "account") setActive(null); }}>
          {email && <button className={s.avatar} type="button" aria-expanded={active === "account"} aria-label={t.account}
            onClick={() => setActive(active === "account" ? null : "account")}>
            <span>{email.charAt(0).toUpperCase()}</span><ChevronDown size={15}/>
          </button>}
          <div className={email ? s.signed : s.guest} data-visible={active === "account"}>{accountLinks}</div>
        </div>
      </div>
    </div>
  </header>;
}

export default Navigation;
