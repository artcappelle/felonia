// Écran « Compte » : inscription, connexion, mot de passe oublié, classement.
import { PW } from "./data.js";
import { cloud } from "./cloud.js";
import { esc } from "./util.js";

const RES = { en_cours: "en cours", victoire: "victoire", defaite: "défaite", abandon: "abandon" };
const date = d => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function field(id, label, type, value = "", extra = "") {
  return `<label class="fld" for="${id}">${esc(label)}<input id="${id}" type="${type}" value="${esc(value)}" ${extra}></label>`;
}

/** a = { mode, msg, err, busy, email, games, board } */
export function accountScreen(a) {
  let h = `<div class="box acct"><h2>Compte</h2>`;
  if (!cloud.enabled) {
    return h + `<p>${esc(cloud.error || "Les comptes ne sont pas encore activés sur cette version du jeu.")}</p><p class="note">Vous pouvez jouer sans compte : la partie est enregistrée dans ce navigateur.</p><p><button class="wax" data-close="1">Retour</button></p></div>`;
  }
  if (a.err) h += `<p class="err">${esc(a.err)}</p>`;
  if (a.msg) h += `<p class="ok">${esc(a.msg)}</p>`;
  if (cloud.user && a.mode !== "newpw") {
    const p = cloud.profile;
    h += `<p>Connecté en tant que <strong>${esc(p?.pseudo || cloud.user.email)}</strong>${p?.created_at ? ` · inscrit le ${date(p.created_at)}` : ""}.</p>
    <p class="note">Votre partie est sauvegardée dans votre compte : vous la retrouvez sur n'importe quel appareil en vous connectant.</p>
    <div class="opts">${p?.is_admin ? `<a class="btn wax" href="admin.html">Espace admin</a>` : ""}<button data-acct="logout">Se déconnecter</button><button data-close="1">Retour au jeu</button></div>`;
    h += `<h3 class="rh">Mes dernières parties</h3>${a.games?.length ? `<div class="tw"><table><tr><th>Puissance</th><th>Début</th><th class="n">Année</th><th class="n">Villes</th><th>Résultat</th></tr>${a.games.map(g => `<tr><td>${esc(PW[g.power]?.n || g.power)}</td><td>${date(g.started_at)}</td><td class="n">${g.year}</td><td class="n">${g.cities}</td><td>${RES[g.result] || esc(g.result)}</td></tr>`).join("")}</table></div>` : `<p class="note">Aucune partie enregistrée pour l'instant.</p>`}`;
  } else if (a.mode === "signup") {
    h += `<p>Créez un compte pour sauvegarder vos parties en ligne et entrer au classement.</p>
    ${field("f-pseudo", "Pseudo (visible dans le classement)", "text", a.pseudo, 'autocomplete="nickname" maxlength="24"')}
    ${field("f-email", "E-mail", "email", a.email, 'autocomplete="email"')}
    ${field("f-pass", "Mot de passe (8 caractères minimum)", "password", "", 'autocomplete="new-password"')}
    <div class="opts"><button class="wax" data-acct="signup" ${a.busy ? "disabled" : ""}>Créer mon compte</button><button data-mode="login">J'ai déjà un compte</button></div>`;
  } else if (a.mode === "reset") {
    h += `<p>Indiquez votre e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
    ${field("f-email", "E-mail", "email", a.email, 'autocomplete="email"')}
    <div class="opts"><button class="wax" data-acct="reset" ${a.busy ? "disabled" : ""}>Envoyer le lien</button><button data-mode="login">Retour</button></div>`;
  } else if (a.mode === "newpw") {
    h += `<p>Choisissez votre nouveau mot de passe.</p>${field("f-pass", "Nouveau mot de passe (8 caractères minimum)", "password", "", 'autocomplete="new-password"')}
    <div class="opts"><button class="wax" data-acct="newpw" ${a.busy ? "disabled" : ""}>Enregistrer</button></div>`;
  } else {
    h += `${field("f-email", "E-mail", "email", a.email, 'autocomplete="email"')}
    ${field("f-pass", "Mot de passe", "password", "", 'autocomplete="current-password"')}
    <div class="opts"><button class="wax" data-acct="login" ${a.busy ? "disabled" : ""}>Se connecter</button><button data-mode="signup">Créer un compte</button><button data-mode="reset">Mot de passe oublié</button></div>
    <p class="note">Sans compte, vous pouvez jouer : la partie reste enregistrée dans ce navigateur.</p><p><button data-close="1">Jouer sans compte</button></p>`;
  }
  h += `<h3 class="rh">Classement des joueurs</h3>${a.board?.length ? `<div class="tw"><table><tr><th>#</th><th>Joueur</th><th class="n">Victoires</th><th class="n">Parties finies</th></tr>${a.board.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.pseudo)}</td><td class="n">${r.victoires}</td><td class="n">${r.parties}</td></tr>`).join("")}</table></div>` : `<p class="note">Personne n'a encore terminé de partie.</p>`}`;
  return h + `</div>`;
}

/** Ligne d'état du compte, affichée sur l'écran d'accueil. */
export function accountLine() {
  if (!cloud.enabled) return "";
  if (cloud.user) return `<p class="note">Connecté : <strong>${esc(cloud.profile?.pseudo || cloud.user.email)}</strong>. Vos parties sont sauvegardées en ligne. <button class="link" data-account="1">Mon compte</button></p>`;
  return `<p class="note">Jouez sans compte, ou <button class="link" data-account="1">connectez-vous</button> pour sauvegarder en ligne et entrer au classement.</p>`;
}
