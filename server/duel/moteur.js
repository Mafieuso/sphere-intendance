/* Moteur des duels : règles, effets des cartes, tours.
   Tout se joue sur le serveur ; le navigateur ne reçoit qu'une « vue »
   (la main et la pioche adverses restent cachées).

   Règles :
   - 20 points de vie, deck de 20 cartes, 3 cartes en main (4 pour le second joueur) ;
   - chaque tour : +1 mana max (10 au plus), mana rechargé, 1 carte piochée ;
     pioche vide : fatigue (1, puis 2, puis 3… dégâts) ;
   - 5 personnages au plus sur le terrain, 1 Lieu, 1 Piège caché, 8 cartes en main ;
   - un personnage ne peut pas attaquer le tour où il arrive (sauf Lancelot) ;
   - un combat : les deux cartes s'infligent leur attaque, la défense sert de vie. */
import { RARETES } from "../regles.js";

export const LIMITES = { pv: 20, mana: 10, terrain: 5, main: 8, tourMax: 80 };
const ORDRE = Object.fromEntries(RARETES.map(r => [r.id, r.ordre]));

/* ---------- utilitaires ---------- */
const autre = (cote) => cote === "j" ? "ia" : "j";
const est = (c, id) => c && c.id === id;
const commence = (c, debut) => c && c.id.startsWith(debut);
const melanger = (t, alea = Math.random) => { for(let i = t.length - 1; i > 0; i--){ const k = Math.floor(alea() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; };
const noter = (e, texte, extra = {}) => { e.journal.push({ t: texte, tour: e.tour, ...extra }); if(e.journal.length > 60) e.journal.shift(); };

/* Fiche minimale d'une carte du catalogue. */
export const fiche = (c) => ({
  id: c._id || c.id, nom: c.nom, type: c.type || "personnage", faction: c.faction, rarete: c.rarete,
  magie: c.magie || "", element: c.element || null, cout: c.cout ?? 0,
  attaque: c.attaque ?? 0, defense: c.defense ?? 0, image: c.image || null
});

/* ---------- statistiques en jeu (auras comprises) ---------- */
function controle(J, filtre){ return J.terrain.filter(filtre).length + (J.lieu && filtre(J.lieu) ? 1 : 0); }

export function attaqueDe(e, cote, c){
  const J = e.joueurs[cote];
  let a = c.atk + c.temp.reduce((s, t) => s + (t.atk || 0), 0);
  if(est(c, "mal-zahareth") && J.terrain.some(x => est(x, "voxaris-zogratis"))) a += 3;
  if(est(c, "shigi-akawa") && J.terrain.some(x => est(x, "shinta-akawa"))) a += 2;
  if(est(c, "fidele-sombre-3") && controle(J, x => x !== c && x.faction === "spade")) a += 1;
  if(commence(c, "fidele-sombre")) a += J.terrain.filter(x => x !== c && est(x, "fidele-sombre-2")).length;
  if(est(c, "chevalier-mage-novice-3") && controle(J, x => x.faction === "clover" && ORDRE[x.rarete] >= 3)) a += 1;
  if(est(c, "chevalier-mage-2")) a += J.terrain.filter(x => commence(x, "chevalier-mage-novice")).length;
  if(est(J.lieu, "royaume-de-spade") && c.faction === "spade") a += 1;
  return Math.max(0, a);
}

export function defenseMaxDe(e, cote, c){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  let d = c.def + c.temp.reduce((s, t) => s + (t.def || 0), 0);
  if(c.faction === "clover") d -= A.terrain.filter(x => est(x, "voxaris-zogratis")).length;
  if(c.faction === "clover") d += 2 * J.terrain.filter(x => est(x, "charles-kira-clover")).length;
  if(est(c, "shinta-akawa") && J.terrain.some(x => est(x, "shigi-akawa"))) d += 2;
  if(est(c, "habitant-de-clover")) d += J.terrain.filter(x => x !== c && est(x, "habitant-de-clover")).length;
  if(commence(c, "chevalier-mage-novice")) d += J.terrain.filter(x => est(x, "chevalier-mage-2")).length;
  if(est(J.lieu, "royaume-de-clover") && c.faction === "clover") d += 1;
  return d;
}
export const defenseDe = (e, cote, c) => defenseMaxDe(e, cote, c) - c.blessures;

export function coutDe(e, cote, carte){
  const J = e.joueurs[cote];
  let k = carte.cout;
  if(carte.type === "magie") k -= J.terrain.filter(x => est(x, "rowan-vengeance")).length;
  if(carte.id === "habitant-de-clover" && est(J.lieu, "royaume-de-clover")) k -= 1;
  return Math.max(0, k);
}

/* ---------- création ---------- */
export function creerDuel({ deckJ, deckIA, nomJ, nomIA, niveau, entrainement = false, alea = Math.random }){
  const joueur = (nom, deck) => ({ nom, pv: LIMITES.pv, manaMax: 0, mana: 0, pioche: melanger(deck.map(fiche), alea),
    main: [], terrain: [], lieu: null, secret: null, cimetiere: [], fatigue: 0, xonnoth: false });
  const e = { tour: 1, actif: "j", fini: false, gagnant: null, niveau, entrainement, uid: 1, journal: [],
    joueurs: { j: joueur(nomJ, deckJ), ia: joueur(nomIA, deckIA) }, debut: Date.now() };
  for(let i = 0; i < 3; i++) piocher(e, "j", true);
  for(let i = 0; i < 4; i++) piocher(e, "ia", true);
  noter(e, "Le duel commence !");
  debutTour(e, "j");
  return e;
}

function piocher(e, cote, silencieux = false){
  const J = e.joueurs[cote];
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
  if(!silencieux && cote === "j") noter(e, `Tu pioches ${c.nom}.`, { cote, type: "pioche" });
  return c;
}

/* ---------- dégâts et morts ---------- */
function infliger(e, cote, c, montant, { source = null, coteSource = null, combat = false } = {}){
  if(montant <= 0 || !c) return 0;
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
  if(source){ c.dernierCoup = { uid: source.uid, cote: coteSource }; }
  if(combat && est(source, "serpent")) c.poison = coteSource;
  return m;
}

function blesserHeros(e, cote, n){
  if(n <= 0) return;
  e.joueurs[cote].pv -= n;
}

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
  J.cimetiere.push(c.id);
  noter(e, `${c.nom} est détruit${cause ? " " + cause : ""}.`, { cote, type: "mort", uid: c.uid });
  /* Xonnoth grandit à chaque carte détruite */
  for(const k of ["j", "ia"]) for(const x of e.joueurs[k].terrain) if(est(x, "xonnoth")){ x.atk += 1; x.def += 1; }
  /* Derniers souffles */
  const tueur = c.dernierCoup && trouver(e, c.dernierCoup.uid);
  if(est(c, "mal-zahareth") && tueur){
    infliger(e, tueur.cote, tueur.c, 3);
    noter(e, `Dernier souffle de Mal'Zahareth : 3 dégâts à ${tueur.c.nom}.`, { cote, type: "effet" });
  }
  if(est(c, "champignon") && tueur){
    tueur.c.atk = Math.max(0, tueur.c.atk - 1);
    noter(e, `Spores : ${tueur.c.nom} perd 1 d'attaque.`, { cote, type: "effet" });
  }
}

export function resoudreMorts(e){
  for(let garde = 0; garde < 20; garde++){
    let mort = null;
    for(const cote of ["j", "ia"]){
      const c = e.joueurs[cote].terrain.find(x => defenseDe(e, cote, x) <= 0);
      if(c){ mort = { c, cote }; break; }
    }
    if(!mort) break;
    retirerDuTerrain(e, mort.cote, mort.c);
  }
  verifierFin(e);
}

function verifierFin(e){
  if(e.fini) return;
  const j = e.joueurs.j.pv <= 0, ia = e.joueurs.ia.pv <= 0;
  if(j || ia){
    e.fini = true;
    e.gagnant = j && ia ? null : j ? "ia" : "j";
    noter(e, e.gagnant === "j" ? "Victoire !" : e.gagnant === "ia" ? "Défaite…" : "Égalité.", { type: "fin" });
  }else if(e.tour > LIMITES.tourMax){
    e.fini = true; e.gagnant = null;
    noter(e, "Le duel s'éternise : égalité.", { type: "fin" });
  }
}

/* ---------- ciblage ---------- */
const CIBLES_MAGIE = { "magie-terre": "allie", "magie-eau": "allie", "magie-lumiere": "allie", "magie-temps": "allie",
  "magie-feu": "ennemi", "magie-tenebres": "ennemi", "magie-vent": "vent" };
export const cibleRequise = (carte) => carte.type === "magie" ? (CIBLES_MAGIE[carte.id] || null) : null;

export function ciblesPour(e, cote, carte){
  const genre = cibleRequise(carte);
  if(!genre) return [];
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const libre = (x) => x.immunise !== cote && !x.immunise ? true : x.immunise === cote;
  if(genre === "allie") return J.terrain.map(x => x.uid);
  if(genre === "ennemi") return A.terrain.filter(x => !x.immunise).map(x => x.uid);
  if(genre === "vent") return A.terrain.filter(x => !x.immunise && x.cout <= 2 && !est(x, "golem")).map(x => x.uid);
  void libre;
  return [];
}

export function jouable(e, cote, carte){
  const J = e.joueurs[cote];
  if(e.fini || e.actif !== cote) return false;
  if(coutDe(e, cote, carte) > J.mana) return false;
  if(carte.type === "personnage" && J.terrain.length >= LIMITES.terrain) return false;
  if(carte.id === "magie-piege" && J.secret) return false;
  if(cibleRequise(carte) && !ciblesPour(e, cote, carte).length) return false;
  return true;
}

function plusFaible(e, cote){
  const t = e.joueurs[cote].terrain;
  if(!t.length) return null;
  return t.reduce((m, x) => defenseDe(e, cote, x) < defenseDe(e, cote, m) ? x : m, t[0]);
}

export function ciblesAttaque(e, cote, c){
  if(e.fini || e.actif !== cote || !c || c.attaques <= 0) return [];
  const ad = autre(cote);
  if(est(c, "sanglier-corrompu")){
    const f = plusFaible(e, ad);
    if(f) return [f.uid];
  }
  return [...e.joueurs[ad].terrain.map(x => x.uid), "heros"];
}

export function ciblesSacrifice(e, cote, c){
  if(e.fini || e.actif !== cote || !est(c, "servant-sombre")) return [];
  return e.joueurs[cote].terrain.filter(x => x !== c && x.faction === "spade").map(x => x.uid);
}

/* ---------- jouer une carte ---------- */
function poserPersonnage(e, cote, carte){
  const J = e.joueurs[cote], A = e.joueurs[autre(cote)];
  const c = { ...carte, atk: carte.attaque, def: carte.defense, blessures: 0, temp: [], attaques: 0, poison: null };
  if(est(c, "lancelot")) c.attaques = 1;
  J.terrain.push(c);
  noter(e, `${J.nom} pose ${c.nom}.`, { cote, type: "pose", uid: c.uid });
  if(est(A.lieu, "royaume-de-spade")){ c.blessures += 1; noter(e, `Terre maudite : ${c.nom} perd 1 de défense.`, { cote, type: "effet" }); }

  if(est(c, "voxaris-zogratis")){
    for(const x of J.terrain) if(x.faction === "spade") x.atk += 2;
    noter(e, "Couronne des Zogratis : vos cartes Spade gagnent +2 d'attaque.", { cote, type: "effet" });
  }
  if(est(c, "merydvia-zogratis")){
    for(const x of [...A.terrain]) infliger(e, autre(cote), x, 2, { source: c, coteSource: cote });
    noter(e, "Brasier secret : 2 dégâts à chaque carte adverse.", { cote, type: "effet" });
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
  if(est(c, "asdrael")){
    noter(e, `Asdrael espionne : ${A.main.map(x => x.nom).join(", ") || "main vide"}.`, { cote, type: "effet", prive: cote });
  }
  if(est(c, "charles-kira-clover")){
    for(const x of J.terrain) if(est(x, "habitant-de-clover")) x.atk += 1;
    noter(e, "Décret royal : vos cartes Clover sont protégées.", { cote, type: "effet" });
  }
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

function lancerMagie(e, cote, carte, cibleUid){
  const J = e.joueurs[cote], ad = autre(cote), A = e.joueurs[ad];
  const cible = cibleUid != null ? trouver(e, cibleUid)?.c : null;
  const finTour = { joueur: cote, moment: "fin" }, prochain = { joueur: cote, moment: "debut" };
  noter(e, `${J.nom} lance ${carte.nom}${cible ? ` sur ${cible.nom}` : ""}.`, { cote, type: "magie", uid: cible?.uid, element: carte.element });
  switch(carte.id){
    case "magie-terre": cible.temp.push({ def: cible.magie === "Terre" ? 3 : 2, ...prochain }); break;
    case "magie-vent":
      A.terrain = A.terrain.filter(x => x !== cible);
      if(A.main.length < LIMITES.main) A.main.push({ ...fiche(cible), uid: e.uid++ });
      else A.cimetiere.push(cible.id);
      piocher(e, cote);
      break;
    case "magie-eau": cible.blessures = 0; cible.immunise = cote; break;
    case "magie-feu": {
      const n = 2 + J.terrain.filter(x => est(x, "merydvia-zogratis")).length;
      infliger(e, ad, cible, n);
      resoudreMorts(e);
      if(!A.terrain.includes(cible) && A.terrain.length){
        const autreC = A.terrain[Math.floor(Math.random() * A.terrain.length)];
        infliger(e, ad, autreC, 1);
        noter(e, `Les flammes se propagent : 1 dégât à ${autreC.nom}.`, { cote, type: "effet" });
      }
      break;
    }
    case "magie-lumiere":
      cible.temp = cible.temp.filter(t => (t.atk || 0) >= 0 && (t.def || 0) >= 0);
      cible.poison = null;
      cible.temp.push({ atk: 1, def: 1, ...finTour });
      break;
    case "magie-tenebres":
      cible.temp.push({ atk: -2, ...prochain });
      for(const x of J.terrain) if(x.faction === "spade") x.temp.push({ atk: 1, ...finTour });
      break;
    case "magie-temps": cible.attaques += 1; cible.epuise = true; break;
    case "magie-piege": break;
    default: break;
  }
}

export function jouerCarte(e, cote, index, cibleUid = null){
  const J = e.joueurs[cote];
  const carte = J.main[index];
  if(!carte) return { erreur: "Carte introuvable." };
  if(!jouable(e, cote, carte)) return { erreur: "Tu ne peux pas jouer cette carte maintenant." };
  if(cibleRequise(carte) && !ciblesPour(e, cote, carte).includes(cibleUid)) return { erreur: "Choisis une cible valide." };
  J.mana -= coutDe(e, cote, carte);
  J.main.splice(index, 1);
  if(carte.type === "personnage") poserPersonnage(e, cote, carte);
  else if(carte.type === "lieu"){
    if(J.lieu) J.cimetiere.push(J.lieu.id);
    J.lieu = carte;
    noter(e, `${J.nom} installe le lieu ${carte.nom}.`, { cote, type: "lieu" });
  }else if(carte.id === "magie-piege"){
    J.secret = carte;
    noter(e, `${J.nom} pose une carte face cachée…`, { cote, type: "secret" });
  }else{
    lancerMagie(e, cote, carte, cibleUid);
    J.cimetiere.push(carte.id);
  }
  resoudreMorts(e);
  return { ok: true };
}

/* ---------- attaquer ---------- */
export function attaquer(e, cote, uid, cible){
  const J = e.joueurs[cote], ad = autre(cote), A = e.joueurs[ad];
  const c = J.terrain.find(x => x.uid === uid);
  if(!c) return { erreur: "Attaquant introuvable." };
  const permises = ciblesAttaque(e, cote, c);
  if(!permises.includes(cible)) return { erreur: c.attaques > 0 ? "Cible impossible." : "Cette carte ne peut pas encore attaquer." };
  c.attaques -= 1;

  /* Piège caché de l'adversaire */
  if(A.secret){
    const p = A.secret; A.secret = null; A.cimetiere.push(p.id);
    c.blessures += 3;
    noter(e, `Piège ! ${c.nom} perd 3 de défense et s'arrête net.`, { cote: ad, type: "piege", uid: c.uid });
    resoudreMorts(e);
    return { ok: true };
  }

  let t = cible === "heros" ? null : A.terrain.find(x => x.uid === cible);
  if(t && est(t, "shigi-akawa")){
    const shinta = A.terrain.find(x => est(x, "shinta-akawa"));
    if(shinta){ t = shinta; noter(e, "Shinta s'interpose pour protéger son frère !", { cote: ad, type: "effet" }); }
  }
  let force = attaqueDe(e, cote, c);
  if(t){
    if(est(c, "lancelot") && attaqueDe(e, ad, t) > attaqueDe(e, cote, c)) force += 2;
    if((est(c, "sanglier-corrompu") || est(c, "requin-des-mers")) && t.blessures > 0) force += est(c, "requin-des-mers") ? 2 : 1;
  }

  if(!t){
    blesserHeros(e, ad, force);
    noter(e, `${c.nom} frappe ${A.nom} : ${force} dégât${force > 1 ? "s" : ""}.`, { cote, type: "frappe", uid: c.uid, cible: "heros", n: force });
    verifierFin(e);
    return { ok: true };
  }

  const riposte = attaqueDe(e, ad, t);
  const premier = est(c, "shigi-akawa") && t.faction === "spade";
  const fait = infliger(e, ad, t, force, { source: c, coteSource: cote, combat: true });
  noter(e, `${c.nom} attaque ${t.nom} : ${fait} dégât${fait > 1 ? "s" : ""}.`, { cote, type: "combat", uid: c.uid, cible: t.uid, n: fait });
  if(!(premier && defenseDe(e, ad, t) <= 0)){
    const recu = infliger(e, cote, c, riposte, { source: t, coteSource: ad, combat: true });
    if(recu) noter(e, `${t.nom} riposte : ${recu} dégât${recu > 1 ? "s" : ""}.`, { cote: ad, type: "riposte", uid: t.uid, cible: c.uid, n: recu });
  }
  const tue = defenseDe(e, ad, t) <= 0;
  resoudreMorts(e);
  if(tue && est(c, "requin-des-mers") && J.terrain.includes(c) && !c.frenesie){
    c.frenesie = true; c.attaques += 1;
    noter(e, "Frénésie : le Requin peut attaquer de nouveau !", { cote, type: "effet" });
  }
  return { ok: true };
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
function expirer(e, joueur, moment){
  for(const k of ["j", "ia"]) for(const x of e.joueurs[k].terrain) x.temp = x.temp.filter(t => !(t.joueur === joueur && t.moment === moment));
}

function debutTour(e, cote){
  const J = e.joueurs[cote], ad = autre(cote);
  J.manaMax = Math.min(LIMITES.mana, J.manaMax + 1);
  J.mana = J.manaMax;
  expirer(e, cote, "debut");
  for(const k of ["j", "ia"]) for(const x of e.joueurs[k].terrain){
    x.bouclier = false; x.protege = false;
    if(x.immunise === cote) x.immunise = null;
  }
  for(const x of e.joueurs[ad].terrain) if(x.poison === cote){
    x.blessures += 1;
    noter(e, `Le venin ronge ${x.nom} : 1 de défense en moins.`, { cote: ad, type: "poison", uid: x.uid });
  }
  for(const x of J.terrain){ x.attaques = x.epuise ? 0 : 1; x.epuise = false; x.frenesie = false; }
  piocher(e, cote);
  resoudreMorts(e);
}

export function finirTour(e, cote){
  if(e.fini || e.actif !== cote) return { erreur: "Ce n'est pas ton tour." };
  expirer(e, cote, "fin");
  e.actif = autre(cote);
  e.tour += 1;
  resoudreMorts(e);
  if(!e.fini) debutTour(e, e.actif);
  return { ok: true };
}

export function action(e, cote, a = {}){
  if(e.fini) return { erreur: "Le duel est terminé." };
  if(e.actif !== cote) return { erreur: "Ce n'est pas ton tour." };
  switch(a.type){
    case "jouer": return jouerCarte(e, cote, Number(a.index), a.cible ?? null);
    case "attaquer": return attaquer(e, cote, Number(a.uid), a.cible === "heros" ? "heros" : Number(a.cible));
    case "sacrifier": return sacrifier(e, cote, Number(a.uid), Number(a.cible));
    case "finTour": return finirTour(e, cote);
    default: return { erreur: "Action inconnue." };
  }
}

/* ---------- vue envoyée au navigateur ---------- */
export function vue(e, pour = "j"){
  const ad = autre(pour);
  const creature = (cote) => (c) => ({
    uid: c.uid, id: c.id, nom: c.nom, faction: c.faction, rarete: c.rarete, image: c.image, magie: c.magie,
    attaque: attaqueDe(e, cote, c), defense: defenseDe(e, cote, c), defenseMax: defenseMaxDe(e, cote, c),
    blesse: c.blessures > 0, poison: !!c.poison, immunise: !!c.immunise,
    attaques: cote === pour ? c.attaques : 0,
    cibles: cote === pour ? ciblesAttaque(e, cote, c) : [],
    sacrifice: cote === pour ? ciblesSacrifice(e, cote, c) : []
  });
  const J = e.joueurs[pour], A = e.joueurs[ad];
  return {
    tour: e.tour, actif: e.actif === pour ? "moi" : "adversaire", fini: e.fini,
    gagnant: e.gagnant == null ? null : e.gagnant === pour ? "moi" : "adversaire",
    niveau: e.niveau, entrainement: e.entrainement, factionAdv: pour === "j" ? (e.factionIA || null) : null,
    moi: { nom: J.nom, pv: J.pv, mana: J.mana, manaMax: J.manaMax, pioche: J.pioche.length, fatigue: J.fatigue,
      lieu: J.lieu, secret: J.secret ? J.secret.nom : null, terrain: J.terrain.map(creature(pour)),
      main: J.main.map((c) => ({ ...c, coutActuel: coutDe(e, pour, c), jouable: jouable(e, pour, c), cible: cibleRequise(c), cibles: ciblesPour(e, pour, c) })) },
    adversaire: { nom: A.nom, pv: A.pv, mana: A.mana, manaMax: A.manaMax, pioche: A.pioche.length, main: A.main.length,
      lieu: A.lieu, secret: !!A.secret, terrain: A.terrain.map(creature(ad)) },
    journal: e.journal.filter(l => !l.prive || l.prive === pour).slice(-25)
  };
}
