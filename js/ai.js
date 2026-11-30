// Intelligence des puissances tenues par l'ordinateur.
import { ADJ, PROV } from "./data.js";
import { G, unitAt, unitsOf, allied } from "./state.js";

/**
 * Prépare les ordres d'une puissance de l'ordinateur pour le tour en cours.
 * Chaque tour, elle peut décider en secret de trahir ses pactes (félonie).
 */
export function botOrders(p, O) {
  const S = G.S;
  const betray = Math.random() > S.loyal[p];
  S.betray[p] = betray;
  const mine = unitsOf(p).sort(() => Math.random() - 0.5), claims = {};
  const friend = q => q && q !== p && allied(p, q) && !betray;
  const enemyNear = loc => [...ADJ[loc]].some(n => { const u = unitAt(n); return u && u.p !== p && !friend(u.p); });

  for (const u of mine) {
    let best = { t: "h" }, bs = 0.5;
    const here = PROV[u.at];
    if (here.sc && S.owner[u.at] === p && enemyNear(u.at)) bs = 6;          // défendre une ville menacée
    if (S.owner[u.at] !== p && S.season === 1) bs = here.sc ? 9 : 3;        // rester pour prendre la province à l'automne
    for (const n of ADJ[u.at]) {
      const occ = unitAt(n);
      if (occ && occ.p === p) continue;
      if (friend(S.owner[n]) || (occ && friend(occ.p))) continue;
      let s;
      if (PROV[n].sc && S.owner[n] !== p) { s = S.owner[n] ? 7 : 10; if (occ) s -= 4; if (S.season === 1) s *= 1.3; }
      else { s = S.owner[n] !== p ? 2 + PROV[n].amt * 0.5 : 1; if (occ) s -= 1.5; }
      s += Math.random() * 2;
      if (claims[n]) s -= 6;
      if (s > bs) { bs = s; best = { t: "m", to: n }; }
    }
    O[u.id] = best;
    if (best.t === "m") claims[best.to] = claims[best.to] || u.id;
  }
  // Les armées restées sur place soutiennent une attaque voisine si possible.
  for (const u of mine) {
    if (O[u.id].t !== "h") continue;
    for (const v of mine) {
      const vo = O[v.id];
      if (v === u || vo.t !== "m") continue;
      const target = unitAt(vo.to);
      if (ADJ[u.at].has(vo.to) && target && target.p !== p) { O[u.id] = { t: "s", su: v.id, sto: vo.to }; break; }
    }
  }
}
