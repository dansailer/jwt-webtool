// Fail when the site can download from another origin, or when analytics
// or a tag manager is present. <a href="https://..."> links are navigation,
// not downloads. SVG namespace URIs are not downloads.

import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const TEXT_EXT = new Set([
  ".html",
  ".js",
  ".mjs",
  ".cjs",
  ".css",
  ".scss",
  ".svg",
  ".map",
  ".txt",
  ".json",
  ".webmanifest",
]);

const NAMESPACES = [
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/XML/1998/namespace",
  "http://www.w3.org/1999/xhtml",
];

const TRACKERS = [
  ["Google Tag Manager", /googletagmanager|gtm\.js|tag\s*manager/i],
  ["Google Analytics", /google-analytics|google analytics|analytics\.js/i],
  ["gtag", /\bgtag\s*\(/i],
  ["Universal Analytics", /\bUA-\d{4,}-\d+\b/],
  ["GA4 measurement id", /\bG-[A-Z0-9]{8,}\b/],
  ["GTM container", /\bGTM-[A-Z0-9]+\b/],
  ["dataLayer", /\bdataLayer\b/],
  ["DoubleClick", /doubleclick\.net/i],
  ["Google Ads", /googleadservices|googlesyndication|adsbygoogle/i],
  ["Facebook pixel", /fbevents|connect\.facebook\.net/i],
  ["Segment", /cdn\.segment\.com|segment\.com\/analytics/i],
  ["Mixpanel", /mixpanel/i],
  ["Amplitude", /amplitude\.com|cdn\.amplitude/i],
  ["Hotjar", /hotjar/i],
  ["FullStory", /fullstory\.com/i],
  ["Microsoft Clarity", /clarity\.ms/i],
  ["Mouseflow", /mouseflow/i],
  ["Plausible", /plausible\.io/i],
  ["Matomo", /matomo/i],
  ["New Relic", /newrelic|nr-data\.net/i],
  ["Datadog", /datadoghq|datadog-rum/i],
  ["Sentry", /sentry\.io|browser\.sentry-cdn|sentry-cdn\.com/i],
  ["sendBeacon", /\bsendBeacon\s*\(/],
  ["Scorecard Research", /scorecardresearch/i],
  ["Quantcast", /quantserve/i],
];

const NETWORK_CALLS = [
  ["fetch", /\bfetch\s*\(\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["import", /\bimport\s*\(\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["import from", /\bfrom\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["importScripts", /\bimportScripts\s*\(\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["WebSocket", /\bnew\s+(?:WebSocket|EventSource)\s*\(\s*(['"`])((?:wss?|https?):\/\/[^'"`]+)\1/gi],
  ["XMLHttpRequest", /\.open\s*\(\s*['"`][A-Za-z]+['"`]\s*,\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["sendBeacon", /\bsendBeacon\s*\(\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["remote src assignment", /\.src\s*=\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
  ["Worker", /\bnew\s+Worker\s*\(\s*(['"`])((?:https?:)?\/\/[^'"`]+)\1/gi],
];

const FETCHING_LINK_RELS = new Set([
  "stylesheet",
  "preload",
  "modulepreload",
  "preconnect",
  "dns-prefetch",
  "prefetch",
  "prerender",
  "icon",
  "apple-touch-icon",
  "manifest",
  "font",
]);

const CSP_KEYWORDS = new Set([
  "'self'",
  "'none'",
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'strict-dynamic'",
  "'unsafe-hashes'",
  "'report-sample'",
  "'wasm-unsafe-eval'",
  "'inline-speculation-rules'",
  "data:",
  "blob:",
  "mediastream:",
]);

export function isRemoteUrl(raw) {
  if (raw == null) {
    return false;
  }
  const url = String(raw).trim().replace(/&amp;/g, "&");
  if (!url || url.startsWith("#") || (url.startsWith("/") && !url.startsWith("//"))) {
    return false;
  }
  if (/^(?:data|blob|mailto|javascript):/i.test(url)) {
    return false;
  }
  if (url.startsWith("//")) {
    return true;
  }
  if (!/^https?:\/\//i.test(url)) {
    return false;
  }
  return !NAMESPACES.some((ns) => url === ns || url.startsWith(`${ns}#`));
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function snippet(value) {
  const compact = String(value).replace(/\s+/g, " ").trim();
  return compact.length > 180 ? `${compact.slice(0, 177)}...` : compact;
}

export function scanText(filename, text) {
  const findings = [];
  const seen = new Set();

  function add(index, rule, detail) {
    const line = lineOf(text, index);
    const key = `${line}\0${rule}\0${detail}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    findings.push({
      file: filename,
      line,
      rule,
      detail: snippet(detail),
    });
  }

  for (const [name, pattern] of TRACKERS) {
    const re = new RegExp(pattern.source, pattern.flags.replace("g", "") + "g");
    for (const match of text.matchAll(re)) {
      add(match.index ?? 0, name, match[0]);
    }
  }

  for (const [name, pattern] of NETWORK_CALLS) {
    const re = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
    for (const match of text.matchAll(re)) {
      const url = match[2];
      if (isRemoteUrl(url)) {
        add(match.index ?? 0, name, url);
      }
    }
  }

  scanCssUrls(text, add);
  scanTags(text, add);

  if (filename.endsWith("index.html") && !/content-security-policy/i.test(text)) {
    add(0, "CSP", "index.html is missing a Content-Security-Policy");
  }

  return findings;
}

function scanCssUrls(text, add) {
  const urlRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  for (const match of text.matchAll(urlRe)) {
    if (isRemoteUrl(match[2])) {
      add(match.index ?? 0, "css url", match[2]);
    }
  }
  const importRe = /@import\s+(?:url\(\s*)?(['"])([^'"]+)\1/gi;
  for (const match of text.matchAll(importRe)) {
    if (isRemoteUrl(match[2])) {
      add(match.index ?? 0, "css import", match[2]);
    }
  }
}

function scanTags(text, add) {
  const tagRe = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;
  for (const match of text.matchAll(tagRe)) {
    const tag = match[1].toLowerCase();
    const attrs = parseAttrs(match[2] || "");
    const index = match.index ?? 0;
    inspectTag(tag, attrs, index, add);
  }
}

function parseAttrs(source) {
  const attrs = {};
  const attrRe = /([:@\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  for (const match of source.matchAll(attrRe)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}

function inspectTag(tag, attrs, index, add) {
  const href = attrs.href || attrs["xlink:href"];
  if (tag === "link" && href) {
    const rels = (attrs.rel || "").toLowerCase().split(/\s+/);
    if (rels.some((rel) => FETCHING_LINK_RELS.has(rel))) {
      flagUrls(href, index, `link ${attrs.rel || "href"}`, add);
    }
  }
  if (tag === "base" && href) {
    flagUrls(href, index, "base href", add);
  }
  if ((tag === "use" || tag === "image" || tag === "feimage") && href) {
    flagUrls(href, index, `${tag} href`, add);
  }
  if (attrs.src && ["script", "img", "iframe", "embed", "audio", "video", "source", "track"].includes(tag)) {
    flagUrls(attrs.src, index, `${tag} src`, add);
  }
  if (attrs.srcset) {
    flagUrls(attrs.srcset, index, `${tag} srcset`, add);
  }
  if (attrs.imagesrcset) {
    flagUrls(attrs.imagesrcset, index, "imagesrcset", add);
  }
  if (attrs.poster) {
    flagUrls(attrs.poster, index, "poster", add);
  }
  if (tag === "object" && attrs.data) {
    flagUrls(attrs.data, index, "object data", add);
  }
  if (attrs.ping) {
    flagUrls(attrs.ping, index, "ping", add);
  }
  if (tag === "form" && attrs.action) {
    flagUrls(attrs.action, index, "form action", add);
  }
  if (tag === "meta" && (attrs["http-equiv"] || "").toLowerCase() === "content-security-policy") {
    checkCsp(attrs.content || "", index, add);
  }
}

function flagUrls(value, index, rule, add) {
  const pieces = String(value).split(",");
  for (const piece of pieces) {
    const candidate = piece.trim().split(/\s+/)[0];
    if (isRemoteUrl(candidate)) {
      add(index, rule, candidate);
    }
  }
}

function checkCsp(policy, index, add) {
  for (const part of policy.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      continue;
    }
    const directive = tokens[0].toLowerCase();
    if (directive === "upgrade-insecure-requests" || directive === "block-all-mixed-content") {
      continue;
    }
    for (const token of tokens.slice(1)) {
      const lower = token.toLowerCase();
      if (CSP_KEYWORDS.has(lower) || lower.startsWith("'nonce-") || /^'sha(256|384|512)-/i.test(token)) {
        continue;
      }
      add(index, `CSP ${directive}`, token);
    }
  }
}

function walk(dir, files) {
  if (!fs.existsSync(dir)) {
    throw new Error(`missing path: ${dir}`);
  }
  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    if (TEXT_EXT.has(path.extname(dir).toLowerCase())) {
      files.push(dir);
    }
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (TEXT_EXT.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
}

function main() {
  const roots = process.argv.slice(2);
  if (roots.length === 0) {
    console.error("usage: node scripts/check-no-remote.mjs <file-or-dir>...");
    process.exit(2);
  }
  const files = [];
  for (const root of roots) {
    walk(root, files);
  }
  let count = 0;
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const finding of scanText(file, text)) {
      count += 1;
      console.error(`${finding.file}:${finding.line}: ${finding.rule}: ${finding.detail}`);
    }
  }
  if (count > 0) {
    console.error(`${count} analytics, tag manager, or remote download finding(s)`);
    process.exit(1);
  }
  console.log(`no analytics, tag managers, or remote downloads in ${files.length} files`);
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invoked) {
  main();
}
