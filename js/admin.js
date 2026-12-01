// Espace admin : qui joue, combien, avec quelle puissance, et avec quel succès.
import { PW } from "./data.js";
import * as C from "./cloud.js";
import { esc, fmt } from "./util.js";

const $ = id => document.getElementById(id);
const app = $("app");
const RES = { en_cours: "en cours", victoire: "victoire", defaite: "défaite", abandon: "abandon" };
const when = d => {
  if (!d) return "–";
  const t = new Date(d), min = (Date.now() - t) / 60000;
  if (min < 2) return "à l'instant";
  if (min < 60) return `il y a ${Math.round(min)} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  return t.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: t.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
};
let data = null, filter = "", timer = null;

function loginForm(err = "") {
  app.innerHTML = `<h2>Connexion administrateur</h2>${err ? `<p class="err">${esc(err)}</p>` : ""}
  <label class="fld" for="f-email">E-mail<input id="f-email" type="email" autocomplete="email"></label>
  <label class="fld" for="f-pass">Mot de passe<input id="f-pass" type="password" autocomplete="current-password"></label>
  <p><button class="wax" id="login">Se connecter</button></p>`;
  $("login").onclick = async () => {
    const r = await C.signIn($("f-email").value.trim(), $("f-pass").value);
    if (r) loginForm(r); else load();
  };
}

function tile(v, label, hi) { return `<div class="tile${hi ? " hi" : ""}"><b>${esc(v)}</b><span>${esc(label)}</span></div>`; }

function render() {
  const o = data.overview, act = o.activite || [], max = Math.max(1, ...act.map(d => Math.max(d.parties, d.inscriptions)));
  const winRate = o.terminees ? Math.round(o.victoires / o.terminees * 100) + " %" : "–";
  const players = data.players.filter(p => !filter || (p.pseudo + " " + (p.email || "")).toLowerCase().includes(filter));
  app.innerHTML = `
  <h2>En un coup d'œil</h2>
  <div class="tiles">
    ${tile(o.joueurs, "joueurs inscrits", true)}${tile(o.actifs_24h, "actifs ces 24 h")}${tile(o.actifs_7j, "actifs ces 7 jours")}${tile(o.nouveaux_7j, "nouveaux ces 7 jours")}
    ${tile(o.parties, "parties lancées", true)}${tile(o.en_cours, "en cours")}${tile(o.terminees, "terminées")}${tile(winRate, "taux de victoire")}
  </div>
  <div class="toolbar"><span>Mis à jour ${when(new Date())} · actualisation automatique chaque minute</span><button id="refresh">Actualiser</button></div>

  <h2>Activité des 14 derniers jours</h2>
  <div class="bars">${act.map(d => `<div class="col" title="${esc(d.jour)} : ${d.parties} partie(s), ${d.inscriptions} inscription(s)"><span class="v">${d.parties || ""}</span><div class="g" style="height:${d.parties / max * 80}%"></div><div class="i" style="height:${d.inscriptions / max * 80}%"></div></div>`).join("")}</div>
  <div class="days">${act.map(d => `<span>${new Date(d.jour).getDate()}</span>`).join("")}</div>
  <div class="key"><span><i style="background:var(--wax)"></i>parties lancées</span><span><i style="background:var(--seaink)"></i>inscriptions</span></div>

  <div class="two">
    <div><h2>Puissances jouées</h2><div class="tw"><table><tr><th>Puissance</th><th class="n">Parties</th><th class="n">Finies</th><th class="n">Victoires</th><th>Réussite</th></tr>
    ${(o.puissances || []).map(p => { const r = p.terminees ? p.victoires / p.terminees : 0; return `<tr><td><span class="dot" style="background:${PW[p.power]?.c || "#999"}"></span> ${esc(PW[p.power]?.n || p.power)}</td><td class="n">${p.parties}</td><td class="n">${p.terminees}</td><td class="n">${p.victoires}</td><td><div class="wbar" title="${Math.round(r * 100)} %"><i style="width:${r * 100}%"></i></div></td></tr>`; }).join("") || `<tr><td colspan="5">Aucune partie pour l'instant.</td></tr>`}</table></div></div>
    <div><h2>Dernières parties</h2><div class="tw"><table><tr><th>Joueur</th><th>Puissance</th><th class="n">Année</th><th class="n">Villes</th><th>État</th><th>Activité</th></tr>
    ${data.games.slice(0, 12).map(g => `<tr><td>${esc(g.pseudo)}</td><td>${esc(PW[g.power]?.n || g.power)}</td><td class="n">${g.year}</td><td class="n">${g.cities}</td><td><span class="tag-r ${esc(g.result)}">${RES[g.result] || esc(g.result)}</span></td><td>${when(g.updated_at)}</td></tr>`).join("") || `<tr><td colspan="6">Aucune partie.</td></tr>`}</table></div></div>
  </div>

  <h2>Joueurs (${data.players.length})</h2>
  <div class="toolbar"><input id="q" type="search" placeholder="Chercher un pseudo ou un e-mail" value="${esc(filter)}"></div>
  <div class="tw"><table class="stack"><thead><tr><th>Pseudo</th><th>E-mail</th><th>Inscrit</th><th>Vu</th><th class="n">Parties</th><th class="n">Victoires</th></tr></thead><tbody>
  ${players.map(p => `<tr><td>${esc(p.pseudo)}${p.is_admin ? " <span class='tag-r'>admin</span>" : ""}</td><td>${esc(p.email || "")}</td><td>${when(p.inscrit)}</td><td>${when(p.vu)}</td><td class="n">${p.parties}</td><td class="n">${p.victoires}</td></tr>`).join("") || `<tr><td colspan="6">Aucun joueur.</td></tr>`}
  </tbody></table></div>`;
  $("refresh").onclick = load;
  $("q").oninput = e => { filter = e.target.value.toLowerCase(); const pos = e.target.selectionStart; render(); const q = $("q"); q.focus(); q.setSelectionRange(pos, pos); };
}

async function load() {
  $("who").innerHTML = C.cloud.user ? `<span>${esc(C.cloud.profile?.pseudo || C.cloud.user.email)}</span> <button class="link" id="out">Se déconnecter</button>` : "";
  if ($("out")) $("out").onclick = async () => { await C.signOut(); loginForm(); $("who").innerHTML = ""; };
  if (!C.cloud.user) return loginForm();
  if (!C.cloud.profile?.is_admin) { app.innerHTML = `<h2>Accès réservé</h2><p>Ce compte n'est pas administrateur.</p>`; return; }
  try { data = await C.admin(); render(); }
  catch (e) { app.innerHTML = `<h2>Erreur</h2><p class="err">${esc(e.message)}</p><p><button id="retry">Réessayer</button></p>`; $("retry").onclick = load; }
  clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === "visible" && !document.activeElement?.matches("input")) load(); }, 60000);
}

C.initCloud().then(on => {
  if (!on) { app.innerHTML = `<h2>Comptes non configurés</h2><p>${esc(C.cloud.error || "Renseignez l'adresse et la clé Supabase dans js/config.js.")}</p>`; return; }
  load();
});
