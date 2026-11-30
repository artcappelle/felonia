// Simule des parties complètes sans interface pour vérifier les règles.
// Usage : node tools/simulate.mjs [nombre de parties]
import { PK, ADJ, TECH } from "../js/data.js";
import { G, unitsOf, scOf, buildSpots } from "../js/state.js";
import * as E from "../js/engine.js";

const N = +process.argv[2] || 40, leaders = {};
for (let g = 0; g < N; g++) {
  E.newGame(PK[g % 7], { diff: ["facile", "normal", "difficile"][g % 3], end: g % 2 ? 1918 : 1914 });
  let t = 0;
  while (!G.S.over && t < 100) {
    const s = G.S;
    if (s.pending) E.choose(Math.random() < 0.5 ? "a" : "b");
    if (t % 4 === 0) E.research(Object.keys(TECH)[t % 8]);
    if (t === 2) E.toggleLaw("impots");
    unitsOf(s.me).forEach(u => { const n = [...ADJ[u.at]]; if (Math.random() < 0.6) E.setOrder(u.id, { t: "m", to: n[Math.floor(Math.random() * n.length)] }); });
    buildSpots(s.me).forEach(i => E.build(i));
    s.offers.slice().forEach(p => E.answer(p, true));
    E.endTurn(); t++;
    const locs = G.S.units.map(u => u.at);
    if (new Set(locs).size !== locs.length) throw new Error("Deux armées dans la même province");
    for (const p of PK) { const R = G.S.res[p]; if (![R.a, R.b, R.c, R.st].every(Number.isFinite)) throw new Error("Valeur invalide pour " + p); }
  }
  const lead = PK.map(p => [p, scOf(p)]).sort((a, b) => b[1] - a[1])[0][0];
  leaders[lead] = (leaders[lead] || 0) + 1;
}
console.log(`${N} parties simulées sans erreur. Puissance en tête à la fin :`, leaders);
