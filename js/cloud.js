// Comptes joueurs, sauvegarde en ligne et suivi des parties (Supabase).
// Si Supabase n'est pas configuré ou injoignable, le jeu reste jouable sans compte.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm";
let sb = null;
export const cloud = { enabled: false, ready: false, user: null, profile: null, error: "" };
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn(cloud));

const MSG = {
  "Invalid login credentials": "E-mail ou mot de passe incorrect.",
  "User already registered": "Un compte existe déjà avec cet e-mail.",
  "Email not confirmed": "Confirmez d'abord votre e-mail : un lien vous a été envoyé.",
  "Password should be at least 6 characters": "Le mot de passe doit faire au moins 8 caractères.",
};
const fr = e => MSG[e?.message] || (e?.message?.includes("rate limit") ? "Trop de tentatives, réessayez dans quelques minutes." : e?.message || "Erreur inconnue.");

/** Démarre la connexion à Supabase. Renvoie true si les comptes sont disponibles. */
export async function initCloud(client = globalThis.FELONIA_TEST_CLIENT) {
  if (globalThis.FELONIA_NO_CLOUD || (!client && (!SUPABASE_URL || !SUPABASE_ANON_KEY))) { cloud.ready = true; emit(); return false; }
  try {
    sb = client || (await import(/* @vite-ignore */ SDK)).createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    cloud.enabled = true;
    const { data } = await sb.auth.getSession();
    await setUser(data.session?.user || null);
    sb.auth.onAuthStateChange((_e, session) => { if ((session?.user?.id || null) !== (cloud.user?.id || null)) setUser(session?.user || null); });
  } catch (e) {
    cloud.enabled = false; cloud.error = "Comptes indisponibles pour le moment (hors ligne ?).";
  }
  cloud.ready = true; emit();
  return cloud.enabled;
}

async function setUser(user) {
  cloud.user = user; cloud.profile = null;
  if (user) {
    const { data } = await sb.from("profiles").select("pseudo,is_admin,created_at").eq("id", user.id).maybeSingle();
    cloud.profile = data;
    sb.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", user.id).then(() => {});
  }
  emit();
}

export async function signUp(email, password, pseudo) {
  if (!pseudo || pseudo.trim().length < 2) return "Choisissez un pseudo d'au moins 2 caractères.";
  if (password.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { pseudo: pseudo.trim().slice(0, 24) }, emailRedirectTo: location.origin + location.pathname } });
  if (error) return fr(error);
  if (!data.session) return "OK_CONFIRM";
  await setUser(data.user); return "";
}
export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return fr(error);
  await setUser(data.user); return "";
}
export async function signOut() { await sb.auth.signOut(); await setUser(null); }
export async function resetPassword(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  return error ? fr(error) : "";
}
export async function setNewPassword(password) {
  if (password.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  const { error } = await sb.auth.updateUser({ password }); return error ? fr(error) : "";
}
export const onPasswordRecovery = fn => { if (sb) sb.auth.onAuthStateChange(e => { if (e === "PASSWORD_RECOVERY") fn(); }); };

// --- Sauvegarde ---
let timer = null, pending = null;
export function saveLater(state) {
  if (!cloud.user || !state) return;
  pending = state; clearTimeout(timer);
  timer = setTimeout(flush, 2500);
}
export async function flush() {
  if (!cloud.user || !pending) return;
  const state = pending; pending = null;
  await sb.from("saves").upsert({ user_id: cloud.user.id, state });
}
export async function loadSave() {
  if (!cloud.user) return null;
  const { data } = await sb.from("saves").select("state,updated_at").eq("user_id", cloud.user.id).maybeSingle();
  return data?.state || null;
}

// --- Suivi des parties (pour le classement et l'admin) ---
export async function startGame(meta) {
  if (!cloud.user) return null;
  const { data } = await sb.from("games").insert({ user_id: cloud.user.id, power: meta.power, difficulty: meta.diff, end_year: meta.end, year: 1901, cities: meta.cities }).select("id").single();
  return data?.id || null;
}
export async function updateGame(id, fields) {
  if (!cloud.user || !id) return;
  if (fields.result && fields.result !== "en_cours") fields.finished_at = new Date().toISOString();
  await sb.from("games").update(fields).eq("id", id);
}
export async function myGames() {
  if (!cloud.user) return [];
  const { data } = await sb.from("games").select("power,difficulty,year,cities,result,started_at").eq("user_id", cloud.user.id).order("started_at", { ascending: false }).limit(10);
  return data || [];
}
export async function leaderboard() {
  if (!sb) return [];
  const { data } = await sb.rpc("leaderboard");
  return data || [];
}

// --- Admin ---
export async function admin() {
  const [o, p, g] = await Promise.all([sb.rpc("admin_overview"), sb.rpc("admin_players"), sb.rpc("admin_games", { max_rows: 100 })]);
  const err = o.error || p.error || g.error;
  if (err) throw new Error(fr(err));
  return { overview: o.data, players: p.data || [], games: g.data || [] };
}
