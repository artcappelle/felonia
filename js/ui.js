// Panneaux de l'interface : onglets, fiches, écrans d'accueil, de fin, menu et règles.
import { PW, PK, PROV, PIDS, ADJ, TECH, LAWS, COST, DIFF, RESN, adj1 } from "./data.js";
import { G, unitAt, unitsOf, scOf, alive, popOf, has, allied, buildSpots } from "./state.js";
import { threats } from "./engine.js";
import { DILEMMAS } from "./events.js";
import { esc, fmt } from "./util.js";

const dot = p => `<span class="dot" style="background:${PW[p].c}"></span>`;

export function orderText(o) {
  const S = G.S;
  if (!o || o.t === "h") return "tient la position";
  if (o.t === "m") return "→ " + PROV[o.to].n;
  const v = S.units.find(x => x.id === o.su);
  return "soutient " + (v ? PROV[v.at].n : "?") + (o.sto ? " → " + PROV[o.sto].n : " (tenir)");
}

function fiche(id) {
  const S = G.S, P = PROV[id], o = S.owner[id], u = unitAt(id);
  const res = P.res ? `${RESN[P.res]} +${P.res === "o" ? P.amt * 2 + " argent" : P.amt}` : "aucune";
  return `<div class="sel"><p><strong>${esc(P.n)}</strong>${P.sc ? " · ville clé" : ""}${P.home ? ` · terre d'origine ${esc(PW[P.home].d)}` : ""}</p><table>
  <tr><td>Contrôle</td><td class="n">${o ? `${dot(o)} ${esc(PW[o].n)}` : "neutre"}</td></tr>
  <tr><td>Population</td><td class="n">${fmt(S.pop[id], 1)} M hab.</td></tr>
  <tr><td>Ressource</td><td class="n">${esc(res)}</td></tr>
  <tr><td>Troupes</td><td class="n">${u ? "armée " + esc(adj1(u.p)) : "aucune"}</td></tr>
  <tr><td>Voisins</td><td class="n" style="white-space:normal">${[...ADJ[id]].map(n => esc(PROV[n].n)).join(", ")}</td></tr></table></div>`;
}

export function paneOrdres(ui) {
  const S = G.S; let h = "";
  if (S.last?.length) h += `<div class="news">${S.last.map(l => `<p>${esc(l)}</p>`).join("")}</div>`;
  if (has(S.me, "telegraphe")) {
    const th = threats();
    h += `<div class="intel"><strong>Renseignement :</strong> ${th.length ? th.map(t => `armée ${esc(adj1(t.u.p))} de ${esc(PROV[t.u.at].n)} → ${esc(PROV[t.to].n)}`).join(" ; ") : "aucune attaque préparée contre vous."}</div>`;
  }
  if (S.builds > 0) {
    const R = S.res[S.me], spots = buildSpots(S.me), poor = R.c < COST.unit.c || R.a < COST.unit.a;
    h += `<div class="sel"><p><strong>Levée de troupes</strong> : ${S.builds} armée(s) possible(s). Coût : ${COST.unit.c} charbon et ${COST.unit.a} argent.</p><div class="opts">${spots.map(i => `<button data-build="${i}" ${poor ? "disabled" : ""}>Lever une armée à ${esc(PROV[i].n)}</button>`).join("") || "<span class='note'>Aucune ville clé libre où lever des troupes.</span>"}</div></div>`;
  }
  const sel = ui.selU && S.units.find(u => u.id === ui.selU);
  if (sel) {
    const L = sel.at, opts = [];
    [...ADJ[L]].forEach(n => { const v = unitAt(n); if (v) opts.push(`<button data-sup="${v.id}|">Soutenir ${esc(PROV[n].n)} (tenir)</button>`); });
    unitsOf(S.me).forEach(v => { if (v === sel) return; [...ADJ[v.at]].forEach(n => { if (n !== L && ADJ[L].has(n)) opts.push(`<button data-sup="${v.id}|${n}">Soutenir ${esc(PROV[v.at].n)} → ${esc(PROV[n].n)}</button>`); }); });
    h += `<div class="sel"><p><strong>Armée à ${esc(PROV[L].n)}</strong> · ${esc(orderText(S.orders[sel.id]))}</p><p class="note">Touchez une province en surbrillance pour vous y déplacer.</p><div class="opts"><button data-hold="1">Tenir</button>${opts.join("")}</div></div>`;
  } else if (ui.selP) h += fiche(ui.selP);
  else h += `<p class="note">Touchez une de vos armées pour lui donner un ordre, ou n'importe quelle province pour voir sa fiche. Les ordres sont secrets et résolus en même temps que ceux des autres puissances. Les flèches de couleur montrent les mouvements du tour précédent.</p>`;
  h += `<h2>Vos armées</h2><ul class="olist">${unitsOf(S.me).map(u => `<li data-pick="${u.id}" class="${u.id === ui.selU ? "on" : ""}">${dot(S.me)}${esc(PROV[u.at].n)}<small>${esc(orderText(S.orders[u.id]))}</small></li>`).join("")}</ul>`;
  if (Object.keys(S.orders).length) h += `<p><button data-clear="1">Effacer tous mes ordres</button></p>`;
  h += `<p class="note">Soutien : +1 à l'attaque ou à la défense, sauf si l'armée qui soutient est elle-même attaquée. À force égale, personne n'avance. Les villes clés (●) changent de main à l'automne.</p>`;
  return h;
}

export function paneEco() {
  const S = G.S, R = S.res[S.me], me = S.me;
  let pb = 0, pc = 0, pa = 0, tax = 0;
  PIDS.forEach(i => {
    if (S.owner[i] !== me) return;
    const P = PROV[i]; tax += S.pop[i] * PW[me].dev * 0.25;
    if (P.res === "b") pb += Math.round(P.amt * (has(me, "engrais") ? 1.5 : 1));
    if (P.res === "c") pc += P.amt + (has(me, "mines") ? 1 : 0);
    if (P.res === "o") pa += P.amt * 2;
  });
  tax *= S.laws.impots ? 1.4 : 1;
  const n = unitsOf(me).length, extra = S.patents[me].length * 2 + (has(me, "banque") ? 4 : 0) - (S.laws.propagande ? 3 : 0);
  return `<h2>Bilan annuel prévu</h2><div class="tw"><table><tr><th>Ressource</th><th class="n">Stock</th><th class="n">Recettes</th><th class="n">Dépenses</th><th class="n">Prix</th></tr>
  <tr><td>Blé</td><td class="n">${R.b}</td><td class="n">+${pb}</td><td class="n">−${n}</td><td class="n">${fmt(S.prices.b, 2)}</td></tr>
  <tr><td>Charbon</td><td class="n">${R.c}</td><td class="n">+${pc}</td><td class="n">levées</td><td class="n">${fmt(S.prices.c, 2)}</td></tr>
  <tr><td>Argent</td><td class="n">${fmt(R.a, 1)}</td><td class="n">+${fmt(tax + pa + extra, 1)}</td><td class="n">−${n}</td><td class="n">–</td></tr></table></div>
  <p class="note">Impôts : ${fmt(tax, 1)} (population ${fmt(popOf(me), 1)} M × développement ${fmt(PW[me].dev, 2)}). Commerce : ${pa}. Brevets, banque et lois : ${extra >= 0 ? "+" : ""}${extra}. Chaque armée coûte 1 blé et 1 argent par an. Le bilan tombe chaque hiver.</p>
  <h2>Marché mondial</h2><div class="opts"><button data-buy="b">Acheter 1 blé</button><button data-sell="b">Vendre 1 blé</button><button data-buy="c">Acheter 1 charbon</button><button data-sell="c">Vendre 1 charbon</button></div>
  <p class="note">Chaque achat fait monter le prix, chaque vente le fait baisser. Les prix reviennent peu à peu à la normale.</p>
  <h2>Stabilité</h2><div>${R.st} / 100</div><div class="meter"><i style="width:${R.st}%"></i></div><p class="note">Sous 35, les armées risquent de se mutiner. La disette, les impôts et la conscription la font baisser.</p>
  <h2>Brevets</h2><p>${S.patents[me].length ? S.patents[me].map(esc).join(", ") + " (+2 argent par brevet et par an)" : "Aucun brevet pour l'instant."}</p>`;
}

export function paneEtat() {
  const S = G.S, R = S.res[S.me];
  return `<h2>Lois</h2>${Object.entries(LAWS).map(([k, l]) => `<div class="card"><strong>${esc(l.n)}</strong><p>${esc(l.t)}</p><button data-law="${k}" ${S.laws[k] ? 'class="wax"' : ""}>${S.laws[k] ? "En vigueur" : "Voter"}</button></div>`).join("")}
  <p class="note">Voter ou abroger une loi est immédiat. Ses effets tombent chaque hiver.</p>
  <h2>Sciences et techniques</h2>${Object.entries(TECH).map(([k, t]) => { const got = has(S.me, k); return `<div class="card ${got ? "done" : ""}"><strong>${esc(t.n)}</strong><p>${esc(t.t)}</p>${got ? "<span class='tag'>acquise</span>" : `<button data-tech="${k}" ${R.a < t.c ? "disabled" : ""}>${t.c} argent</button>`}</div>`; }).join("")}`;
}

export function paneDiplo() {
  const S = G.S;
  let h = `<p>Réputation : <strong>${S.rep}</strong> / 100</p><div class="meter"><i style="width:${S.rep}%"></i></div>
  <p class="note">Un pacte de non-agression empêche, en principe, une puissance de vous attaquer. Chacune peut pourtant commettre une félonie. Attaquer un partenaire détruit votre réputation, et une mauvaise réputation fait refuser vos propositions.</p>`;
  S.offers.forEach(p => { h += `<div class="sel"><p><strong>${esc(PW[p].s)}</strong> vous propose un pacte de non-agression.</p><div class="opts"><button class="wax" data-yes="${p}">Accepter</button><button data-no="${p}">Refuser</button></div></div>`; });
  h += PK.filter(p => p !== S.me).map(p => {
    const live = alive(p), fr = PK.filter(q => q !== p && q !== S.me && allied(p, q));
    return `<div class="pow">${dot(p)}<div><strong>${esc(PW[p].n)}</strong> <span class="tag ${S.pacts[p] ? "pact" : ""}">${!live ? "disparue" : S.pacts[p] ? "pacte signé" : "sans accord"} · ${scOf(p)} villes</span><div class="meter" title="Relation"><i style="width:${S.rel[p]}%;background:${PW[p].c}"></i></div>${fr.length ? `<span class="tag">Alliée de : ${fr.map(q => esc(PW[q].n)).join(", ")}</span>` : ""}</div><span class="tag">${S.rel[p]}</span>
    ${live ? `<div class="acts">${S.pacts[p] ? `<button data-break="${p}">Dénoncer le pacte</button>` : `<button data-prop="${p}">Proposer un pacte</button>`}<button data-gift="${p}" ${S.res[S.me].a < 5 ? "disabled" : ""}>Offrir 5 argent</button></div>` : ""}</div>`;
  }).join("");
  return h;
}

export const paneGaz = () => G.S.gaz.map(g => `<div class="gz"><h3>${esc(g.t)}</h3>${g.l.map(l => `<p>${esc(l)}</p>`).join("")}</div>`).join("");

function chart() {
  const H = G.S.hist; if (H.length < 2) return `<p class="note">Le graphique apparaît après le premier hiver.</p>`;
  const W = 400, Hh = 190, l = 26, r = 10, t = 10, b = 22;
  const y0 = H[0].y, y1 = H[H.length - 1].y, max = Math.max(18, ...H.flatMap(h => PK.map(p => h.sc[p])));
  const X = y => l + (y - y0) / Math.max(1, y1 - y0) * (W - l - r), Y = v => t + (1 - v / max) * (Hh - t - b);
  let s = `<line x1="${l}" x2="${W - r}" y1="${Y(18)}" y2="${Y(18)}" stroke="#a3192b" stroke-dasharray="3 3" stroke-opacity=".6"/><text x="${W - r}" y="${Y(18) - 4}" text-anchor="end">victoire : 18</text>`;
  [0, 6, 12].forEach(v => { s += `<text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; });
  H.forEach(h => { if (h.y === y0 || h.y === y1 || (h.y - y0) % 3 === 0) s += `<text x="${X(h.y)}" y="${Hh - 6}" text-anchor="middle">${h.y}</text>`; });
  PK.forEach(p => { s += `<polyline fill="none" stroke="${PW[p].c}" stroke-width="${p === G.S.me ? 3 : 1.6}" points="${H.map(h => X(h.y).toFixed(1) + "," + Y(h.sc[p]).toFixed(1)).join(" ")}"/>`; });
  return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Villes clés par puissance au fil des années">${s}</svg><div class="legend">${PK.map(p => `<span>${dot(p)} ${esc(PW[p].n)}</span>`).join("")}</div>`;
}

export function paneEurope() {
  const S = G.S;
  const rows = PK.map(p => ({ p, sc: scOf(p), u: unitsOf(p).length, pop: popOf(p), st: S.res[p].st, t: S.tech[p].length })).sort((a, b) => b.sc - a.sc || b.pop - a.pop);
  const pacts = []; PK.forEach(a => PK.forEach(b => { if (a < b && alive(a) && alive(b) && allied(a, b)) pacts.push(`${PW[a].n} – ${PW[b].n}`); }));
  return `<h2>Classement</h2><div class="tw"><table><tr><th>Puissance</th><th class="n">Villes</th><th class="n">Armées</th><th class="n">Pop.</th><th class="n">Stab.</th><th class="n">Tech.</th></tr>${rows.map(r => `<tr><td>${dot(r.p)} ${esc(PW[r.p].n)}${r.p === S.me ? " (vous)" : ""}</td><td class="n">${r.sc}</td><td class="n">${r.u}</td><td class="n">${fmt(r.pop)} M</td><td class="n">${r.st}</td><td class="n">${r.t}</td></tr>`).join("")}</table></div>
  <p class="note">18 villes clés sur 34 donnent la victoire. Sinon, la partie s'arrête à l'été ${S.end + 1}. Difficulté : ${esc(DIFF[S.diff].n.toLowerCase())}.</p>
  <h2>Villes clés au fil des années</h2>${chart()}
  <h2>Pactes en vigueur</h2><p>${pacts.length ? pacts.map(esc).join("<br>") : "Aucun."}</p>`;
}

export function startScreen(opt) {
  const seg = (name, list, cur) => `<div class="seg">${list.map(([k, n]) => `<button data-opt="${name}:${k}" aria-pressed="${k === cur}">${esc(n)}</button>`).join("")}</div>`;
  return `<div class="box"><h2>Félonia</h2><p>Europe, printemps 1901. Sept grandes puissances, trente-quatre villes clés. Il en faut 18 pour dominer le continent. Négociez, signez, trahissez.</p>
  <div class="label">Difficulté</div>${seg("diff", Object.entries(DIFF).map(([k, d]) => [k, d.n]), opt.diff)}
  <div class="label">Durée</div>${seg("end", [["1914", "Courte : jusqu'en 1914"], ["1918", "Longue : jusqu'en 1918"]], String(opt.end))}
  <div class="label">Choisissez votre puissance</div>
  <div class="cards">${PK.map(p => `<button data-start="${p}" style="border-color:${PW[p].c}"><strong>${dot(p)}${esc(PW[p].n)}</strong><span>${esc(PW[p].f)}</span></button>`).join("")}</div>
  <p class="note" style="margin-top:16px">Vous jouez une puissance, les six autres sont tenues par l'ordinateur. Frontières de 1900 d'après historical-basemaps (A. Ourednik) ; les provinces intérieures sont un découpage de jeu. <button data-rules="1" style="min-height:0;padding:2px 8px;font-size:13px">Lire les règles</button></p></div>`;
}

export function dilemmaScreen() {
  const S = G.S, D = DILEMMAS[S.pending];
  return `<div class="dilemma"><h2>Hiver ${S.year - 1}</h2><p>${esc(D.t)}</p><div class="opts"><button data-ch="a">${esc(D.a[0])}</button><button data-ch="b">${esc(D.b[0])}</button></div></div>`;
}

export function endScreen() {
  const S = G.S, rank = PK.map(p => [p, scOf(p)]).sort((a, b) => b[1] - a[1]);
  return `<div class="box"><h2>${S.over.win ? "Victoire" : "Défaite"}</h2><p>${esc(S.over.why)}</p><div class="tw"><table>${rank.map(([p, n], i) => `<tr><td>${i + 1}</td><td>${dot(p)} ${esc(PW[p].n)}</td><td class="n">${n} villes</td></tr>`).join("")}</table></div>${chart()}<p><button class="wax" data-new="1">Nouvelle partie</button></p></div>`;
}

export function menuScreen(confirmNew) {
  return `<div class="box"><h2>Menu</h2><div class="mlist">
  <button class="wax" data-close="1">Reprendre la partie</button>
  <button data-rules="1">Règles du jeu</button>
  <button data-clear="1">Effacer tous mes ordres du tour</button>
  ${confirmNew ? `<button class="wax" data-new="1">Oui, abandonner et recommencer</button><button data-close="1">Non, continuer</button>` : `<button data-asknew="1">Nouvelle partie</button>`}
  </div><p class="note" style="margin-top:16px">La partie est enregistrée automatiquement dans ce navigateur.</p></div>`;
}

export function rulesScreen() {
  return `<div class="box rules"><h2>Règles</h2>
  <h3>But du jeu</h3><p>Contrôler 18 des 34 villes clés (●) d'Europe. Si personne n'y parvient, la partie s'arrête à la date choisie et la puissance qui en tient le plus l'emporte.</p>
  <h3>Le tour de jeu</h3><p>Une année compte deux tours : printemps et automne. À chaque tour, vous donnez un ordre secret à chacune de vos armées, puis tous les ordres de toutes les puissances sont résolus en même temps. Après l'automne vient l'hiver : les provinces occupées changent de main, l'économie tombe, des événements surviennent.</p>
  <h3>Les ordres</h3><ul><li><strong>Tenir</strong> : l'armée reste et défend sa province.</li><li><strong>Se déplacer</strong> vers une province voisine (les pointillés sur la mer sont des passages maritimes).</li><li><strong>Soutenir</strong> une armée voisine, qu'elle tienne ou attaque : +1 de force.</li></ul>
  <h3>Les combats</h3><p>Chaque armée vaut 1, plus 1 par soutien. L'attaquant n'entre que s'il est strictement plus fort que le défenseur et que tout autre attaquant. À force égale, personne n'avance. Une armée délogée recule dans une province libre voisine, ou est détruite si elle est encerclée. Un soutien est coupé si l'armée qui soutient est elle-même attaquée.</p>
  <h3>L'hiver et l'économie</h3><p>Chaque province rapporte sa ressource : blé, charbon ou commerce. Les impôts dépendent de la population et du niveau de développement de chaque puissance. Chaque armée coûte 1 blé et 1 argent par an. Vous pouvez avoir autant d'armées que de villes clés ; une nouvelle armée coûte 1 charbon et 5 argent et se lève dans une ville clé d'origine libre.</p>
  <h3>Stabilité</h3><p>La disette, les impôts lourds, la conscription et certains événements font baisser la stabilité. Sous 35, des armées peuvent se mutiner.</p>
  <h3>Lois et sciences</h3><p>Les lois (conscription, impôts, propagande, libre-échange) changent vos recettes et votre stabilité. Les sciences s'achètent une fois pour toutes : engrais, mines, chemins de fer, mitrailleuse, artillerie, banque, télégraphe, hygiène.</p>
  <h3>Diplomatie et félonie</h3><p>Un pacte de non-agression protège en principe vos frontières. Mais chacun peut trahir : attaquer un partenaire est une félonie. Vos félonies font chuter votre réputation et vos relations ; l'ordinateur, lui aussi, trahit parfois. Les cadeaux améliorent les relations ; une bonne relation et une bonne réputation font accepter vos propositions.</p>
  <h3>Événements</h3><p>L'histoire suit son cours (Entente cordiale, révolution russe, crises marocaines, guerres balkaniques…) et certains hivers vous imposent un choix.</p>
  <p><button class="wax" data-close="1">Retour</button></p></div>`;
}
