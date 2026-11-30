// Génère js/map-data.js : provinces du jeu découpées dans les frontières réelles de 1900.
// Usage : npm install && npm run build:map
// Source des frontières : historical-basemaps (A. Ourednik), GPL-3.0 — https://github.com/aourednik/historical-basemaps
import fs from 'fs';
import nodePath from 'path';
import { fileURLToPath } from 'url';
import {geoConicConformal} from 'd3-geo';
import {Delaunay} from 'd3-delaunay';
import pc from 'polygon-clipping';

const ROOT = nodePath.join(nodePath.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = nodePath.join(ROOT, 'tools/geo-source/world_1900.geojson');
if (!fs.existsSync(SRC)) {
  console.log('Téléchargement des frontières de 1900…');
  const r = await fetch('https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_1900.geojson');
  fs.mkdirSync(nodePath.dirname(SRC), { recursive: true });
  fs.writeFileSync(SRC, await r.text());
}
const g = JSON.parse(fs.readFileSync(SRC, 'utf8'));
// id, lon, lat (city / centre of the province)
const SEEDS = {
  LON:[-0.4,51.6],EDI:[-3.6,56.6],LVP:[-2.5,53.6],IRL:[-7.8,53.2],GLS:[-3.8,52.2],
  PAR:[2.35,48.7],BRE:[-3.0,48.0],MAR:[5.8,43.7],BOU:[4.6,47.2],GAS:[0.0,44.2],NRM:[0.6,49.3],LYO:[4.6,45.4],LIL:[3.0,50.4],
  BER:[13.4,52.5],KIE:[10.1,54.0],MUN:[11.6,48.4],RUH:[7.3,51.3],PRU:[21,54.0],SIL:[17.2,51.0],SAX:[12.6,50.9],HAN:[9.4,52.6],ALS:[7.2,48.7],
  VIE:[15.8,47.8],BUD:[19.6,47.2],TRI:[14.2,45.7],BOH:[14.4,49.9],GAL:[23.5,49.6],CRO:[17.0,44.3],TRA:[24.0,46.5],TYR:[11.4,46.9],
  ROM:[12.6,42.3],VEN:[12.0,45.6],NAP:[15.6,40.7],PIE:[7.6,44.9],LOM:[9.4,45.6],TOS:[11.0,43.4],SIC:[14.2,37.5],
  MOS:[37.6,55.7],STP:[30.8,59.7],VAR:[20.9,52.2],SEB:[34.0,45.0],UKR:[30.5,50.2],LVN:[24.5,57.0],FIN:[26,62.3],BLR:[27.6,53.9],DON:[39.7,47.8],CAU:[44.5,42.5],VOL:[44.5,53.5],
  CON:[27.6,41.3],ANK:[33.0,39.6],SMY:[28.4,38.6],ARM:[41,39.6],SYR:[37,35.0],MAC:[22.0,41.3],ALB:[19.9,41.0],
  ESP:[-3.7,40.4],CAT:[1.7,41.7],AND:[-5.2,37.5],POR:[-8.2,39.8],BEL:[4.5,50.7],HOL:[5.5,52.3],DAN:[9.3,56.0],NOR:[9,61],SUE:[15.8,59.5],
  SER:[20.9,43.9],ROU:[26.0,44.6],BUL:[25.0,42.7],GRE:[22.2,39.3],TUN:[9.6,35.3],ALG:[3.0,35.6],MOR:[-5.5,34.3],
};
const TERR = [
  {f:['United Kingdom of Great Britain and Ireland'],box:[-11,49.5,2,61],s:['LON','EDI','LVP','IRL','GLS']},
  {f:['France'],box:[-5.5,41,10,52],s:['PAR','BRE','MAR','BOU','GAS','NRM','LYO','LIL']},
  {f:['Germany'],s:['BER','KIE','MUN','RUH','PRU','SIL','SAX','HAN','ALS']},
  {f:['Austria Hungary','Bosnia-Herzegovina'],s:['VIE','BUD','TRI','BOH','GAL','CRO','TRA','TYR']},
  {f:['Italy'],box:[6,36,19,47.5],s:['ROM','VEN','NAP','PIE','LOM','TOS','SIC']},
  {f:['Russian Empire'],s:['MOS','STP','VAR','SEB','UKR','LVN','FIN','BLR','DON','CAU','VOL']},
  {f:['Ottoman Empire'],box:[19,30,48,43.5],s:['CON','ANK','SMY','ARM','SYR','MAC','ALB']},
  {f:['Spain'],box:[-10,35.5,4.5,44.5],s:['ESP','CAT','AND']},
  {f:['Portugal'],box:[-10,36,-6,42.5],s:['POR']},
  {f:['Belgium'],s:['BEL']},{f:['Netherlands'],s:['HOL']},
  {f:['Denmark'],box:[7,54,16,58],s:['DAN']},
  {f:['Sweden–Norway'],s:['NOR','SUE']},
  {f:['Serbia'],s:['SER']},{f:['Romania'],s:['ROU']},{f:['Bulgaria'],s:['BUL']},
  {f:['Greece'],s:['GRE']},{f:['Tunisia'],s:['TUN']},{f:['Algeria'],s:['ALG']},{f:['Morocco'],s:['MOR']},
];
const SEALAB = [["Océan Atlantique",-11.5,46.5],["Manche",-3.2,49.9],["Mer du Nord",3.2,56.2],["Mer Baltique",18.6,56.6],["Golfe de Botnie",20.8,62.6],["Mer de Norvège",3,63.2],["Mer Méditerranée",5,38.6],["Mer Tyrrhénienne",12.2,39.6],["Mer Adriatique",15.3,42.4],["Mer Ionienne",18.6,37.2],["Mer Égée",25.0,38.8],["Mer Noire",34.0,43.2]];
const GEOBOX = [[[-20,27],[60,27],[60,70],[-20,70],[-20,27]]];
const proj = geoConicConformal().parallels([42,62]).rotate([-15,0]);
proj.fitWidth(1000, {type:'MultiPoint',coordinates:[[-11,35],[-11,63],[45,34],[45,63],[17,64.5],[17,33.6],[-11,49],[45,49]]});
const corners = [[-11,35],[-11,63],[45,34],[45,63],[17,64.5],[17,33.6]].map(c=>proj(c));
const W = 1000, H = Math.round(Math.max(...corners.map(c=>c[1])));
const RECT = [[[0,0],[W,0],[W,H],[0,H],[0,0]]];
const toMP = geom => geom.type==='Polygon'?[geom.coordinates]:geom.coordinates;
const inBox = (poly,b)=>{const r=poly[0];let x=0,y=0;r.forEach(p=>{x+=p[0];y+=p[1]});x/=r.length;y/=r.length;return x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];};
function projMP(mp){return mp.map(poly=>poly.map(ring=>ring.map(p=>proj(p))));}
function prep(feats,box){
  let mp=[];feats.forEach(f=>{mp=mp.concat(toMP(f.geometry));});
  if(box)mp=mp.filter(p=>inBox(p,box));
  if(!mp.length)return [];
  let c=pc.intersection(mp,GEOBOX);
  c=projMP(c);
  return pc.intersection(c,RECT);
}
const byName = n => g.features.filter(f=>f.properties.NAME===n);
const used = new Set();
const PROV = {};
for(const t of TERR){
  const feats=t.f.flatMap(byName);feats.forEach(f=>used.add(f));
  const terr=prep(feats,t.box);
  const pts=t.s.map(id=>proj(SEEDS[id]));
  if(t.s.length===1){PROV[t.s[0]]={mp:terr};continue;}
  const v=Delaunay.from(pts).voronoi([-2000,-2000,W+2000,H+2000]);
  t.s.forEach((id,i)=>{const cell=v.cellPolygon(i);PROV[id]={mp:pc.intersection(terr,[[cell]])};});
}
// partly-used territory parts outside boxes and other features become filler land
let fill=[];
for(const f of g.features){
  const t=TERR.find(t=>t.f.includes(f.properties.NAME));
  let mp=toMP(f.geometry);
  if(t){if(!t.box)continue;mp=mp.filter(p=>!inBox(p,t.box));if(!mp.length)continue;}
  let c;try{c=pc.intersection(mp,GEOBOX);}catch(e){continue;}
  if(!c.length)continue;c=pc.intersection(projMP(c),RECT);
  fill=fill.concat(c);
}
// adjacency (before simplification)
function segs(mp){const s=[];mp.forEach(poly=>poly.forEach(r=>{for(let i=0;i<r.length-1;i++)s.push([r[i],r[i+1]]);}));return s;}
function verts(mp){const v=[];mp.forEach(poly=>poly.forEach(r=>r.forEach(p=>v.push(p))));return v;}
const d2s=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1];const l=dx*dx+dy*dy;let t=l?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l:0;t=Math.max(0,Math.min(1,t));const x=a[0]+t*dx-p[0],y=a[1]+t*dy-p[1];return Math.sqrt(x*x+y*y);};
const ids=Object.keys(PROV);
const bb={};ids.forEach(id=>{const v=verts(PROV[id].mp);bb[id]=[Math.min(...v.map(p=>p[0])),Math.min(...v.map(p=>p[1])),Math.max(...v.map(p=>p[0])),Math.max(...v.map(p=>p[1]))];PROV[id].v=v;PROV[id].s=segs(PROV[id].mp);});
const ADJ={};ids.forEach(i=>ADJ[i]=[]);
for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
  const A=ids[a],B=ids[b],ba=bb[A],bq=bb[B];
  if(ba[0]>bq[2]+2||bq[0]>ba[2]+2||ba[1]>bq[3]+2||bq[1]>ba[3]+2)continue;
  let n=0;outer:for(const sg of PROV[A].s){const L=Math.hypot(sg[1][0]-sg[0][0],sg[1][1]-sg[0][1]);const k=Math.max(1,Math.ceil(L/2));for(let j=0;j<=k;j++){const p=[sg[0][0]+(sg[1][0]-sg[0][0])*j/k,sg[0][1]+(sg[1][1]-sg[0][1])*j/k];if(p[0]<bq[0]-2||p[0]>bq[2]+2||p[1]<bq[1]-2||p[1]>bq[3]+2)continue;for(const s of PROV[B].s){if(d2s(p,s[0],s[1])<1.2){n++;break;}}if(n>=3)break outer;}}
  if(n>=3){ADJ[A].push(B);ADJ[B].push(A);}
}
// simplify (Douglas-Peucker) + path
function dp(pts,eps){if(pts.length<3)return pts;let md=0,mi=0;for(let i=1;i<pts.length-1;i++){const d=d2s(pts[i],pts[0],pts[pts.length-1]);if(d>md){md=d;mi=i;}}if(md>eps){const l=dp(pts.slice(0,mi+1),eps),r=dp(pts.slice(mi),eps);return l.slice(0,-1).concat(r);}return [pts[0],pts[pts.length-1]];}
function area(r){let a=0;for(let i=0;i<r.length-1;i++)a+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(a/2);}
function path(mp,eps=0.6,minA=2){let d='';mp.forEach(poly=>poly.forEach(r=>{if(area(r)<minA)return;const s=dp(r,eps);if(s.length<4)return;d+='M'+s.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L')+'Z';}));return d;}
const out={W,H,prov:{},fill:path(fill,0.8,4),adj:ADJ,sea:SEALAB.map(([n,lo,la])=>{const c=proj([lo,la]);return [n,+c[0].toFixed(1),+c[1].toFixed(1)];})};
ids.forEach(id=>{const c=proj(SEEDS[id]);out.prov[id]={d:path(PROV[id].mp),x:+c[0].toFixed(1),y:+c[1].toFixed(1),a:Math.round(PROV[id].mp.reduce((s,p)=>s+area(p[0]),0))};});
fs.writeFileSync(nodePath.join(ROOT, 'js/map-data.js'), '// Carte générée par tools/build-map.mjs — ne pas modifier à la main.\n// Frontières de 1900 : historical-basemaps (A. Ourednik), GPL-3.0.\nexport default ' + JSON.stringify(out) + ';\n');
console.log(`js/map-data.js écrit : ${ids.length} provinces, ${W}×${H}.`);
ids.filter(id => !ADJ[id].length).forEach(id => console.log('Province sans voisin terrestre :', id));
