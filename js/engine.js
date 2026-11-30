// Règles du jeu : nouvelle partie, résolution des ordres, hiver, actions du joueur.
import { PW, PK, PROV, PIDS, ADJ, TECH, COST, DIFF, low, de, adj1, clamp, rnd } from "./data.js";
import { G, unitAt, unitsOf, scOf, alive, has, key, allied, setRel, news, buildSpots } from "./state.js";
import { botOrders } from "./ai.js";
import { HIST, DILEMMAS, randomEvent, dilemmaFor } from "./events.js";

export const SAVE_VERSION = 4;
const S = () => G.S;

export function newGame(me, opts = {}) {
  const diff = DIFF[opts.diff] ? opts.diff : "normal", D = DIFF[diff];
  G.uid = 1;
  const s = G.S = {
    v: SAVE_VERSION, me, diff, end: opts.end || 1914, year: 1901, season: 0, turn: 0,
    units: [], owner: {}, pop: {}, res: {}, prices: { b: 2, c: 3 },
    rel: {}, pacts: {}, loyal: {}, rep: 100, bp: {}, br: {}, offers: [],
    orders: {}, builds: 0, plan: {}, betray: {}, lastMoves: [],
    gaz: [], last: [], pendingNews: [], patents: {}, tech: {}, laws: {}, hist: [],
    pending: null, over: null,
  };
  PIDS.forEach(i => {
    s.owner[i] = PROV[i].home; s.pop[i] = PROV[i].pop;
    if (PROV[i].sc && PROV[i].home) s.units.push({ id: G.uid++, p: PROV[i].home, at: i });
  });
  PK.forEach(p => {
    s.res[p] = { b: 4, c: 3, a: 12, st: 70 }; s.patents[p] = []; s.tech[p] = [];
    s.loyal[p] = D.loyal[0] + Math.random() * (D.loyal[1] - D.loyal[0]);
    if (p !== me) { s.rel[p] = 45 + Math.round(Math.random() * 15); s.pacts[p] = false; }
  });
  Object.assign(s.res.GB, { b: 2, a: 18 }); s.res.FR.b = 6; Object.assign(s.res.RU, { b: 6, st: 60 }); s.res.TR.st = 55; s.res.AT.st = 62;
  PK.forEach(a => PK.forEach(b => { if (a < b && a !== me && b !== me) s.br[key(a, b)] = 45 + Math.round(Math.random() * 15); }));
  [["FR", "RU"], ["DE", "AT"], ["DE", "IT"], ["AT", "IT"]].forEach(([a, b]) => {
    if (a === me || b === me) { const o = a === me ? b : a; s.pacts[o] = true; s.rel[o] = 70; }
    else { s.bp[key(a, b)] = true; s.br[key(a, b)] = 70; }
  });
  snapshot();
  news(["La partie commence. En vigueur : la Duplice franco-russe et la Triple Alliance (Allemagne, Autriche-Hongrie, Italie). Le Royaume-Uni reste dans son splendide isolement."]);
  planBots();
  return s;
}

export function load(state) {
  if (!state || state.v !== SAVE_VERSION) return false;
  G.S = state; G.uid = 1 + Math.max(0, ...state.units.map(u => u.id));
  return true;
}

function snapshot() { const s = S(); s.hist.push({ y: s.year, sc: Object.fromEntries(PK.map(p => [p, scOf(p)])) }); }

export function planBots() {
  const s = S(); s.plan = {}; s.betray = {};
  PK.forEach(p => { if (p !== s.me && alive(p)) botOrders(p, s.plan); });
}

/** Attaques préparées contre le joueur (visibles avec le télégraphe). */
export function threats() {
  const s = S();
  return s.units.filter(u => u.p !== s.me && s.plan[u.id]?.t === "m")
    .filter(u => { const t = s.plan[u.id].to; return s.owner[t] === s.me || unitAt(t)?.p === s.me; })
    .map(u => ({ u, to: s.plan[u.id].to }));
}

/**
 * Résolution simultanée des ordres (règles proches de Diplomacy) :
 * déplacement (m), tenir (h), soutien (s). Un soutien est coupé si l'armée qui soutient est attaquée,
 * sauf depuis la province visée par le soutien. À force égale, personne n'avance.
 */
export function resolve(O) {
  const s = S(), U = s.units, at = {};
  U.forEach(u => at[u.at] = u);
  const ord = id => O[id] || (O[id] = { t: "h" });
  U.forEach(u => { const o = ord(u.id); if (o.t === "m" && (!ADJ[u.at].has(o.to) || o.to === u.at)) O[u.id] = { t: "h" }; });
  U.forEach(u => {
    const o = ord(u.id); if (o.t !== "s") return;
    const v = U.find(x => x.id === o.su); let ok = !!v && v !== u;
    if (ok) { const vo = ord(v.id); ok = o.sto ? (vo.t === "m" && vo.to === o.sto && ADJ[u.at].has(o.sto)) : (vo.t !== "m" && ADJ[u.at].has(v.at)); }
    if (!ok) O[u.id] = { t: "h" };
  });
  const moves = U.filter(u => ord(u.id).t === "m"), cut = new Set();
  U.forEach(u => {
    const o = ord(u.id); if (o.t !== "s") return;
    const aim = o.sto || U.find(x => x.id === o.su).at;
    if (moves.some(m => ord(m.id).to === u.at && m.p !== u.p && m.at !== aim)) cut.add(u.id);
  });
  const sup = (id, dest) => U.filter(x => { const o = ord(x.id); return o.t === "s" && !cut.has(x.id) && o.su === id && (o.sto || null) === (dest || null); }).length;
  const atk = {}, hld = {};
  moves.forEach(m => atk[m.id] = 1 + sup(m.id, ord(m.id).to));
  U.forEach(u => { if (ord(u.id).t !== "m") hld[u.id] = 1 + sup(u.id, null) + (has(u.p, "mitrailleuse") && s.owner[u.at] === u.p ? 1 : 0); });
  const st = {}, why = {}; let ch = true, guard = 0;
  const no = (id, w, a, d) => { st[id] = "no"; why[id] = { w, a, d }; };
  while (ch && guard++ < 80) {
    ch = false;
    for (const m of moves) {
      if (st[m.id]) continue;
      const t = ord(m.id).to, a = atk[m.id];
      const rival = moves.filter(r => r !== m && ord(r.id).to === t).reduce((mx, r) => Math.max(mx, atk[r.id]), 0);
      if (rival >= a) { no(m.id, "rival", a, rival); ch = true; continue; }
      const occ = at[t];
      if (!occ) { st[m.id] = "ok"; ch = true; continue; }
      const oo = ord(occ.id);
      if (oo.t !== "m") {
        const aa = a + (has(m.p, "artillerie") ? 1 : 0);
        if (occ.p === m.p) no(m.id, "own", aa, 0);
        else if (aa > hld[occ.id]) st[m.id] = "ok"; else no(m.id, "def", aa, hld[occ.id]);
        ch = true; continue;
      }
      if (oo.to === m.at) {
        const b = atk[occ.id];
        if (a > b && occ.p !== m.p) { st[m.id] = "ok"; no(occ.id, "swap", b, a); } else no(m.id, "swap", a, b);
        ch = true; continue;
      }
      if (st[occ.id] === "ok") { st[m.id] = "ok"; ch = true; continue; }
      if (st[occ.id] === "no") {
        if (occ.p !== m.p && a > 1) st[m.id] = "ok"; else no(m.id, occ.p === m.p ? "own" : "stuck", a, 1);
        ch = true; continue;
      }
    }
  }
  moves.forEach(m => { if (!st[m.id]) st[m.id] = "ok"; }); // cycles de déplacements : tout le monde avance
  const res = { moved: [], dis: [], fail: [], why, atk, hld, cut, orders: O }, newAt = {};
  U.forEach(u => {
    const o = ord(u.id), ok = o.t === "m" && st[u.id] === "ok";
    if (ok) res.moved.push({ u, from: u.at, to: o.to }); else if (o.t === "m") res.fail.push({ u, to: o.to });
    newAt[u.id] = ok ? o.to : u.at;
  });
  const dislodged = [];
  res.moved.forEach(mv => { const occ = at[mv.to]; if (occ && occ !== mv.u && newAt[occ.id] === occ.at) dislodged.push({ u: occ, by: mv.u, from: mv.from }); });
  const occupied = new Set(U.filter(u => !dislodged.some(d => d.u === u)).map(u => newAt[u.id]));
  const standoff = new Set(res.fail.map(f => f.to).filter(t => !occupied.has(t)));
  dislodged.forEach(d => {
    const opts = [...ADJ[d.u.at]].filter(n => !occupied.has(n) && n !== d.from && !standoff.has(n));
    if (opts.length) { const n = rnd(opts); newAt[d.u.id] = n; occupied.add(n); d.to = n; } else { newAt[d.u.id] = null; d.to = null; }
    res.dis.push(d);
  });
  s.units = U.filter(u => newAt[u.id]).map(u => ({ ...u, at: newAt[u.id] }));
  return res;
}

export function endTurn() {
  const s = S();
  if (s.over || s.pending) return;
  const O = {}, notes = []; s.pendingNews = [];
  unitsOf(s.me).forEach(u => { O[u.id] = s.orders[u.id] ? { ...s.orders[u.id] } : { t: "h" }; });
  s.units.forEach(u => {
    if (u.p === s.me) return;
    let o = s.plan[u.id] || { t: "h" };
    if (o.t === "m" && s.pacts[u.p] && !s.betray[u.p] && (s.owner[o.to] === s.me || unitAt(o.to)?.p === s.me)) o = { t: "h" };
    O[u.id] = { ...o };
  });
  // Félonies : attaquer une puissance avec laquelle on a un pacte.
  const broke = new Set();
  s.units.forEach(u => {
    const o = O[u.id]; if (o.t !== "m") return;
    const v = unitAt(o.to);
    new Set([s.owner[o.to], v && v.p].filter(q => q && q !== u.p)).forEach(q => {
      setRel(u.p, q, -10);
      if (!allied(u.p, q) || broke.has(u.p + ">" + q)) return;
      broke.add(u.p + ">" + q);
      if (u.p === s.me) {
        s.pacts[q] = false; s.rep = Math.max(0, s.rep - 25);
        PK.forEach(x => { if (x !== s.me) s.rel[x] = clamp(s.rel[x] - 8); });
        notes.push(`Félonie ! ${PW[s.me].s} trahit son pacte avec ${low(PW[q].s)}. Les chancelleries s'indignent.`);
      } else if (q === s.me) {
        s.pacts[u.p] = false; s.rel[u.p] = clamp(s.rel[u.p] - 30);
        notes.push(`Félonie ! ${PW[u.p].s} rompt son pacte avec vous et marche sur ${PROV[o.to].n}.`);
      } else {
        s.bp[key(u.p, q)] = false;
        notes.push(`Félonie ! ${PW[u.p].s} trahit ${low(PW[q].s)} et attaque ${PROV[o.to].n}.`);
      }
    });
  });
  const asked = {}; unitsOf(s.me).forEach(u => asked[u.id] = { ...O[u.id] });
  const before = { units: s.units.map(u => ({ ...u })), season: (s.season ? "de l'automne " : "du printemps ") + s.year };
  const r = resolve(O);
  s.report = buildReport(r, asked, before, notes);
  s.lastMoves = r.moved.map(m => ({ f: m.from, t: m.to, p: m.u.p, ok: 1 })).concat(r.fail.map(f => ({ f: f.u.at, t: f.to, p: f.u.p, ok: 0 })));
  r.dis.forEach(d => {
    const where = de(PROV[d.u.at].n);
    notes.push(d.to ? `Bataille ${where} : les troupes ${PW[d.by.p].a} chassent les troupes ${PW[d.u.p].a}, repliées sur ${PROV[d.to].n}.`
      : `Bataille ${where} : les troupes ${PW[d.by.p].a} anéantissent l'armée ${adj1(d.u.p)} encerclée.`);
  });
  r.moved.filter(m => m.u.p === s.me && !r.dis.some(d => d.by === m.u)).forEach(m => notes.push(`Avance réussie : ${PROV[m.to].n}.`));
  r.fail.filter(f => f.u.p === s.me).forEach(f => notes.push(`Offensive repoussée : ${PROV[f.to].n}.`));
  s.last = notes.slice(0, 8); news(notes);
  s.orders = {}; s.builds = 0; s.turn++;
  if (s.season === 1) { winter(); s.year++; s.season = 0; if (!s.over) snapshot(); } else { s.season = 1; s.report.next = "Prochain tour : l'automne. Les villes clés occupées à la fin de l'automne changeront de main."; }
  if (!s.over) planBots();
}

const name = id => PROV[id].n;
const FAIL = {
  rival: (t, a, d) => `bloquée : une autre armée visait aussi ${t} avec une force égale ou supérieure (${d} contre vos ${a}). Personne n'y entre.`,
  def: (t, a, d) => `la défense de ${t} était trop solide (${d} contre vos ${a}). Il faut être strictement plus fort : ajoutez un soutien.`,
  own: (t) => `${t} est occupée par l'une de vos propres armées, qui n'a pas bougé.`,
  swap: (t, a, d) => `face-à-face avec l'armée qui venait en sens inverse depuis ${t} (${d} contre vos ${a}).`,
  stuck: (t) => `l'armée qui occupait ${t} n'a pas pu en partir.`,
};
/** Rapport lisible du tour pour le joueur : ses ordres, leur résultat et pourquoi. */
function buildReport(r, asked, before, notes) {
  const s = S(), me = s.me, mine = [];
  before.units.filter(u => u.p === me).forEach(u => {
    const ask = asked[u.id] || { t: "h" }, done = r.orders[u.id], from = name(u.at);
    const dis = r.dis.find(d => d.u.id === u.id);
    if (ask.t === "m") {
      const mv = r.moved.find(m => m.u.id === u.id), w = r.why[u.id];
      if (done.t !== "m") mine.push({ ok: false, t: `${from} → ${name(ask.to)} : ordre impossible, l'armée est restée sur place.` });
      else if (mv) { const beat = r.dis.find(d => d.by.id === u.id); mine.push({ ok: true, t: `${from} → ${name(ask.to)} : réussi (force ${r.atk[u.id]})${beat ? `, l'armée ${adj1(beat.u.p)} est chassée` : ""}.` }); }
      else mine.push({ ok: false, t: `${from} → ${name(ask.to)} : échec, ${w ? FAIL[w.w](name(ask.to), w.a, w.d) : "mouvement bloqué."}` });
    } else if (ask.t === "s") {
      const v = before.units.find(x => x.id === ask.su), tgt = ask.sto ? name(ask.sto) : v ? name(v.at) : "?";
      if (done.t !== "s") mine.push({ ok: false, t: `${from} soutient ${v ? name(v.at) : "?"}${ask.sto ? " → " + tgt : ""} : soutien inutile, l'armée soutenue n'a pas fait ce mouvement.` });
      else if (r.cut.has(u.id)) mine.push({ ok: false, t: `${from} soutient vers ${tgt} : soutien coupé, car ${from} a été attaquée.` });
      else mine.push({ ok: true, t: `${from} soutient vers ${tgt} : +1 apporté.` });
    } else {
      const attacked = r.fail.some(f => f.to === u.at && f.u.p !== me);
      if (dis) mine.push({ ok: false, t: `${from} : chassée par l'armée ${adj1(dis.by.p)} (force ${r.atk[dis.by.id]} contre ${r.hld[u.id]}), ${dis.to ? "repliée sur " + name(dis.to) : "détruite faute de retraite"}.` });
      else if (attacked) mine.push({ ok: true, t: `${from} : attaquée, mais a tenu (défense ${r.hld[u.id]}).` });
      else mine.push({ ok: null, t: `${from} : a tenu sa position.` });
    }
    if (ask.t !== "h" && dis) mine.push({ ok: false, t: `${from} : en plus, chassée par l'armée ${adj1(dis.by.p)}, ${dis.to ? "repliée sur " + name(dis.to) : "détruite"}.` });
  });
  const world = notes.filter(n => !/^(Avance réussie|Offensive repoussée)/.test(n));
  return { title: `Résultats ${before.season}`, mine, world, eco: null, winter: [], next: "" };
}

function winter() {
  const s = S(), notes = [], D = DIFF[s.diff];
  s.units.forEach(u => {
    if (s.owner[u.at] === u.p) return;
    s.owner[u.at] = u.p;
    if (PROV[u.at].sc) notes.push(`${PROV[u.at].n} passe aux mains ${PW[u.p].d}.`);
  });
  PK.forEach(p => {
    if (!alive(p)) return;
    const R = s.res[p], me = p === s.me, L = me ? s.laws : {};
    let tax = 0, fam = false, inc = 0;
    const r0 = { ...R }, prod = { b: 0, c: 0, com: 0 };
    PIDS.forEach(i => {
      if (s.owner[i] !== p) return;
      const P = PROV[i];
      tax += s.pop[i] * PW[p].dev * 0.25;
      if (P.res === "b") { const q = Math.round(P.amt * (has(p, "engrais") ? 1.5 : 1)); R.b += q; prod.b += q; }
      if (P.res === "c") { const q = P.amt + (has(p, "mines") ? 1 : 0); R.c += q; prod.c += q; }
      if (P.res === "o") { inc += P.amt * 2; prod.com += P.amt * 2; }
    });
    inc += tax * (L.impots ? 1.4 : 1) + s.patents[p].length * 2 + (has(p, "banque") ? 4 : 0);
    R.a += me ? inc : inc * D.income;
    if (L.impots) R.st -= 6;
    if (L.conscription) R.st -= 4;
    if (L.propagande) { R.a -= 3; R.st += 6; }
    if (L.libre) s.rep = Math.min(100, s.rep + 3);
    const need = unitsOf(p).length;
    if (!me && R.b < need) { const q = Math.min(need - R.b, Math.floor(R.a / s.prices.b)); if (q > 0) { R.b += q; R.a -= q * s.prices.b; s.prices.b *= 1.05; } }
    R.b -= need; R.a -= need;
    if (R.b < 0) { R.st -= 8 * (-R.b); R.b = 0; fam = true; if (me) notes.push("Disette : le blé manque pour nourrir l'armée."); } else R.st += 3;
    if (R.a < 0) { R.st -= 5; R.a = 0; if (me) notes.push("Le Trésor est vide : les fonctionnaires ne sont plus payés."); }
    PIDS.forEach(i => { if (s.owner[i] === p) s.pop[i] *= fam ? 0.98 : (has(p, "hygiene") ? 1.012 : 1.006); });
    if (R.st < 35 && unitsOf(p).length && Math.random() < 0.6) {
      const u = rnd(unitsOf(p)); s.units = s.units.filter(x => x !== u); R.st += 10;
      notes.push(`Mutinerie : une armée ${adj1(p)} se débande à ${PROV[u.at].n}.`);
    }
    R.st = clamp(R.st); R.a = Math.round(R.a * 10) / 10;
    if (me && s.report) s.report.eco = { tax: Math.round(tax * (L.impots ? 1.4 : 1) * 10) / 10, com: prod.com, ble: prod.b, char: prod.c, units: need,
      other: Math.round((s.patents[p].length * 2 + (has(p, "banque") ? 4 : 0) - (L.propagande ? 3 : 0)) * 10) / 10,
      from: r0, to: { ...R }, fam };
    if (!me) {
      const t = rnd(Object.keys(TECH).filter(t => !has(p, t) && t !== "telegraphe"));
      if (t && R.a > TECH[t].c + 10 && Math.random() < 0.5) { R.a -= TECH[t].c; s.tech[p].push(t); notes.push(`${PW[p].s} adopte : ${low(TECH[t].n)}.`); }
    }
  });
  (HIST[s.year] || []).forEach(f => notes.push(f()));
  const ev = Math.random() < 0.5 ? 2 : 1;
  for (let k = 0; k < ev; k++) notes.push(randomEvent());
  const bots = PK.filter(p => p !== s.me && alive(p));
  bots.forEach(a => bots.forEach(b => {
    if (a >= b) return;
    const k = key(a, b);
    if (s.bp[k] && Math.random() < 0.06) { s.bp[k] = false; notes.push(`${PW[a].s} et ${low(PW[b].s)} se brouillent : leur pacte est rompu.`); }
    else if (!s.bp[k] && (s.br[k] ?? 50) >= 55 && Math.random() < 0.12) { s.bp[k] = true; notes.push(`${PW[a].s} et ${low(PW[b].s)} signent un pacte de non-agression.`); }
  }));
  bots.forEach(p => {
    if (!s.pacts[p] && s.rel[p] >= 60 && !s.offers.includes(p) && Math.random() < 0.35) { s.offers.push(p); notes.push(`${PW[p].s} vous propose un pacte de non-agression.`); }
    if (s.pacts[p]) s.rel[p] = clamp(s.rel[p] + 4);
  });
  PK.forEach(p => {
    if (!alive(p)) return;
    const cap = scOf(p) + (p === s.me && s.laws.conscription ? 1 : 0);
    let us = unitsOf(p);
    while (us.length > cap) {
      const far = us.find(u => s.owner[u.at] !== p) || us[us.length - 1];
      s.units = s.units.filter(x => x !== far); us = unitsOf(p);
      if (p === s.me) notes.push(`Faute de villes clés pour l'entretenir, votre armée de ${PROV[far.at].n} est dissoute.`);
    }
    if (p === s.me) { s.builds = Math.max(0, cap - us.length); return; }
    const R = s.res[p], free = buildSpots(p);
    while (unitsOf(p).length < cap && free.length && R.c >= COST.unit.c && R.a >= COST.unit.a) {
      s.units.push({ id: G.uid++, p, at: free.shift() }); R.c -= COST.unit.c; R.a -= COST.unit.a;
    }
  });
  s.prices.b += (2 - s.prices.b) * 0.25; s.prices.c += (3 - s.prices.c) * 0.25;
  PK.forEach(p => { if (!s.res[p].dead && !alive(p)) { s.res[p].dead = true; notes.push(`${PW[p].s} disparaît de la carte.`); } });
  notes.push(...s.pendingNews); s.pendingNews = [];
  news(notes); s.last = (s.last || []).concat(notes).slice(-10);
  if (s.report) { s.report.winter = notes; s.report.next = s.builds > 0 ? `Vous pouvez lever ${s.builds} nouvelle(s) armée(s) dans l'onglet Ordres avant de jouer le printemps.` : "Prochain tour : le printemps."; }
  if (alive(s.me) && Math.random() < 0.45) s.pending = dilemmaFor();
  const lead = PK.map(p => [p, scOf(p)]).sort((a, b) => b[1] - a[1]);
  if (!alive(s.me)) s.over = { win: false, why: "Votre puissance a été rayée de la carte." };
  else if (lead[0][1] >= 18) s.over = { win: lead[0][0] === s.me, why: `${PW[lead[0][0]].s} domine l'Europe avec ${lead[0][1]} villes clés.` };
  else if (s.year >= s.end) s.over = { win: lead[0][0] === s.me, why: `Été ${s.end + 1} : la partie s'arrête. ${PW[lead[0][0]].s} termine en tête avec ${lead[0][1]} villes clés.` };
  if (s.over) { s.pending = null; s.hist.push({ y: s.year + 1, sc: Object.fromEntries(PK.map(p => [p, scOf(p)])) }); }
}

// --- Actions du joueur ---
export function choose(opt) {
  const s = S(), D = DILEMMAS[s.pending]; if (!D) return;
  const R = s.res[s.me], txt = (opt === "a" ? D.a : D.b)[1](R);
  R.st = clamp(R.st); R.a = Math.max(0, Math.round(R.a * 10) / 10); s.pending = null; s.last = [txt]; news([txt]);
}
export function setOrder(unitId, o) { S().orders[unitId] = o; }
export function closeReport() { S().report = null; }
export function clearOrders() { S().orders = {}; }
export function buy(k) { const s = S(), R = s.res[s.me], pr = s.prices[k] * (s.laws.libre ? 0.95 : 1); if (R.a < pr) return; R.a = Math.round((R.a - pr) * 10) / 10; R[k] += 1; s.prices[k] = Math.round(s.prices[k] * 108) / 100; }
export function sell(k) { const s = S(), R = s.res[s.me]; if (R[k] < 1) return; R[k] -= 1; R.a = Math.round((R.a + s.prices[k] * (s.laws.libre ? 1 : 0.9)) * 10) / 10; s.prices[k] = Math.round(s.prices[k] * 94) / 100; }
export function build(i) { const s = S(), R = s.res[s.me]; if (s.builds < 1 || R.c < COST.unit.c || R.a < COST.unit.a || !buildSpots(s.me).includes(i)) return; s.units.push({ id: G.uid++, p: s.me, at: i }); R.c -= COST.unit.c; R.a -= COST.unit.a; s.builds--; }
export function research(t) { const s = S(), R = s.res[s.me]; if (has(s.me, t) || R.a < TECH[t].c) return; R.a -= TECH[t].c; s.tech[s.me].push(t); news([`${PW[s.me].s} adopte : ${low(TECH[t].n)}.`]); }
export function toggleLaw(l) { const s = S(); s.laws[l] = !s.laws[l]; if (s.laws[l] && l !== "propagande") s.res[s.me].st = clamp(s.res[s.me].st - 2); }
export function propose(p) { const s = S(), ok = s.rel[p] + (s.rep - 100) / 2 >= 55; if (ok) { s.pacts[p] = true; s.offers = s.offers.filter(x => x !== p); news([`${PW[s.me].s} et ${low(PW[p].s)} signent un pacte de non-agression.`]); } else s.rel[p] = clamp(s.rel[p] - 3); return ok; }
export function answer(p, yes) { const s = S(); s.offers = s.offers.filter(x => x !== p); if (yes) { s.pacts[p] = true; s.rel[p] = clamp(s.rel[p] + 5); news([`${PW[s.me].s} et ${low(PW[p].s)} signent un pacte de non-agression.`]); } else s.rel[p] = clamp(s.rel[p] - 8); }
export function breakPact(p) { const s = S(); s.pacts[p] = false; s.rel[p] = clamp(s.rel[p] - 15); s.rep = Math.max(0, s.rep - 10); news([`${PW[s.me].s} dénonce son pacte avec ${low(PW[p].s)}.`]); }
export function gift(p) { const s = S(), R = s.res[s.me]; if (R.a < 5) return; R.a = Math.round((R.a - 5) * 10) / 10; s.rel[p] = clamp(s.rel[p] + 10); }
