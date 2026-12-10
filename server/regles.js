/* Règles du jeu : raretés, factions, finitions et contenu d'un booster.
   Partagé avec le navigateur via GET /api/regles : c'est la seule source de
   vérité, le site n'en garde aucune copie. */
import { randomInt } from "crypto";

export const JEU = {
  nom: "Grimoires",
  sousTitre: "Le Jeu de Cartes de Yügen",
  monnaie: "Yulles"
};

export const RARETES = [
  { id: "commune",     nom: "Commune",     couleur: "#a7aeb8", ordre: 1 },
  { id: "peu_commune", nom: "Peu commune", couleur: "#4fc27f", ordre: 2 },
  { id: "rare",        nom: "Rare",        couleur: "#3f8cff", ordre: 3 },
  { id: "epique",      nom: "Épique",      couleur: "#b057ff", ordre: 4 },
  { id: "legendaire",  nom: "Légendaire",  couleur: "#ffb21f", ordre: 5 },
  { id: "mythique",    nom: "Mythique",    couleur: "#ff2d55", ordre: 6 }
];

export const FACTIONS = [
  { id: "spade",   nom: "Spade",   embleme: "♠", couleur: "#9b1b30" },
  { id: "clover",  nom: "Clover",  embleme: "♣", couleur: "#1f9a55" },
  { id: "diamond", nom: "Diamond", embleme: "♦", couleur: "#2fa8d0" },
  { id: "heart",   nom: "Heart",   embleme: "♥", couleur: "#d94a86" },
  { id: "neutre",  nom: "Neutre",  embleme: "✦", couleur: "#8a7f6a" }
];

/* Finition tirée pour chaque carte, indépendamment de sa rareté : un même
   personnage peut sortir en version holographique ou dorée. */
export const FINITIONS = [
  { id: "normale", nom: "Normale",       poids: 90 },
  { id: "holo",    nom: "Holographique", poids: 9 },
  { id: "or",      nom: "Éclat d'Or",    poids: 1 }
];

/* 7 cartes par booster. Chaque emplacement a ses propres chances (en %). */
const BASE    = { commune: 62, peu_commune: 28, rare: 10 };
const AVANCE  = { peu_commune: 50, rare: 35, epique: 13, legendaire: 2 };
const VEDETTE = { rare: 52, epique: 32, legendaire: 13, mythique: 3 };

export const BOOSTER = {
  taille: 7,
  emplacements: [BASE, BASE, BASE, BASE, AVANCE, AVANCE, VEDETTE]
};

export const PRIX_DEFAUT = {
  booster: 1_000_000,
  commande: 20_000_000
};

export const rareteIds = RARETES.map(r => r.id);
export const factionIds = FACTIONS.map(f => f.id);
export const finitionIds = FINITIONS.map(f => f.id);

function tirage(poids){
  const entrees = Object.entries(poids);
  const total = entrees.reduce((s, [, p]) => s + p, 0);
  let r = randomInt(total * 100) / 100;
  for(const [id, p] of entrees){
    if(r < p) return id;
    r -= p;
  }
  return entrees[entrees.length - 1][0];
}

/* Si aucune carte n'existe encore dans la rareté tirée, on descend d'un
   cran, puis on remonte : un booster est toujours complet, même quand le
   catalogue est petit. */
function rareteDisponible(voulue, parRarete){
  const ordre = rareteIds.indexOf(voulue);
  for(let i = ordre; i >= 0; i--) if(parRarete[rareteIds[i]]?.length) return rareteIds[i];
  for(let i = ordre + 1; i < rareteIds.length; i++) if(parRarete[rareteIds[i]]?.length) return rareteIds[i];
  return null;
}

export function ouvrirBooster(cartesActives){
  const parRarete = {};
  for(const c of cartesActives) (parRarete[c.rarete] ||= []).push(c);
  const poidsFinition = Object.fromEntries(FINITIONS.map(f => [f.id, f.poids]));

  return BOOSTER.emplacements.map(poids => {
    const rarete = rareteDisponible(tirage(poids), parRarete);
    const liste = parRarete[rarete];
    const carte = liste[randomInt(liste.length)];
    return { carteId: carte._id, finition: tirage(poidsFinition) };
  });
}

/* Chance réelle d'obtenir au moins une carte de chaque rareté par booster,
   affichée sur le site pour la transparence. */
export function chancesAffichees(){
  const res = {};
  for(const r of rareteIds){
    let aucune = 1;
    for(const e of BOOSTER.emplacements) aucune *= 1 - (e[r] || 0) / 100;
    res[r] = Math.round((1 - aucune) * 1000) / 10;
  }
  return res;
}
