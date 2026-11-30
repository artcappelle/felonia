// Point d'entrée : affichage, clics, sauvegarde.
import { PW, ADJ, MAP } from "./data.js";
import { G, unitAt, unitsOf, scOf, popOf, saison } from "./state.js";
import * as E from "./engine.js";
import { drawMap } from "./map.js";
import * as UI from "./ui.js";
import { esc, fmt } from "./util.js";

const SAVE_KEY = "felonia-save-v4";
const $ = id => document.getElementById(id);
const ui = { tab: "ordres", selU: null, selP: null, full: false, zoom: 1, overlay: null, opt: { diff: "normal", end: 1914 } };
const PANES = { ordres: UI.paneOrdres, eco: UI.paneEco, etat: UI.paneEtat, diplo: UI.paneDiplo, gazette: UI.paneGaz, europe: UI.paneEurope };

const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* stockage indisponible */ } };
$("map").setAttribute("viewBox", `0 0 ${MAP.W} ${MAP.H}`);

function overlay() {
  const ov = $("ov"), S = G.S;
  let html = null;
  if (ui.overlay === "rules") html = UI.rulesScreen();
  else if (!S) html = UI.startScreen(ui.opt);
  else if (S.over) html = UI.endScreen();
  else if (ui.overlay === "menu" || ui.overlay === "menuNew") html = UI.menuScreen(ui.overlay === "menuNew");
  else if (S.pending) html = UI.dilemmaScreen();
  ov.hidden = !html;
  if (html) { ov.innerHTML = html; ov.scrollTop = 0; }
}

function render() {
  const S = G.S;
  document.documentElement.style.setProperty("--z", ui.zoom);
  $("names").textContent = ui.full ? "Abréviations" : "Noms complets";
  if (!S) { overlay(); return; }
  $("when").textContent = saison();
  $("me").innerHTML = `<span class="dot" style="background:${PW[S.me].c}"></span>${esc(PW[S.me].n)}`;
  const R = S.res[S.me];
  $("res").innerHTML = [["Villes", scOf(S.me)], ["Pop.", fmt(popOf(S.me)) + " M"], ["Blé", R.b], ["Charbon", R.c], ["Argent", fmt(R.a)], ["Stabilité", R.st], ["Réputation", S.rep]]
    .map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join("");
  drawMap($("map"), ui);
  for (const t in PANES) $("t-" + t).setAttribute("aria-selected", t === ui.tab);
  $("pane").innerHTML = PANES[ui.tab](ui);
  const n = unitsOf(S.me).length, g = Object.keys(S.orders).length;
  $("barinfo").textContent = `${g} ordre(s) sur ${n} · les autres tiennent`;
  $("go").disabled = !!(S.pending || S.over);
  overlay();
  save();
}

$("map").addEventListener("click", e => {
  const S = G.S; if (!S || S.over) return;
  const ug = e.target.closest("[data-u]"), pg = e.target.closest("[data-p]");
  const loc = ug ? S.units.find(x => x.id == ug.dataset.u)?.at : pg?.dataset.p;
  if (!loc) return;
  const sel = ui.selU && S.units.find(u => u.id === ui.selU);
  if (sel && loc !== sel.at && ADJ[sel.at].has(loc)) { E.setOrder(sel.id, { t: "m", to: loc }); ui.selU = null; render(); return; }
  const u = unitAt(loc); ui.tab = "ordres";
  if (u && u.p === S.me) { ui.selU = u.id; ui.selP = null; } else { ui.selU = null; ui.selP = loc; }
  render();
});

document.addEventListener("click", e => {
  const b = e.target.closest("button,li[data-pick]"); if (!b) return;
  const d = b.dataset, S = G.S;
  if (d.opt) { const [k, v] = d.opt.split(":"); ui.opt[k] = k === "end" ? +v : v; render(); return; }
  if (d.start) { E.newGame(d.start, ui.opt); Object.assign(ui, { tab: "ordres", selU: null, selP: null, overlay: null }); render(); return; }
  if (d.rules) { ui.overlay = "rules"; render(); return; }
  if (d.close) { ui.overlay = null; render(); return; }
  if (d.new) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ } G.S = null; ui.overlay = null; render(); return; }
  if (b.id === "menu") { ui.overlay = "menu"; render(); return; }
  if (d.asknew) { ui.overlay = "menuNew"; render(); return; }
  if (b.id === "names") { ui.full = !ui.full; if (S) drawMap($("map"), ui); $("names").textContent = ui.full ? "Abréviations" : "Noms complets"; return; }
  if (b.id === "zin" || b.id === "zout") { ui.zoom = Math.max(1, Math.min(2.6, ui.zoom + (b.id === "zin" ? 0.4 : -0.4))); render(); return; }
  if (!S) return;
  if (b.getAttribute("role") === "tab") { ui.tab = b.id.slice(2); render(); return; }
  if (d.pick) { ui.selU = +d.pick; ui.selP = null; }
  else if (d.ch) E.choose(d.ch);
  else if (d.clear) { E.clearOrders(); ui.selU = null; if (ui.overlay) ui.overlay = null; }
  else if (d.hold && ui.selU) { E.setOrder(ui.selU, { t: "h" }); ui.selU = null; }
  else if (d.sup && ui.selU) { const [a, to] = d.sup.split("|"); E.setOrder(ui.selU, { t: "s", su: +a, sto: to || null }); ui.selU = null; }
  else if (d.build) E.build(d.build);
  else if (d.buy) E.buy(d.buy);
  else if (d.sell) E.sell(d.sell);
  else if (d.tech) E.research(d.tech);
  else if (d.law) E.toggleLaw(d.law);
  else if (d.prop) { const ok = E.propose(d.prop); S.last = [ok ? `${PW[d.prop].s} accepte le pacte.` : `${PW[d.prop].s} refuse votre proposition.`]; }
  else if (d.yes) E.answer(d.yes, true);
  else if (d.no) E.answer(d.no, false);
  else if (d.break) E.breakPact(d.break);
  else if (d.gift) E.gift(d.gift);
  else if (b.id === "go") { E.endTurn(); Object.assign(ui, { selU: null, selP: null, tab: "ordres" }); window.scrollTo?.(0, 0); }
  else return;
  render();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && (ui.selU || ui.selP || ui.overlay)) { ui.selU = ui.selP = null; if (ui.overlay !== null && G.S && !G.S.over) ui.overlay = null; render(); }
});

function boot() {
  try { E.load(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); } catch (e) { /* sauvegarde illisible */ }
  if (G.S?.over) G.S = null;
  render();
  if ("serviceWorker" in navigator && location.protocol === "https:" && location.hostname.endsWith("github.io")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
boot();
