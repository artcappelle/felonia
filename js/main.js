// Point d'entrée : affichage, clics, sauvegarde.
import { PW, PROV, ADJ, MAP, low } from "./data.js";
import { G, unitAt, unitsOf, scOf, popOf, saison } from "./state.js";
import * as E from "./engine.js";
import { drawMap } from "./map.js";
import * as UI from "./ui.js";
import { esc, fmt } from "./util.js";
import * as C from "./cloud.js";
import { accountScreen, accountLine } from "./account-ui.js";

const SAVE_KEY = "felonia-save-v4";
const $ = id => document.getElementById(id);
const ui = { tab: "ordres", selU: null, selP: null, full: false, zoom: 1, overlay: null, confirm: null, flash: "", opt: { diff: "normal", end: 1914 },
  acct: { mode: "login", msg: "", err: "", busy: false, email: "", pseudo: "", games: [], board: [] } };
const PANES = { ordres: UI.paneOrdres, eco: UI.paneEco, etat: UI.paneEtat, diplo: UI.paneDiplo, gazette: UI.paneGaz, europe: UI.paneEurope };

const save = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* stockage indisponible */ }
  if (G.S) C.saveLater(G.S);
};
$("map").setAttribute("viewBox", `0 0 ${MAP.W} ${MAP.H}`);

function overlay() {
  const ov = $("ov"), S = G.S;
  let html = null;
  if (ui.confirm) html = UI.confirmScreen(ui.confirm);
  else if (ui.overlay === "account") html = accountScreen(ui.acct);
  else if (ui.overlay === "rules") html = UI.rulesScreen();
  else if (!S) html = UI.startScreen(ui.opt, accountLine());
  else if (S.report) html = UI.reportScreen();
  else if (S.over) html = UI.endScreen();
  else if (ui.overlay === "menu" || ui.overlay === "menuNew") html = UI.menuScreen(ui.overlay === "menuNew");
  else if (S.pending) html = UI.dilemmaScreen();
  ov.hidden = !html;
  if (html) { ov.innerHTML = html; ov.scrollTop = 0; }
}

function paintAccount() {
  const b = $("account");
  b.hidden = !C.cloud.enabled;
  b.textContent = C.cloud.user ? (C.cloud.profile?.pseudo || "Mon compte") : "Se connecter";
}

function render() {
  const S = G.S;
  paintAccount();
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
  ui.narrow = matchMedia("(max-width: 1099px)").matches;
  const sheet = $("sheet"), sb = ui.narrow ? UI.selBlock(ui) : "";
  sheet.hidden = !sb; if (sb) { sheet.innerHTML = sb; sheet.scrollTop = 0; }
  $("pane").innerHTML = (ui.flash ? `<div class="intel"><strong>${esc(ui.flash)}</strong></div>` : "") + PANES[ui.tab](ui);
  const n = unitsOf(S.me).length, g = Object.keys(S.orders).length;
  $("barinfo").textContent = `${g} ordre(s) sur ${n} · les autres tiennent`;
  $("go").disabled = !!(S.pending || S.over || S.report);
  overlay();
  save();
}

function giveMove(sel, to) {
  E.setOrder(sel.id, { t: "m", to });
  ui.flash = `Ordre noté : ${PROV[sel.at].n} ${UI.orderText(G.S.orders[sel.id])}. Donnez les autres ordres puis touchez « Valider le tour ».`;
  ui.selU = null;
}
/** Fait défiler la carte pour centrer une province. */
function centerOn(loc) {
  const wrap = document.querySelector(".mapwrap"), svg = $("map"), P = PROV[loc]; if (!P) return;
  const k = svg.clientWidth / MAP.W, sheet = $("sheet");
  let visH = wrap.clientHeight;
  if (!sheet.hidden) visH = Math.max(120, Math.min(visH, sheet.getBoundingClientRect().top - wrap.getBoundingClientRect().top));
  wrap.scrollLeft = Math.max(0, P.x * k - wrap.clientWidth / 2);
  wrap.scrollTop = Math.max(0, P.y * k - visH / 2);
}
/** Sur téléphone, garde l'armée sélectionnée visible au-dessus du panneau d'actions. */
function focusSel() {
  if (!ui.narrow) return;
  const loc = ui.selU ? G.S.units.find(u => u.id === ui.selU)?.at : ui.selP;
  if (!loc) return;
  window.scrollTo?.(0, 0); centerOn(loc);
}
const capital = () => Object.values(PROV).find(P => P.home === G.S.me && P.sc)?.id;
const ask = (kind, arg, run) => { ui.confirm = { ...UI.CONFIRM[kind](arg), run }; render(); };

$("map").addEventListener("click", e => {
  const S = G.S; if (!S || S.over) return;
  const ug = e.target.closest("[data-u]"), pg = e.target.closest("[data-p]");
  const loc = ug ? S.units.find(x => x.id == ug.dataset.u)?.at : pg?.dataset.p;
  if (!loc) return;
  const sel = ui.selU && S.units.find(u => u.id === ui.selU);
  if (sel && loc !== sel.at && ADJ[sel.at].has(loc)) { giveMove(sel, loc); render(); return; }
  const u = unitAt(loc); ui.tab = "ordres";
  if (u && u.p === S.me) { ui.selU = u.id; ui.selP = null; } else { ui.selU = null; ui.selP = loc; }
  render(); focusSel();
});

document.addEventListener("click", e => {
  const b = e.target.closest("button,li[data-pick]"); if (!b) return;
  const d = b.dataset, S = G.S;
  if (d.opt) { const [k, v] = d.opt.split(":"); ui.opt[k] = k === "end" ? +v : v; render(); return; }
  if (d.start) {
    const s = E.newGame(d.start, ui.opt); Object.assign(ui, { tab: "ordres", selU: null, selP: null, overlay: null }); render(); centerOn(capital());
    C.startGame({ power: s.me, diff: s.diff, end: s.end, cities: scOf(s.me) }).then(id => { if (id && G.S === s) { s.gid = id; save(); } });
    return;
  }
  if (d.account) { openAccount(); return; }
  if (d.mode) { readForm(); Object.assign(ui.acct, { mode: d.mode, err: "", msg: "" }); render(); return; }
  if (d.acct) { accountAction(d.acct); return; }
  if (d.rules) { ui.overlay = "rules"; render(); return; }
  if (d.close) { ui.overlay = null; render(); return; }
  if (d.new) {
    if (S && !S.over && S.gid) C.updateGame(S.gid, { result: "abandon" });
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ }
    G.S = null; ui.overlay = null; render(); return;
  }
  if (b.id === "menu") { ui.overlay = "menu"; render(); return; }
  if (b.id === "account") { openAccount(); return; }
  if (d.asknew) { ui.overlay = "menuNew"; render(); return; }
  if (b.id === "names") { ui.full = !ui.full; if (S) drawMap($("map"), ui); $("names").textContent = ui.full ? "Abréviations" : "Noms complets"; return; }
  if (b.id === "zin" || b.id === "zout") { ui.zoom = Math.max(1, Math.min(2.6, ui.zoom + (b.id === "zin" ? 0.4 : -0.4))); render(); return; }
  if (d.ok && ui.confirm) { const run = ui.confirm.run; ui.confirm = null; run(); render(); return; }
  if (d.cancel) { ui.confirm = null; render(); return; }
  if (!S) return;
  if (d.closereport) { E.closeReport(); render(); return; }
  if (b.getAttribute("role") === "tab") { ui.tab = b.id.slice(2); ui.flash = ""; render(); return; }
  ui.flash = "";
  if (d.pick) { ui.selU = +d.pick; ui.selP = null; render(); if (ui.narrow) focusSel(); else centerOn(S.units.find(u => u.id === ui.selU)?.at); return; }
  else if (d.desel) { ui.selU = null; ui.selP = null; }
  else if (d.ch) E.choose(d.ch);
  else if (d.move && ui.selU) giveMove(S.units.find(u => u.id === ui.selU), d.move);
  else if (d.hold && ui.selU) { E.setOrder(ui.selU, { t: "h" }); ui.flash = `Ordre noté : ${PROV[S.units.find(u => u.id === ui.selU).at].n} tient la position.`; ui.selU = null; }
  else if (d.sup && ui.selU) { const [a, to] = d.sup.split("|"); E.setOrder(ui.selU, { t: "s", su: +a, sto: to || null }); ui.flash = `Ordre noté : ${PROV[S.units.find(u => u.id === ui.selU).at].n} ${UI.orderText(S.orders[ui.selU])}.`; ui.selU = null; }
  else if (d.clear) { ui.overlay = null; return ask("clear", null, () => { E.clearOrders(); ui.selU = null; ui.flash = "Tous vos ordres ont été effacés."; }); }
  else if (d.build) return ask("build", d.build, () => { E.build(d.build); ui.flash = `Nouvelle armée levée à ${PROV[d.build].n}.`; });
  else if (d.buy) { const pr = S.prices[d.buy], ok = S.res[S.me].a >= pr; E.buy(d.buy); ui.flash = ok ? `Acheté : 1 ${d.buy === "b" ? "blé" : "charbon"} pour ${pr.toFixed(2).replace(".", ",")} argent.` : "Pas assez d'argent."; }
  else if (d.sell) { const ok = S.res[S.me][d.sell] >= 1; E.sell(d.sell); ui.flash = ok ? `Vendu : 1 ${d.sell === "b" ? "blé" : "charbon"}.` : "Rien à vendre."; }
  else if (d.tech) return ask("tech", d.tech, () => { E.research(d.tech); ui.flash = "Technique acquise."; });
  else if (d.law) return ask("law", d.law, () => { E.toggleLaw(d.law); });
  else if (d.prop) return ask("prop", d.prop, () => { const ok = E.propose(d.prop); S.last = [ok ? `${PW[d.prop].s} accepte le pacte.` : `${PW[d.prop].s} refuse votre proposition.`]; ui.flash = S.last[0]; });
  else if (d.yes) return ask("yes", d.yes, () => E.answer(d.yes, true));
  else if (d.no) return ask("no", d.no, () => E.answer(d.no, false));
  else if (d.break) return ask("break", d.break, () => E.breakPact(d.break));
  else if (d.gift) return ask("gift", d.gift, () => E.gift(d.gift));
  else if (b.id === "go") return ask("turn", null, () => { const y = S.year; E.endTurn(); track(y); Object.assign(ui, { selU: null, selP: null, tab: "ordres" }); window.scrollTo?.(0, 0); });
  else return;
  render();
});

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (ui.confirm) ui.confirm = null; else { ui.selU = ui.selP = null; if (G.S && !G.S.over) ui.overlay = null; }
  render();
});

/** Met à jour la fiche de la partie en ligne à chaque nouvelle année et à la fin. */
function track(prevYear) {
  const S = G.S; if (!S?.gid || (S.year === prevYear && !S.over)) return;
  C.updateGame(S.gid, { year: S.year, cities: scOf(S.me), result: S.over ? (S.over.win ? "victoire" : "defaite") : "en_cours" });
}

async function openAccount() {
  ui.overlay = "account"; Object.assign(ui.acct, { err: "", msg: "" }); render();
  const [games, board] = await Promise.all([C.myGames(), C.leaderboard()]);
  Object.assign(ui.acct, { games, board }); if (ui.overlay === "account") render();
}
function readForm() {
  const v = id => document.getElementById(id)?.value ?? "";
  if (document.getElementById("f-email")) ui.acct.email = v("f-email").trim();
  if (document.getElementById("f-pseudo")) ui.acct.pseudo = v("f-pseudo").trim();
  return { email: ui.acct.email, pseudo: ui.acct.pseudo, pass: v("f-pass") };
}
async function accountAction(kind) {
  const f = readForm(), a = ui.acct;
  if (kind === "logout") { await C.flush(); await C.signOut(); Object.assign(a, { mode: "login", msg: "Vous êtes déconnecté. La partie reste enregistrée sur cet appareil.", games: [] }); render(); return; }
  if (kind !== "newpw" && !/^\S+@\S+\.\S+$/.test(f.email)) { a.err = "Indiquez une adresse e-mail valide."; render(); return; }
  Object.assign(a, { busy: true, err: "", msg: "" }); render();
  let r = "";
  if (kind === "login") r = await C.signIn(f.email, f.pass);
  else if (kind === "signup") r = await C.signUp(f.email, f.pass, f.pseudo);
  else if (kind === "reset") { r = await C.resetPassword(f.email); if (!r) r = "OK_RESET"; }
  else if (kind === "newpw") { r = await C.setNewPassword(f.pass); if (!r) { a.mode = "login"; r = "OK_NEWPW"; } }
  a.busy = false;
  const OK = { OK_CONFIRM: "Compte créé ! Ouvrez l'e-mail de confirmation, cliquez sur le lien, puis connectez-vous ici.", OK_RESET: "Si un compte existe avec cet e-mail, un lien vient d'y être envoyé.", OK_NEWPW: "Mot de passe modifié." };
  if (OK[r]) { a.msg = OK[r]; if (r === "OK_CONFIRM") a.mode = "login"; render(); return; }
  if (r) { a.err = r; render(); return; }
  a.msg = "Bienvenue " + (C.cloud.profile?.pseudo || "") + " !";
  await syncFromCloud();
  openAccount();
}

/** Après connexion : récupère la partie sauvegardée dans le compte. */
async function syncFromCloud() {
  const remote = await C.loadSave();
  const usable = remote && remote.v === E.SAVE_VERSION && !remote.over;
  if (!usable) { if (G.S) C.saveLater(G.S); return; }
  if (!G.S) { E.load(remote); render(); return; }
  if (remote.gid === G.S.gid && remote.turn === G.S.turn) return;
  ui.confirm = {
    title: "Deux parties en cours",
    body: `<p>Votre compte contient une partie avec ${esc(low(PW[remote.me].s))} (${esc((remote.season ? "automne " : "printemps ") + remote.year)}). Cet appareil en a une autre avec ${esc(low(PW[G.S.me].s))} (${esc(saison().toLowerCase())}).</p><p class="note">La partie que vous ne gardez pas sera remplacée.</p>`,
    ok: "Reprendre la partie du compte", cancel: "Garder celle de cet appareil",
    run: () => { E.load(remote); ui.overlay = null; },
  };
  render();
}

function boot() {
  try { E.load(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); } catch (e) { /* sauvegarde illisible */ }
  if (G.S?.over) G.S = null;
  render();
  if (G.S) centerOn(capital());
  addEventListener("resize", () => { if (G.S && matchMedia("(max-width: 1099px)").matches !== ui.narrow) render(); });
  C.onChange(() => paintAccount());
  C.initCloud().then(on => {
    if (!on) return;
    C.onPasswordRecovery(() => { ui.overlay = "account"; Object.assign(ui.acct, { mode: "newpw", err: "", msg: "" }); render(); });
    if (C.cloud.user) syncFromCloud();
    render();
  });
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") C.flush(); });
  if ("serviceWorker" in navigator && location.protocol === "https:" && location.hostname.endsWith("github.io")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
boot();
