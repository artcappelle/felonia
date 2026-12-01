// Construit dist/felonia.html : tout le jeu dans un seul fichier, à ouvrir sans serveur.
// Usage : npm install && npm run build:single
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { build } from "esbuild";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = await build({ entryPoints: [path.join(ROOT, "js/main.js")], bundle: true, format: "iife", minify: true, write: false,
  // Version autonome : pas de comptes en ligne (le SDK Supabase n'est pas inclus).
  external: ["https://*"], banner: { js: "globalThis.FELONIA_NO_CLOUD=true;" } });
const js = out.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8")
  .replace(/<link rel="manifest"[^>]*>\n/, "").replace(/<link rel="(icon|apple-touch-icon)"[^>]*>\n/g, "")
  // Fonctions de remplacement : le code minifié contient des « $& » qu'un remplacement texte interpréterait.
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="js/main.js"></script>', () => `<script>\n${js}</script>`);
fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "dist/felonia.html"), html);
console.log(`dist/felonia.html : ${(html.length / 1024).toFixed(0)} Ko`);
