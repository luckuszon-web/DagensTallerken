// Lægger _site op som preview på Cloudflare: https://dagenstallerken-preview.nexter.workers.dev (npm run preview).
// Filerne ligger i KV, fordi Cloudflares almindelige filupload ikke virker fra Claudes cloudmiljø. Ved lancering bruges Workers med static assets.
// Kræver CLOUDFLARE_API_TOKEN. I cloudmiljøet sætter proxyen selv den rigtige nøgle ind.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto";
const NAVN = "dagenstallerken-preview", API = "https://api.cloudflare.com/client/v4";
const kald = async (sti, valg = {}) => {
  const r = await fetch(API + sti, { ...valg, headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? "proxy-injected"}`, ...(typeof valg.body === "string" ? { "content-type": "application/json" } : {}) } });
  const d = await r.json(); if (!d.success) throw new Error(`${valg.method ?? "GET"} ${sti}: ${JSON.stringify(d.errors)}`); return d;
};
const konto = process.env.CLOUDFLARE_ACCOUNT_ID ?? (await kald("/accounts")).result[0].id, K = `/accounts/${konto}`;
const TYPER = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json", svg: "image/svg+xml", webp: "image/webp", woff2: "font/woff2", xml: "application/xml", txt: "text/plain; charset=utf-8" };

// Kun de store billeder, siderne bruger, lægges op. Miniaturerne bruges alle af søgningen.
const filer = fs.readdirSync("_site", { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative("_site", path.join(f.parentPath, f.name)));
const html = filer.filter((f) => f.endsWith(".html")).map((f) => fs.readFileSync("_site/" + f, "utf8")).join();
const dagens = new Set(JSON.parse(fs.readFileSync("_site/soeg.json", "utf8")).retter.filter((r) => r[3]).map((r) => `assets/img/opskrifter/${r[0]}.webp`));
const valgte = filer.filter((f) => !f.startsWith("assets/img/opskrifter/") || f.endsWith("-480.webp") || dagens.has(f) || html.includes("/" + f));
const oversigt = {}, indhold = new Map();
for (const f of valgte) { const b = fs.readFileSync("_site/" + f), id = createHash("sha256").update(b).digest("hex").slice(0, 32); oversigt["/" + f] = [id, TYPER[f.split(".").pop()] ?? "application/octet-stream"]; indhold.set(id, b); }

const rum = (await kald(`${K}/storage/kv/namespaces?per_page=100`)).result.find((n) => n.title === NAVN) ?? (await kald(`${K}/storage/kv/namespaces`, { method: "POST", body: JSON.stringify({ title: NAVN }) })).result;
const har = new Set(); let cursor = "";
do { const d = await kald(`${K}/storage/kv/namespaces/${rum.id}/keys?limit=1000${cursor && "&cursor=" + cursor}`); d.result.forEach((k) => har.add(k.name)); cursor = d.result_info?.cursor ?? ""; } while (cursor);
const nye = [...indhold].filter(([id]) => !har.has(id)), bundter = [];
for (let i = 0; i < nye.length; i += 100) bundter.push(nye.slice(i, i + 100));
console.log(`${valgte.length} filer, ${nye.length} nye`);
for (let i = 0; i < bundter.length; i += 3) await Promise.all(bundter.slice(i, i + 3).map((b) => kald(`${K}/storage/kv/namespaces/${rum.id}/bulk`, { method: "PUT", body: JSON.stringify(b.map(([key, v]) => ({ key, value: v.toString("base64"), base64: true }))) })));

const kode = `const FILER = ${JSON.stringify(oversigt)};
export default { async fetch(req, env) {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });
  const url = new URL(req.url), sti = decodeURIComponent(url.pathname), f = FILER[sti.endsWith("/") ? sti + "index.html" : sti];
  const h = { "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
  if (!f) return FILER[sti + "/index.html"] ? Response.redirect(url.origin + sti + "/" + url.search, 301) : new Response("Siden findes ikke i previewet.", { status: 404, headers: { ...h, "content-type": "text/plain; charset=utf-8" } });
  const etag = '"' + f[0] + '"', hoved = { ...h, etag, "content-type": f[1], "cache-control": f[1].startsWith("text/html") ? "no-cache" : "public, max-age=3600" };
  if (req.headers.get("if-none-match")?.includes(f[0])) return new Response(null, { status: 304, headers: hoved });
  return new Response(req.method === "HEAD" ? null : await env.FILER.get(f[0], { type: "stream", cacheTtl: 86400 }), { headers: hoved });
} };`;
const form = new FormData();
form.set("metadata", new Blob([JSON.stringify({ main_module: "index.js", compatibility_date: "2026-12-01", bindings: [{ type: "kv_namespace", name: "FILER", namespace_id: rum.id }] })], { type: "application/json" }));
form.set("index.js", new Blob([kode], { type: "application/javascript+module" }), "index.js");
await kald(`${K}/workers/scripts/${NAVN}`, { method: "PUT", body: form });
await kald(`${K}/workers/scripts/${NAVN}/subdomain`, { method: "POST", body: JSON.stringify({ enabled: true, previews_enabled: false }) });
console.log(`https://${NAVN}.${(await kald(`${K}/workers/subdomain`)).result.subdomain}.workers.dev/`);
