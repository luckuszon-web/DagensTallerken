// Lægger _site op som preview på Cloudflare: https://dagenstallerken-preview.nexter.workers.dev (npm run preview).
// Opskriftsbillederne ligger i KV, og resten pakkes ind i selve workeren, fordi Cloudflares almindelige filupload ikke virker fra Claudes cloudmiljø. Ved lancering bruges Workers med static assets.
// Kræver CLOUDFLARE_API_TOKEN. I cloudmiljøet sætter proxyen selv den rigtige nøgle ind.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { gzipSync } from "node:zlib";
const NAVN = "dagenstallerken-preview", API = "https://api.cloudflare.com/client/v4";
const kald = async (sti, valg = {}) => {
  const r = await fetch(API + sti, { ...valg, headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? "proxy-injected"}`, ...(typeof valg.body === "string" ? { "content-type": "application/json" } : {}) } });
  const d = await r.json(); if (!d.success) throw new Error(`${valg.method ?? "GET"} ${sti}: ${JSON.stringify(d.errors)}`); return d;
};
const konto = process.env.CLOUDFLARE_ACCOUNT_ID ?? (await kald("/accounts")).result[0].id, K = `/accounts/${konto}`;
const TYPER = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json", svg: "image/svg+xml", webp: "image/webp", woff2: "font/woff2", xml: "application/xml", txt: "text/plain; charset=utf-8" };

// Billederne pakkes i bundter, så de kun bruger få af de 1.000 daglige skrivninger, gratisplanen giver. En udgivelse uden nye billeder bruger ingen.
const filer = fs.readdirSync("_site", { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative("_site", path.join(f.parentPath, f.name)).split(path.sep).join("/")).filter((f) => !/^_(headers|redirects)$/.test(f)).sort();
const bundtAf = (f) => { const m = f.match(/^assets\/img\/opskrifter\/([^/]+?)(-480)?(\.webp|\/)/); return m ? "img" + createHash("md5").update(m[1]).digest("hex").slice(0, 2) : null; };
const bundter = {}, oversigt = {}, indhold = new Map();
for (const f of filer) if (bundtAf(f)) (bundter[bundtAf(f)] ??= []).push(f);
for (const navne of Object.values(bundter)) {
  const dele = navne.map((f) => fs.readFileSync("_site/" + f)), alt = Buffer.concat(dele), id = createHash("sha256").update(alt).digest("hex").slice(0, 32); let fra = 0;
  navne.forEach((f, i) => { oversigt["/" + f] = [id, fra, dele[i].length, f.split(".").pop()]; fra += dele[i].length; }); indhold.set(id, alt);
}
// Resten komprimeres otte filer ad gangen, da siderne ligner hinanden. Gratisplanen tillader 3 MB i alt.
const grupper = [], dele = [], resten = filer.filter((f) => !bundtAf(f)); let pos = 0;
for (let i = 0; i < resten.length; i += 8) {
  const navne = resten.slice(i, i + 8), raa = navne.map((f) => fs.readFileSync("_site/" + f)), pakket = gzipSync(Buffer.concat(raa), { level: 9 }); let fra = 0;
  navne.forEach((f, n) => { oversigt["/" + f] = [createHash("sha256").update(raa[n]).digest("hex").slice(0, 16), fra, raa[n].length, f.split(".").pop(), grupper.length]; fra += raa[n].length; });
  grupper.push([pos, pakket.length]); dele.push(pakket); pos += pakket.length;
}
console.log(`${resten.length} filer i workeren, ${(pos / 1e6).toFixed(1)} MB`);
const regler = fs.readFileSync("_site/_redirects", "utf8").trim().split("\n").map((l) => l.split(" "));

const rum = (await kald(`${K}/storage/kv/namespaces?per_page=100`)).result.find((n) => n.title === NAVN) ?? (await kald(`${K}/storage/kv/namespaces`, { method: "POST", body: JSON.stringify({ title: NAVN }) })).result;
const har = new Set(); let cursor = "";
do { const d = await kald(`${K}/storage/kv/namespaces/${rum.id}/keys?limit=1000${cursor && "&cursor=" + cursor}`); d.result.forEach((k) => har.add(k.name)); cursor = d.result_info?.cursor ?? ""; } while (cursor);
const nye = [...indhold].filter(([id]) => !har.has(id));
console.log(`${filer.length} filer i ${indhold.size} bundter, ${nye.length} nye`);
await Promise.all(Array.from({ length: 4 }, async () => { for (let n; (n = nye.splice(0, 8)).length; ) await kald(`${K}/storage/kv/namespaces/${rum.id}/bulk`, { method: "PUT", body: JSON.stringify(n.map(([key, v]) => ({ key, value: v.toString("base64"), base64: true }))) }); }));

const kode = `import TEKST from "./tekst.bin";
const GRUPPER = ${JSON.stringify(grupper)}, pakUd = ([fra, l]) => new Response(new Blob([TEKST.slice(fra, fra + l)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
const FILER = ${JSON.stringify(oversigt)}, TYPER = ${JSON.stringify(TYPER)}, REGLER = ${JSON.stringify(regler)};
const FASTE = new Map(REGLER.filter((r) => !/[*:]/.test(r[0]))), MOENSTRE = REGLER.filter((r) => /[*:]/.test(r[0])).map(([fra, til]) => [new RegExp("^" + fra.replace(/:(\\w+)/g, "(?<$1>[^/]+)").replace("/*", "(?:/.*)?") + "$"), til]);
const slaaOp = (sti) => FILER[sti.endsWith("/") ? sti + "index.html" : sti];
export default { async fetch(req, env) {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });
  const url = new URL(req.url), sti = url.pathname, h = { "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
  let f; try { f = slaaOp(decodeURIComponent(sti)); } catch { return new Response(null, { status: 400 }); }
  if (!f) {
    const s = sti.endsWith("/") || /\\.\\w+$/.test(sti) ? sti : sti + "/"; let til = FASTE.get(s) ?? (s !== sti && slaaOp(s) ? s + url.search : undefined);
    if (!til) for (const [m, t] of MOENSTRE) { const g = s.match(m); if (g) { til = t.replace(/:(\\w+)/g, (_, n) => g.groups[n]); break; } }
    if (til) return Response.redirect(url.origin + til, 301);
  }
  const status = f ? 200 : 404, [id, fra, l, type, gruppe] = f ?? FILER["/404.html"], etag = '"' + id + fra + '"';
  const hoved = { ...h, etag, "content-type": TYPER[type] ?? "application/octet-stream", "cache-control": type === "html" ? "no-cache" : "public, max-age=3600" };
  if (f && req.headers.get("if-none-match")?.includes(etag)) return new Response(null, { status: 304, headers: hoved });
  const b = req.method === "HEAD" ? null : gruppe !== undefined ? await pakUd(GRUPPER[gruppe]) : await env.FILER.get(id, { type: "arrayBuffer", cacheTtl: 86400 });
  return new Response(b && new Uint8Array(b, fra, l), { status, headers: hoved });
} };`;
fs.writeFileSync(".cache/preview-worker.mjs", kode);

const form = new FormData();
form.set("metadata", new Blob([JSON.stringify({ main_module: "index.js", compatibility_date: "2026-12-01", bindings: [{ type: "kv_namespace", name: "FILER", namespace_id: rum.id }] })], { type: "application/json" }));
form.set("index.js", new Blob([kode], { type: "application/javascript+module" }), "index.js");
form.set("tekst.bin", new Blob([Buffer.concat(dele)], { type: "application/octet-stream" }), "tekst.bin");
await kald(`${K}/workers/scripts/${NAVN}`, { method: "PUT", body: form });
await kald(`${K}/workers/scripts/${NAVN}/subdomain`, { method: "POST", body: JSON.stringify({ enabled: true, previews_enabled: false }) });
console.log(`https://${NAVN}.${(await kald(`${K}/workers/subdomain`)).result.subdomain}.workers.dev/`);
