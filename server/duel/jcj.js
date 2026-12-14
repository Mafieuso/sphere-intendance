/* Duels entre joueurs : file d'attente, parties, classement.
   - « amical » : n'importe quel deck valide (ou celui d'initiation), pas de cote.
   - « classe » : ton propre deck, la cote (Elo) monte ou descend.
   Le joueur qui commence occupe la place « j », l'autre la place « ia » du moteur.
   Chaque navigateur interroge /api/jcj/etat toutes les secondes et demie ;
   le serveur termine lui-même le tour d'un joueur qui dépasse 15 secondes. */
import { creerDuel, action, vue, fiche, observerEtapes, finirTour, colonnesValides, avecFinitions, finitionsDeck, armerXelor, marqueJournal, tempsCinematiques } from "./moteur.js";
import { estCache, boostersInfinis } from "../auth.js";
import { exemplaires, verifierDeck, deckInitiation } from "./decks.js";
import { progresser, jourDe } from "../progression.js";
import { tourXelor } from "./ia.js";
import { gagnerXP, XP_GAINS } from "../passe.js";
import { famille } from "./liens.js";
import { volerXelor, defenseReussie, xelorJoue, noterVol, compterPartieChampion, championActuel, XELOR } from "../champion.js";

export const RANGS_CLASSE = [
  { min: 0, nom: "Bronze", icone: "🜃", couleur: "#c0814a" },
  { min: 1100, nom: "Argent", icone: "🜄", couleur: "#c8d2dc" },
  { min: 1200, nom: "Or", icone: "🜂", couleur: "#ffd47a" },
  { min: 1350, nom: "Platine", icone: "✧", couleur: "#7fe6d6" },
  { min: 1500, nom: "Diamant", icone: "◆", couleur: "#7fb8ff" },
  { min: 1700, nom: "Légende", icone: "♛", couleur: "#ff7ae6" }
];
export const rangDe = (elo) => [...RANGS_CLASSE].reverse().find(r => elo >= r.min);
export const COTE_DEPART = 1000;

/* Nouvelle cote après une partie. K plus fort pendant les 10 premières parties. */
/* Gagner rapporte ce que prévoit l'Elo. Perdre coûte 1,5 fois ce que la victoire aurait rapporté :
   on perd plus vite qu'on ne monte, il faut vraiment mériter son rang. */
export const MULTIPLICATEUR_PERTE = 1.5;
export function nouvelleCote(a, b, score, joues = 99){
  const attendu = 1 / (1 + 10 ** ((b - a) / 400));
  const k = joues < 10 ? 48 : 32;
  if(score === 0) return Math.round(a - MULTIPLICATEUR_PERTE * k * (1 - attendu));
  return Math.round(a + k * (score - attendu));
}

const GAINS = { amical: { gain: 25, perte: 6 }, classe: { gain: 35, perte: 8 } };
const PARTIES_RECOMPENSEES = 10;
const DUREE_TOUR = 15000, MARGE = 5000, PAR_ETAPE = 1600, LECTURE_REGLES = 25000;
const PERIME = 12000;            /* un joueur de la file qui ne s'est pas manifesté depuis 12 s est retiré */
const ABSENCES_MAX = 3;          /* 3 tours manqués d'affilée = défaite */

const autre = (c) => c === "j" ? "ia" : "j";
const factionDe = (cartes) => {
  const n = { spade: 0, clover: 0 };
  for(const c of cartes) if(n[c.faction] != null) n[c.faction]++;
  return n.spade >= n.clover ? (n.spade ? "spade" : "clover") : "clover";
};

export function routesJcj(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, joueurPublic }){
  const catalogue = async () => (await col("cartes").find({ actif: true }));
  const lancerChrono = (e, etapes = 0, extra = 0) => { e.limiteTour = Date.now() + DUREE_TOUR + MARGE + etapes * PAR_ETAPE + extra; };
  const vueJcj = (m, cote) => ({ ...vue(m.e, cote), id: m._id, mode: m.mode, seq: m.e.seq || 0,
    resteMs: m.e.actif === cote && !m.e.fini && m.e.limiteTour ? Math.max(0, Math.min(DUREE_TOUR, m.e.limiteTour - MARGE - Date.now())) : null,
    coteAdv: m.cotes?.[autre(cote)] ?? null,
    spectateurs: m.public ? compteSpectateurs(m._id) : null,
    /* le Champion joue Xelor : son adversaire le sait, et sait ce qu'il risque de gagner */
    championAdv: m.champion?.cote === autre(cote), championMoi: m.champion?.cote === cote,
    champion: m.champion ? { ...m.champion, xelorDeck: !!m.xelor?.[m.champion.cote] } : null });
  const coteDe = (m, steamId) => m.a === steamId ? "j" : m.b === steamId ? "ia" : null;

  /* ---------- Spectateurs ----------
     Une partie du Champion devient publique dès qu'une carte Voxaris (n'importe quelle version) est sur le plateau :
     tout le monde peut alors la regarder, sans voir les mains. */
  const SPECTACLE_FIN = 90_000;   /* la partie reste visible 90 s après la fin */
  /* spectateurs : chaque navigateur qui regarde interroge la partie toutes les 1,5 s ; on compte ceux vus dans les 10 dernières s */
  const vus = new Map();
  function noterSpectateur(matchId, cle){
    if(!vus.has(matchId)) vus.set(matchId, new Map());
    vus.get(matchId).set(cle, Date.now());
  }
  function compteSpectateurs(matchId){
    const m = vus.get(matchId);
    if(!m) return 0;
    const limite = Date.now() - 10_000;
    for(const [k, t] of m) if(t < limite) m.delete(k);
    if(!m.size) vus.delete(matchId);
    return m.size;
  }
  async function ouvrirSpectacle(m){
    if(m.public || !m.champion || m.e.fini) return;
    const voxaris = ["j", "ia"].some(c => m.e.joueurs[c].terrain.some(x => famille(x.id) === "voxaris"));
    if(!voxaris) return;
    m.public = Date.now();
    await col("reglages").put({ _id: "spectacle", match: m._id, depuis: m.public });
  }
  async function spectacleActuel(){
    const s = await col("reglages").get("spectacle");
    if(!s?.match) return null;
    const m = await col("jcj").get(s.match);
    if(!m?.public) return null;
    if(m.e.fini && Date.now() - (m.finLe || m.public) > SPECTACLE_FIN) return null;
    return m;
  }
  const vueSpectateur = (m) => {
    const cote = m.champion?.cote || "j";
    const v = vueJcj(m, cote);
    v.mainCachee = v.moi.main.length;
    v.moi = { ...v.moi, main: [] };
    /* les lignes privées (cartes piochées, espionnage) restent secrètes pour les spectateurs */
    v.journal = v.journal.filter(l => !l.prive);
    v.spectateur = true;
    v.titreSpectacle = `${m.e.joueurs[cote].nom} (Champion) contre ${m.e.joueurs[autre(cote)].nom}`;
    return v;
  };
  const classeDe = (j) => j.classe || { elo: COTE_DEPART, joues: 0, gagnes: 0, serie: 0, pic: COTE_DEPART };

  async function partieDe(steamId){
    const p = await col("jcj_joueurs").get(steamId);
    if(!p?.match) return null;
    const m = await col("jcj").get(p.match);
    return m && coteDe(m, steamId) ? m : null;
  }

  /* Tour dépassé : le serveur le termine. Trois de suite et le joueur perd. */
  function verifierTemps(m){
    const e = m.e;
    if(e.fini || !e.limiteTour || Date.now() <= e.limiteTour) return false;
    const cote = e.actif;
    if(e.autopilote?.[cote]){ tourXelor(e, cote); lancerChrono(e, 6); e.seq = (e.seq || 0) + 1; return true; }
    e.absences = { j: 0, ia: 0, ...(e.absences || {}) };
    e.absences[cote] = (e.absences[cote] || 0) + 1;
    e.journal.push({ t: `Temps écoulé pour ${e.joueurs[cote].nom}.`, tour: e.tour, type: "effet" });
    if(e.absences[cote] >= ABSENCES_MAX){
      e.fini = true; e.gagnant = autre(cote); e.abandon = cote;
      e.journal.push({ t: `${e.joueurs[cote].nom} ne joue plus : ${e.joueurs[autre(cote)].nom} remporte le duel !`, tour: e.tour, type: "fin" });
    }else{
      finirTour(e, cote);
      lancerChrono(e, 3);
    }
    e.seq = (e.seq || 0) + 1;
    return true;
  }

  /* Fin de partie : cote, statistiques et poussière pour les deux joueurs, une seule fois. */
  async function finaliser(m){
    const e = m.e;
    if(!e.fini || e.recompenses) return;
    e.recompenses = {};
    const ids = { j: m.a, ia: m.b };
    const avant = {};
    for(const c of ["j", "ia"]) avant[c] = classeDe(await obtenirJoueur(ids[c])).elo;
    for(const c of ["j", "ia"]){
      e.recompenses[c] = await sousVerrou(ids[c], async () => {
        const j = await obtenirJoueur(ids[c]);
        const gagne = e.gagnant === c, egal = e.gagnant == null;
        const s = j.jcj ||= { joues: 0, gagnes: 0, serie: 0, meilleureSerie: 0, jour: null, recompensees: 0 };
        const jour = jourDe();
        if(s.jour !== jour){ s.jour = jour; s.recompensees = 0; }
        s.joues++;
        if(gagne){ s.gagnes++; s.serie++; s.meilleureSerie = Math.max(s.meilleureSerie, s.serie); } else s.serie = 0;
        let poussiere = 0;
        const limite = s.recompensees >= PARTIES_RECOMPENSEES;
        if(!limite && e.abandon !== c && !egal){
          poussiere = gagne ? GAINS[m.mode].gain : GAINS[m.mode].perte;
          if(gagne && m.initiation?.[c]) poussiere = Math.ceil(poussiere / 2);
          s.recompensees++;
          j.poussiere = (j.poussiere || 0) + poussiere;
        }
        let classe = null;
        if(m.mode === "classe"){
          const k = j.classe = classeDe(j);
          const ancien = k.elo;
          k.elo = Math.max(0, nouvelleCote(ancien, avant[autre(c)], gagne ? 1 : egal ? .5 : 0, k.joues));
          /* un Hacker dans la partie, ou un Hacker ou un Dev dans le deck d'en face : on ne perd pas de points */
          if(e.hacker || e.sansPerte?.[c]) k.elo = Math.max(ancien, k.elo);
          /* un compte à boosters illimités ne gagne jamais de points, et ses adversaires n'en perdent pas contre lui */
          if(boostersInfinis(ids[c])) k.elo = Math.min(ancien, k.elo);
          if(boostersInfinis(ids[autre(c)])) k.elo = Math.max(ancien, k.elo);
          k.joues++;
          if(gagne){ k.gagnes++; k.serie = (k.serie || 0) + 1; } else k.serie = 0;
          k.pic = Math.max(k.pic || COTE_DEPART, k.elo);
          classe = { avant: ancien, apres: k.elo, rang: rangDe(k.elo), rangAvant: rangDe(ancien) };
        }
        /* vaincre Xelor dans sa phase 2 : badge exclusif, et en classé une très grosse récompense */
        let xelor = null;
        if(e.xelorVaincu === c){
          j.stats = j.stats || {}; j.stats.xelorVaincu = (j.stats.xelorVaincu || 0) + 1;
          xelor = { badge: true };
          if(m.mode === "classe"){
            xelor.boosters = 5; xelor.poussiere = 500; xelor.points = 50;
            j.boosters = (j.boosters || 0) + 5;
            j.poussiere = (j.poussiere || 0) + 500;
            if(classe){ j.classe.elo += 50; j.classe.pic = Math.max(j.classe.pic, j.classe.elo); classe.apres = j.classe.elo; classe.rang = rangDe(j.classe.elo); }
          }
        }
        const notifs = gagne ? progresser(j, "duel") : [];
        /* XP du passe : pas pour celui qui abandonne, ni pour une partie trop courte (anti-triche entre amis) */
        let xpBase = e.abandon === c || egal || (e.tour || 0) < XP_GAINS.toursMinimum ? 0 : gagne ? XP_GAINS.duelJcjVictoire : XP_GAINS.duelJcjDefaite;
        if(m.mode === "classe") xpBase *= XP_GAINS.bonusClasse;
        const xp = gagnerXP(j, xpBase);
        await col("joueurs").put(j);
        return { gagne, poussiere, limite, serie: s.serie, classe, notifs, xelor, xp, joueur: joueurPublic(j), restantes: Math.max(0, PARTIES_RECOMPENSEES - s.recompensees) };
      });
    }
    /* Le Champion battu (même par abandon) après avoir posé Xelor sur le plateau : la carte change de main.
       Xelor resté dans le deck ou dans la main ne compte pas. */
    const perdant = e.gagnant ? autre(e.gagnant) : null;
    /* seul le Champion en titre est concerné (pas le propriétaire qui garde la carte quand le trône est vacant) */
    const ch = await championActuel(col);
    const estChampion = (cote) => !!ch && ids[cote] === ch.steamId;
    for(const cote of ["j", "ia"]) if(estChampion(cote) && xelorJoue(e, cote)) await compterPartieChampion(col, ids[cote]);
    /* gagner contre le Champion en jouant soi-même Xelor n'est pas légitime : pas de vol */
    /* … ni en jouant Hanma Hord, la carte Dev */
    const triche = perdant && estChampion(perdant) && xelorJoue(e, perdant) ? (xelorJoue(e, e.gagnant) ? "xelor" : e.hanmaPose?.[e.gagnant] ? "hanma" : null) : null;
    if(triche){
      await noterVol(col, { le: Date.now(), gagnantId: ids[e.gagnant], gagnant: e.joueurs[e.gagnant].nom, perdantId: ids[perdant], perdant: e.joueurs[perdant].nom, valide: false, raison: triche === "xelor" ? "Xelor joué contre le Champion" : "Hanma Hord joué contre le Champion", partie: m._id });
      e.recompenses[e.gagnant].vol = { refuse: true, par: triche };
    }else if(perdant && estChampion(perdant) && xelorJoue(e, perdant)){
      const vol = await volerXelor({ col, obtenirJoueur, sousVerrou }, ids[perdant], ids[e.gagnant]);
      if(vol){
        await noterVol(col, { le: Date.now(), gagnantId: ids[e.gagnant], gagnant: vol.nomG, perdantId: ids[perdant], perdant: vol.nomP, valide: true, partie: m._id });
        e.recompenses[e.gagnant].vol = { gagne: true, finition: vol.finition, de: vol.nomP };
        e.recompenses[perdant].vol = { perdu: true, par: vol.nomG };
      }
    }else if(e.gagnant && estChampion(e.gagnant) && xelorJoue(e, e.gagnant)) await defenseReussie(col, ids[e.gagnant]);
  }

  /* Deux joueurs compatibles dans la file : la partie commence. */
  async function apparier(){
    return sousVerrou("jcj-file", async () => {
      const maintenant = Date.now();
      const file = [];
      for(const x of await col("jcj_file").find()){
        if(maintenant - x.vu > PERIME) await col("jcj_file").del(x._id);
        else file.push(x);
      }
      file.sort((a, b) => a.depuis - b.depuis);
      for(let i = 0; i < file.length; i++) for(let k = i + 1; k < file.length; k++){
        const A = file[i], B = file[k];
        if(A.mode !== B.mode || A._id === B._id) continue;
        if(A.mode === "classe"){
          const attente = (maintenant - Math.min(A.depuis, B.depuis)) / 1000;
          if(attente < 60 && Math.abs(A.elo - B.elo) > 150 + attente * 10) continue;
        }
        await creerPartie(A, B);
        return true;
      }
      return false;
    });
  }

  async function creerPartie(A, B){
    const cat = await catalogue();
    const parId = Object.fromEntries(cat.map(c => [c._id, c]));
    const [premier, second] = Math.random() < .5 ? [A, B] : [B, A];
    const deck = (x) => avecFinitions(x.ids.map(id => parId[id]), x.fins).filter(Boolean);
    const e = creerDuel({ deckJ: deck(premier), deckIA: deck(second), nomJ: premier.nom, nomIA: second.nom, niveau: "jcj",
      colonnesJ: premier.colonnes, colonnesIA: second.colonnes });
    armerXelor(e, cat);
    e.catalogue = Object.fromEntries([...premier.ids, ...second.ids].filter(id => parId[id]).map(id => [id, fiche(parId[id])]));
    e.factions = { j: factionDe(deck(premier)), ia: factionDe(deck(second)) };
    e.seq = 1;
    lancerChrono(e, 0, LECTURE_REGLES);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const ch = await championActuel(col);
    const coteChampion = ch?.steamId === premier._id ? "j" : ch?.steamId === second._id ? "ia" : null;
    const m = { _id: id, e, a: premier._id, b: second._id, mode: A.mode, cree: Date.now(),
      champion: coteChampion ? { cote: coteChampion, nom: ch.nom, defenses: ch.defenses, joursRegne: ch.joursRegne } : null,
      xelor: { j: (premier.ids || []).includes(XELOR), ia: (second.ids || []).includes(XELOR) },
      initiation: { j: premier.initiation, ia: second.initiation },
      cotes: A.mode === "classe" ? { j: premier.elo, ia: second.elo } : null };
    await col("jcj").put(m);
    for(const x of [A, B]){
      await col("jcj_joueurs").put({ _id: x._id, match: id });
      await col("jcj_file").del(x._id);
    }
    return m;
  }

  /* ---------- routes ---------- */
  app.get("/api/jcj/infos", connecte, asyncRoute(async (req, res) => {
    const j = await obtenirJoueur(req.session.steamId);
    const k = classeDe(j);
    const file = (await col("jcj_file").find()).filter(x => Date.now() - x.vu < PERIME);
    res.json({ classe: { ...k, rang: rangDe(k.elo) }, jcj: j.jcj || { joues: 0, gagnes: 0, serie: 0 }, rangs: RANGS_CLASSE,
      enFile: { amical: file.filter(x => x.mode === "amical").length, classe: file.filter(x => x.mode === "classe").length } });
  }));

  /* Qui attend un adversaire en ce moment (sans soi-même) : sert à l'alerte de la barre du haut et au salon. */
  app.get("/api/jcj/attente", asyncRoute(async (req, res) => {
    const moi = req.session?.steamId;
    const sp = await spectacleActuel().catch(() => null);
    const file = (await col("jcj_file").find()).filter(x => Date.now() - x.vu < PERIME);
    const autres = file.filter(x => x._id !== moi).sort((a, b) => a.depuis - b.depuis);
    res.json({
      amical: autres.filter(x => x.mode === "amical").length, classe: autres.filter(x => x.mode === "classe").length,
      moiEnFile: file.some(x => x._id === moi),
      spectacle: sp && !sp.e.fini && sp.a !== moi && sp.b !== moi ? { id: sp._id, titre: vueSpectateur(sp).titreSpectacle } : null,
      joueurs: autres.slice(0, 6).map(x => ({ nom: x.nom || "Joueur", mode: x.mode, depuis: x.depuis, rang: x.mode === "classe" ? rangDe(x.elo) : null }))
    });
  }));

  /* La partie du Champion en cours, si elle est ouverte aux spectateurs. */
  app.get("/api/jcj/spectacle", asyncRoute(async (req, res) => {
    const m = await spectacleActuel();
    if(!m) return res.json({ partie: null });
    const moi = req.session?.steamId;
    res.json({ partie: { id: m._id, titre: vueSpectateur(m).titreSpectacle, fini: !!m.e.fini, joueur: moi === m.a || moi === m.b } });
  }));

  app.get("/api/jcj/regarder", asyncRoute(async (req, res) => {
    const m = await col("jcj").get(String(req.query.id || ""));
    if(!m?.public) return erreur(res, 404, "Cette partie n'est pas ouverte aux spectateurs.");
    const moi = req.session?.steamId;
    if(moi !== m.a && moi !== m.b) noterSpectateur(m._id, moi || `ip:${req.ip}`);
    res.json({ partie: vueSpectateur(m) });
  }));

  app.get("/api/jcj/classement", asyncRoute(async (req, res) => {
    const tous = (await col("joueurs").find()).filter(j => j.classe?.joues > 0 && !estCache(j._id));
    tous.sort((a, b) => b.classe.elo - a.classe.elo);
    res.json({ classement: tous.slice(0, 25).map((j, i) => ({ place: i + 1, steamId: j._id, nom: j.nom || "Inconnu", elo: j.classe.elo,
      rang: rangDe(j.classe.elo), joues: j.classe.joues, gagnes: j.classe.gagnes })) });
  }));

  app.post("/api/jcj/file", connecte, asyncRoute(async (req, res) => {
    const id = req.session.steamId;
    const mode = req.body?.mode === "classe" ? "classe" : "amical";
    const initiation = mode === "amical" && req.body?.deck === "initiation";
    const r = await sousVerrou("jcj-file", async () => {
      if(await partieDe(id).then(m => m && !m.e.fini)) return { erreur: "Tu as déjà une partie en cours." };
      const [j, cat] = await Promise.all([obtenirJoueur(id), catalogue()]);
      let ids;
      if(initiation) ids = deckInitiation(cat);
      else{
        ids = j.deck || [];
        const erreurs = verifierDeck(ids, cat, exemplaires(j.collection));
        if(erreurs.length) return { erreur: mode === "classe" ? `Le classé se joue avec ton propre deck : ${erreurs[0]}` : erreurs[0] };
      }
      await col("jcj_file").put({ _id: id, mode, ids, fins: initiation ? null : finitionsDeck(ids, j.collection), initiation, colonnes: colonnesValides(req.body?.colonnes),
        nom: j.nom || "Joueur", elo: classeDe(j).elo, depuis: Date.now(), vu: Date.now() });
      return { ok: true };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    await apparier();
    res.json(await etat(id));
  }));

  app.post("/api/jcj/quitter-file", connecte, asyncRoute(async (req, res) => {
    await sousVerrou("jcj-file", () => col("jcj_file").del(req.session.steamId));
    res.json({ ok: true });
  }));

  async function etat(id){
    const m = await partieDe(id);
    if(m){
      return sousVerrou("jcj:" + m._id, async () => {
        const k = await col("jcj").get(m._id);
        if(verifierTemps(k)){ await finaliser(k); if(k.e.fini) k.finLe ||= Date.now(); await col("jcj").put(k); }
        const cote = coteDe(k, id);
        return { statut: "partie", partie: vueJcj(k, cote), recompense: k.e.fini ? k.e.recompenses?.[cote] || null : null };
      });
    }
    const f = await col("jcj_file").get(id);
    if(f){
      f.vu = Date.now();
      await col("jcj_file").put(f);
      if(await apparier()) return etat(id);
      return { statut: "file", mode: f.mode, depuis: f.depuis };
    }
    return { statut: "aucun" };
  }

  app.get("/api/jcj/etat", connecte, asyncRoute(async (req, res) => res.json(await etat(req.session.steamId))));

  app.post("/api/jcj/action", connecte, asyncRoute(async (req, res) => {
    const id = req.session.steamId;
    const m0 = await partieDe(id);
    if(!m0) return erreur(res, 400, "Aucune partie en cours.");
    const r = await sousVerrou("jcj:" + m0._id, async () => {
      const m = await col("jcj").get(m0._id);
      const e = m.e, cote = coteDe(m, id);
      let a = req.body || {};
      if(a.type !== "abandon" && verifierTemps(m)){
        await finaliser(m); await col("jcj").put(m);
        return { partie: vueJcj(m, cote), etapes: [], tempsEcoule: true, recompense: e.fini ? e.recompenses?.[cote] : null };
      }
      const etapes = [];
      let res1;
      if(a.type === "abandon"){
        if(e.fini) return { erreur: "Le duel est déjà terminé." };
        e.fini = true; e.gagnant = autre(cote); e.abandon = cote;
        e.journal.push({ t: `${e.joueurs[cote].nom} abandonne : ${e.joueurs[autre(cote)].nom} remporte le duel !`, tour: e.tour, type: "fin" });
        res1 = { ok: true };
      }else{
        const tour = e.tour;
        const marque = marqueJournal(e);
        e.observe = true;
        observerEtapes((x) => etapes.push({ ...vue(x, cote), mode: m.mode }));
        try{ res1 = a.type === "xelor" ? tourXelor(e, cote, { apres: () => etapes.push({ ...vue(e, cote), mode: m.mode }) }) : action(e, cote, a); }
        finally{ observerEtapes(null); e.observe = false; }
        if(res1.erreur) return { erreur: res1.erreur };
        e.absences = { ...(e.absences || {}), [cote]: 0 };
        if(e.tour !== tour) lancerChrono(e, etapes.length, tempsCinematiques(e, marque));
        else if(e.limiteTour && !e.fini) e.limiteTour += tempsCinematiques(e, marque);
      }
      e.seq = (e.seq || 0) + 1;
      await finaliser(m);
      await ouvrirSpectacle(m);
      if(e.fini) m.finLe ||= Date.now();
      await col("jcj").put(m);
      return { partie: vueJcj(m, cote), etapes, recompense: e.fini ? e.recompenses?.[cote] : null };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* Le joueur a vu l'écran de fin : il peut relancer une recherche. */
  app.post("/api/jcj/fermer", connecte, asyncRoute(async (req, res) => {
    const m = await partieDe(req.session.steamId);
    if(m && m.e.fini) await col("jcj_joueurs").del(req.session.steamId);
    res.json({ ok: true });
  }));
}
