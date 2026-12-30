import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const siteOrigin = "https://www.palamalab.com";
const siteHost = new URL(siteOrigin).host;
const publicDirectory = fileURLToPath(new URL("../public/", import.meta.url));
const stateFile = fileURLToPath(new URL("../.indexnow-state.json", import.meta.url));

function decodeXml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

function validateUrls(urls) {
  const uniqueUrls = [...new Set(urls)];
  for (const value of uniqueUrls) {
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`Invalid absolute URL: ${value}`);
    }
    if (url.protocol !== "https:" || url.host !== siteHost) {
      throw new Error(`IndexNow only accepts HTTPS URLs on ${siteHost}: ${value}`);
    }
  }
  return uniqueUrls;
}

async function getKey() {
  const filenames = await readdir(publicDirectory);
  const keyFiles = filenames.filter((filename) => /^[a-f0-9]{32}\.txt$/i.test(filename));
  if (keyFiles.length !== 1) {
    throw new Error(`Expected exactly one 32-character IndexNow key file in ${publicDirectory}; found ${keyFiles.length}.`);
  }

  const filename = keyFiles[0];
  const key = basename(filename, ".txt");
  const contents = (await readFile(join(publicDirectory, filename), "utf8")).trim();
  if (contents !== key) {
    throw new Error(`The IndexNow key file ${filename} must contain only its filename key.`);
  }
  return key;
}

async function getSitemapUrls() {
  const response = await fetch(`${siteOrigin}/sitemap.xml`);
  if (!response.ok) {
    throw new Error(`Could not read ${siteOrigin}/sitemap.xml (HTTP ${response.status}).`);
  }
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => decodeXml(match[1].trim()));
  if (urls.length === 0) throw new Error("The production sitemap contains no URLs.");
  return validateUrls(urls);
}

async function getPageHashes(urls) {
  const hashes = {};
  let next = 0;
  async function worker() {
    while (next < urls.length) {
      const index = next++;
      const url = urls[index];
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not read ${url} (HTTP ${response.status}).`);
      const html = await response.text();
      const stableHtml = html
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/\s+/g, " ")
        .trim();
      hashes[url] = createHash("sha256").update(stableHtml).digest("hex");
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, urls.length) }, worker));
  return hashes;
}

async function readPreviousHashes() {
  try {
    const parsed = JSON.parse(await readFile(stateFile, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    throw new Error("IndexNow state must be an object keyed by URL.");
  } catch (error) {
    if (error?.code === "ENOENT") return {};
    throw error;
  }
}

async function submitUrls(urls, key) {
  const batches = [];
  for (let start = 0; start < urls.length; start += 10_000) {
    batches.push(urls.slice(start, start + 10_000));
  }

  for (const urlList of batches) {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: siteHost,
        key,
        keyLocation: `${siteOrigin}/${key}.txt`,
        urlList,
      }),
    });
    if (response.status !== 200 && response.status !== 202) {
      const detail = await response.text().catch(() => "");
      throw new Error(`IndexNow rejected the submission (HTTP ${response.status})${detail ? `: ${detail}` : "."}`);
    }
    console.log(`IndexNow accepted ${urlList.length} URL(s) (HTTP ${response.status}).`);
  }
}

try {
  const args = process.argv.slice(2);
  const compareSite = args.length === 1 && args[0] === "--changed-site";
  const useSitemap = args.length === 0 || (args.length === 1 && args[0] === "--sitemap");
  if (!compareSite && !useSitemap && args.some((arg) => arg.startsWith("--"))) {
    throw new Error("Use --changed-site, --sitemap, or pass one or more changed page URLs.");
  }

  const sitemapUrls = compareSite || useSitemap ? await getSitemapUrls() : null;
  const key = await getKey();
  if (compareSite) {
    const currentHashes = await getPageHashes(sitemapUrls);
    const previousHashes = await readPreviousHashes();
    const changedUrls = sitemapUrls.filter((url) => previousHashes[url] !== currentHashes[url]);
    const deletedUrls = Object.keys(previousHashes).filter((url) => !(url in currentHashes));
    const changedOrDeleted = validateUrls([...changedUrls, ...deletedUrls]);
    if (changedOrDeleted.length > 0) {
      await submitUrls(changedOrDeleted, key);
      console.log(`Compared ${sitemapUrls.length} sitemap URLs: ${changedUrls.length} added or updated, ${deletedUrls.length} removed.`);
    } else {
      console.log(`Compared ${sitemapUrls.length} sitemap URLs: no content changes to submit.`);
    }
    await writeFile(stateFile, `${JSON.stringify(currentHashes, null, 2)}\n`, "utf8");
  } else {
    const urls = sitemapUrls ?? validateUrls(args);
    await submitUrls(urls, key);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
