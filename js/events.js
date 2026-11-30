// Événements : historiques (par année), aléatoires, et dilemmes proposés au joueur.
import { PK, PW, PIDS, PATENTS, low, de, rnd } from "./data.js";
import { G, alive, has, setRel, setPact } from "./state.js";

const S = () => G.S;
const freePatents = () => PATENTS.filter(x => !PK.some(q => S().patents[q].includes(x)));

export const HIST = {
  1901: [() => "Édouard VII règne désormais sur l'Empire britannique après la mort de la reine Victoria."],
  1902: [() => { S().res.GB.st += 5; return "Alliance anglo-japonaise : Londres se sent plus sûr de son empire."; }],
  1903: [() => { S().res.TR.st -= 10; return "Insurrection d'Ilinden en Macédoine, durement réprimée par Constantinople."; }],
  1904: [() => { setRel("GB", "FR", 25); setPact("GB", "FR", true, "Entente cordiale : Londres et Paris règlent leurs querelles coloniales."); return "Les diplomates britanniques et français se rapprochent : on parle d'Entente cordiale."; }],
  1905: [() => { S().res.RU.st -= 20; return "Révolution en Russie après la défaite face au Japon. Le tsar vacille."; },
         () => { setRel("FR", "DE", -20); return "Crise de Tanger : Guillaume II défie la France au Maroc."; }],
  1906: [() => { S().res.GB.st += 4; return "Lancement du HMS Dreadnought : la course navale s'emballe."; }],
  1907: [() => { setRel("GB", "RU", 20); setPact("GB", "RU", true, "Accord anglo-russe : la Triple Entente prend forme."); return "Londres et Saint-Pétersbourg règlent leurs différends en Asie."; }],
  1908: [() => { S().res.AT.st -= 5; setRel("AT", "RU", -20); return "Crise bosniaque : l'Autriche-Hongrie annexe la Bosnie-Herzégovine. Fureur à Belgrade et à Saint-Pétersbourg."; }],
  1909: [() => { if (freePatents().includes("aéroplane")) S().patents.FR.push("aéroplane"); return "Louis Blériot traverse la Manche en aéroplane."; }],
  1910: [() => "Révolution au Portugal : la monarchie tombe, la République est proclamée."],
  1911: [() => { setRel("FR", "DE", -20); return "Crise d'Agadir : une canonnière allemande devant le Maroc."; }],
  1912: [() => { S().res.TR.st -= 15; return "Première guerre balkanique : la Serbie, la Bulgarie et la Grèce attaquent l'Empire ottoman."; },
         () => { S().res.GB.st -= 3; return "Naufrage du Titanic."; }],
  1913: [() => "Seconde guerre balkanique : les vainqueurs se déchirent."],
  1914: [() => { PK.forEach(p => { S().res[p].st -= 5; }); return "Assassinat de l'archiduc François-Ferdinand à Sarajevo. L'Europe s'embrase."; }],
  1916: [() => "Verdun et la Somme : les armées s'enterrent dans les tranchées."],
  1917: [() => { S().res.RU.st -= 25; return "Révolutions en Russie : le tsar abdique."; }],
};

export function randomEvent() {
  const s = S(), live = PK.filter(alive), p = rnd(live), R = s.res[p], n = PW[p].e, sj = PW[p].s;
  switch (Math.floor(Math.random() * 7)) {
    case 0: R.b = Math.max(0, R.b - 3); R.st -= 4; return `Mauvaise récolte ${n} : les greniers se vident.`;
    case 1: R.c = Math.max(0, R.c - 2); R.st -= 4; return `Grève des mineurs ${n}.`;
    case 2: R.c += 3; return `${sj} découvre un nouveau gisement de charbon.`;
    case 3: R.a += 5; return `Boom commercial ${n} : les ports débordent.`;
    case 4:
      if (has(p, "hygiene")) return `Une épidémie de choléra ${n} est vite contenue grâce à l'hygiène publique.`;
      R.st -= 10; PIDS.forEach(i => { if (s.owner[i] === p) s.pop[i] *= 0.99; });
      return `Épidémie de choléra ${n}.`;
    case 5: s.prices.b *= 1.3; return "Krach à la Bourse : le prix du blé s'envole.";
    default: {
      const left = freePatents();
      if (!left.length) { R.st += 8; return `Exposition universelle ${n}.`; }
      const pt = rnd(left); s.patents[p].push(pt);
      return `${sj} dépose le brevet ${de(pt)}. Redevances garanties.`;
    }
  }
}

/** Dilemmes : [libellé, effet] pour chaque choix. L'effet renvoie la phrase de la gazette. */
export const DILEMMAS = {
  greve: { t: "Grève générale dans vos bassins industriels.",
    a: ["Négocier avec les syndicats (−6 argent, +3 stabilité)", R => { R.a -= 6; R.st += 3; return "Accord signé avec les syndicats."; }],
    b: ["Envoyer la troupe (−12 stabilité, +1 charbon)", R => { R.st -= 12; R.c += 1; return "La troupe disperse les grévistes. La colère gronde."; }] },
  inventeur: { t: "Un inventeur réclame des fonds pour son prototype.",
    a: ["Financer (−8 argent, une chance sur deux d'obtenir un brevet)", R => { R.a -= 8; const left = freePatents(); if (Math.random() < 0.5 && left.length) { const pt = rnd(left); S().patents[S().me].push(pt); return `Succès : vous déposez le brevet ${de(pt)}.`; } return "Le prototype explose au premier essai."; }],
    b: ["Refuser", () => "L'inventeur part proposer son idée à l'étranger."] },
  disette: { t: "La récolte est mauvaise, le pain manque dans les villes.",
    a: ["Importer du blé (−6 argent, +3 blé)", R => { R.a -= 6; R.b += 3; return "Des cargos de blé américain arrivent dans vos ports."; }],
    b: ["Rationner (−10 stabilité)", R => { R.st -= 10; return "Émeutes de la faim dans plusieurs villes."; }] },
  scandale: { t: "Scandale de corruption au gouvernement.",
    a: ["Faire démissionner le ministre (−5 stabilité)", R => { R.st -= 5; return "Le ministre démissionne, l'affaire retombe."; }],
    b: ["Étouffer l'affaire (−4 argent, risqué)", R => { R.a -= 4; if (Math.random() < 0.4) { R.st -= 15; S().rep = Math.max(0, S().rep - 5); return "La presse révèle tout : scandale d'État."; } return "L'affaire est étouffée."; }] },
  presse: { t: "Un grand journal étranger vous accuse de préparer la guerre.",
    a: ["Contre-propagande (−4 argent, +8 réputation)", R => { R.a -= 4; S().rep = Math.min(100, S().rep + 8); return "Vos journaux répliquent avec succès."; }],
    b: ["Ignorer (−6 réputation)", () => { S().rep = Math.max(0, S().rep - 6); return "L'accusation fait le tour des chancelleries."; }] },
  emigration: { t: "Des milliers de paysans émigrent vers l'Amérique.",
    a: ["Subventionner les campagnes (−6 argent)", R => { R.a -= 6; return "Les campagnes se stabilisent."; }],
    b: ["Laisser partir (−3 % de population)", () => { PIDS.forEach(i => { if (S().owner[i] === S().me) S().pop[i] *= 0.97; }); return "Les ports d'émigration débordent."; }] },
  expo: { t: "On vous propose d'accueillir une Exposition universelle.",
    a: ["Accepter (−8 argent, +12 stabilité, +5 réputation)", R => { R.a -= 8; R.st += 12; S().rep = Math.min(100, S().rep + 5); return "L'Exposition attire les foules du monde entier."; }],
    b: ["Décliner", () => "Une autre capitale accueillera l'Exposition."] },
  colonie: { t: "Un explorateur propose une expédition coloniale.",
    a: ["Financer (−10 argent, 60 % de chances de rapporter 22)", R => { R.a -= 10; if (Math.random() < 0.6) { R.a += 22; return "L'expédition revient chargée de richesses."; } return "L'expédition disparaît dans la brousse."; }],
    b: ["Refuser", () => "L'explorateur trouve un autre mécène."] },
  espion: { t: "Vos services ont arrêté un espion étranger.",
    a: ["L'échanger discrètement (+5 relation avec tous)", () => { PK.forEach(p => { if (p !== S().me) S().rel[p] = Math.min(100, S().rel[p] + 5); }); return "L'espion est rendu sans bruit."; }],
    b: ["Un procès public (+6 stabilité, −5 réputation)", R => { R.st += 6; S().rep = Math.max(0, S().rep - 5); return "Le procès passionne l'opinion."; }] },
  greveArmee: { t: "Des officiers réclament une hausse de leur solde.",
    a: ["Payer (−5 argent)", R => { R.a -= 5; return "L'état-major est satisfait."; }],
    b: ["Refuser (−8 stabilité)", R => { R.st -= 8; return "Murmures dans les casernes."; }] },
};

export function dilemmaFor() { return rnd(Object.keys(DILEMMAS)); }
export { low };
