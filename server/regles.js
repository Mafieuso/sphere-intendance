/* Règles du jeu : raretés, factions, finitions et contenu d'un booster.
   Partagé avec le navigateur via GET /api/regles : c'est la seule source de
   vérité, le site n'en garde aucune copie. */
import { randomInt } from "crypto";

export const JEU = {
  site: "Sphère Intendance",
  nom: "TCG Black Clover",
  sousTitre: "Le jeu de cartes de Yügen",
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
  { id: "interdite",   nom: "Interdite",   couleur: "#ff3cf0", ordre: 9 },
  { id: "secret",      nom: "Secret",      couleur: "#ff4a1c", ordre: 10 },
  { id: "hacker",      nom: "Hacker",      couleur: "#39ff6a", ordre: 11 },
  { id: "dev",         nom: "Dev",         couleur: "#a98bff", ordre: 12 }
];
/* Rareté Secret : hors des tirages normaux. 5 chances sur 10 000 par booster classique
   (0,05 %, une sur 2 000) de remplacer la carte vedette. */
export const CHANCE_SECRET = { sur: 10_000, chances: 5 };
/* Rareté Hacker : hors des tirages normaux. Une chance sur 200 000 par booster
   (0,0005 %) de remplacer la carte vedette, si une telle carte existe. */
export const CHANCE_HACKER = { sur: 1_000_000, chances: 5 };
/* Rareté Dev : la plus rare de toutes. Une chance sur 10 millions par booster classique (0,00001 %). */
export const CHANCE_DEV = { sur: 10_000_000, chances: 1 };

export const FACTIONS = [
  { id: "spade",   nom: "Spade",   embleme: "♠", couleur: "#9b1b30" },
  { id: "clover",  nom: "Clover",  embleme: "♣", couleur: "#1f9a55" },
  { id: "diamond", nom: "Diamond", embleme: "♦", couleur: "#2fa8d0" },
  { id: "heart",   nom: "Heart",   embleme: "♥", couleur: "#d94a86" },
  { id: "neutre",  nom: "Neutre",  embleme: "✦", couleur: "#8a7f6a" }
];

/* Types de carte. Les Magies et les Lieux n'ont ni attaque ni défense :
   ils variaient les tirages et préparent un futur mode de combat. */
export const TYPES = [
  { id: "personnage", nom: "Personnage" },
  { id: "magie",      nom: "Magie" },
  { id: "lieu",       nom: "Lieu" }
];
/* Éléments des cartes Magie : symbole et couleur servent au dessin de la carte. */
export const ELEMENTS = [
  { id: "terre",    nom: "Terre",    symbole: "🜃", couleur: "#c08a45" },
  { id: "vent",     nom: "Vent",     symbole: "🜁", couleur: "#9fe3c8" },
  { id: "eau",      nom: "Eau",      symbole: "🜄", couleur: "#3fa2ff" },
  { id: "feu",      nom: "Feu",      symbole: "🜂", couleur: "#ff6a2c" },
  { id: "lumiere",  nom: "Lumière",  symbole: "☀", couleur: "#ffe27a" },
  { id: "tenebres", nom: "Ténèbres", symbole: "☾", couleur: "#8b5cf6" },
  { id: "temps",    nom: "Temps",    symbole: "⧗", couleur: "#d8c39a" },
  { id: "piege",    nom: "Piège",    symbole: "⛓", couleur: "#d0435a" }
];
export const typeDe = (c) => c.type || "personnage";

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
export const GRANDES = ["legendaire", "mythique", "divine", "interdite", "secret"];

/* Booster limité de Noël 2026 : 7 cartes de Noël exclusives (décembre 2026 : plus aucune carte classique dedans).
   Les cartes d'une édition limitée (champ « edition ») ne sortent jamais des boosters normaux. */
const NOEL_BASE    = { commune: 40, peu_commune: 35, rare: 20, super_rare: 5 };
const NOEL_VEDETTE = { rare: 38, super_rare: 28, epique: 20, legendaire: 10, mythique: 4 };
export const BOOSTER_NOEL = {
  id: "noel-2026", edition: "noel-2026", nom: "Booster de Noël 2026",
  /* vendu jusqu'au 6 janvier 2027 inclus (heure de Paris) ; ceux déjà achetés s'ouvrent toujours */
  fin: Date.parse("2027-01-07T00:00:00+01:00"),
  emplacements: [NOEL_BASE, NOEL_BASE, NOEL_BASE, NOEL_BASE, NOEL_BASE, NOEL_BASE, NOEL_VEDETTE],
  noel: [true, true, true, true, true, true, true]
};
export const noelEnVente = (t = Date.now()) => t < BOOSTER_NOEL.fin;

export const PRIX_DEFAUT = {
  booster: 1_000_000,
  boosterNoel: 2_000_000,
  commande: 20_000_000
};

/* Part des emplacements qui donnent une Magie ou un Lieu (s'il en existe) :
   en moyenne environ une carte sur les quatre de base, jamais la vedette. */
const PART_AUTRES = { base: .25, avance: .1, vedette: 0 };

export const rareteIds = RARETES.map(r => r.id);
/* raretés qui ne sortent jamais dans un tirage normal (elles ont leur propre chance à part) */
export const RARETES_HORS_TIRAGE = ["secret", "hacker", "dev"];
export const typeIds = TYPES.map(t => t.id);
export const elementIds = ELEMENTS.map(e => e.id);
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

export function ouvrirBooster(cartesActives, { garanti = false, type = "normal" } = {}){
  const grouper = (cartes) => { const g = {}; for(const c of cartes) (g[c.rarete] ||= []).push(c); return g; };
  const exclusives = cartesActives.filter(c => c.edition === BOOSTER_NOEL.edition && typeDe(c) === "personnage");
  cartesActives = cartesActives.filter(c => !c.edition);
  if(type === "noel" && exclusives.length) return ouvrirNoel(cartesActives, exclusives, { garanti, grouper });
  const hackers = cartesActives.filter(c => c.rarete === "hacker");
  const devs = cartesActives.filter(c => c.rarete === "dev");
  const secrets = cartesActives.filter(c => c.rarete === "secret");
  cartesActives = cartesActives.filter(c => !RARETES_HORS_TIRAGE.includes(c.rarete));
  const persos = cartesActives.filter(c => typeDe(c) === "personnage");
  const autres = cartesActives.filter(c => typeDe(c) !== "personnage");
  const lots = {
    persos: grouper(persos.length ? persos : cartesActives),
    autres: autres.length ? grouper(autres) : null
  };
  const poidsFinition = Object.fromEntries(FINITIONS.map(f => [f.id, f.poids]));
  const dernier = BOOSTER.emplacements.length - 1;

  const code = devs.length && randomInt(CHANCE_DEV.sur) < CHANCE_DEV.chances;
  const glitch = !code && hackers.length && randomInt(CHANCE_HACKER.sur) < CHANCE_HACKER.chances;
  const sceau = !code && !glitch && secrets.length && randomInt(CHANCE_SECRET.sur) < CHANCE_SECRET.chances;
  return BOOSTER.emplacements.map((poids, i) => {
    if(code && i === dernier) return { carteId: devs[randomInt(devs.length)]._id, finition: "obsidienne" };
    if(glitch && i === dernier) return { carteId: hackers[randomInt(hackers.length)]._id, finition: "obsidienne" };
    if(sceau && i === dernier) return { carteId: secrets[randomInt(secrets.length)]._id, finition: tirage(poidsFinition) };
    if(garanti && i === dernier) poids = GARANTIE;
    const part = i === dernier ? PART_AUTRES.vedette : poids === BASE ? PART_AUTRES.base : PART_AUTRES.avance;
    const parRarete = lots.autres && randomInt(1000) < part * 1000 ? lots.autres : lots.persos;
    const rarete = rareteDisponible(tirage(poids), parRarete);
    const liste = parRarete[rarete];
    const carte = liste[randomInt(liste.length)];
    return { carteId: carte._id, finition: tirage(poidsFinition) };
  });
}

function ouvrirNoel(normales, exclusives, { garanti, grouper }){
  const persos = normales.filter(c => typeDe(c) === "personnage" && !RARETES_HORS_TIRAGE.includes(c.rarete));
  const lots = { normal: grouper(persos), noel: grouper(exclusives) };
  const poidsFinition = Object.fromEntries(FINITIONS.map(f => [f.id, f.poids]));
  const dernier = BOOSTER_NOEL.emplacements.length - 1;
  return BOOSTER_NOEL.emplacements.map((poids, i) => {
    if(garanti && i === dernier) poids = GARANTIE;
    const parRarete = BOOSTER_NOEL.noel[i] ? lots.noel : lots.normal;
    const rarete = rareteDisponible(tirage(poids), parRarete);
    const liste = parRarete[rarete];
    return { carteId: liste[randomInt(liste.length)]._id, finition: tirage(poidsFinition) };
  });
}

/* Chances d'au moins une carte de chaque rareté dans le booster de Noël, en séparant les cartes de Noël. */
export function chancesNoel(){
  const res = {};
  for(const r of rareteIds){
    let aucune = 1;
    BOOSTER_NOEL.emplacements.forEach((e, i) => { if(BOOSTER_NOEL.noel[i]) aucune *= 1 - (e[r] || 0) / 100; });
    res[r] = Math.round((1 - aucune) * 1000) / 10;
  }
  return res;
}

/* Même calcul sans arrondi, pour le compteur « 1 sur N » des grandes cartes. */
export function chancesExactes(){
  const res = {};
  for(const r of rareteIds){
    let aucune = 1;
    for(const e of BOOSTER.emplacements) aucune *= 1 - (e[r] || 0) / 100;
    res[r] = 1 - aucune;
  }
  res.hacker = CHANCE_HACKER.chances / CHANCE_HACKER.sur;
  res.dev = CHANCE_DEV.chances / CHANCE_DEV.sur;
  res.secret = CHANCE_SECRET.chances / CHANCE_SECRET.sur;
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
  res.hacker = CHANCE_HACKER.chances / CHANCE_HACKER.sur * 100;
  res.dev = CHANCE_DEV.chances / CHANCE_DEV.sur * 100;
  res.secret = CHANCE_SECRET.chances / CHANCE_SECRET.sur * 100;
  return res;
}
