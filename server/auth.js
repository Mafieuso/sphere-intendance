/* Jetons de session (JWT) : le navigateur les envoie dans l'en-tête
   Authorization. Le rôle n'est jamais dans le jeton : il est relu en base à
   chaque requête, donc retirer un vendeur prend effet immédiatement. */
import jwt from "jsonwebtoken";
import { col } from "./stockage.js";

const SECRET = process.env.JWT_SECRET;
if(!SECRET){
  if(process.env.NODE_ENV === "production") throw new Error("JWT_SECRET manquant en production.");
  console.warn("JWT_SECRET absent : secret de développement utilisé.");
}
const CLE = SECRET || "dev-secret-grimoires-local";

export function signer(steamId){
  return jwt.sign({ steamId }, CLE, { expiresIn: "7d" });
}

export function lireSession(req){
  const m = /^Bearer (.+)$/.exec(req.get("authorization") || "");
  if(!m) return null;
  try{ return jwt.verify(m[1], CLE); }
  catch{ return null; }
}

const ADMINS = (process.env.ADMIN_STEAM_IDS || "").split(",").map(s => s.trim()).filter(Boolean);

/* Boosters illimités : réservés aux SteamID de ADMIN_STEAM_IDS (le propriétaire),
   pas aux admins ajoutés depuis le site. */
export const estProprietaire = (steamId) => ADMINS.includes(steamId);
/* Boosters illimités sans être admin : SteamID listés ici ou dans BOOSTERS_INFINIS (séparés par des virgules). */
/* Comptes cachés : boosters illimités, aucun échange, et absents de toutes les statistiques
   (classements, fil d'activité, statistiques et recensement de l'Admin, liste des joueurs). */
export const COMPTES_CACHES = ["76561198193986828"];
export const estCache = (steamId) => COMPTES_CACHES.includes(steamId);
const INFINIS = ["76561198435054977" /* Merydvia */, ...COMPTES_CACHES, ...(process.env.BOOSTERS_INFINIS || "").split(",").map(s => s.trim()).filter(Boolean)];
/* trésorerie commune (propriétaire + Merydvia) : leur argent ne compte pas comme argent investi */
export const tresorerie = (steamId) => estProprietaire(steamId) || steamId === "76561198435054977";
export const boostersInfinis = (steamId) => estProprietaire(steamId) || INFINIS.includes(steamId);
export const proprietaires = () => [...ADMINS];

export async function roleDe(steamId){
  if(ADMINS.includes(steamId)) return "admin";
  const staff = await col("staff").get(steamId);
  return staff?.role || "joueur";
}
