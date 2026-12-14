/* IA des duels : à chaque étape, elle essaie chaque action possible sur une copie
   de la partie, garde celle qui améliore le plus sa position, et recommence
   jusqu'à ce que rien ne soit plus rentable ; alors elle finit son tour.
   - Apprenti : se trompe souvent (choix au hasard parmi les actions utiles) ;
   - Chevalier : prend la meilleure action immédiate ;
   - Souverain : regarde aussi la meilleure suite d'actions (deux coups d'avance). */
import { preludeXelor, action, attaqueDe, defenseDe, jouable, posesPour, ciblesSacrifice, phaseAttaque } from "./moteur.js";

const VALEUR_CARTE = { "voxaris-zogratis": 4, "charles-kira-clover": 3, "rowan-vengeance": 2, "golem": 2, "xonnoth": 2 };

/* Valeur d'une position, après les frappes de fin de tour de chacun (sans nouvelles cartes). */
export function evaluer(e, cote){
  if(e.fini || e.actif !== cote) return evaluerStatique(e, cote);
  const k = structuredClone(e);
  k.observe = false;
  const ad = cote === "j" ? "ia" : "j";
  phaseAttaque(k, cote);
  if(!k.fini){
    /* les cartes adverses frapperont à leur tour */
    for(const c of k.joueurs[ad].terrain) c.attaques = 1;
    phaseAttaque(k, ad);
  }
  return evaluerStatique(k, cote);
}

function evaluerStatique(e, cote){
  const ad = cote === "j" ? "ia" : "j";
  if(e.fini) return e.gagnant === cote ? 10000 : e.gagnant === ad ? -10000 : 0;
  const M = e.joueurs[cote], A = e.joueurs[ad];
  const force = (k, c) => {
    const a = attaqueDe(e, k, c), d = Math.max(0, defenseDe(e, k, c));
    return 1.6 + a * 1.1 + d * 0.9 + Math.sqrt(a * d) * 0.6 + (VALEUR_CARTE[c.id] || 0) + (c.poison ? -0.8 : 0);
  };
  let s = 0;
  for(const c of M.terrain) s += force(cote, c) * (c.rang === 0 ? 1 : .8);
  for(const c of A.terrain) s -= force(ad, c) * (c.rang === 0 ? 1.05 : .85);
  /* la vie compte de plus en plus quand elle baisse */
  const vie = (pv) => pv * 0.9 + (pv <= 10 ? (10 - pv) * -0.5 : 0) + (pv <= 5 ? (5 - pv) * -1.2 : 0);
  s += vie(M.pv) - vie(A.pv);
  s += M.main.length * 0.45 - A.main.length * 0.3;
  if(M.lieu) s += 2.5;
  s += M.soutiens.filter(x => x.id === "magie-piege").length * 1.5;
  return s;
}

/* Toutes les actions possibles pour un côté. */
export function actionsPossibles(e, cote){
  const J = e.joueurs[cote];
  const liste = [];
  J.main.forEach((c, index) => {
    if(!jouable(e, cote, c)) return;
    for(const p of posesPour(e, cote, c)) liste.push({ type: "jouer", index, ligne: p.ligne, rang: p.rang });
  });
  for(const c of J.terrain) for(const cible of ciblesSacrifice(e, cote, c)) liste.push({ type: "sacrifier", uid: c.uid, cible });
  return liste;
}

/* Copie de la partie où l'IA ne connaît pas le piège adverse. */
function copie(e, cote){
  const k = structuredClone(e);
  k.journal = [];
  k.observe = false;
  const ad = cote === "j" ? "ia" : "j";
  k.joueurs[ad].soutiens = k.joueurs[ad].soutiens.filter(x => x.id !== "magie-piege");
  return k;
}

function essayer(e, cote, a){
  const k = copie(e, cote);
  const r = action(k, cote, a);
  if(r.erreur) return null;
  return k;
}

function meilleure(e, cote, profondeur){
  let top = null;
  for(const a of actionsPossibles(e, cote)){
    const k = essayer(e, cote, a);
    if(!k) continue;
    let s = evaluer(k, cote);
    if(profondeur > 1 && !k.fini){
      const suite = meilleure(k, cote, profondeur - 1);
      if(suite && suite.score > s) s = s + (suite.score - s) * 0.9;
    }
    if(!top || s > top.score) top = { a, score: s };
  }
  return top;
}

/* Choisit la prochaine action de l'IA, ou { type: "finTour" }. */
export function choisir(e, cote, niveau = "chevalier"){
  const base = evaluer(copie(e, cote), cote);
  if(niveau === "apprenti"){
    const utiles = [];
    for(const a of actionsPossibles(e, cote)){
      const k = essayer(e, cote, a);
      if(k){ const s = evaluer(k, cote); if(s > base + 0.3) utiles.push({ a, s }); }
    }
    if(!utiles.length || Math.random() < 0.12) return { type: "finTour" };
    utiles.sort((x, y) => y.s - x.s);
    /* la moitié du temps le meilleur coup, sinon un coup utile au hasard */
    return Math.random() < 0.5 ? utiles[0].a : utiles[Math.floor(Math.random() * utiles.length)].a;
  }
  const actions = actionsPossibles(e, cote).length;
  const top = meilleure(e, cote, niveau === "souverain" && actions <= 14 ? 2 : 1);
  if(!top || top.score <= base + 0.15) return { type: "finTour" };
  return top.a;
}

/* Joue tout le tour de l'IA. Renvoie la liste des actions jouées. */
export function jouerTourIA(e, cote = "ia", { apres = () => {} } = {}){
  const faites = [];
  for(let garde = 0; garde < 30 && !e.fini && e.actif === cote; garde++){
    const a = choisir(e, cote, e.niveau);
    const r = action(e, cote, a);
    if(r.erreur){ action(e, cote, { type: "finTour" }); faites.push({ type: "finTour" }); apres(); break; }
    faites.push(a);
    apres();
    if(a.type === "finTour") break;
  }
  if(!e.fini && e.actif === cote){ action(e, cote, { type: "finTour" }); faites.push({ type: "finTour" }); apres(); }
  return faites;
}

/* Un tour joué par Xelor Mordriss pour son propriétaire : déploiement, vol,
   puis la main jouée au meilleur niveau, et fin du tour. */
export function tourXelor(e, cote, { apres = () => {} } = {}){
  if(!e.autopilote?.[cote] || e.actif !== cote || e.fini) return { erreur: "Xelor ne contrôle pas ce tour." };
  const niveau = e.niveau;
  e.pilotage = true; e.niveau = e.xelorPhase?.[cote] === 3 ? "souverain" : "chevalier";
  try{
    const r = preludeXelor(e, cote);
    apres();
    if(r?.passe){ if(!e.fini && e.actif === cote){ action(e, cote, { type: "finTour" }); apres(); } }
    else jouerTourIA(e, cote, { apres });
  }finally{ e.pilotage = false; e.niveau = niveau; }
  return { ok: true };
}
