/* Decks de duel : limites par rareté, deck d'initiation, decks de l'IA. */
import { RARETES } from "../regles.js";

export const TAILLE_DECK = 20;

/* copies : exemplaires d'une même carte ; total : cartes de cette rareté dans tout le deck */
export const LIMITES_RARETE = {
  commune:     { copies: 2, total: null },
  peu_commune: { copies: 2, total: null },
  rare:        { copies: 2, total: 6 },
  super_rare:  { copies: 1, total: 4 },
  epique:      { copies: 1, total: 3 },
  legendaire:  { copies: 1, total: 2 },
  mythique:    { copies: 1, total: 1 },
  divine:      { copies: 1, total: 1 },
  interdite:   { copies: 1, total: 1 },
  hacker:      { copies: 1, total: 1 }
};
export const MAX_LIEUX = 2;

/* exemplaires possédés de chaque carte, toutes finitions confondues */
export function exemplaires(collection = {}){
  const n = {};
  for(const [cle, q] of Object.entries(collection)) if(q > 0){ const id = cle.split("|")[0]; n[id] = (n[id] || 0) + q; }
  return n;
}

/* Vérifie un deck. possedes = null pour ne pas vérifier la collection (deck de l'IA). */
export function verifierDeck(ids, catalogue, possedes = null){
  const erreurs = [];
  if(!Array.isArray(ids)) return ["Deck invalide."];
  const parId = Object.fromEntries(catalogue.map(c => [c._id, c]));
  if(ids.length !== TAILLE_DECK) erreurs.push(`Le deck doit contenir exactement ${TAILLE_DECK} cartes (${ids.length} pour l'instant).`);
  const compte = {}, parRarete = {};
  let lieux = 0, personnages = 0;
  for(const id of ids){
    const c = parId[id];
    if(!c){ erreurs.push("Une carte du deck n'existe plus."); continue; }
    compte[id] = (compte[id] || 0) + 1;
    parRarete[c.rarete] = (parRarete[c.rarete] || 0) + 1;
    if(c.type === "lieu") lieux++;
    if((c.type || "personnage") === "personnage") personnages++;
  }
  for(const [id, n] of Object.entries(compte)){
    const c = parId[id], lim = LIMITES_RARETE[c.rarete];
    if(n > lim.copies) erreurs.push(`${c.nom} : ${lim.copies} exemplaire${lim.copies > 1 ? "s" : ""} au plus.`);
    if(possedes && n > (possedes[id] || 0)) erreurs.push(`${c.nom} : tu n'en possèdes que ${possedes[id] || 0}.`);
  }
  for(const r of RARETES){
    const lim = LIMITES_RARETE[r.id];
    if(lim.total != null && (parRarete[r.id] || 0) > lim.total) erreurs.push(`${r.nom} : ${lim.total} carte${lim.total > 1 ? "s" : ""} au plus par deck.`);
  }
  if(lieux > MAX_LIEUX) erreurs.push(`${MAX_LIEUX} Lieux au plus par deck.`);
  if(ids.length === TAILLE_DECK && personnages < 10) erreurs.push("Il faut au moins 10 personnages dans le deck.");
  return [...new Set(erreurs)];
}

/* Remplit un deck à partir d'une liste de cartes triée par préférence, en respectant les limites. */
function remplir(candidates, { possedes = null, base = [], max = TAILLE_DECK } = {}){
  const deck = [...base];
  const compte = {}, parRarete = {};
  let lieux = 0;
  const parId = Object.fromEntries(candidates.map(c => [c._id, c]));
  for(const id of deck){
    compte[id] = (compte[id] || 0) + 1;
    const c = parId[id];
    if(c){ parRarete[c.rarete] = (parRarete[c.rarete] || 0) + 1; if(c.type === "lieu") lieux++; }
  }
  const peut = (c) => {
    const lim = LIMITES_RARETE[c.rarete];
    if((compte[c._id] || 0) >= lim.copies) return false;
    if(possedes && (compte[c._id] || 0) >= (possedes[c._id] || 0)) return false;
    if(lim.total != null && (parRarete[c.rarete] || 0) >= lim.total) return false;
    if(c.type === "lieu" && lieux >= MAX_LIEUX) return false;
    return true;
  };
  for(let tour = 0; tour < 2 && deck.length < max; tour++){
    for(const c of candidates){
      if(deck.length >= max) break;
      if(!peut(c)) continue;
      deck.push(c._id);
      compte[c._id] = (compte[c._id] || 0) + 1;
      parRarete[c.rarete] = (parRarete[c.rarete] || 0) + 1;
      if(c.type === "lieu") lieux++;
    }
  }
  return deck;
}

const ordre = Object.fromEntries(RARETES.map(r => [r.id, r.ordre]));
const melange = (t) => { const a = [...t]; for(let i = a.length - 1; i > 0; i--){ const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };

/* Deck d'initiation : prêté à tout le monde, cartes Commune et Peu commune uniquement. */
export function deckInitiation(catalogue){
  const pool = catalogue.filter(c => ordre[c.rarete] <= 2);
  const persos = pool.filter(c => (c.type || "personnage") === "personnage").sort((a, b) => a.cout - b.cout);
  const autres = pool.filter(c => ["magie-feu", "magie-terre", "magie-eau", "magie-lumiere"].includes(c._id));
  return remplir([...persos, ...autres, ...persos]);
}

/* Construit le meilleur deck possible avec la collection d'un joueur (aide « Compléter »). */
export function deckAuto(catalogue, possedes, base = []){
  const candidates = [...catalogue].sort((a, b) => (ordre[b.rarete] - ordre[a.rarete]) || ((b.attaque + b.defense) - (a.attaque + a.defense)));
  const persos = candidates.filter(c => (c.type || "personnage") === "personnage");
  const magies = candidates.filter(c => c.type === "magie");
  /* environ 14 personnages, puis magies et lieux, puis ce qui reste */
  let deck = remplir(persos, { possedes, base, max: Math.max(base.length, 14) });
  deck = remplir([...magies, ...candidates.filter(c => !magies.includes(c))], { possedes, base: deck });
  return deck;
}

/* Niveaux de l'IA : nom, raretés autorisées et récompense en poussière. */
export const NIVEAUX = {
  apprenti:  { nom: "Apprenti",  adversaires: { clover: "Garde de Clover", spade: "Servant égaré" },                     rareteMax: 2, gain: 15, perte: 3 },
  chevalier: { nom: "Chevalier", adversaires: { clover: "Chevalier Mage de Clover", spade: "Capitaine des Ombres" },     rareteMax: 5, gain: 30, perte: 5 },
  souverain: { nom: "Souverain", adversaires: { clover: "Champion de la Couronne", spade: "Champion de la Triade" },      rareteMax: 9, gain: 50, perte: 8 }
};

export function deckIA(catalogue, niveau){
  const n = NIVEAUX[niveau] || NIVEAUX.apprenti;
  const faction = Math.random() < .5 ? "spade" : "clover";
  const pool = catalogue.filter(c => ordre[c.rarete] <= n.rareteMax && (c.faction === faction || c.faction === "neutre" || (c.type || "personnage") !== "personnage"));
  const persos = melange(pool.filter(c => (c.type || "personnage") === "personnage"))
    .sort((a, b) => (ordre[b.rarete] - ordre[a.rarete]) + (Math.random() - .5) * 2);
  const magies = melange(pool.filter(c => c.type === "magie" && c._id !== "magie-piege"));
  const lieux = pool.filter(c => c.type === "lieu" && c.faction === faction);
  const tous = [...persos, ...lieux, ...magies, ...pool].filter((c, i, t) => t.indexOf(c) === i);
  let deck = remplir(persos, { max: 14, base: [] });
  deck = remplir([...lieux.slice(0, 1), ...magies, ...tous].filter((c, i, t) => t.indexOf(c) === i), { base: deck });
  return { deck, faction, nom: n.adversaires[faction] };
}

/* Colonnes de l'IA : sa faction partout, et une colonne neutre au centre si son deck contient des créatures. */
export function colonnesIA(deck, catalogue, faction){
  const parId = Object.fromEntries(catalogue.map(c => [c._id || c.id, c]));
  const neutres = deck.filter(id => parId[id] && (parId[id].type || "personnage") !== "magie" && parId[id].faction !== faction).length;
  if(!neutres) return [faction, faction, faction];
  return neutres >= 7 ? ["neutre", "neutre", faction] : [faction, "neutre", faction];
}
