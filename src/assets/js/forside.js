import { retter } from "./data.js";
import { dagensNummer } from "./dagens.js";

// Dagens forslag skifter hver dag. "Foreslå en anden" vælger en tilfældig ret.
const boks = document.querySelector("[data-dagens]"), ny = boks.querySelector("[data-ny]"), billede = boks.querySelector("img"), titel = boks.querySelector("h2 a");
const rolig = matchMedia("(prefers-reduced-motion: reduce)").matches;
let nu = boks.dataset.dagens;

async function vis(r, drej) {
  const klar = new Image(); klar.src = r.stor;
  await klar.decode().catch(() => {});
  nu = r.slug; billede.src = r.stor; titel.textContent = r.titel;
  boks.querySelectorAll("a").forEach((a) => { a.href = r.url; });
  if (drej) boks.querySelector("[data-forslag]").textContent = "Hvad med";
  if (drej && !rolig) billede.animate([{ transform: "rotate(-24deg) scale(.94)", opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
}
const mulige = async () => (await retter()).filter((r) => r.dagens);

ny.hidden = false;
ny.addEventListener("click", async () => { const m = (await mulige()).filter((r) => r.slug !== nu); vis(m[Math.floor(Math.random() * m.length)], true); });
mulige().then((m) => { const r = m[dagensNummer(m.length)]; if (r.slug !== nu) vis(r, false); }).catch(() => { ny.hidden = true; });
