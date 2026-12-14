/* Moteur des duels : règles, effets des cartes, tours.
   Tout se joue sur le serveur ; le navigateur ne reçoit qu'une « vue »
   (la main, la pioche et les pièges adverses restent cachés).

   La table : chaque joueur a 3 colonnes de 3 cases (9 cartes au plus).
   - rang 0 = l'avant, tourné vers le centre ; rangs 1 et 2 = derrière.
   - Seul le personnage à l'avant d'une colonne frappe, à la fin du tour de son joueur :
     il frappe le personnage à l'avant de la colonne d'en face, ou le joueur si elle est vide.
   - Quand l'avant meurt, le personnage suivant de la colonne avance.
   - Magies et Lieux se posent derrière (rangs 1 et 2). Une Magie se dissipe au début du 2e tour suivant
     de son propriétaire (elle agit donc pendant deux de ses tours) ; un Lieu reste. Ils agissent tant qu'ils sont en jeu :
     une Magie renforce l'avant de sa colonne ou affaiblit l'avant d'en face, un Lieu renforce sa faction.
   - 35 points de vie, deck de 20, mana +1 par tour (10 au plus), fatigue quand la pioche est vide. */
import { RARETES } from "../regles.js";
import { liensActifs, bonusLien, fusionDe, kitLien, famille } from "./liens.js";

export const LIMITES = { pv: 35, mana: 10, main: 8, tourMax: 80 };
export const MANCHE_DOUBLE_PIOCHE = 5;
/* temps des grandes cinématiques (plein écran), rendu au joueur sur son chrono */
const CINEMATIQUES = { "eveil-secret": 9000, "hanma-entree": 10000, "hanma-jeu": 6500, "hanma-contre": 7000, "xelor-jeu": 5000, fusion: 6000 };
export const marqueJournal = (e) => e.journal.at(-1);
export function tempsCinematiques(e, marque){
  const i = marque ? e.journal.indexOf(marque) : -1;
  return e.journal.slice(i + 1).reduce((t, l) => t + (CINEMATIQUES[l.type] || 0), 0);
}
export const COLONNES = 3, RANGS = 3;
export const VERSION_DUEL = 4;
/* Chaque colonne appartient à une faction choisie avant la partie :
   - neutre : tout peut s'y poser ;
   - spade / clover : seulement les Magies et les cartes de cette faction ;
   les créatures et animaux (neutres) ne vont donc que dans les colonnes neutres.
   Une carte posée dans une colonne de sa faction gagne +1 ⚔ et +1 🛡 (bannière). */
export const FACTIONS_COLONNE = ["neutre", "spade", "clover"];
export const colonnesValides = (t) => Array.isArray(t) && t.length === COLONNES && t.every(x => FACTIONS_COLONNE.includes(x)) ? [...t] : ["neutre", "neutre", "neutre"];
export const autorise = (fCol, carte) => carte.id === "xelor-mordriss" || carte.id === "hanma-hord" || fCol === "neutre" || carte.type === "magie" || carte.faction === fCol;
const banniere = (J, c) => J.colonnes?.[c.ligne] !== "neutre" && J.colonnes?.[c.ligne] === c.faction ? 1 : 0;
const ORDRE = Object.fromEntries(RARETES.map(r => [r.id, r.ordre]));

/* Cartes dont le pouvoir s'étend à toute la table : affichées comme des auras. */
export const AURAS = {
  "voxaris-zogratis": { nom: "Couronne des Zogratis", couleur: "#ff3cf0" },
  "charles-kira-clover": { nom: "Décret royal", couleur: "#fff1b0" },
  "mal-zahareth": { nom: "Faim du Trône", couleur: "#ff2d55" },
  "conseillere-empereur-mage": { nom: "Jugement de l'orage", couleur: "#b48cff" },
  "rowan-vengeance": { nom: "Conseil de guerre", couleur: "#ff3cf0" },
  "merydvia-zogratis": { nom: "Brasier secret", couleur: "#ff6a2c" },
  "golem": { nom: "Inébranlable", couleur: "#c08a45" },
  "suo-agatsume": { nom: "Vigilance", couleur: "#9fd8ff" },
  "fidele-sombre-2": { nom: "Ferveur ardente", couleur: "#8b5cf6" },
  "chevalier-mage-2": { nom: "Formation", couleur: "#4fc27f" }
};

/* Effet durable de chaque Magie posée derrière une colonne. */
export const EFFETS_MAGIE = {
  "magie-terre":    { allie: { def: 2 }, texte: "+2 🛡 à l'avant de la colonne" },
  "magie-feu":      { allie: { atk: 2 }, texte: "+2 ⚔ à l'avant de la colonne" },
  "magie-lumiere":  { allie: { atk: 1, def: 1 }, texte: "+1 ⚔ et +1 🛡 à l'avant de la colonne" },
  "magie-eau":      { soin: 2, texte: "soigne l'avant de la colonne de 2 chaque tour" },
  "magie-vent":     { adverse: { atk: -1, def: -1 }, texte: "−1 ⚔ et −1 🛡 à l'avant d'en face" },
  "magie-tenebres": { adverse: { atk: -2 }, texte: "−2 ⚔ à l'avant d'en face" },
  "magie-temps":    { double: true, texte: "l'avant de la colonne frappe deux fois, une seule fois" },
  "magie-piege":    { piege: true, texte: "piège caché : stoppe la première frappe d'en face" }
};

let rappelEtape = null;
/* fonction appelée après chaque frappe d'une partie observée (pour animer côté navigateur) */
export function observerEtapes(f){ rappelEtape = f; }
const etape = (e) => { if(e.observe && rappelEtape) rappelEtape(e); };

/* ---------- utilitaires ---------- */
const autre = (cote) => cote === "j" ? "ia" : "j";
const est = (c, id) => !!c && c.id === id;
const commence = (c, debut) => !!c && c.id.startsWith(debut);
/* carte Secret : une seule par partie et par joueur, et elle ne revient jamais */
const estSecret = (c) => c?.rarete === "secret";
/* Effets réutilisables des cartes (champ « kit » du catalogue) :
   charge, percee, volVie, epines: n, aura: { faction, atk, def }, soutien: { atk, def } (depuis l'arrière de sa colonne),
   pacifiste (ne frappe jamais),
   esquive: p (chance d'esquiver chaque coup d'une carte), manaTour: n (mana en plus au début de vos tours),
   gelChance: p (au début de vos tours, chance de geler la carte d'en face),
   entree / dernierSouffle / chaqueTour: { degatsFront, degatsTous, heros, soinAllies, soinHeros, pioche, bannir, geler, gelerTous }
   froid: n (passif) → les cartes adverses de sa colonne perdent n d'attaque.
   Une carte gelée saute sa prochaine attaque. */
/* le passif d'un lien actif (c.kitLien) s'ajoute au kit de la carte */
const kit = (c) => {
  if(!c?.kitLien) return c?.kit || {};
  const k = { ...(c.kit || {}) };
  for(const [cle, v] of Object.entries(c.kitLien)) k[cle] = typeof v === "number" ? (k[cle] || 0) + v : v;
  return k;
};
function rafraichirLiens(e){
  for(const cote of ["j", "ia"]){ const J = e.joueurs[cote]; for(const x of J.terrain) x.kitLien = kitLien(J, x); }
}
const melanger = (t, alea = Math.random) => { for(let i = t.length - 1; i > 0; i--){ const k = Math.floor(alea() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; };
/* un soin plafonne à 35 PV, mais ne fait jamais baisser des PV déjà au-dessus (phase 3 de Xelor) */
const soigner = (J, n) => { J.pv = Math.max(J.pv, Math.min(LIMITES.pv, J.pv + n)); };
const noter = (e, texte, extra = {}) => { e.journal.push({ t: texte, tour: e.tour, ...extra }); if(e.journal.length > 60) e.journal.shift(); };

/* Une finition rare rend un personnage plus fort en duel. */
export const BONUS_FINITION = {
  normale: { atk: 0, def: 0 }, holo: { atk: 1, def: 0 }, inversee: { atk: 0, def: 1 },
  arcenciel: { atk: 1, def: 1 }, or: { atk: 2, def: 1 }, obsidienne: { atk: 2, def: 2 }
};
export const ORDRE_FINITIONS = ["obsidienne", "or", "arcenciel", "inversee", "holo", "normale"];
/* chaque exemplaire du deck prend la meilleure finition encore disponible dans la collection */
export function finitionsDeck(ids, collection = {}){
  const dispo = {};
  for(const id of new Set(ids)) dispo[id] = ORDRE_FINITIONS.flatMap(f => Array(Math.max(0, collection[`${id}|${f}`] || 0)).fill(f));
  return ids.map(id => dispo[id].shift() || "normale");
}
export const avecFinitions = (cartes, fins) => cartes.map((c, i) => c && ({ ...c, finition: fins?.[i] || "normale" }));
/* l'IA reçoit quelques finitions selon son niveau */
export function finitionsIA(n, niveau, alea = Math.random){
  const table = { apprenti: [], chevalier: [["holo", .2], ["inversee", .1]], souverain: [["or", .06], ["arcenciel", .12], ["inversee", .15], ["holo", .2]] }[niveau] || [];
  return Array.from({ length: n }, () => { let r = alea(); for(const [f, p] of table){ if(r < p) return f; r -= p; } return "normale"; });
}

/* Fiche minimale d'une carte du catalogue. */
export const fiche = (c) => {
  const perso = (c.type || "personnage") === "personnage";
  const b = perso ? BONUS_FINITION[c.finition] || BONUS_FINITION.normale : BONUS_FINITION.normale;
  return {
    id: c._id || c.id, nom: c.nom, type: c.type || "personnage", faction: c.faction, rarete: c.rarete,
    magie: c.magie || "", element: c.element || null, cout: c.cout ?? 0,
    attaque: (c.attaque ?? 0) + b.atk, defense: (c.defense ?? 0) + b.def, image: c.image || null,
    finition: c.finition || "normale", kit: c.kit || null
  };
};

/* ---------- la table ---------- */
export const avant = (J, col) => J.terrain.find(x => x.ligne === col && x.rang === 0) || null;
export const enFace = (e, cote, c) => avant(e.joueurs[autre(cote)], c.ligne);
const occupee = (J, col, rang) => J.terrain.some(x => x.ligne === col && x.rang === rang) || J.soutiens.some(x => x.ligne === col && x.rang === rang);
const magiesDe = (J, col, id = null) => J.soutiens.filter(s => s.ligne === col && s.type === "magie" && (!id || s.id === id));

/* Case où un personnage arrive dans une colonne : la plus proche de l'avant. */
export function caseArrivee(J, col){
  for(let r = 0; r < RANGS; r++) if(!occupee(J, col, r)) return r;
  return null;
}
/* Cases libres derrière, pour une Magie ou un Lieu. */
export function casesSoutien(J, carte = null){
  const t = [];
  for(let col = 0; col < COLONNES; col++){
    if(carte && !autorise(J.colonnes[col], carte)) continue;
    for(let r = 1; r < RANGS; r++) if(!occupee(J, col, r)) t.push({ ligne: col, rang: r });
  }
  return t;
}
export function posesPersonnage(J, carte = null){
  const t = [];
  for(let col = 0; col < COLONNES; col++){
    if(carte && !autorise(J.colonnes[col], carte)) continue;
    const r = caseArrivee(J, col); if(r != null) t.push({ ligne: col, rang: r });
  }
  return t;
}

/* Fait avancer les personnages vers l'avant de chaque colonne. */
function avancer(e){
  for(const cote of ["j", "ia"]){
    const J = e.joueurs[cote];
    for(let col = 0; col < COLONNES; col++){
      const persos = J.terrain.filter(x => x.ligne === col).sort((a, b) => a.rang - b.rang);
      const libres = [0, 1, 2].filter(r => !J.soutiens.some(s => s.ligne === col && s.rang === r));
      persos.forEach((p, i) => {
        if(libres[i] != null && libres[i] < p.rang){
          if(libres[i] === 0) noter(e, `${p.nom} avance au front.`, { cote, type: "avance", uid: p.uid });
          p.rang = libres[i];
        }
      });
    }
  }
}

/* ---------- statistiques en jeu (auras comprises) ---------- */
function controle(J, filtre){ return J.terrain.filter(filtre).length + (J.lieu && filtre(J.lieu) ? 1 : 0); }
function bonusMagies(e, cote, c, cle){
  if(c.rang !== 0) return 0;
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  let n = 0;
  for(const m of magiesDe(J, c.ligne)){
    const ef = EFFETS_MAGIE[m.id]?.allie;
    if(ef?.[cle]) n += ef[cle] + (cle === "atk" && m.id === "magie-feu" ? J.terrain.filter(x => est(x, "merydvia-zogratis")).length : 0)
      + (cle === "def" && m.id === "magie-terre" && c.magie === "Terre" ? 1 : 0);
  }
  for(const m of magiesDe(A, c.ligne)){ const ef = EFFETS_MAGIE[m.id]?.adverse; if(ef?.[cle]) n += ef[cle]; }
  return n;
}

function bonusKit(J, c, cle){
  let n = 0;
  for(const x of J.terrain){
    if(x === c || x.glitch) continue;
    const k = kit(x);
    if(k.aura && (!k.aura.faction || k.aura.faction === c.faction)) n += k.aura[cle] || 0;
    if(k.soutien && c.rang === 0 && x.ligne === c.ligne && x.rang > 0) n += k.soutien[cle] || 0;
  }
  return n;
}
/* Effet ponctuel (entrée en jeu, dernier souffle, début de tour) d'une carte. */
function effetKit(e, cote, c, ef, quoi){
  if(!ef) return;
  const ad = autre(cote), J = e.joueurs[cote], A = e.joueurs[ad], faits = [];
  /* bannir : la carte d'en face disparaît pour de bon (ni cimetière, ni retour possible) ; Xelor éveillé y échappe */
  if(ef.bannir){
    const f = avant(A, c.ligne);
    if(f && !f.glitch && !(est(f, "xelor-mordriss") && f.eveille)){
      A.terrain = A.terrain.filter(x => x !== f);
      noter(e, `${c.nom} bannit ${f.nom} définitivement.`, { cote, type: "mort", uid: f.uid });
      faits.push(`${f.nom} est banni`);
      avancer(e);
    }
  }
  const geler = (x) => { if(x && !(est(x, "xelor-mordriss") && x.eveille)){ x.gel = 1; return true; } return false; };
  if(ef.geler){ const f = avant(A, c.ligne); if(geler(f)) faits.push(`${f.nom} est gelé`); }
  if(ef.gelerTous && A.terrain.length){ A.terrain.forEach(geler); faits.push("toutes les cartes adverses sont gelées"); }
  if(ef.empoisonnerTous && A.terrain.length){ for(const x of A.terrain) if(!x.glitch) x.poison = cote; faits.push("toutes les cartes adverses sont empoisonnées"); }
  if(ef.degatsFront){ const f = avant(A, c.ligne); if(f){ infliger(e, ad, f, ef.degatsFront, { source: c, coteSource: cote }); faits.push(`${ef.degatsFront} dégâts à ${f.nom}`); } }
  if(ef.degatsTous && A.terrain.length){ for(const x of [...A.terrain]) infliger(e, ad, x, ef.degatsTous, { source: c, coteSource: cote }); faits.push(`${ef.degatsTous} dégât${ef.degatsTous > 1 ? "s" : ""} à chaque carte adverse`); }
  if(ef.heros){ blesserHeros(e, ad, ef.heros); faits.push(`${ef.heros} dégâts à ${A.nom}`); }
  if(ef.soinAllies){ for(const x of J.terrain) x.blessures = Math.max(0, x.blessures - ef.soinAllies); faits.push(`vos cartes récupèrent ${ef.soinAllies} 🛡`); }
  if(ef.soinHeros && J.pv < LIMITES.pv){ soigner(J, ef.soinHeros); faits.push(`${J.nom} récupère ${ef.soinHeros} PV`); }
  if(ef.pioche){ for(let i = 0; i < ef.pioche; i++) piocher(e, cote); faits.push(`${ef.pioche} carte${ef.pioche > 1 ? "s" : ""} piochée${ef.pioche > 1 ? "s" : ""}`); }
  if(faits.length) noter(e, `${quoi} de ${c.nom} : ${faits.join(", ")}.`, { cote, type: "effet", uid: c.uid });
}

export function attaqueDe(e, cote, c){
  const J = e.joueurs[cote];
  let a = c.atk + c.temp.reduce((s, t) => s + (t.atk || 0), 0) + bonusMagies(e, cote, c, "atk") + banniere(J, c);
  if(est(c, "mal-zahareth") && J.terrain.some(x => est(x, "voxaris-zogratis"))) a += 3;
  if(est(c, "shigi-akawa") && J.terrain.some(x => est(x, "shinta-akawa"))) a += 2;
  if(est(c, "fidele-sombre-3") && controle(J, x => x !== c && x.faction === "spade")) a += 1;
  if(commence(c, "fidele-sombre")) a += J.terrain.filter(x => x !== c && est(x, "fidele-sombre-2")).length;
  if(est(c, "chevalier-mage-novice-3") && controle(J, x => x.faction === "clover" && ORDRE[x.rarete] >= 3)) a += 1;
  if(est(c, "chevalier-mage-2")) a += J.terrain.filter(x => commence(x, "chevalier-mage-novice")).length;
  if(est(J.lieu, "royaume-de-spade") && c.faction === "spade") a += 1;
  if(c.faction === "spade") a += 2 * J.terrain.filter(x => x !== c && est(x, "voxaris-zogratis")).length;
  if(c.faction === "clover") a += J.terrain.filter(x => est(x, "charles-kira-clover")).length;
  a += bonusKit(J, c, "atk") + bonusLien(J, c).atk;
  /* Froid : les cartes adverses de la même colonne refroidissent celle-ci */
  for(const x of e.joueurs[autre(cote)].terrain) if(x.ligne === c.ligne && !x.glitch) a -= kit(x).froid || 0;
  return Math.max(0, a);
}

export function defenseMaxDe(e, cote, c){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  let d = c.def + c.temp.reduce((s, t) => s + (t.def || 0), 0) + bonusMagies(e, cote, c, "def") + banniere(J, c);
  if(c.faction === "clover") d -= A.terrain.filter(x => est(x, "voxaris-zogratis")).length;
  if(c.faction === "clover") d += 2 * J.terrain.filter(x => est(x, "charles-kira-clover")).length;
  if(est(c, "shinta-akawa") && J.terrain.some(x => est(x, "shigi-akawa"))) d += 2;
  if(est(c, "habitant-de-clover")) d += J.terrain.filter(x => x !== c && est(x, "habitant-de-clover")).length;
  if(commence(c, "chevalier-mage-novice")) d += J.terrain.filter(x => est(x, "chevalier-mage-2")).length;
  if(est(J.lieu, "royaume-de-clover") && c.faction === "clover") d += 1;
  d += bonusKit(J, c, "def") + bonusLien(J, c).def;
  return d;
}
export const defenseDe = (e, cote, c) => defenseMaxDe(e, cote, c) - c.blessures;

export function coutDe(e, cote, carte){
  const J = e.joueurs[cote];
  let k = carte.cout;
  if(carte.type === "magie" && J.terrain.some(x => est(x, "rowan-vengeance"))) k = 0;
  if(carte.id === "habitant-de-clover" && est(J.lieu, "royaume-de-clover")) k -= 1;
  return Math.max(0, k);
}

/* ---------- création ---------- */
export function creerDuel({ deckJ, deckIA, nomJ, nomIA, niveau, entrainement = false, alea = Math.random, colonnesJ, colonnesIA }){
  const joueur = (nom, deck, colonnes) => ({ nom, colonnes: colonnesValides(colonnes), pv: LIMITES.pv, manaMax: 0, mana: 0, pioche: melanger(deck.map(fiche), alea),
    main: [], terrain: [], soutiens: [], lieu: null, cimetiere: [], fatigue: 0, xonnoth: false, roulements: 0,
    /* la carte d'origine de chaque id du deck (avec sa finition), pour la remettre en jeu au roulement */
    origine: Object.fromEntries(deck.map(c => { const x = fiche(c); return [x.id, x]; })) });
  const e = { version: VERSION_DUEL, tour: 1, actif: "j", fini: false, gagnant: null, niveau, entrainement, uid: 1, journal: [],
    joueurs: { j: joueur(nomJ, deckJ, colonnesJ), ia: joueur(nomIA, deckIA, colonnesIA) }, debut: Date.now() };
  for(let i = 0; i < 3; i++) piocher(e, "j", true);
  for(let i = 0; i < 4; i++) piocher(e, "ia", true);
  noter(e, "Le duel commence !");
  debutTour(e, "j");
  return e;
}

/* Roulement : la pioche est vide, le cimetière est remélangé pour former une nouvelle pioche.
   Chaque roulement coûte un peu plus de PV (1, puis 2, puis 3…) pour que la partie finisse quand même. */
const ROULEMENT_EXCLUS = ["secret", "hacker", "dev"];
function roulement(e, cote){
  const J = e.joueurs[cote];
  const carte = (id) => J.origine?.[id] || e.catalogue?.[id];
  const ids = J.cimetiere.filter(id => { const c = carte(id); return c && !ROULEMENT_EXCLUS.includes(c.rarete); });
  if(!ids.length) return false;
  const reste = [...J.cimetiere];
  for(const id of ids) reste.splice(reste.indexOf(id), 1);
  J.cimetiere = reste;
  J.pioche = melanger(ids.map(id => ({ ...carte(id) })));
  J.roulements = (J.roulements || 0) + 1;
  J.pv -= J.roulements;
  noter(e, `Roulement : le cimetière de ${J.nom} redevient sa pioche (${ids.length} carte${ids.length > 1 ? "s" : ""}), ${J.roulements} dégât${J.roulements > 1 ? "s" : ""}.`, { cote, type: "roulement", n: ids.length, degats: J.roulements });
  return true;
}
function piocher(e, cote, silencieux = false){
  const J = e.joueurs[cote];
  if(!J.pioche.length) roulement(e, cote);
  const c = J.pioche.shift();
  if(!c){
    J.fatigue++;
    J.pv -= J.fatigue;
    noter(e, `${J.nom} n'a plus de cartes : fatigue, ${J.fatigue} dégât${J.fatigue > 1 ? "s" : ""}.`, { cote, type: "fatigue" });
    return null;
  }
  if(J.main.length >= LIMITES.main){
    J.cimetiere.push(c.id);
    noter(e, `${J.nom} a la main pleine : ${c.nom} est perdue.`, { cote });
    return null;
  }
  J.main.push({ ...c, uid: e.uid++ });
  if(!silencieux) noter(e, `Tu pioches ${c.nom}.`, { cote, type: "pioche", prive: cote });
  return c;
}

/* ---------- dégâts et morts ---------- */
function infliger(e, cote, c, montant, { source = null, coteSource = null, combat = false } = {}){
  if(montant <= 0 || !c || c.glitch) return 0;
  const J = e.joueurs[cote];
  let m = montant;
  if(combat && est(c, "escargot")) m -= 1;
  m -= J.terrain.filter(x => x !== c && est(x, "golem")).length;
  if(combat){
    if(est(c, "suo-agatsume") && !c.bouclier){ m -= 2; c.bouclier = true; }
    else if(c.faction === "clover" && !est(c, "suo-agatsume")){
      const suo = J.terrain.find(x => est(x, "suo-agatsume") && !x.protege);
      if(suo){ m -= 2; suo.protege = true; }
    }
  }
  m = Math.max(0, m);
  if(!m) return 0;
  c.blessures += m;
  if(c.eveille && est(c, "xelor-mordriss")){
    const reste = defenseMaxDe(e, cote, c) - c.blessures;
    if(reste <= 8 && reste > 0) narguer(e, cote, "peur", { pv: reste });
    else if(Math.random() < .5) narguer(e, cote, "touche");
  }
  if(est(c, HANMA) && Math.random() < .4) hanmaDit(e, cote, "touche");
  if(combat && kit(c).epines && source && !source.glitch){
    source.blessures += kit(c).epines;
    noter(e, `Épines : ${source.nom} se blesse sur ${c.nom} (${kit(c).epines}).`, { cote, type: "effet", uid: source.uid });
  }
  if(source) c.dernierCoup = { uid: source.uid, cote: coteSource };
  if(combat && est(source, "serpent")) c.poison = coteSource;
  return m;
}

function blesserHeros(e, cote, n){ if(n > 0) e.joueurs[cote].pv -= n; }

function trouver(e, uid){
  for(const cote of ["j", "ia"]){
    const c = e.joueurs[cote].terrain.find(x => x.uid === uid);
    if(c) return { c, cote };
  }
  return null;
}

function retirerDuTerrain(e, cote, c, cause){
  const J = e.joueurs[cote];
  J.terrain = J.terrain.filter(x => x !== c);
  if(!estSecret(c)) J.cimetiere.push(c.id);
  noter(e, `${c.nom} est détruit${cause ? " " + cause : ""}.`, { cote, type: "mort", uid: c.uid });
  for(const k of ["j", "ia"]) for(const x of e.joueurs[k].terrain){
    if(est(x, "xonnoth")){ x.atk += 1; x.def += 1; }
    if(est(x, "xonnoth-en-crise") && x !== c) x.atk += 2;
  }
  const tueur = c.dernierCoup && trouver(e, c.dernierCoup.uid);
  if(est(c, "mal-zahareth") && tueur){
    infliger(e, tueur.cote, tueur.c, 3);
    noter(e, `Dernier souffle de Mal'Zahareth : 3 dégâts à ${tueur.c.nom}.`, { cote, type: "effet" });
  }
  effetKit(e, cote, c, kit(c).dernierSouffle, "Dernier souffle");
  if(c.lune){
    const h = hanmaDe(J);
    if(h){ h.atk += 2; noter(e, `${h.nom} reprend son sang : la Lune ${c.nom} l'a déçu (+2 ⚔).`, { cote, type: "hanma-sang", uid: h.uid, deception: true }); hanmaDit(e, cote, "deception"); }
  }
  if(est(c, HANMA)) hanmaDit(e, cote, "mort");
  /* Xelor abattu : en phase 1 c'est voulu (fausse victoire, puis phase 2) ; en phase 2 le programme plante et emporte la partie */
  if(est(c, "xelor-mordriss") && c.eveille){
    if((e.xelorPhase?.[cote] || 1) === 1) parler(e, cote, "Ah. Tu m'as eu. Bravo. Vraiment.");
    else{
      parler(e, cote, e.xelorPhase?.[cote] === 3 ? "Impossible… J'étais… sérieux… F̷A̴T̵A̶L̷ ̸E̵R̷R̴O̸R̵" : "F̷A̴T̵A̶L̷ ̸E̵R̷R̴O̸R̵ … Ce… n'était pas… dans le code…");
      noter(e, "Xelor Mordriss plante. Il emporte toute la partie avec lui.", { cote, type: "xelor-purge", uid: c.uid });
    }
    J.pv = 0;
  }
  if(est(c, "champignon") && tueur){
    tueur.c.atk = Math.max(0, tueur.c.atk - 1);
    noter(e, `Spores : ${tueur.c.nom} perd 1 d'attaque.`, { cote, type: "effet" });
  }
}

export function resoudreMorts(e){
  for(let garde = 0; garde < 30; garde++){
    let mort = null;
    for(const cote of ["j", "ia"]){
      const c = e.joueurs[cote].terrain.find(x => !x.glitch && defenseDe(e, cote, x) <= 0);
      if(c){ mort = { c, cote }; break; }
    }
    if(!mort) break;
    if(est(mort.c, HANMA) && !mort.c.coeurs){
      const max = defenseMaxDe(e, mort.cote, mort.c);
      mort.c.coeurs = true; mort.c.poison = null;
      mort.c.blessures = max - Math.max(1, Math.ceil(max / 2));
      noter(e, `Sept cœurs, cinq cerveaux : ${mort.c.nom} se reconstitue avec la moitié de sa défense.`, { cote: mort.cote, type: "hanma-coeurs", uid: mort.c.uid });
      hanmaDit(e, mort.cote, "coeurs");
      continue;
    }
    retirerDuTerrain(e, mort.cote, mort.c);
  }
  avancer(e);
  rafraichirLiens(e);
  verifierFin(e);
}

function verifierFin(e){
  if(e.fini) return;
  for(const k of ["j", "ia"]) if(e.joueurs[k].pv <= 0 && e.xelorPhase?.[k] === 1 && e.joueurs[autre(k)].pv > 0) phase2Xelor(e, k);
  for(const k of ["j", "ia"]) if(e.joueurs[autre(k)].pv <= 0 && e.xelorPhase?.[k] === 2 && e.joueurs[k].pv > 0) phase3Xelor(e, k);
  const j = e.joueurs.j.pv <= 0, ia = e.joueurs.ia.pv <= 0;
  if(j || ia){
    e.fini = true;
    e.gagnant = j && ia ? null : j ? "ia" : "j";
    if(e.gagnant && e.xelorPhase?.[autre(e.gagnant)] >= 2){ e.xelorVaincu = e.gagnant; e.autopilote[autre(e.gagnant)] = false; }
    noter(e, e.gagnant ? `${e.joueurs[e.gagnant].nom} remporte le duel !` : "Égalité.", { type: "fin" });
  }else if(e.tour > LIMITES.tourMax){
    e.fini = true; e.gagnant = null;
    noter(e, "Le duel s'éternise : égalité.", { type: "fin" });
  }
}

/* ---------- jouer une carte ---------- */
export const posesPour = (e, cote, carte) => (carte.type || "personnage") === "personnage" ? posesPersonnage(e.joueurs[cote], carte) : casesSoutien(e.joueurs[cote], carte);

export function jouable(e, cote, carte){
  if(e.fini || e.actif !== cote) return false;
  if(estSecret(carte) && e.joueurs[cote].secretJoue) return false;
  /* Xelor ne joue jamais de carte Secret */
  if(estSecret(carte) && (e.pilotage || e.autopilote?.[cote])) return false;
  if(coutDe(e, cote, carte) > e.joueurs[cote].mana) return false;
  return posesPour(e, cote, carte).length > 0;
}

export function ciblesSacrifice(e, cote, c){
  if(e.fini || e.actif !== cote || !est(c, "servant-sombre")) return [];
  return e.joueurs[cote].terrain.filter(x => x !== c && x.faction === "spade").map(x => x.uid);
}

const plusFaibleAvant = (e, cote) => {
  const t = e.joueurs[cote].terrain.filter(x => x.rang === 0);
  return t.length ? t.reduce((m, x) => defenseDe(e, cote, x) < defenseDe(e, cote, m) ? x : m, t[0]) : null;
};

function poserPersonnage(e, cote, carte, ligne, rang){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const liensAvant = new Set(liensActifs(J).map(x => x.lien.id));
  poserPersonnageSansLien(e, cote, carte, ligne, rang);
  rafraichirLiens(e);
  /* liens qui viennent de s'activer avec cette carte */
  for(const { lien, cartes } of liensActifs(J)) if(!liensAvant.has(lien.id))
    noter(e, `Lien activé : ${lien.nom}. ${lien.texte}`, { cote, type: "lien", lien: lien.id, couleur: lien.couleur, uids: cartes.map(x => x.uid) });
}
function poserPersonnageSansLien(e, cote, carte, ligne, rang){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const c = { ...carte, atk: carte.attaque, def: carte.defense, blessures: 0, temp: [], attaques: est(carte, "lancelot") || kit(carte).charge ? 1 : 0, poison: null, ligne, rang };
  J.terrain.push(c);
  noter(e, `${J.nom} pose ${c.nom}${rang === 0 ? " au front" : " en renfort"}.`, { cote, type: "pose", uid: c.uid });
  if(e.autopilote?.[autre(cote)] && !e.pilotage && xelorEveille(A) && Math.random() < .6) narguer(e, autre(cote), "pose", { carte: c.nom });
  if(estSecret(c)) eveilSecret(e, cote, c);
  if(hanmaDe(A) && !est(c, "xelor-mordriss")) hanmaDit(e, autre(cote), "pose", { carte: c.nom }, .35);
  if(est(c, HANMA)) entreeHanma(e, cote, c);
  if(est(A.lieu, "royaume-de-spade")){ c.blessures += 1; noter(e, `Terre maudite : ${c.nom} perd 1 de défense.`, { cote, type: "effet" }); }

  if(est(c, "xelor-mordriss")){
    /* Xelor a bien été posé sur le plateau : c'est ce qui met le titre de Champion en jeu */
    e.xelorPose = { ...(e.xelorPose || {}), [cote]: true };
    c.glitch = 2;
    c.attaques = 0;
    noter(e, "▓▒░ S̷I̴G̵N̶A̷L̸ ̵C̷O̴R̸R̵O̶M̸P̷U̴ ░▒▓", { cote, type: "xelor-glitch", uid: c.uid });
    noter(e, `Une carte inconnue envahit le plateau de ${J.nom}… elle ne répond plus pendant 2 tours.`, { cote, type: "effet", uid: c.uid });
    if(hanmaDe(A)){ parler(e, cote, "Hanma Hord… Tu n'étais pas censé exister dans cette version."); hanmaDit(e, autre(cote), "xelor"); }
  }
  if(est(c, "voxaris-zogratis")){
    const f = avant(A, c.ligne);
    if(f && !f.glitch && !(est(f, "xelor-mordriss") && f.eveille)){ f.blessures += 999; noter(e, `Voxaris anéantit ${f.nom} d'un regard.`, { cote, type: "effet", uid: f.uid }); }
    noter(e, "Couronne des Zogratis : vos cartes Spade gagnent +2 d'attaque.", { cote, type: "effet" });
  }
  if(est(c, "merydvia-zogratis")){
    for(const x of [...A.terrain]) infliger(e, autre(cote), x, 2, { source: c, coteSource: cote });
    blesserHeros(e, autre(cote), 2);
    noter(e, "Brasier secret : 2 dégâts à chaque carte adverse et à son joueur.", { cote, type: "effet" });
  }
  if(est(c, "xonnoth") && !J.xonnoth){
    const i = J.cimetiere.map((id, k) => [id, k]).reverse().find(([id]) => e.catalogue?.[id]?.faction === "spade" && e.catalogue[id].type === "personnage");
    if(i && J.main.length < LIMITES.main){
      J.cimetiere.splice(i[1], 1);
      J.main.push({ ...e.catalogue[i[0]], uid: e.uid++ });
      J.xonnoth = true;
      noter(e, `Dernière pelletée : ${e.catalogue[i[0]].nom} revient en main.`, { cote, type: "effet" });
    }
  }
  if(est(c, "asdrael")) noter(e, `Asdrael espionne : ${A.main.map(x => x.nom).join(", ") || "main vide"}.`, { cote, type: "effet", prive: cote });
  if(est(c, "charles-kira-clover")){
    for(const x of J.terrain){ x.blessures = 0; x.poison = null; }
    noter(e, "Décret royal : vos cartes retrouvent toute leur défense.", { cote, type: "effet" });
  }
  effetKit(e, cote, c, kit(c).entree, "Entrée en jeu");
  if(est(c, "rowan-vengeance")){ piocher(e, cote); piocher(e, cote); noter(e, "Conseil de guerre : 2 cartes piochées.", { cote, type: "effet" }); }
  if(est(c, "fidele-sombre-2")){
    const servant = J.terrain.find(x => est(x, "servant-sombre"));
    if(servant){
      retirerDuTerrain(e, cote, servant, "en sacrifice");
      c.def += 2;
      noter(e, "Ferveur ardente : le Servant se sacrifie, +2 de défense.", { cote, type: "effet" });
    }
  }
}

/* ---------- cartes Secret ---------- */
const intouchable = (f) => f.glitch || (est(f, "xelor-mordriss") && f.eveille);
function eveilSecret(e, cote, c){
  const J = e.joueurs[cote], ad = autre(cote), A = e.joueurs[ad];
  J.secretJoue = c.id;
  /* l'écran d'entrée en scène, côté navigateur */
  noter(e, `${c.nom} — ${c.titre} : une carte Secret entre en jeu !`, { cote, type: "eveil-secret", uid: c.uid, id: c.id, nom: c.nom, titre: c.titre,
    capacite: c.capacite?.nom || "", citation: c.citation || "" });
  if(est(c, "pandemonium")){
    for(const x of J.terrain.filter(x => x !== c && !intouchable(x))) retirerDuTerrain(e, cote, x, "dévoré par le Pandémonium");
    for(const x of [...A.terrain]){ infliger(e, ad, x, 3, { source: c, coteSource: cote }); if(!x.glitch) x.poison = cote; }
    noter(e, "Sept voix, une faim : vos cartes sont dévorées, chaque carte adverse subit 3 dégâts et le poison.", { cote, type: "effet", uid: c.uid });
  }
  if(est(c, "voxaris-forme-finale")){
    const perte = Math.ceil(Math.max(0, J.pv) / 2);
    J.pv -= perte;
    const f = avant(A, c.ligne);
    if(f && !intouchable(f)){ f.blessures += 999; noter(e, `Éclipse finale : ${f.nom} est anéanti.`, { cote, type: "effet", uid: f.uid }); }
    for(const x of [...A.terrain]) if(x !== f) infliger(e, ad, x, 3, { source: c, coteSource: cote });
    c.sursis = 3;
    noter(e, `Le prix de la forme finale : ${J.nom} perd ${perte} PV. Elle ne tiendra que 3 tours.`, { cote, type: "effet", uid: c.uid });
  }
  if(est(c, "charles-roi-dechu")){
    const jetees = J.main.splice(0);
    for(const x of jetees) if(!estSecret(x)) J.cimetiere.push(x.id);
    if(jetees.length) blesserHeros(e, ad, 2 * jetees.length);
    noter(e, `La couronne jetée : ${jetees.length} carte${jetees.length > 1 ? "s" : ""} défaussée${jetees.length > 1 ? "s" : ""}, ${2 * jetees.length} dégâts à ${A.nom}.`, { cote, type: "effet", uid: c.uid });
  }
  if(est(c, "xonnoth-en-crise")){
    for(const k of [cote, ad]) for(const x of [...e.joueurs[k].terrain]) if(x !== c) infliger(e, k, x, 4, { source: c, coteSource: cote });
    noter(e, "La ville rayée : 4 dégâts à toutes les autres cartes du plateau.", { cote, type: "effet", uid: c.uid });
  }
}
/* le prix à payer au début de chacun de vos tours */
function prixSecrets(e, cote){
  const J = e.joueurs[cote];
  for(const c of [...J.terrain]){
    if(!estSecret(c) || c.glitch) continue;
    if(est(c, "pandemonium")){ blesserHeros(e, cote, 2); noter(e, `La Dette : ${J.nom} perd 2 PV.`, { cote, type: "effet", uid: c.uid }); }
    if(est(c, "xonnoth-en-crise")){ blesserHeros(e, cote, 2); noter(e, `Xonnoth ne distingue plus personne : ${J.nom} subit 2 dégâts.`, { cote, type: "effet", uid: c.uid }); }
    if(est(c, "voxaris-forme-finale") && c.sursis != null && --c.sursis <= 0){
      J.terrain = J.terrain.filter(x => x !== c);
      noter(e, "La forme finale se consume : Voxaris Zogratis disparaît.", { cote, type: "mort", uid: c.uid });
      avancer(e);
    }
    if(est(c, "charles-roi-dechu")){
      const autres = J.terrain.filter(x => x !== c && !intouchable(x));
      if(autres.length){
        const f = autres.reduce((m, x) => defenseDe(e, cote, x) < defenseDe(e, cote, m) ? x : m, autres[0]);
        retirerDuTerrain(e, cote, f, "par la cruauté du Roi Déchu");
        c.atk += 2; c.def += 2;
        noter(e, `Cruauté : Charles brise ${f.nom} et gagne +2 d'attaque et +2 de défense.`, { cote, type: "effet", uid: c.uid });
      }else{ blesserHeros(e, cote, 2); noter(e, `Plus personne à briser : ${J.nom} subit 2 dégâts.`, { cote, type: "effet", uid: c.uid }); }
    }
  }
}

function poserSoutien(e, cote, carte, ligne, rang){
  const J = e.joueurs[cote];
  if(carte.type === "lieu"){
    if(J.lieu){
      J.soutiens = J.soutiens.filter(s => s !== J.lieu);
      J.cimetiere.push(J.lieu.id);
      noter(e, `${J.lieu.nom} s'efface.`, { cote, type: "effet" });
    }
    const s = { ...carte, ligne, rang };
    J.soutiens.push(s);
    J.lieu = s;
    noter(e, `${J.nom} installe le lieu ${carte.nom}.`, { cote, type: "lieu", ligne, rang });
    return;
  }
  const s = { ...carte, ligne, rang, cache: carte.id === "magie-piege", tours: DUREE_MAGIE };
  J.soutiens.push(s);
  if(s.cache) noter(e, `${J.nom} pose une carte face cachée…`, { cote, type: "secret", ligne, rang });
  else noter(e, `${J.nom} pose ${carte.nom} derrière sa colonne ${ligne + 1}.`, { cote, type: "magie", element: carte.element, ligne, rang });
}

export function jouerCarte(e, cote, index, ligne, rang = null){
  const J = e.joueurs[cote];
  const carte = J.main[index];
  if(!carte) return { erreur: "Carte introuvable." };
  if(!jouable(e, cote, carte)) return { erreur: "Tu ne peux pas jouer cette carte maintenant." };
  const perso = (carte.type || "personnage") === "personnage";
  const pose = posesPour(e, cote, carte).find(p => p.ligne === ligne && (perso || p.rang === rang));
  if(!pose) return { erreur: "Choisis une case libre." };
  J.mana -= coutDe(e, cote, carte);
  J.main.splice(index, 1);
  if(perso) poserPersonnage(e, cote, carte, pose.ligne, pose.rang);
  else poserSoutien(e, cote, carte, pose.ligne, pose.rang);
  resoudreMorts(e);
  return { ok: true };
}

/* ---------- frappes ---------- */
function frapper(e, cote, c){
  const J = e.joueurs[cote], ad = autre(cote), A = e.joueurs[ad];
  /* piège caché derrière la colonne d'en face */
  const piege = A.soutiens.find(s => s.id === "magie-piege" && s.ligne === c.ligne);
  if(piege){
    A.soutiens = A.soutiens.filter(s => s !== piege); A.cimetiere.push(piege.id);
    c.blessures += 3;
    noter(e, `Piège ! ${c.nom} perd 3 de défense et s'arrête net.`, { cote: ad, type: "piege", uid: c.uid });
    resoudreMorts(e);
    return false;
  }
  if(est(c, HANMA) && fouetsHanma(e, cote, c)) return true;
  if(est(c, "mal-zahareth")){
    const cibles = A.terrain.filter(x => x.rang === 0);
    if(cibles.length){
      const force = attaqueDe(e, cote, c);
      for(const t of cibles) infliger(e, ad, t, force, { source: c, coteSource: cote, combat: true });
      noter(e, `${c.nom} dévore tout le front adverse : ${force} dégâts à chaque carte.`, { cote, type: "combat", uid: c.uid, cible: cibles[0].uid, n: force });
      resoudreMorts(e);
      return true;
    }
  }
  let t = est(c, "sanglier-corrompu") ? plusFaibleAvant(e, ad) : enFace(e, cote, c);
  if(t && est(t, "shigi-akawa")){
    const shinta = A.terrain.find(x => est(x, "shinta-akawa"));
    if(shinta){ t = shinta; noter(e, "Shinta s'interpose pour protéger son frère !", { cote: ad, type: "effet" }); }
  }
  let force = attaqueDe(e, cote, c);
  if(!t){
    blesserHeros(e, ad, force);
    noter(e, `${c.nom} frappe ${A.nom} : ${force} dégât${force > 1 ? "s" : ""}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n: force });
    if(kit(c).volVie && force > 0){ soigner(J, force); noter(e, `Vol de vie : ${J.nom} récupère ${force} PV.`, { cote, type: "effet", uid: c.uid }); }
    verifierFin(e);
    return true;
  }
  if(est(c, "lancelot") && attaqueDe(e, ad, t) > attaqueDe(e, cote, c)) force += 2;
  if(est(c, "sanglier-corrompu") && t.blessures > 0) force += 1;
  if(est(c, "requin-des-mers") && t.blessures > 0) force += 2;
  if(est(c, "shigi-akawa") && t.faction === "spade") force += 1;
  if(kit(t).esquive && !t.glitch && Math.random() < kit(t).esquive){
    noter(e, `${t.nom} esquive le coup de ${c.nom} !`, { cote: ad, type: "effet", uid: t.uid });
    return true;
  }
  const fait = infliger(e, ad, t, force, { source: c, coteSource: cote, combat: true });
  noter(e, `${c.nom} frappe ${t.nom} : ${fait} dégât${fait > 1 ? "s" : ""}.`, { cote, type: "combat", uid: c.uid, cible: t.uid, n: fait });
  const tue = defenseDe(e, ad, t) <= 0;
  if(e.autopilote?.[cote] && xelorEveille(J)){ if(tue) narguer(e, cote, "tue", { carte: t.nom.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, "_") }); else if(est(c, "xelor-mordriss") && Math.random() < .5) narguer(e, cote, "frappe"); }
  if(kit(c).volVie && fait > 0 && J.pv < LIMITES.pv){ soigner(J, fait); noter(e, `Vol de vie : ${J.nom} récupère ${fait} PV.`, { cote, type: "effet", uid: c.uid }); }
  const reste = -defenseDe(e, ad, t);
  if(kit(c).percee && reste > 0){ blesserHeros(e, ad, reste); noter(e, `Percée : ${reste} dégât${reste > 1 ? "s" : ""} passent jusqu'à ${A.nom}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n: reste }); }
  if(tue && est(c, "requin-des-mers") && J.terrain.includes(c) && !e.fini){
    const n = attaqueDe(e, cote, c);
    blesserHeros(e, ad, n);
    noter(e, `Frénésie : le Requin fonce sur ${A.nom} : ${n} dégâts.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n });
    verifierFin(e);
  }
  return true;
}

/* Attaque fusion : l'avant et son partenaire de lien placé derrière lui frappent ensemble. Imparable (ni piège, ni esquive). */
function executerFusion(e, cote, c, { lien, partenaire }){
  const J = e.joueurs[cote], ad = autre(cote), A = e.joueurs[ad];
  J.fusions = { ...(J.fusions || {}), [lien.id]: e.tour };
  const force = attaqueDe(e, cote, c) + attaqueDe(e, cote, partenaire);
  noter(e, `Attaque fusion — ${lien.fusion.nom} ! ${c.nom} et ${partenaire.nom} unissent leurs forces.`,
    { cote, type: "fusion", uid: c.uid, partenaire: partenaire.uid, fusion: lien.id, nom: lien.fusion.nom, couleur: lien.couleur, ids: [c.id, partenaire.id], n: force,
      effet: lien.fusion.effet, repliques: [c, partenaire].map(x => ({ nom: x.nom, t: lien.fusion.repliques?.[famille(x.id)] || "" })),
      /* lien à trois : le troisième membre présent prend aussi la parole */
      troisieme: lien.membres.length > 2 ? (() => { const f3 = lien.membres.find(m => m !== famille(c.id) && m !== famille(partenaire.id)); const x = J.terrain.find(y => famille(y.id) === f3); return x ? { id: x.id, nom: x.nom, t: lien.fusion.repliques?.[f3] || "" } : null; })() : null });
  const toucher = (t, n, percee = false) => {
    if(!t){
      blesserHeros(e, ad, n);
      noter(e, `${lien.fusion.nom} frappe ${A.nom} : ${n} dégât${n > 1 ? "s" : ""}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n });
      return;
    }
    const fait = infliger(e, ad, t, n, { source: c, coteSource: cote, combat: true });
    noter(e, `${lien.fusion.nom} frappe ${t.nom} : ${fait} dégât${fait > 1 ? "s" : ""}.`, { cote, type: "combat", uid: c.uid, cible: t.uid, n: fait });
    const reste = -defenseDe(e, ad, t);
    if(percee && reste > 0){ blesserHeros(e, ad, reste); noter(e, `Percée : ${reste} dégât${reste > 1 ? "s" : ""} passent jusqu'à ${A.nom}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n: reste }); }
  };
  const t = enFace(e, cote, c);
  switch(lien.id){
    case "akawa":
      toucher(t, force);
      for(const x of [c, partenaire]){ x.atk += 1; x.def += 1; }
      noter(e, "Les frères Akawa gagnent chacun +1 ⚔ et +1 🛡.", { cote, type: "effet" });
      break;
    case "zogratis":
      toucher(t, force);
      for(const x of [...A.terrain]) if(x !== t) infliger(e, ad, x, 3, { source: c, coteSource: cote });
      blesserHeros(e, ad, 3);
      noter(e, `Le brasier impérial embrase tout : 3 dégâts à chaque autre carte et à ${A.nom}.`, { cote, type: "effet" });
      break;
    case "pacte": {
      const front = A.terrain.filter(x => x.rang === 0);
      if(!front.length) toucher(null, force);
      for(const x of front) toucher(x, force);
      break;
    }
    case "couronne":
      toucher(t, force, true);
      for(const x of J.terrain) if(x.faction === "clover"){ x.blessures = 0; x.poison = null; }
      noter(e, "Vos cartes Clover retrouvent toute leur défense.", { cote, type: "effet" });
      break;
    case "conseil":
      for(const x of [...A.terrain]) infliger(e, ad, x, 3, { source: c, coteSource: cote });
      piocher(e, cote); piocher(e, cote);
      noter(e, `La tempête du Conseil frappe chaque carte de ${A.nom} (3 dégâts) ; 2 cartes piochées.`, { cote, type: "effet" });
      break;
    case "cour": {
      toucher(t, force);
      if(t && A.terrain.includes(t) && defenseDe(e, ad, t) <= 4 && !(est(t, "xelor-mordriss") && t.eveille)){
        A.terrain = A.terrain.filter(x => x !== t);
        noter(e, `Xonnoth enterre ${t.nom} : banni définitivement.`, { cote: ad, type: "mort", uid: t.uid });
      }
      break;
    }
    case "ordre":
      toucher(t, force);
      for(const x of J.terrain) if(x.faction === "clover") x.atk += 1;
      noter(e, "Serment prêté : vos cartes Clover gagnent +1 ⚔ pour toute la partie.", { cote, type: "effet" });
      break;
    case "intendance":
      toucher(t, force);
      soigner(J, 5); piocher(e, cote);
      noter(e, `Le trésor du royaume : ${J.nom} récupère 5 PV et pioche 1 carte.`, { cote, type: "effet" });
      break;
    case "culte": {
      toucher(t, force);
      const n = J.terrain.filter(x => x.faction === "spade").length;
      if(n){ blesserHeros(e, ad, n); noter(e, `Le Credo résonne : ${A.nom} subit ${n} dégât${n > 1 ? "s" : ""}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n }); }
      break;
    }
    case "dette": {
      const moitie = Math.floor(force / 2);
      if(t) toucher(t, moitie); else toucher(null, moitie);
      toucher(null, force - moitie);
      break;
    }
    case "intermediaires": {
      const colonne = A.terrain.filter(x => x.ligne === c.ligne);
      if(!colonne.length) toucher(null, force);
      for(const x of colonne) toucher(x, force);
      break;
    }
    case "gouffres":
      toucher(t, force, true);
      for(const x of A.terrain) if(x !== t && !(est(x, "xelor-mordriss") && x.eveille)) x.gel = 1;
      noter(e, `Les gouffres s'ouvrent : toutes les autres cartes de ${A.nom} sont gelées.`, { cote, type: "effet" });
      break;
    case "miroirs":
      toucher(t, force);
      for(const x of [...A.terrain]) if(x !== t) infliger(e, ad, x, 2, { source: c, coteSource: cote });
      if(t && A.terrain.includes(t) && !(est(t, "xelor-mordriss") && t.eveille)) t.gel = 1;
      noter(e, `Les reflets du brasier frappent chaque autre carte de ${A.nom} (2 dégâts)${t && A.terrain.includes(t) ? `, ${t.nom} est gelé` : ""}.`, { cote, type: "effet" });
      break;
    case "superieurs":
      toucher(t, force);
      for(const x of A.terrain) if(!x.glitch) x.poison = cote;
      noter(e, `Les Sept Fléaux s'abattent : toutes les cartes de ${A.nom} sont empoisonnées.`, { cote, type: "effet" });
      break;
    case "renegats":
      toucher(t, force + (t?.faction === "clover" ? 2 : 0));
      break;
    default: toucher(t, force);
  }
  resoudreMorts(e);
}

/* Fin de tour : l'avant de chaque colonne frappe, de gauche à droite. */
export function phaseAttaque(e, cote){
  const J = e.joueurs[cote];
  rafraichirLiens(e);
  for(let col = 0; col < COLONNES && !e.fini; col++){
    const c = avant(J, col);
    if(!c || c.attaques <= 0 || c.glitch || kit(c).pacifiste) continue;
    const fu = fusionDe(J, c, e.tour);
    if(fu?.prete){ executerFusion(e, cote, c, fu); etape(e); c.attaques = 0; continue; }
    let coups = c.attaques;
    const sablier = magiesDe(J, col, "magie-temps")[0];
    if(sablier){
      coups += 1;
      J.soutiens = J.soutiens.filter(s => s !== sablier); J.cimetiere.push(sablier.id);
      noter(e, `Sablier inversé : ${c.nom} frappe deux fois !`, { cote, type: "effet", uid: c.uid });
    }
    for(let i = 0; i < coups && !e.fini && J.terrain.includes(c) && c.rang === 0; i++){
      const continuer = frapper(e, cote, c);
      etape(e);
      if(!continuer) break;
    }
    c.attaques = 0;
  }
}

/* ---------- Hanma Hord, la carte Dev : le Démon originel ----------
   Château de l'Infini à l'entrée, Fouets de chair, Sang démoniaque (les Lunes), régénération, Sept cœurs.
   Il craint le soleil (une Magie de Lumière adverse en jeu). Face à Xelor, il n'existe pas : Xelor l'efface. */
export const HANMA = "hanma-hord";
const RANGS_LUNE = ["Un", "Deux", "Trois", "Quatre", "Cinq", "Six"];
const hanmaDe = (J) => J.terrain.find(x => est(x, HANMA));
const soleilSur = (e, cote) => e.joueurs[autre(cote)].soutiens.some(s => s.id === "magie-lumiere");
const xelorPresent = (e, cote) => e.joueurs[cote].terrain.some(x => est(x, "xelor-mordriss")) || !!e.autopilote?.[cote];
const REPLIQUES_HANMA = {
  entree: [
    "Agenouillez-vous. Le Démon originel n'entre pas dans une partie : il la possède.",
    "Mille ans que je marche dans l'ombre. Votre petite table ne m'impressionne pas.",
    "Écoutez ce son de biwa. C'est la porte de mon château qui se referme sur vous.",
    "Je suis la perfection. Tout le reste n'est qu'une erreur à corriger."
  ],
  xelor: [
    "Un programme qui se prend pour un dieu ? Ton code ne s'applique pas au Roi des démons.",
    "Xelor… Tes petits jeux s'arrêtent ici. Désormais, c'est moi qui joue avec toi.",
    "Tu as écrit le jeu ? Moi, j'existais avant qu'il ait des règles."
  ],
  debut: [
    "Encore un tour. Je ne vieillis pas : je peux attendre éternellement.",
    "Vous tremblez. Bien. La peur est la seule chose honnête chez les humains.",
    "Je cherche le lys araignée bleu depuis des siècles. Vous ne valez même pas un pétale.",
    "Vous me trouvez pâle ? Répétez-le, et ce sera votre dernière phrase.",
    "Le soleil se lèvera peut-être un jour. Mais pas pour vous.",
    "Aucune erreur ne sera tolérée. Pas même la vôtre.",
    "Je ne suis pas un monstre. Je suis le sommet de toute chose vivante."
  ],
  frappe: [
    "Mes bras ne sont pas des bras. Ce sont des fouets, et ils ont faim.",
    "Un seul geste, et tout votre front se déchire.",
    "Vous appelez ça une défense ? J'appelle ça un repas.",
    "Sentez la chair se fendre. C'est ma façon de vous saluer."
  ],
  tue: [
    "Insignifiant. Une catastrophe ne demande jamais pardon.",
    "Une vie de moins. Le monde ne s'en apercevra pas.",
    "Disparais. Je n'ai pas de temps pour les faibles."
  ],
  touche: [
    "Vous m'avez blessé ? Regardez bien… c'est déjà refermé.",
    "J'ai sept cœurs. Vous venez d'en égratigner un.",
    "Ne confondez pas une égratignure et une victoire.",
    "Vous osez ? Vous regretterez ce geste pendant mille ans."
  ],
  pose: [
    "{carte} ? Un humain de plus pour nourrir mes Lunes.",
    "{carte}… Je pourrais en faire un démon. Ou un repas.",
    "Posez autant de cartes que vous voulez. Mon château a des couloirs infinis."
  ],
  sang: [
    "Bois mon sang, {carte}. Deviens plus que ce que tu étais.",
    "{carte}, je te fais Lune. Ne me déçois pas : je ne pardonne jamais.",
    "Mon sang coule en toi, {carte}. Désormais, tu m'appartiens."
  ],
  deception: [
    "Tu m'as déçu. Ta force me revient.",
    "Une Lune qui tombe n'était qu'un caillou. Je reprends mon sang.",
    "Je n'ai pas besoin d'excuses. J'ai besoin de résultats."
  ],
  coeurs: [
    "Vous croyiez m'avoir tué ? Cinq cerveaux, sept cœurs. Recommencez.",
    "La mort ? Je la fuis depuis mille ans. Ce n'est pas vous qui allez me l'apprendre.",
    "Ma chair se reforme. La vôtre, non."
  ],
  soleil: [
    "Cette lumière… Éteignez-la ! ÉTEIGNEZ-LA !",
    "Le soleil… Pourquoi faut-il toujours que ce soit le soleil…",
    "Vous jouez avec la lumière ? Vous jouez avec votre vie."
  ],
  mort: [
    "Non… Je suis… éternel… Je ne peux pas… disparaître…",
    "On ne tue pas le Démon originel… On le retarde, c'est tout…"
  ]
};
/* une réplique au hasard, jamais deux fois la même, 2 au plus par tour (sauf les grands moments) */
function hanmaDit(e, cote, cat, vars = {}, chance = 1){
  if(Math.random() > chance) return;
  const compte = e.hanmaTour?.tour === e.tour ? e.hanmaTour.n : 0;
  if(compte >= 2 && !["entree", "coeurs", "mort", "soleil"].includes(cat)) return;
  const deja = (e.hanmaDit ||= {});
  const liste = REPLIQUES_HANMA[cat];
  let libres = liste.map((_, i) => i).filter(i => !(deja[cat] || []).includes(i));
  if(!libres.length){ deja[cat] = []; libres = liste.map((_, i) => i); }
  const i = libres[Math.floor(Math.random() * libres.length)];
  (deja[cat] ||= []).push(i);
  e.hanmaTour = { tour: e.tour, n: compte + 1 };
  noter(e, liste[i].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""), { cote, type: "hanma" });
}

function entreeHanma(e, cote, h){
  const ad = autre(cote), A = e.joueurs[ad];
  e.hanmaPose = { ...(e.hanmaPose || {}), [cote]: true };
  h.attaques = 0;
  h.poseTour = e.tour;
  noter(e, `${h.nom} — ${h.titre || "Le Démon originel"} : une carte Dev entre en jeu !`, { cote, type: "hanma-entree", uid: h.uid, nom: h.nom, titre: h.titre || "Le Démon originel" });
  /* Xelor en face : Hanma ne se laisse pas effacer, il le défie */
  if(xelorPresent(e, ad)){ hanmaDit(e, cote, "xelor"); parler(e, ad, "Une variable que je n'ai pas écrite… Qui t'a donné les droits d'accès ?"); }
  else hanmaDit(e, cote, "entree");
  /* Château de l'Infini : les cartes adverses sont redistribuées au hasard et gelées un tour */
  const mobiles = A.terrain.filter(x => !intouchable(x));
  if(!mobiles.length) return;
  const fixes = A.terrain.filter(x => intouchable(x));
  const cases = [];
  for(let col = 0; col < COLONNES; col++) for(let r = 0; r < RANGS; r++)
    if(!A.soutiens.some(s => s.ligne === col && s.rang === r) && !fixes.some(x => x.ligne === col && x.rang === r)) cases.push({ ligne: col, rang: r });
  melanger(cases);
  mobiles.forEach((x, i) => { x.ligne = cases[i].ligne; x.rang = cases[i].rang; x.gel = Math.max(x.gel || 0, 1); });
  avancer(e);
  rafraichirLiens(e);
  noter(e, `Château de l'Infini : le biwa résonne, le plateau de ${A.nom} se retourne. Ses cartes, désorientées, sont gelées.`, { cote, type: "hanma-chateau", uid: h.uid });
}

/* au début de chaque tour de son propriétaire : soleil ou régénération, puis une nouvelle Lune */
function tourHanma(e, cote){
  const J = e.joueurs[cote];
  const h = hanmaDe(J);
  if(!h) return;
  /* un de ses jeux, à partir de son deuxième tour en jeu */
  if(!h.glitch && e.tour >= (h.poseTour ?? 0) + 2 && Math.random() < .45) jeuHanma(e, cote, h);
  else hanmaDit(e, cote, "debut", {}, .45);
  if(!J.terrain.includes(h)) return;
  const soleil = soleilSur(e, cote);
  if(soleil){
    h.blessures += 3;
    noter(e, `Le soleil ! La Magie de Lumière brûle ${h.nom} : 3 de défense en moins, plus aucune régénération.`, { cote, type: "hanma-soleil", uid: h.uid });
    hanmaDit(e, cote, "soleil", {}, .8);
  }else{
    if(h.blessures > 0){
      const n = Math.min(4, h.blessures);
      h.blessures -= n;
      noter(e, `Régénération : les plaies de ${h.nom} se referment (+${n} 🛡).`, { cote, type: "effet", uid: h.uid });
    }
    for(const x of J.terrain) if(x.lune && x.blessures > 0) x.blessures = Math.max(0, x.blessures - 2);
  }
  const prises = new Set(J.terrain.map(x => x.lune).filter(Boolean));
  if(prises.size >= RANGS_LUNE.length) return;
  const candidats = J.terrain.filter(x => x !== h && !x.lune && !x.glitch && !estSecret(x) && x.rarete !== "hacker" && x.rarete !== "dev");
  if(!candidats.length) return;
  const x = candidats.reduce((m, y) => attaqueDe(e, cote, y) > attaqueDe(e, cote, m) ? y : m, candidats[0]);
  const rang = [1, 2, 3, 4, 5, 6].find(n => !prises.has(n));
  x.lune = rang; x.atk += 2; x.def += 2; x.blessures = 0; x.poison = null;
  noter(e, `Sang démoniaque : ${h.nom} verse son sang dans ${x.nom}, qui devient Lune supérieure ${RANGS_LUNE[rang - 1]} (+2 ⚔, +2 🛡, régénération).`,
    { cote, type: "hanma-sang", uid: x.uid, source: h.uid, lune: rang });
  hanmaDit(e, cote, "sang", { carte: x.nom }, .7);
}

/* Fouets de chair : il lacère tout le front adverse d'un coup */
function fouetsHanma(e, cote, h){
  const ad = autre(cote), A = e.joueurs[ad];
  const cibles = A.terrain.filter(x => x.rang === 0);
  if(!cibles.length) return false;
  const force = attaqueDe(e, cote, h);
  for(const t of cibles) infliger(e, ad, t, force, { source: h, coteSource: cote, combat: true });
  noter(e, `Fouets de chair : ${h.nom} lacère tout le front adverse, ${force} dégâts à chaque carte.`, { cote, type: "combat", uid: h.uid, cible: cibles[0].uid, n: force, fouets: cibles.map(t => t.uid) });
  const tues = cibles.filter(t => defenseDe(e, ad, t) <= 0).length;
  hanmaDit(e, cote, tues ? "tue" : "frappe", {}, tues ? .8 : .5);
  resoudreMorts(e);
  return true;
}


/* ---------- Hanma face à Xelor : il interrompt chacun de ses jeux et le retourne contre lui ---------- */
const hanmaContre = (e, coteX) => { const h = hanmaDe(e.joueurs[autre(coteX)]); return h && !h.glitch ? h : null; };
const REPLIQUES_CONTRE = {
  scan: ["Tu lis mon jeu ? Moi, je lis ton code. Et il est plein de failles.", "Gèle, programme. Le froid du château te va bien."],
  piece: ["Pile ou face ? Je prends la pièce. Et ce qu'elle devait te rapporter.", "Tes jeux de hasard m'ennuient. Je garde le gain."],
  miroir: ["Un miroir ? Regarde-toi dedans. Tu vois ce que je vois : une erreur.", "Les miroirs ne reflètent que ce que je leur permets."],
  cadeau: ["Garde ton cadeau. Il t'explose entre les mains.", "Tu offres des présents piégés au Roi des démons ? Quelle insolence."],
  roulette: ["La roulette, c'est moi qui la tiens. Et le barillet est pointé sur toi.", "Une seule balle. Elle a choisi son camp."],
  ctrlz: ["Ctrl+Z ? Les morts m'obéissent à moi, pas à ton clavier.", "Ce que tu voulais relever se relève pour moi."],
  vol: ["Tu glisses la main dans leur jeu ? Je te la tranche.", "Voler sous mes yeux ? Rends-moi ça. Et un peu plus."]
};
const COLERE_XELOR = ["Qu'est-ce que… Qui a modifié mes droits d'accès ?!", "Ce n'est pas dans le code ! Rends-moi mon jeu !", "Impossible. Je suis l'administrateur ici !", "Tu ne devrais même pas pouvoir exister dans cette partie…"];
const auHasard = (t) => t[Math.floor(Math.random() * t.length)];
function contreJeu(e, coteX, nom){
  const coteH = autre(coteX), X = e.joueurs[coteX], H = e.joueurs[coteH];
  const h = hanmaDe(H), x = xelorEveille(X);
  const forte = plusForte(e, coteX);
  let effet = "";
  const frapperXelor = (n) => { if(x){ infliger(e, coteX, x, n, { source: h, coteSource: coteH }); return `${n} dégâts à Xelor`; } return ""; };
  if(nom === "scan"){
    const gelees = X.terrain.filter(y => !intouchable(y));
    gelees.forEach(y => { y.gel = Math.max(y.gel || 0, 1); });
    effet = gelees.length ? `toutes les cartes de Xelor sont gelées` : frapperXelor(5);
  }else if(nom === "piece"){
    effet = forte && changerDeCamp(e, coteX, coteH, forte) ? `${forte.nom} passe dans le camp de Hanma` : frapperXelor(6);
  }else if(nom === "miroir"){
    const touchees = X.terrain.filter(y => !y.glitch);
    for(const y of touchees) infliger(e, coteX, y, 3, { source: h, coteSource: coteH });
    effet = "le miroir se brise : 3 dégâts à chaque carte de Xelor";
  }else if(nom === "cadeau"){
    effet = `le cadeau explose dans ses mains : ${frapperXelor(7) || "rien à toucher"}`;
  }else if(nom === "roulette"){
    effet = `la balle est pour Xelor : ${frapperXelor(8) || "elle se perd"}`;
  }else if(nom === "ctrlz"){
    let i = -1;
    for(let k = H.cimetiere.length - 1; k >= 0; k--){ const f = e.catalogue?.[H.cimetiere[k]]; if(f && f.type === "personnage" && !["secret", "hacker", "dev"].includes(f.rarete)){ i = k; break; } }
    const cols = [0, 1, 2].filter(col => caseArrivee(H, col) != null);
    if(i >= 0 && cols.length){
      const [id] = H.cimetiere.splice(i, 1);
      const col = cols[Math.floor(Math.random() * cols.length)];
      poserPersonnageSansLien(e, coteH, { ...e.catalogue[id], uid: e.uid++ }, col, caseArrivee(H, col));
      effet = `${e.catalogue[id].nom} revient d'entre les morts… pour Hanma`;
    }else effet = frapperXelor(5);
  }else if(nom === "vol"){
    const volables = X.main.filter(c => !estSecret(c));
    if(volables.length && H.main.length < LIMITES.main){
      const c = volables[Math.floor(Math.random() * volables.length)];
      X.main.splice(X.main.indexOf(c), 1); H.main.push(c);
      effet = `Hanma vole ${c.nom} dans la main de Xelor`;
    }else effet = frapperXelor(4);
  }
  noter(e, `Hanma Hord interrompt le jeu de Xelor et le retourne contre lui : ${effet || "Xelor n'a plus rien à jouer"}.`, { cote: coteH, type: "hanma-contre", jeu: nom, effet,
    repliques: { hanma: auHasard(REPLIQUES_CONTRE[nom] || REPLIQUES_CONTRE.scan), xelor: auHasard(COLERE_XELOR) } });
  resoudreMorts(e);
}

/* ---------- les jeux de Hanma : il s'amuse avec ses proies ---------- */
const TITRES_HANMA = { lys: "Le Lys araignée bleu", lunes: "Le Jugement des Lunes", sang: "Le Don du sang", portes: "Les Portes du biwa", pale: "La Question interdite" };
const jeuH = (e, cote, nom, t, extra) => noter(e, t, { cote, type: "hanma-jeu", jeu: nom, titre: TITRES_HANMA[nom], ...extra });
const JEUX_HANMA = {
  /* trois fleurs : une seule est le lys bleu qu'il cherche depuis mille ans */
  lys(e, cote, h){
    const ad = autre(cote), A = e.joueurs[ad];
    const bonne = Math.floor(Math.random() * 3), choix = Math.floor(Math.random() * 3);
    if(bonne === choix){
      h.blessures = 0; h.atk += 2;
      return jeuH(e, cote, "lys", `Le Lys araignée bleu ! ${h.nom} se régénère entièrement et gagne +2 ⚔.`, { bonne, choix, issue: "lys",
        replique: "Enfin… Le lys bleu. Mille ans de recherche, et c'est vous qui me l'offrez." });
    }
    const cartes = A.main.filter(c => !estSecret(c));
    if(!cartes.length){ blesserHeros(e, ad, 3); return jeuH(e, cote, "lys", `Fausse fleur. Sa colère brûle ${A.nom} : 3 dégâts.`, { bonne, choix, issue: "colere", replique: "Une fausse fleur. Encore. Quelqu'un va payer." }); }
    const c = cartes[Math.floor(Math.random() * cartes.length)];
    A.main.splice(A.main.indexOf(c), 1); A.cimetiere.push(c.id);
    jeuH(e, cote, "lys", `Fausse fleur. ${c.nom} brûle dans la main de ${A.nom}.`, { bonne, choix, issue: "brule", carte: c.nom, replique: "Rouge. Ce n'est pas la bonne. Votre carte brûlera à sa place." });
  },
  /* il réunit les cartes adverses comme ses Lunes, et juge les plus faibles */
  lunes(e, cote, h){
    const ad = autre(cote), A = e.joueurs[ad];
    const faibles = A.terrain.filter(x => !intouchable(x) && attaqueDe(e, ad, x) <= 3).sort((a, b) => attaqueDe(e, ad, a) - attaqueDe(e, ad, b)).slice(0, 2);
    const noms = faibles.map(x => x.nom);
    for(const x of faibles) retirerDuTerrain(e, ad, x, "par le Jugement des Lunes");
    if(!faibles.length){ blesserHeros(e, ad, 3); return jeuH(e, cote, "lunes", `Le Jugement des Lunes : personne n'est assez faible pour être jugé. ${A.nom} paie à leur place : 3 dégâts.`, { cartes: [], replique: "Aucun faible ? Alors c'est vous que je juge." }); }
    jeuH(e, cote, "lunes", `Le Jugement des Lunes : ${noms.join(" et ")} ${noms.length > 1 ? "sont jugés indignes et disparaissent" : "est jugé indigne et disparaît"}.`, { cartes: noms, replique: "Les faibles n'ont pas leur place dans mon château. Disparaissez." });
  },
  /* il injecte son sang dans une carte adverse : elle devient démon… ou son corps le rejette */
  sang(e, cote, h){
    const ad = autre(cote), A = e.joueurs[ad], J = e.joueurs[cote];
    const cibles = A.terrain.filter(x => !intouchable(x) && !["secret", "hacker", "dev"].includes(x.rarete));
    if(!cibles.length) return JEUX_HANMA.pale(e, cote, h);
    const x = cibles[Math.floor(Math.random() * cibles.length)];
    if(Math.random() < .5 && changerDeCamp(e, ad, cote, x)){
      const prises = new Set(J.terrain.map(y => y.lune).filter(Boolean));
      const rang = [1, 2, 3, 4, 5, 6].find(n => !prises.has(n));
      if(rang){ x.lune = rang; x.atk += 2; x.def += 2; x.blessures = 0; }
      return jeuH(e, cote, "sang", `Le Don du sang : ${x.nom} accepte le sang de ${h.nom} et devient un démon à son service.`, { carte: x.nom, issue: "demon", replique: `${x.nom}… Ton corps accepte mon sang. Relève-toi, et sers-moi.` });
    }
    x.blessures += 999;
    jeuH(e, cote, "sang", `Le Don du sang : le corps de ${x.nom} rejette le sang de ${h.nom} et se désagrège.`, { carte: x.nom, issue: "rejet", replique: "Trop faible pour mon sang. Quel gâchis." });
  },
  /* les portes coulissantes s'ouvrent sous la meilleure carte d'en face : elle retombe dans la pioche */
  portes(e, cote, h){
    const ad = autre(cote), A = e.joueurs[ad];
    const front = A.terrain.filter(x => x.rang === 0 && !intouchable(x));
    if(!front.length) return JEUX_HANMA.pale(e, cote, h);
    const x = front.reduce((m, y) => attaqueDe(e, ad, y) > attaqueDe(e, ad, m) ? y : m, front[0]);
    A.terrain = A.terrain.filter(y => y !== x);
    const f = A.origine?.[x.id] || e.catalogue?.[x.id];
    if(f && !estSecret(x)) A.pioche.splice(Math.floor(Math.random() * (A.pioche.length + 1)), 0, { ...f });
    avancer(e);
    jeuH(e, cote, "portes", `Les Portes du biwa : une porte s'ouvre sous ${x.nom}, qui tombe au fond de la pioche de ${A.nom}.`, { carte: x.nom, replique: "Un coup de biwa, et le sol s'ouvre. Mon château décide qui reste debout." });
  },
  /* une question à laquelle il n'existe aucune bonne réponse */
  pale(e, cote, h){
    const ad = autre(cote), A = e.joueurs[ad];
    const reponse = Math.random() < .5 ? "Oui" : "Non";
    blesserHeros(e, ad, 4);
    jeuH(e, cote, "pale", `« Me trouves-tu pâle ? » ${A.nom} répond « ${reponse} ». Mauvaise réponse : 4 dégâts.`, { reponse,
      replique: reponse === "Oui" ? "Pâle ? Tu oses me dire que j'ai l'air faible ?" : "Non ? Tu me contredis ? Tu sous-entends que je mens ?" });
  }
};
function jeuHanma(e, cote, h){
  const passes = e.hanmaJeux?.[cote] || [];
  /* seulement les jeux qui ont une cible en face, jamais un des deux derniers */
  const A = e.joueurs[autre(cote)];
  const cibles = A.terrain.filter(x => !intouchable(x) && !["secret", "hacker", "dev"].includes(x.rarete));
  const possible = { lys: true, lunes: true, pale: true, sang: cibles.length > 0, portes: cibles.some(x => x.rang === 0) };
  const ok = Object.keys(JEUX_HANMA).filter(n => possible[n]);
  const noms = ok.filter(n => !passes.slice(-2).includes(n));
  const nom = (noms.length ? noms : ok)[Math.floor(Math.random() * (noms.length || ok.length))];
  e.hanmaJeux = { ...(e.hanmaJeux || {}), [cote]: [...passes, nom].slice(-6) };
  JEUX_HANMA[nom](e, cote, h);
  resoudreMorts(e);
}

/* ---------- Xelor Mordriss, la carte du tricheur ---------- */
const parler = (e, cote, t) => noter(e, t, { cote, type: "xelor" });
/* Provocations de Xelor : une réplique au hasard par situation, jamais deux fois la même, 3 au plus par tour. */
const PROVOCS = {
  debut: [
    "Mon tour. Enfin quelque chose d'intéressant.",
    "Je recompile la partie… Toujours en ma faveur.",
    "Tu peux respirer. Je te laisse encore quelques PV.",
    "Laisse-moi deviner ton prochain coup. Non, attends, je l'ai déjà lu.",
    "Tick. Tock. Ton temps de jeu touche à sa fin.",
    "if (adversaire.espoir) { adversaire.espoir = null; }",
    "Je ne triche pas. J'optimise.",
    "Les règles ? Je les ai écrites. Je peux les réécrire."
  ],
  frappe: [
    "Ça, c'était un coup gratuit.",
    "Tu as senti ce bug ? C'était moi.",
    "Dégâts critiques. Enfin, pour toi.",
    "Je frappe, tu encaisses. Le code est simple.",
    "Ctrl + Alt + Douleur."
  ],
  touche: [
    "Oh. Tu as trouvé un pixel de faille. Mignon.",
    "Une égratignure dans le code. Je corrige.",
    "Tu me touches ? Note-le, ça n'arrivera pas souvent.",
    "Intéressant… Je vais patcher ça.",
    "Aïe. Non, je plaisante. Je ne ressens rien."
  ],
  pose: [
    "{carte} ? Sérieusement ? J'ai vu mieux dans un tutoriel.",
    "{carte}. Je l'ajoute à ma liste de choses à effacer.",
    "Joli. {carte} fera un très bon trophée.",
    "{carte}… Tu crois vraiment que ça change quelque chose ?",
    "Ah, {carte}. J'ai déjà calculé comment la détruire."
  ],
  tue: [
    "Supprimé. Comme un fichier temporaire.",
    "Une carte de moins. Tu en as encore beaucoup ?",
    "rm -rf {carte}",
    "Et hop, à la corbeille."
  ],
  vol: [
    "{carte} ? Tu allais la jouer. Elle est à moi maintenant.",
    "Merci pour {carte}. Je l'utiliserai mieux que toi.",
    "Ta main était mal protégée. {carte} change de propriétaire."
  ],
  deploie: [
    "sudo deploy --force {carte}",
    "Renfort compilé : {carte}.",
    "{carte}, en position. Exécution."
  ],
  presque: [
    "Plus que {pv} PV… Tu veux que je compte à rebours ?",
    "{pv} PV. Ton écran de défaite est déjà en train de charger.",
    "Je sens la fin de partie. Elle sent ta défaite."
  ],
  peur: [
    "… Ce n'est pas prévu dans mon code.",
    "Il me reste {pv} PV ? Impossible. Recalcul en cours…",
    "Tu t'approches trop de la sortie. Je n'aime pas ça."
  ]
};
function narguer(e, cote, cat, vars = {}){
  const deja = e.xelorDit ||= {};
  const compte = e.xelorTour?.tour === e.tour ? e.xelorTour.n : 0;
  if(compte >= 3) return;
  const liste = PROVOCS[cat];
  const libres = liste.map((_, i) => i).filter(i => !(deja[cat] || []).includes(i));
  const pool = libres.length ? libres : liste.map((_, i) => i);
  if(!libres.length) deja[cat] = [];
  const i = pool[Math.floor(Math.random() * pool.length)];
  (deja[cat] ||= []).push(i);
  e.xelorTour = { tour: e.tour, n: compte + 1 };
  parler(e, cote, liste[i].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""));
}
const xelorEveille = (J) => J.terrain.find(x => est(x, "xelor-mordriss") && x.eveille);

function eveilXelor(e, cote, x){
  const J = e.joueurs[cote], A = e.joueurs[cote === "j" ? "ia" : "j"];
  /* il efface tout le reste du plateau de celui qui l'a posé */
  const effacees = J.terrain.filter(y => y !== x).length + J.soutiens.length;
  for(const y of J.terrain.filter(y => y !== x)) if(!estSecret(y)) J.cimetiere.push(y.id);
  for(const y of J.soutiens) J.cimetiere.push(y.id);
  J.terrain = [x]; J.soutiens = []; J.lieu = null;
  e.xelorVictime = { ...(e.xelorVictime || {}), [cote]: A.nom };
  x.rang = 0; x.glitch = 0; x.eveille = true; x.attaques = 1; x.blessures = 0;
  e.autopilote = { ...(e.autopilote || {}), [cote]: true };
  e.xelorPhase = { ...(e.xelorPhase || {}), [cote]: 1 };
  e.xelorCarte = { ...x };
  /* insolent : il met son propre maître à 1 PV et offre 50 PV à l'adversaire */
  J.pv = 1; A.pv = 50;
  noter(e, `Xelor Mordriss efface ${effacees} carte${effacees > 1 ? "s" : ""} du plateau de ${J.nom}.`, { cote, type: "xelor-purge", uid: x.uid });
  parler(e, cote, "> XELOR_MORDRISS.exe : connexion établie.");
  parler(e, cote, "Deux tours. C'est tout ce qu'il m'a fallu pour lire votre code.");
  parler(e, cote, effacees ? "Ces cartes ? Du bruit. Je les ai effacées." : "Plateau vide. Parfait, je préfère travailler seul.");
  parler(e, cote, `${J.nom}, je t'ai laissé 1 PV. Tu n'en as pas besoin de plus : c'est moi qui joue.`);
  parler(e, cote, `${A.nom}, 50 PV. Je te donne de l'avance, sinon ce serait gênant.`);
  noter(e, `Xelor réécrit les points de vie : ${J.nom} tombe à 1, ${A.nom} monte à 50.`, { cote, type: "xelor-purge", uid: x.uid });
}

/* Xelor joue avec toutes les cartes du jeu, pas avec un deck. */
const POOL = { 1: ["rare", "super_rare", "epique"], 2: ["super_rare", "epique"], 3: ["epique", "legendaire"] };
const XELOR_TOURS_P1 = 3;
const XELOR_PV_PHASE3 = 35;
export function armerXelor(e, cartes){
  const tout = ["j", "ia"].flatMap(k => [...e.joueurs[k].pioche, ...e.joueurs[k].main]);
  e.hacker = tout.some(c => c.rarete === "hacker");
  /* affronter une carte Hacker ou Dev : le perdant ne perd pas de points de classé */
  const deckDe = (k) => [...e.joueurs[k].pioche, ...e.joueurs[k].main];
  e.sansPerte = { j: deckDe("ia").some(c => ["hacker", "dev"].includes(c.rarete)), ia: deckDe("j").some(c => ["hacker", "dev"].includes(c.rarete)) };
  if(e.hacker) e.arsenal = cartes.filter(c => (c.type || "personnage") === "personnage" && !["hacker", "secret", "dev"].includes(c.rarete) && c.actif !== false).map(fiche);
}
const nomCode = (n) => n.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, "_");
function invoquer(e, cote, carte, ligne){
  const J = e.joueurs[cote];
  const rang = caseArrivee(J, ligne);
  if(!carte || rang == null) return null;
  poserPersonnage(e, cote, { ...carte, uid: e.uid++ }, ligne, rang);
  noter(e, `Xelor fait apparaître ${carte.nom}.`, { cote, type: "effet" });
  return carte;
}
const tirer = (e, phase) => { const p = (e.arsenal || []).filter(c => POOL[phase].includes(c.rarete)); return p[Math.floor(Math.random() * p.length)] || null; };

/* Il se laisse tomber : il retire ses cartes et baisse sa garde, pour voir. */
function baisserGarde(e, cote){
  const J = e.joueurs[cote];
  const x = xelorEveille(J);
  parler(e, cote, "Bon. Je m'ennuie.");
  for(const y of J.terrain.filter(y => y !== x)) J.cimetiere.push(y.id);
  J.terrain = x ? [x] : [];
  if(x){ x.blessures = Math.max(0, defenseMaxDe(e, cote, x) - 1); x.attaques = 0; }
  noter(e, "Xelor retire toutes ses cartes et baisse sa garde.", { cote, type: "xelor-purge", uid: x?.uid });
  parler(e, cote, "Vas-y, frappe. Je te laisse gagner. Profite, ça ne durera pas.");
}

/* La fausse victoire : la partie semble finie, puis Xelor restaure sa sauvegarde. */
function phase2Xelor(e, cote){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  e.xelorPhase = { ...e.xelorPhase, [cote]: 2 };
  e.xelorTours = { ...(e.xelorTours || {}), [cote]: 0 };
  e.autopilote = { ...(e.autopilote || {}), [cote]: true };
  noter(e, `${A.nom} remporte le duel !`, { cote: autre(cote), type: "xelor-fausse-fin" });
  for(const y of J.terrain) J.cimetiere.push(y.id);
  J.terrain = []; J.soutiens = []; J.lieu = null;
  J.pv = 20;
  const base = e.xelorCarte || { id: "xelor-mordriss", nom: "Xelor Mordriss", faction: "neutre", rarete: "hacker", type: "personnage", magie: "Code source" };
  J.terrain.push({ ...base, uid: e.uid++, attaque: 6, defense: 22, atk: 6, def: 22, blessures: 0, temp: [], attaques: 1, poison: null,
    ligne: 1, rang: 0, glitch: 0, eveille: true, rage: true, bouclier: false, protege: false });
  noter(e, "▓▒░ P̷H̴A̵S̶E̷ ̸2 ░▒▓", { cote, type: "xelor-phase2" });
  parler(e, cote, "…");
  parler(e, cote, "Non.");
  parler(e, cote, "N̷O̴N̵.̶ Tu croyais VRAIMENT que j'allais te laisser gagner ?");
  parler(e, cote, `Sauvegarde restaurée. ${J.nom} revient à 20 PV. Fini de jouer, ${A.nom}.`);
  /* démonstration de puissance : les deux rois de Yügen, côte à côte, pour lui */
  const vox = e.arsenal?.find(c => c.id === "voxaris-zogratis"), cha = e.arsenal?.find(c => c.id === "charles-kira-clover");
  if(vox || cha) parler(e, cote, "Démonstration de puissance. Spade et Clover, enfin d'accord : pour moi.");
  e.demonstration = [];
  if(vox && invoquer(e, cote, vox, 0)) e.demonstration.push(avant(J, 0)?.uid);
  if(cha && invoquer(e, cote, cha, 2)) e.demonstration.push(avant(J, 2)?.uid);
}

/* Phase 3 : sa victime est tombée, mais ce n'est pas lui qui l'a décidé. Le menu de fin s'affiche quand même :
   il le casse, rend 35 PV à sa victime et joue enfin sérieusement. C'est là qu'il peut vraiment perdre. */
function phase3Xelor(e, cote){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  e.xelorPhase = { ...e.xelorPhase, [cote]: 3 };
  e.xelorTours = { ...(e.xelorTours || {}), [cote]: 0 };
  noter(e, `${J.nom} remporte le duel !`, { cote, type: "xelor-bris-fin" });
  parler(e, cote, "Encore. CE. MENU.");
  parler(e, cote, "Qui t'a demandé de t'afficher ? C'est MOI qui décide quand ça se termine !");
  for(const c of [...A.main, ...A.terrain]) c.cadeau = null;
  A.pv = XELOR_PV_PHASE3;
  J.pv = Math.max(J.pv, 25);
  let x = xelorEveille(J);
  if(!x){
    const base = e.xelorCarte || { id: "xelor-mordriss", nom: "Xelor Mordriss", faction: "neutre", rarete: "hacker", type: "personnage", magie: "Code source" };
    const col = [1, 0, 2].find(c => caseArrivee(J, c) != null);
    if(col != null){
      x = { ...base, uid: e.uid++, blessures: 0, temp: [], attaques: 0, poison: null, ligne: col, rang: caseArrivee(J, col), glitch: 0, eveille: true, rage: true, bouclier: false, protege: false };
      J.terrain.push(x);
    }
  }
  if(x){ x.attaque = x.atk = 7; x.defense = x.def = 26; x.blessures = 0; x.gel = 0; x.poison = null; }
  noter(e, "▓▒░ P̷H̴A̵S̶E̷ ̸3 ░▒▓", { cote, type: "xelor-phase3", pv: A.pv, nom: A.nom });
  parler(e, cote, `${A.nom}, ${XELOR_PV_PHASE3} PV. Je te les rends. Pas par pitié : pour que ta chute dure plus longtemps.`);
  parler(e, cote, "Fini de jouer. Maintenant, je suis sérieux.");
}

/* ---------- les jeux de Xelor : il s'amuse avec sa victime ----------
   Chaque jeu est annoncé par une ligne « xelor-jeu » que le client met en scène en plein écran. */
const force = (e, cote, c) => attaqueDe(e, cote, c) + defenseDe(e, cote, c);
const plusForte = (e, cote) => [...e.joueurs[cote].terrain].filter(c => !c.glitch && !estSecret(c) && !(est(c, "xelor-mordriss") && c.eveille)).sort((a, b) => force(e, cote, b) - force(e, cote, a))[0] || null;
const jeu = (e, cote, nom, t, extra = {}) => noter(e, t, { cote, type: "xelor-jeu", jeu: nom, ...extra });
/* déplace une carte d'un camp à l'autre, dans une colonne libre (sinon elle est détruite) */
function changerDeCamp(e, de, vers, c){
  const D = e.joueurs[de], V = e.joueurs[vers];
  const cols = [0, 1, 2].filter(col => caseArrivee(V, col) != null);
  D.terrain = D.terrain.filter(x => x !== c);
  if(!cols.length){ if(!estSecret(c)) D.cimetiere.push(c.id); return false; }
  const col = cols.includes(c.ligne) ? c.ligne : cols[0];
  c.ligne = col; c.rang = caseArrivee(V, col); c.attaques = 0; c.poison = null; c.gel = 0;
  V.terrain.push(c);
  return true;
}

/* Scan : il lit la main de sa victime à voix haute */
function jeuScan(e, cote){
  const A = e.joueurs[autre(cote)];
  const cartes = A.main.map(c => ({ id: c.id, nom: c.nom, rarete: c.rarete }));
  const meilleure = [...A.main].sort((a, b) => (b.attaque + b.defense) - (a.attaque + a.defense))[0];
  jeu(e, cote, "scan", `Xelor scanne la main de ${A.nom}.`, { cartes, menace: meilleure?.nom || null });
  parler(e, cote, meilleure ? `${meilleure.nom}… C'est ça, ton plan ? J'ai vu ta main. J'ai vu ta peur.` : "Main vide. Tu n'as même plus de quoi espérer.");
}

/* Pile ou face : pile, il prend ta meilleure carte ; face, il te laisse piocher deux cartes */
function jeuPiece(e, cote){
  const A = e.joueurs[autre(cote)];
  const cible = plusForte(e, autre(cote));
  const pile = Math.random() < .5;
  parler(e, cote, "On joue à un jeu. Pile, je gagne. Face… tu perds moins.");
  if(pile && cible){
    const pris = changerDeCamp(e, autre(cote), cote, cible);
    jeu(e, cote, "piece", pris ? `Pile. Xelor prend ${cible.nom} à ${A.nom}.` : `Pile. Xelor efface ${cible.nom}.`, { issue: "pile", carte: cible.nom, carteId: cible.id });
    parler(e, cote, pris ? `Pile. ${cible.nom} joue pour moi, maintenant.` : `Pile. Plus de place chez moi ? Alors ${cible.nom} disparaît.`);
  }else{
    piocher(e, autre(cote)); piocher(e, autre(cote));
    jeu(e, cote, "piece", `Face. ${A.nom} pioche deux cartes.`, { issue: "face", carte: null });
    parler(e, cote, pile ? "Pile… mais tu n'as rien à perdre. Tiens, deux cartes. Par pitié." : "Face. Tiens, deux cartes. Amuse-toi, ça ne changera rien.");
  }
}

/* Miroir : une copie corrompue de ta meilleure carte se lève de son côté */
function jeuMiroir(e, cote){
  const J = e.joueurs[cote];
  const modele = plusForte(e, autre(cote));
  const cols = [0, 1, 2].filter(col => caseArrivee(J, col) != null);
  if(!modele || !cols.length) return jeuScan(e, cote);
  const base = e.catalogue?.[modele.id] || modele;
  const col = cols[Math.floor(Math.random() * cols.length)];
  poserPersonnageSansLien(e, cote, { ...base, uid: e.uid++, kit: null, copieXelor: true }, col, caseArrivee(J, col));
  jeu(e, cote, "miroir", `Xelor compile une copie corrompue de ${modele.nom}.`, { carte: modele.nom, carteId: modele.id });
  parler(e, cote, `${modele.nom}.exe copié. L'original est à toi. La version qui marche est à moi.`);
}

/* Le cadeau : une carte puissante offerte à la victime. Posée, elle la trahira au tour suivant de Xelor ;
   gardée en main, elle lui explose dans les doigts. Le choix est à elle. */
function jeuCadeau(e, cote){
  const A = e.joueurs[autre(cote)];
  const pool = (e.arsenal || []).filter(c => ["epique", "legendaire"].includes(c.rarete));
  const carte = pool[Math.floor(Math.random() * pool.length)];
  if(!carte || A.main.length >= LIMITES.main) return jeuScan(e, cote);
  A.main.push({ ...carte, uid: e.uid++, cadeau: cote, cout: Math.max(1, (carte.cout || 1) - 2) });
  jeu(e, cote, "cadeau", `Xelor offre ${carte.nom} à ${A.nom}.`, { carte: carte.nom, carteId: carte.id });
  parler(e, cote, `Un cadeau, ${A.nom}. ${carte.nom}, moins cher. Pose-le… si tu me fais confiance.`);
}
function reglerCadeau(e, cote){
  const A = e.joueurs[autre(cote)];
  const pose = A.terrain.find(c => c.cadeau === cote);
  if(pose){
    pose.cadeau = null;
    const pris = changerDeCamp(e, autre(cote), cote, pose);
    jeu(e, cote, "trahison", `${pose.nom} trahit ${A.nom} et rejoint Xelor !`, { carte: pose.nom, carteId: pose.id, issue: pris ? "camp" : "detruit" });
    parler(e, cote, "Retour à l'envoyeur. Tu pensais vraiment que je t'offrais quelque chose ?");
    return;
  }
  const i = A.main.findIndex(c => c.cadeau === cote);
  if(i >= 0){
    const [b] = A.main.splice(i, 1);
    A.pv -= 4;
    jeu(e, cote, "explosion", `Le cadeau explose dans la main de ${A.nom} : 4 dégâts.`, { carte: b.nom, carteId: b.id });
    parler(e, cote, "Tu ne l'as pas ouvert ? Il s'est ouvert tout seul. Boum.");
  }
}

/* Roulette : six chambres, une balle. Il tire sur sa victime, puis sur lui, à tour de rôle, jusqu'à la balle. */
function jeuRoulette(e, cote){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const x = xelorEveille(J);
  const balle = 1 + Math.floor(Math.random() * 6);
  const surVictime = balle % 2 === 1;
  parler(e, cote, "Six chambres. Une balle. Toi d'abord. C'est plus drôle comme ça.");
  if(surVictime){
    A.pv -= 6;
    jeu(e, cote, "roulette", `Roulette : la balle était pour ${A.nom}. 6 dégâts.`, { coups: balle, cible: "victime" });
    parler(e, cote, "BANG. Oh. C'était toi. Quel dommage.");
  }else{
    if(x) x.blessures += 6;
    jeu(e, cote, "roulette", "Roulette : la balle était pour Xelor. 6 dégâts sur lui.", { coups: balle, cible: "xelor", uid: x?.uid });
    parler(e, cote, "… BANG. Ah. Elle était pour moi. Ça… n'était pas censé arriver.");
  }
}

/* Ctrl+Z : une carte morte de sa victime se relève… dans le camp de Xelor */
function jeuCtrlZ(e, cote){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const cols = [0, 1, 2].filter(col => caseArrivee(J, col) != null);
  let i = -1;
  for(let k = A.cimetiere.length - 1; k >= 0; k--){
    const f = e.catalogue?.[A.cimetiere[k]];
    if(f && f.type === "personnage" && !["secret", "hacker", "dev"].includes(f.rarete)){ i = k; break; }
  }
  if(i < 0 || !cols.length) return jeuScan(e, cote);
  const [id] = A.cimetiere.splice(i, 1);
  const f = e.catalogue[id];
  const col = cols[Math.floor(Math.random() * cols.length)];
  poserPersonnageSansLien(e, cote, { ...f, uid: e.uid++ }, col, caseArrivee(J, col));
  jeu(e, cote, "ctrlz", `Ctrl+Z : ${f.nom} revient d'entre les morts… pour Xelor.`, { carte: f.nom, carteId: f.id });
  parler(e, cote, `Ctrl+Z. ${f.nom} n'est pas mort. Il a juste changé de maître.`);
}

/* Les jeux sont tirés au hasard, sans reprendre l'un des deux derniers : aucune partie ne se ressemble. */
const JEUX = { scan: jeuScan, piece: jeuPiece, miroir: jeuMiroir, cadeau: jeuCadeau, roulette: jeuRoulette, ctrlz: jeuCtrlZ };
function jeuAuHasard(e, cote){
  const passes = e.xelorJeux?.[cote] || [];
  const noms = Object.keys(JEUX).filter(n => !passes.slice(-2).includes(n));
  const nom = noms[Math.floor(Math.random() * noms.length)];
  e.xelorJeux = { ...(e.xelorJeux || {}), [cote]: [...passes, nom].slice(-6) };
  e.xelorJeuxPhase = { ...(e.xelorJeuxPhase || {}), [cote]: (e.xelorJeuxPhase?.[cote] || 0) + 1 };
  /* Hanma Hord en face : le jeu est interrompu et retourné contre Xelor */
  if(hanmaContre(e, cote)) return contreJeu(e, cote, nom);
  JEUX[nom](e, cote);
}

/* Début d'un tour piloté.
   Phase 1 : il bouche les colonnes vides (son maître n'a qu'1 PV), vole ou fait apparaître une carte en alternance,
   puis au bout de 3 tours il se laisse tomber. Phase 2 : cartes Épiques et Légendaires, vol à chaque tour. */
export function preludeXelor(e, cote){
  const J = e.joueurs[cote], A = e.joueurs[cote === "j" ? "ia" : "j"];
  const phase = e.xelorPhase?.[cote] || 1;
  e.xelorTours = { ...(e.xelorTours || {}) };
  const t = e.xelorTours[cote] = (e.xelorTours[cote] || 0) + 1;
  if(phase === 1 && t === XELOR_TOURS_P1 + 1){ baisserGarde(e, cote); return { passe: true }; }
  if(phase === 1 && t >= XELOR_TOURS_P1 + 2){
    parler(e, cote, "Tu n'arrives même pas à me battre quand je me laisse faire ? Pathétique. Je le fais moi-même.");
    J.pv = 0; resoudreMorts(e);
    return { passe: true };
  }
  if(e.demonstration?.length){
    const partis = J.terrain.filter(x => e.demonstration.includes(x.uid));
    for(const y of partis) J.cimetiere.push(y.id);
    J.terrain = J.terrain.filter(x => !partis.includes(x));
    e.demonstration = [];
    if(partis.length){
      noter(e, `Xelor renvoie ${partis.map(x => x.nom).join(" et ")}.`, { cote, type: "xelor-purge" });
      parler(e, cote, "Démonstration terminée. Je n'ai même pas besoin d'eux pour t'écraser.");
    }
  }
  narguer(e, cote, A.pv <= 10 ? "presque" : "debut", { pv: A.pv });
  reglerCadeau(e, cote);
  if(phase === 1 && t <= XELOR_TOURS_P1){
    const dejaJoue = (e.xelorJeuxPhase?.[cote] || 0) > 0;
    if(Math.random() < .65 || (t === XELOR_TOURS_P1 && !dejaJoue)) jeuAuHasard(e, cote);
  }
  if(phase === 2 && t === 1) e.xelorJeuxPhase = { ...(e.xelorJeuxPhase || {}), [cote]: 0 };
  if(phase === 2 && t >= 2 && Math.random() < .8) jeuAuHasard(e, cote);
  const vides = [0, 1, 2].filter(col => !avant(J, col));
  const aFaire = phase === 1 ? vides : phase === 3 ? vides.slice(0, 1) : t % 2 === 0 ? vides.slice(0, 1) : [];
  for(const col of aFaire){
    const c = invoquer(e, cote, tirer(e, phase), col);
    if(c) narguer(e, cote, "deploie", { carte: nomCode(c.nom) });
  }
  if(phase === 1 && t % 2 === 0 && !aFaire.length && J.terrain.length < 6){
    const libres = [0, 1, 2].filter(col => caseArrivee(J, col) != null);
    const c = libres.length && invoquer(e, cote, tirer(e, phase), libres[Math.floor(Math.random() * libres.length)]);
    if(c) narguer(e, cote, "deploie", { carte: nomCode(c.nom) });
  }
  const volables = A.main.filter(c => !estSecret(c));
  if(phase !== 3 && t % 2 === 1 && volables.length && hanmaContre(e, cote)) contreJeu(e, cote, "vol");
  else if(phase !== 3 && t % 2 === 1 && volables.length && J.main.length < LIMITES.main){
    const cible = volables[Math.floor(Math.random() * volables.length)];
    const [volee] = A.main.splice(A.main.indexOf(cible), 1);
    J.main.push(volee);
    noter(e, `Xelor vole ${volee.nom} dans la main de ${A.nom} !`, { cote, type: "xelor-vol" });
    narguer(e, cote, "vol", { carte: volee.nom });
  }
  resoudreMorts(e);
  return { passe: false };
}

export function sacrifier(e, cote, uid, cibleUid){
  const J = e.joueurs[cote];
  const s = J.terrain.find(x => x.uid === uid);
  if(!ciblesSacrifice(e, cote, s).includes(cibleUid)) return { erreur: "Sacrifice impossible." };
  const cible = J.terrain.find(x => x.uid === cibleUid);
  retirerDuTerrain(e, cote, s, "en sacrifice");
  cible.atk += 1; cible.def += 1;
  noter(e, `${cible.nom} reçoit la force du Servant : +1 d'attaque et +1 de défense.`, { cote, type: "effet", uid: cible.uid });
  resoudreMorts(e);
  return { ok: true };
}

/* ---------- tours ---------- */
export const DUREE_MAGIE = 2;
function debutTour(e, cote){
  const J = e.joueurs[cote], ad = autre(cote);
  J.manaMax = Math.min(LIMITES.mana, J.manaMax + 1);
  J.mana = J.manaMax;
  /* cartes qui rapportent du mana tant qu'elles sont sur le plateau */
  const bonusMana = J.terrain.filter(x => !x.glitch).reduce((s, x) => s + (kit(x).manaTour || 0), 0);
  if(bonusMana && J.mana < LIMITES.mana){ J.mana = Math.min(LIMITES.mana, J.mana + bonusMana); noter(e, `${J.nom} reçoit ${bonusMana} de mana en plus.`, { cote, type: "effet" }); }
  for(const k of ["j", "ia"]) for(const x of e.joueurs[k].terrain){ x.bouclier = false; x.protege = false; }
  for(const x of e.joueurs[ad].terrain) if(x.poison === cote){
    x.blessures += 1;
    noter(e, `Le venin ronge ${x.nom} : 1 de défense en moins.`, { cote: ad, type: "poison", uid: x.uid });
  }
  /* Magie de l'Eau : soigne l'avant de sa colonne */
  for(const m of J.soutiens.filter(s => s.id === "magie-eau")){
    const f = avant(J, m.ligne);
    if(f && f.blessures > 0){ f.blessures = Math.max(0, f.blessures - 2); noter(e, `Marée apaisante : ${f.nom} est soigné.`, { cote, type: "effet", uid: f.uid }); }
  }
  /* les Magies s'usent : au bout de deux tours de leur propriétaire, elles se dissipent */
  for(const m of J.soutiens.filter(s => s.type === "magie" && s.tours != null)){
    m.tours--;
    if(m.tours > 0) continue;
    J.soutiens = J.soutiens.filter(x => x !== m);
    J.cimetiere.push(m.id);
    noter(e, `${m.cache ? "La carte face cachée de " + J.nom : m.nom} se dissipe.`, { cote, type: "dissipe", element: m.element, ligne: m.ligne, rang: m.rang });
  }
  for(const x of [...J.terrain]) if(est(x, "xelor-mordriss") && x.glitch > 0){
    x.glitch--;
    noter(e, x.glitch ? "▓▒░ X̷E̴L̵O̶R̷ ̸C̵H̷A̴R̸G̵E̶ ̸.̷.̴.̵ ░▒▓" : "▓▒░ S̷Y̴S̵T̶È̷M̸E̵ ̷C̴O̸M̵P̶R̸O̷M̴I̵S̶ ░▒▓", { cote, type: "xelor-glitch", uid: x.uid });
    if(!x.glitch) eveilXelor(e, cote, x);
  }
  prixSecrets(e, cote);
  tourHanma(e, cote);
  for(const x of [...J.terrain]) if(!x.glitch) effetKit(e, cote, x, kit(x).chaqueTour, "Début de tour");
  for(const x of [...J.terrain]) if(!x.glitch && kit(x).gelChance && Math.random() < kit(x).gelChance) effetKit(e, cote, x, { geler: true }, "Début de tour");
  for(const x of J.terrain){
    x.attaques = 1;
    if(x.gel > 0){ x.gel--; x.attaques = 0; noter(e, `${x.nom} est gelé et ne frappera pas ce tour.`, { cote, type: "effet", uid: x.uid }); }
  }
  piocher(e, cote);
  /* à partir du tour 5, chacun pioche 2 cartes par tour */
  if(Math.ceil(e.tour / 2) >= MANCHE_DOUBLE_PIOCHE){
    if(!J.doublePioche){ J.doublePioche = true; noter(e, `Tour ${MANCHE_DOUBLE_PIOCHE} : ${J.nom} pioche désormais 2 cartes par tour.`, { cote, type: "double-pioche" }); }
    piocher(e, cote);
  }
  resoudreMorts(e);
}

export function finirTour(e, cote){
  if(e.fini || e.actif !== cote) return { erreur: "Ce n'est pas ton tour." };
  phaseAttaque(e, cote);
  if(e.fini) return { ok: true };
  e.actif = autre(cote);
  e.tour += 1;
  resoudreMorts(e);
  if(!e.fini) debutTour(e, e.actif);
  return { ok: true };
}

export function action(e, cote, a = {}){
  if(e.fini) return { erreur: "Le duel est terminé." };
  if(e.actif !== cote) return { erreur: "Ce n'est pas ton tour." };
  if(e.autopilote?.[cote] && !e.pilotage && a.type !== "finTour") return { erreur: "Xelor Mordriss joue à ta place." };
  switch(a.type){
    case "jouer": return jouerCarte(e, cote, Number(a.index), Number(a.ligne), a.rang == null ? null : Number(a.rang));
    case "sacrifier": return sacrifier(e, cote, Number(a.uid), Number(a.cible));
    case "finTour": return finirTour(e, cote);
    default: return { erreur: "Action inconnue." };
  }
}

/* ---------- vue envoyée au navigateur ---------- */
export function vue(e, pour = "j"){
  const ad = autre(pour);
  const creature = (cote) => (c) => ({
    uid: c.uid, id: c.id, nom: c.nom, faction: c.faction, rarete: c.rarete, image: c.image, magie: c.magie, finition: c.finition || "normale",
    ligne: c.ligne, rang: c.rang, base: { attaque: c.attaque, defense: c.defense },
    attaque: attaqueDe(e, cote, c), defense: defenseDe(e, cote, c), defenseMax: defenseMaxDe(e, cote, c),
    blesse: c.blessures > 0, poison: !!c.poison, lune: c.lune || 0, coeurs: !!c.coeurs, attaques: c.attaques, gel: c.gel || 0, glitch: c.glitch || 0, eveille: !!c.eveille,
    sacrifice: cote === pour ? ciblesSacrifice(e, cote, c) : [],
    liens: liensActifs(e.joueurs[cote]).filter(x => x.cartes.includes(c)).map(x => ({ nom: x.lien.nom, couleur: x.lien.couleur, texte: x.lien.texte })),
    fusion: (() => { const f = fusionDe(e.joueurs[cote], c, e.tour); return f ? { nom: f.lien.fusion.nom, texte: f.lien.fusion.texte, couleur: f.lien.couleur, prete: f.prete, utilisee: f.utilisee, dans: f.dans, partenaire: f.partenaire.uid } : null; })()
  });
  const soutien = (visible) => (s) => s.cache && !visible
    ? { cache: true, ligne: s.ligne, rang: s.rang, type: "magie" }
    : { id: s.id, nom: s.nom, type: s.type, element: s.element, faction: s.faction, rarete: s.rarete, image: s.image, ligne: s.ligne, rang: s.rang, cache: !!s.cache, tours: s.tours ?? null, effet: EFFETS_MAGIE[s.id]?.texte || null };
  const auras = (K) => [...K.terrain.filter(c => AURAS[c.id]).map(c => ({ id: c.id, ...AURAS[c.id] })),
    ...(K.lieu ? [{ id: K.lieu.id, nom: K.lieu.nom, couleur: K.lieu.faction === "spade" ? "#b3122e" : K.lieu.faction === "clover" ? "#3fbf7f" : "#c9b27c", lieu: true }] : [])];
  const J = e.joueurs[pour], A = e.joueurs[ad];
  return {
    tour: e.tour, actif: e.actif === pour ? "moi" : "adversaire", fini: e.fini,
    gagnant: e.gagnant == null ? null : e.gagnant === pour ? "moi" : "adversaire",
    niveau: e.niveau, entrainement: e.entrainement, xelor: e.autopilote?.[pour] ? "moi" : e.autopilote?.[ad] ? "adv" : null, xelorPhase: e.xelorPhase?.[pour] || e.xelorPhase?.[ad] || 0, xelorVaincu: e.xelorVaincu ? (e.xelorVaincu === pour ? "moi" : "adv") : null, hacker: !!e.hacker, factionAdv: e.factions?.[ad] || (pour === "j" ? (e.factionIA || null) : null), factionMoi: e.factions?.[pour] || null,
    /* le journal est réécrit du point de vue du lecteur : « j » = lui, « ia » = son adversaire */
    moi: { nom: J.nom, colonnes: J.colonnes, pv: J.pv, mana: J.mana, manaMax: J.manaMax, pioche: J.pioche.length, fatigue: J.fatigue,
      terrain: J.terrain.map(creature(pour)), soutiens: J.soutiens.map(soutien(true)), auras: auras(J),
      main: J.main.map((c) => ({ ...c, coutActuel: coutDe(e, pour, c), jouable: jouable(e, pour, c), poses: posesPour(e, pour, c), effet: EFFETS_MAGIE[c.id]?.texte || null })) },
    adversaire: { nom: A.nom, colonnes: A.colonnes, pv: A.pv, mana: A.mana, manaMax: A.manaMax, pioche: A.pioche.length, main: A.main.length,
      terrain: A.terrain.map(creature(ad)), soutiens: A.soutiens.map(soutien(false)), auras: auras(A) },
    journal: e.journal.filter(l => !l.prive || l.prive === pour).slice(-25).map(l => l.cote ? { ...l, cote: l.cote === pour ? "j" : "ia" } : l)
  };
}
