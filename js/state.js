// État de la partie et petites fonctions de lecture.
import { PK, PROV, PIDS, clamp } from "./data.js";

export const G = { S: null, uid: 1 };

export const unitAt = (loc, units) => (units || G.S.units).find(u => u.at === loc);
export const unitsOf = p => G.S.units.filter(u => u.p === p);
export const scOf = p => PIDS.filter(i => PROV[i].sc && G.S.owner[i] === p).length;
export const alive = p => scOf(p) > 0 || unitsOf(p).length > 0;
export const popOf = p => PIDS.reduce((s, i) => s + (G.S.owner[i] === p ? G.S.pop[i] : 0), 0);
export const has = (p, t) => G.S.tech[p].includes(t);
export const saison = () => (G.S.season ? "Automne " : "Printemps ") + G.S.year;
export const key = (a, b) => [a, b].sort().join("|");

/** Deux puissances ont-elles un pacte en cours ? */
export function allied(a, b) {
  const S = G.S;
  if (a === S.me) return !!S.pacts[b];
  if (b === S.me) return !!S.pacts[a];
  return !!S.bp[key(a, b)];
}

/** Modifie la relation entre deux puissances (0 à 100). */
export function setRel(a, b, d) {
  const S = G.S;
  if (!PK.includes(a) || !PK.includes(b)) return;
  if (a === S.me) S.rel[b] = clamp(S.rel[b] + d);
  else if (b === S.me) S.rel[a] = clamp(S.rel[a] + d);
  else { const k = key(a, b); S.br[k] = clamp((S.br[k] ?? 50) + d); }
}

/** Signe ou rompt un pacte. Si le joueur est concerné, la signature devient une proposition. */
export function setPact(a, b, on, why) {
  const S = G.S;
  if (a === S.me || b === S.me) {
    const o = a === S.me ? b : a;
    if (on) { if (!S.pacts[o] && !S.offers.includes(o)) S.offers.push(o); }
    else S.pacts[o] = false;
    return;
  }
  S.bp[key(a, b)] = on;
  if (why) S.pendingNews.push(why);
}

export function news(lines) {
  const S = G.S;
  if (lines.length) S.gaz.unshift({ t: saison(), l: lines });
  S.gaz = S.gaz.slice(0, 60);
}

/** Villes clés où une puissance peut lever une armée. */
export const buildSpots = p => PIDS.filter(i => PROV[i].sc && G.S.owner[i] === p && !unitAt(i) && (PROV[i].home === p || has(p, "chemins")));
