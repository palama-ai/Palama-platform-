import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ChevronDown, Clapperboard, RefreshCw } from "lucide-react";
import { createClient, createAdminClient } from "@/utils/supabase/server";
import { isAdminUser } from "@/lib/security";
import s from "./applicants.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Creator applications", robots: { index: false, follow: false } };

const statuses = ["pending", "accepted", "waitlisted", "declined"];
const tracks = { tech: "Tech", productivity: "Productivity", ugc: "UGC" };
const audience: Record<string, string> = {
  "under-5k": "Under 5K", "5k-25k": "5K – 25K", "25k-100k": "25K – 100K", "100k-plus": "100K+",
};
const pageSize = 20;
const sortOptions = ["newest", "oldest", "az", "za"] as const;
type Params = Record<string, string | string[] | undefined>;
type Applicant = {
  id: string; full_name: string; email: string; category: string; primary_platform: string;
  audience_size: string; channel_url: string; content_plan: string; status: string; created_at: string;
};
type Signup = { email: string; platform: string; created_at: string };

function channel(raw: string) {
  try {
    const url = new URL(raw);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {}
  return null;
}

function filters(query: Params) {
  const legacy = query.view === "signups";
  const status = !legacy && typeof query.status === "string" && statuses.includes(query.status) ? query.status : "";
  const track = typeof query.track === "string" && Object.hasOwn(tracks, query.track) ? query.track : "";
  const page = typeof query.page === "string" && /^[1-9]\d{0,5}$/.test(query.page) ? Number(query.page) : 1;
  const sort = sortOptions.find(value => value === query.sort) ?? "newest";
  return { legacy, status, track, page, sort };
}

async function loadApplications({ legacy, status, track, page, sort }: ReturnType<typeof filters>) {
  const db = await createAdminClient();
  const from = (page - 1) * pageSize;
  const alphabetical = sort === "az" || sort === "za";
  const ascending = sort === "az" || sort === "oldest";
  if (legacy) {
    const platforms = (track ? [track] : Object.keys(tracks)).map(key => "creator:" + key);
    const { data, count, error } = await db.from("waitlist")
      .select("email,platform,created_at", { count: "exact" })
      .in("platform", platforms)
      .order(alphabetical ? "email" : "created_at", { ascending })
      .order(alphabetical ? "created_at" : "email").order("platform")
      .range(from, from + pageSize - 1).returns<Signup[]>();
    if (error || !data || count == null) return null;
    return { rows: data, count };
  }
  let request = db.from("creator_applications")
    .select("id,full_name,email,category,primary_platform,audience_size,channel_url,content_plan,status,created_at", { count: "exact" });
  if (status) request = request.eq("status", status);
  if (track) request = request.eq("category", track);
  const { data, count, error } = await request.order(alphabetical ? "full_name" : "created_at", { ascending }).order("id")
    .range(from, from + pageSize - 1).returns<Applicant[]>();
  if (error || !data || count == null) return null;
  return { rows: data, count };
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function Entry({ row }: { row: Applicant | Signup }) {
  const app = "id" in row ? row : null;
  const category = "category" in row ? row.category : row.platform.slice("creator:".length);
  const track = tracks[category as keyof typeof tracks] ?? category;
  const url = app && channel(app.channel_url);
  return (
    <li>
      <div className={s.record}>
        <div>
          {app && <strong><bdi>{app.full_name}</bdi></strong>}
          <span dir="ltr">{row.email}</span>
        </div>
        <div>
          <strong>{track}</strong>
          {app && <span>{app.primary_platform} · {audience[app.audience_size] ?? app.audience_size}</span>}
        </div>
        <time dateTime={row.created_at}>{dateFormat.format(new Date(row.created_at))}</time>
        {app && <span className={s.status} data-status={app.status}>{app.status}</span>}
      </div>
      {app && <details>
        <summary>Channel &amp; pitch <ChevronDown size={16} aria-hidden /></summary>
        {url ? <a href={url.href} target="_blank" rel="noopener noreferrer nofollow">
          <bdi>{url.host}{url.pathname}</bdi> <ArrowUpRight size={15} aria-hidden/>
        </a> : <span>Channel link unavailable</span>}
        <p dir="auto">{app.content_plan}</p>
      </details>}
    </li>
  );
}

export default async function CreatorApplications({ searchParams }: { searchParams: Promise<Params> }) {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/auth/login?next=/admin/creators");
  if (!isAdminUser(user)) redirect("/dashboard");

  const selection = filters(await searchParams);
  const { legacy, status, track, page, sort } = selection;
  const field = legacy ? "Email" : "Name";
  const sortLabels = { newest: "Newest first", oldest: "Oldest first", az: field + " A–Z", za: field + " Z–A" };
  const result = await loadApplications(selection).catch(() => null);
  const pages = result ? Math.ceil(result.count / pageSize) : 0;
  const href = (n: number, signupView = legacy, clear = false) => {
    const params = new URLSearchParams();
    if (signupView) params.set("view", "signups");
    if (!clear && !signupView && status) params.set("status", status);
    if (!clear && track) params.set("track", track);
    if (sort !== "newest") params.set("sort", sort);
    if (n > 1) params.set("page", String(n));
    return "/admin/creators" + (params.size ? "?" + params : "");
  };

  return <div className={s.page}>
    <div className={s.wrap}>
      <div className={s.row}>
        <Link href="/admin"><ArrowLeft size={16}/> Admin Console</Link>
        <a href={href(page)}><RefreshCw size={15}/> Refresh</a>
      </div>
      <h1><Clapperboard aria-hidden/> Creator Program</h1>
      <nav className={s.tabs}>
        <Link href={href(1, false)} aria-current={!legacy ? "page" : undefined}>Applications</Link>
        <Link href={href(1, true)} aria-current={legacy ? "page" : undefined}>Email-only signups</Link>
      </nav>
      {legacy && <p>These creator signups only saved an email and track. They are separate from complete applications.</p>}
      <form action="/admin/creators" method="get" className={s.filters}>
        {legacy && <input type="hidden" name="view" value="signups"/>}
        <label>Track
          <select name="track" defaultValue={track} key={track}>
            <option value="">All tracks</option>
            {Object.entries(tracks).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {!legacy && <label>Status
          <select name="status" defaultValue={status} key={status}>
            <option value="">All statuses</option>
            {statuses.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}
          </select>
        </label>}
        <label>Sort by
          <select name="sort" defaultValue={sort} key={sort}>
            {sortOptions.map(value => <option key={value} value={value}>{sortLabels[value]}</option>)}
          </select>
        </label>
        <button type="submit">Apply</button>
        {(status || track) && <a href={href(1, legacy, true)}>Clear filters</a>}
      </form>
      {result ? <>
        <div className={s.row}>
          <h2>{legacy ? "Email-only signups" : "Applications"} <span>{result.count.toLocaleString("en")}</span></h2>
          <span>{sortLabels[sort]} · UTC</span>
        </div>
        {result.rows.length ? <ul className={s.list}>
          {result.rows.map(row => <Entry key={"id" in row ? row.id : row.email + row.platform} row={row}/>)}
        </ul> : <p className={s.notice}>{page > 1 ? "This page is empty." : status || track ? "No matches for these filters." : legacy ? "No email-only signups yet." : "No applications yet."}</p>}
        {(pages > 1 || page > 1) && <nav className={s.row} aria-label="Results">
          {page > 1 && <Link href={href(Math.max(1,Math.min(pages, page - 1)))}>← Previous</Link>}
          {page <= pages && <span>Page {page} of {pages}</span>}
          {page < pages && <Link href={href(page + 1)}>Next →</Link>}
        </nav>}
      </> : <p role="alert" className={s.notice}>Couldn’t load these records. <a href={href(page)}>Try again</a></p>}
    </div>
  </div>;
}
