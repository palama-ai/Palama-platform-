import { createAdminClient } from "@/utils/supabase/server";
import type { MiloSignup } from "./milo-signup";

// Local previews must never submit registrations to the live Supabase project.
// In production, fail closed if Supabase is unavailable rather than writing to ephemeral disk.
export const localWaitlist = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";

async function withLocalDb<T>(run: (db: import("node:sqlite").DatabaseSync) => T): Promise<T> {
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(".local-data", { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(".local-data/milo-waitlist.sqlite");
  try {
    db.exec(`PRAGMA busy_timeout = 2000;
      CREATE TABLE IF NOT EXISTS milo_waitlist (
        email TEXT PRIMARY KEY, name TEXT NOT NULL, country TEXT NOT NULL,
        platform TEXT NOT NULL, interest TEXT, locale TEXT NOT NULL,
        consent INTEGER NOT NULL CHECK(consent = 1), created_at TEXT NOT NULL
      );`);
    return run(db);
  } finally {
    db.close();
  }
}

export async function joinWaitlist(entry: MiloSignup) {
  if (localWaitlist) {
    return withLocalDb(db => {
      db.prepare(`INSERT INTO milo_waitlist (email, name, country, platform, interest, locale, consent, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT(email) DO NOTHING`)
        .run(entry.email, entry.name, entry.country, entry.platform, entry.interest, entry.locale, new Date().toISOString());
    });
  }
  const db = await createAdminClient();
  const { error } = await db.from("milo_waitlist").upsert(entry, { onConflict: "email", ignoreDuplicates: true });
  if (error) throw new Error("Could not save Milo signup");
}

export type MiloWaitlistStats = { total: number; last7Days: number };

export async function getMiloWaitlistStats(): Promise<MiloWaitlistStats> {
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  if (localWaitlist) {
    return withLocalDb(db => {
      const row = db.prepare(`SELECT count(*) AS total,
        count(*) FILTER (WHERE created_at >= ?) AS recent FROM milo_waitlist`).get(since);
      if (!row) throw new Error("Could not load local Milo signup counts");
      return { total: Number(row.total), last7Days: Number(row.recent) };
    });
  }
  const db = await createAdminClient();
  const { data, error } = await db.rpc("milo_waitlist_stats", { since_at: since }).single<{ total: number; recent: number }>();
  if (error || !data) throw new Error("Could not load Milo signup counts");
  return { total: data.total, last7Days: data.recent };
}
