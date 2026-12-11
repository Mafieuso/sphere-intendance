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
  { id: "super_rare",  nom: "Super Rare",  couleur: "#22d3c5", ordre: 4 },
  { id: "epique",      nom: "Épique",      couleur: "#b057ff", ordre: 5 },
  { id: "legendaire",  nom: "Légendaire",  couleur: "#ffb21f", ordre: 6 },
  { id: "mythique",    nom: "Mythique",    couleur: "#ff2d55", ordre: 7 },
  { id: "divine",      nom: "Divine",      couleur: "#fff1b0", ordre: 8 },
  { id: "interdite",   nom: "Interdite",   couleur: "#ff3cf0", ordre: 9 }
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
  { id: "normale",    nom: "Normale",       poids: 80 },
  { id: "holo",       nom: "Holographique", poids: 11 },
  { id: "inversee",   nom: "Holo inversé",  poids: 5 },
  { id: "arcenciel",  nom: "Arc-en-ciel",   poids: 2.5 },
  { id: "or",         nom: "Éclat d'Or",    poids: 1.2 },
  { id: "obsidienne", nom: "Obsidienne",    poids: 0.3 }
];

/* 7 cartes par booster. Chaque emplacement a ses propres chances (en %). */
const BASE    = { commune: 70, peu_commune: 25, rare: 5 };
const AVANCE  = { peu_commune: 45, rare: 35, super_rare: 15, epique: 5 };
const VEDETTE = { rare: 40, super_rare: 28, epique: 18, legendaire: 9, mythique: 3.5, divine: 1.2, interdite: 0.3 };

/* Sceau du destin : après GARANTIE - 1 boosters sans Légendaire ou mieux,
   la carte vedette du suivant est forcément Légendaire ou mieux. */
const GARANTIE = { legendaire: 72, mythique: 21, divine: 5.5, interdite: 1.5 };

export const BOOSTER = {
  taille: 7,
  emplacements: [BASE, BASE, BASE, BASE, AVANCE, AVANCE, VEDETTE],
  garantie: 20
};
export const GRANDES = ["legendaire", "mythique", "divine", "interdite"];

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

export function ouvrirBooster(cartesActives, { garanti = false } = {}){
  const parRarete = {};
  for(const c of cartesActives) (parRarete[c.rarete] ||= []).push(c);
  const poidsFinition = Object.fromEntries(FINITIONS.map(f => [f.id, f.poids]));

  return BOOSTER.emplacements.map((poids, i) => {
    if(garanti && i === BOOSTER.emplacements.length - 1) poids = GARANTIE;
    const rarete = rareteDisponible(tirage(poids), parRarete);
    const liste = parRarete[rarete];
    const carte = liste[randomInt(liste.length)];
    return { carteId: carte._id, finition: tirage(poidsFinition) };
  });
}

/* Même calcul sans arrondi, pour le compteur « 1 sur N » des grandes cartes. */
export function chancesExactes(){
  const res = {};
  for(const r of rareteIds){
    let aucune = 1;
    for(const e of BOOSTER.emplacements) aucune *= 1 - (e[r] || 0) / 100;
    res[r] = 1 - aucune;
  }
  return res;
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
