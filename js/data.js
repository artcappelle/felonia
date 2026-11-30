// Données statiques du jeu : puissances, provinces, sciences, lois.
import MAP from "./map-data.js";

export const PW={GB:{n:"Royaume-Uni",s:"Le Royaume-Uni",d:"du Royaume-Uni",e:"au Royaume-Uni",a:"britanniques",c:"#d4587c",dev:1.2,f:"Première puissance financière. Petite armée, dépend du blé importé."},
FR:{n:"France",s:"La France",d:"de la France",e:"en France",a:"françaises",c:"#3b7dd8",dev:1,f:"Blé, capitaux, alliée de la Russie. Coincée entre deux voisins."},
DE:{n:"Allemagne",s:"L'Allemagne",d:"de l'Allemagne",e:"en Allemagne",a:"allemandes",c:"#5a5f66",dev:1.1,f:"Charbon de la Ruhr et de Silésie, industrie, Triple Alliance. Encerclée."},
AT:{n:"Autriche-Hongrie",s:"L'Autriche-Hongrie",d:"de l'Autriche-Hongrie",e:"en Autriche-Hongrie",a:"austro-hongroises",c:"#c3362c",dev:.8,f:"Position centrale, blé hongrois, Triple Alliance. Stabilité fragile."},
IT:{n:"Italie",s:"L'Italie",d:"de l'Italie",e:"en Italie",a:"italiennes",c:"#3c9648",dev:.75,f:"Ports et commerce, Triple Alliance de façade. Pauvre en charbon."},
RU:{n:"Russie",s:"La Russie",d:"de la Russie",e:"en Russie",a:"russes",c:"#8560c4",dev:.45,f:"Immense population, blé d'Ukraine, alliée de la France. Peu développée."},
TR:{n:"Empire ottoman",s:"L'Empire ottoman",d:"de l'Empire ottoman",e:"dans l'Empire ottoman",a:"ottomanes",c:"#d29a14",dev:.45,f:"Tient les détroits. Endetté, provinces agitées."}};

export const PK = Object.keys(PW);

// id | nom | ville clé (1/0) | puissance d'origine | ressource (b blé, c charbon, o commerce) | quantité | population en millions (vers 1900)
const RAW=`LON|Londres|1|GB|o|2|14
EDI|Édimbourg|1|GB|c|1|4.5
LVP|Liverpool|1|GB|c|2|9
IRL|Irlande|0|GB|b|2|4.5
GLS|Galles|0|GB|c|2|2
PAR|Paris|1|FR|o|2|8
BRE|Brest|1|FR|b|1|4
MAR|Marseille|1|FR|o|1|4
BOU|Bourgogne|0|FR|b|2|4
GAS|Gascogne|0|FR|b|2|5
NRM|Normandie|0|FR|b|2|4.5
LYO|Lyon|0|FR|c|1|4.5
LIL|Lille|0|FR|c|2|3.5
ALG|Algérie|0|FR|b|1|4.7
BER|Berlin|1|DE|o|1|9
KIE|Kiel|1|DE|b|1|3
MUN|Munich|1|DE|b|1|6.5
RUH|Ruhr|0|DE|c|3|9
PRU|Prusse|0|DE|b|2|4
SIL|Silésie|0|DE|c|2|5.5
SAX|Saxe|0|DE|o|1|6
HAN|Hanovre|0|DE|b|1|5
ALS|Alsace-Lorraine|0|DE|c|1|1.7
VIE|Vienne|1|AT|o|1|8
BUD|Budapest|1|AT|b|2|8
TRI|Trieste|1|AT|o|1|2
BOH|Bohême|0|AT|c|2|9
GAL|Galicie|0|AT|b|1|7.5
CRO|Croatie-Bosnie|0|AT|b|1|4
TRA|Transylvanie|0|AT|b|1|4.5
TYR|Tyrol|0|AT||0|1.5
ROM|Rome|1|IT|o|1|4.5
VEN|Venise|1|IT|o|1|3.5
NAP|Naples|1|IT|b|1|7
PIE|Piémont|0|IT|b|1|3.5
LOM|Lombardie|0|IT|o|2|5
TOS|Toscane|0|IT|b|1|4
SIC|Sicile|0|IT|b|1|5
MOS|Moscou|1|RU|o|1|14
STP|Saint-Pétersbourg|1|RU|o|1|7
VAR|Varsovie|1|RU|b|1|12
SEB|Sébastopol|1|RU|b|1|5
UKR|Ukraine|0|RU|b|3|18
LVN|Livonie|0|RU|b|1|4
FIN|Finlande|0|RU||0|2.7
BLR|Biélorussie|0|RU|b|1|9
DON|Don|0|RU|c|2|6
CAU|Caucase|0|RU|o|1|9
VOL|Volga|0|RU|b|2|12
CON|Constantinople|1|TR|o|2|3
ANK|Ankara|1|TR|b|1|6
SMY|Smyrne|1|TR|o|1|4
ARM|Arménie|0|TR|b|1|3
SYR|Syrie|0|TR|b|1|3.5
MAC|Macédoine|0|TR|b|1|2
ALB|Albanie|0|TR||0|1
ESP|Espagne|1||b|1|11
CAT|Catalogne|0||c|1|2
AND|Andalousie|0||b|1|5
POR|Portugal|1||o|1|5.4
BEL|Belgique|1||c|2|6.7
HOL|Hollande|1||o|2|5.1
DAN|Danemark|1||b|1|2.5
NOR|Norvège|1|||0|2.2
SUE|Suède|1||c|1|5.1
SER|Serbie|1||b|1|2.5
ROU|Roumanie|1||b|2|6
BUL|Bulgarie|1||b|1|3.7
GRE|Grèce|1||o|1|2.4
TUN|Tunis|1||b|1|1.9
MOR|Maroc|0|||0|5`;

export const SEA_LINKS=[["LON","BEL"],["LON","HOL"],["LON","NRM"],["LON","LIL"],["EDI","NOR"],["IRL","LVP"],["IRL","GLS"],["DAN","SUE"],["DAN","NOR"],["SUE","FIN"],["SUE","LVN"],["MAR","ALG"],["SIC","TUN"],["NAP","GRE"],["GRE","SMY"],["SEB","ANK"],["SEB","CON"],["AND","MOR"]];

export const PROV = {}, PIDS = [];
RAW.split("\n").forEach(l => {
  const [id, n, sc, home, res, amt, pop] = l.split("|");
  const M = MAP.prov[id];
  PROV[id] = { id, n, x: M.x, y: M.y, d: M.d, sc: sc === "1", home: home || null, res, amt: +amt, pop: +pop };
  PIDS.push(id);
});
export const ADJ = {};
PIDS.forEach(i => ADJ[i] = new Set(MAP.adj[i]));
SEA_LINKS.forEach(([a, b]) => { ADJ[a].add(b); ADJ[b].add(a); });
export const SEAPAIRS = SEA_LINKS.filter(([a, b]) => !MAP.adj[a].includes(b));
export { MAP };

export const TECH={engrais:{n:"Engrais azotés",c:22,t:"Récoltes de blé +50 %."},mines:{n:"Mines modernes",c:18,t:"+1 charbon par province minière."},chemins:{n:"Chemins de fer",c:20,t:"Lever des armées dans toute ville clé possédée, pas seulement d'origine."},mitrailleuse:{n:"Mitrailleuse",c:26,t:"+1 en défense pour une armée qui tient sur votre territoire."},artillerie:{n:"Artillerie lourde",c:26,t:"+1 en attaque contre une armée qui tient sa position."},banque:{n:"Banque centrale",c:20,t:"+4 argent par an."},telegraphe:{n:"Télégraphe et chiffre",c:16,t:"Vos espions révèlent les attaques préparées contre vous."},hygiene:{n:"Hygiène publique",c:16,t:"Population +1 % par an et épidémies sans effet."}};
export const LAWS={conscription:{n:"Conscription",t:"Une armée de plus que vos villes clés. −4 stabilité par an."},impots:{n:"Impôts élevés",t:"Impôts +40 %. −6 stabilité par an."},propagande:{n:"Propagande d'État",t:"+6 stabilité par an. Coûte 3 argent par an."},libre:{n:"Libre-échange",t:"Vous vendez au prix du marché et achetez 5 % moins cher. +3 réputation par an."}};
export const PATENTS=["moteur Diesel","télégraphie sans fil","aspirine","aéroplane","engrais azotés","turbine à vapeur","ampoule au tungstène","tracteur à chenilles","rayonne","bakélite"];
export const COST = { unit: { c: 1, a: 5 } };
export const DIFF = {
  facile: { n: "Facile", loyal: [0.85, 1], income: 0.85, t: "L'ordinateur trahit rarement et s'enrichit moins vite." },
  normal: { n: "Normal", loyal: [0.72, 0.97], income: 1, t: "L'équilibre de 1901." },
  difficile: { n: "Difficile", loyal: [0.55, 0.9], income: 1.2, t: "Des voisins plus riches et plus perfides." },
};
export const RESN = { b: "blé", c: "charbon", o: "commerce" };
export const low = x => x[0].toLowerCase() + x.slice(1);
export const de = x => (/^[AEIOUÉÈHaeiouéè]/.test(x) ? "d'" : "de ") + x;
export const adj1 = p => PW[p].a.replace(/s$/, "");
export const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
export const rnd = a => a[Math.floor(Math.random() * a.length)];
