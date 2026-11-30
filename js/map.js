// Dessin de la carte en SVG.
import { PW, PK, PROV, PIDS, ADJ, MAP, SEAPAIRS } from "./data.js";
import { G } from "./state.js";
import { esc } from "./util.js";

const WAX = "#a3192b";

function arrow(A, B, k, w, dash, op) {
  const col = k === "wax" ? WAX : PW[k].c;
  const x2 = A.x * 0.18 + B.x * 0.82, y2 = A.y * 0.18 + B.y * 0.82;
  return `<line x1="${A.x}" y1="${A.y}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" ${dash ? 'stroke-dasharray="4 3"' : ""} marker-end="url(#ar-${k})"/>`;
}

/** ui : { selU, selP, full } */
export function drawMap(svg, ui) {
  const S = G.S, sel = ui.selU && S.units.find(u => u.id === ui.selU);
  const markers = [["wax", WAX], ...PK.map(p => [p, PW[p].c])]
    .map(([k, c]) => `<marker id="ar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join("");
  let h = `<defs>${markers}</defs><rect width="${MAP.W}" height="${MAP.H}" fill="var(--sea)"/><path d="${MAP.fill}" fill="var(--fill)"/>`;
  MAP.sea.forEach(([n, x, y]) => { h += `<text class="sea" x="${x}" y="${y}" text-anchor="middle">${esc(n)}</text>`; });
  PIDS.forEach(id => {
    const o = S.owner[id], d = PROV[id].d;
    h += `<path data-p="${id}" d="${d}" fill="var(--land)"/>`;
    if (o) h += `<path data-p="${id}" d="${d}" fill="${PW[o].c}" fill-opacity="${PROV[id].sc ? 0.62 : 0.42}"/>`;
  });
  PIDS.forEach(id => { h += `<path d="${PROV[id].d}" fill="none" stroke="var(--bg)" stroke-opacity=".85" stroke-width="1.1" pointer-events="none"/>`; });
  if (ui.selP && !sel) h += `<path d="${PROV[ui.selP].d}" fill="none" stroke="var(--ink)" stroke-width="2.5" pointer-events="none"/>`;
  SEAPAIRS.forEach(([a, b]) => { const A = PROV[a], B = PROV[b]; h += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="var(--seaink)" stroke-opacity=".6" stroke-dasharray="3 4" stroke-width="1.2" pointer-events="none"/>`; });
  if (sel) ADJ[sel.at].forEach(id => { h += `<path data-p="${id}" d="${PROV[id].d}" fill="var(--wax)" fill-opacity=".16" stroke="var(--wax)" stroke-width="2"/>`; });
  if (!sel && !Object.keys(S.orders).length) (S.lastMoves || []).forEach(m => { h += arrow(PROV[m.f], PROV[m.t], m.p, 2, !m.ok, 0.75); });
  Object.entries(S.orders).forEach(([id, o]) => {
    const u = S.units.find(x => x.id == id); if (!u) return;
    const A = PROV[u.at];
    if (o.t === "m") h += arrow(A, PROV[o.to], "wax", 3, false, 1);
    if (o.t === "s") { const v = S.units.find(x => x.id === o.su); if (v) { const B = PROV[o.sto || v.at]; h += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${WAX}" stroke-width="2" stroke-dasharray="4 3"/>`; } }
  });
  PIDS.forEach(id => { const P = PROV[id]; h += `<text x="${P.x}" y="${P.y - 14}" text-anchor="middle" style="${P.sc ? "" : "font-weight:500;opacity:.85"}">${P.sc ? "● " : ""}${esc(ui.full ? P.n : id)}</text>`; });
  S.units.forEach(u => {
    const P = PROV[u.at], on = u.id === ui.selU;
    h += `<g data-u="${u.id}"><circle cx="${P.x}" cy="${P.y}" r="20" fill="transparent"/><circle cx="${P.x}" cy="${P.y}" r="${on ? 12 : 9}" fill="${PW[u.p].c}" stroke="${on ? WAX : "#fff"}" stroke-width="${on ? 4 : 2}"/><text class="ut" x="${P.x}" y="${P.y + 3.5}" text-anchor="middle">A</text></g>`;
  });
  svg.innerHTML = h;
}
