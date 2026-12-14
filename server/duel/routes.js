/* Routes des duels contre l'IA. Une partie en cours par joueur, gardée en base
   (collection « duels ») pour survivre à un redémarrage du serveur. */
import { creerDuel, action, vue, fiche, LIMITES, observerEtapes, VERSION_DUEL, colonnesValides, avecFinitions, finitionsDeck, finitionsIA, armerXelor, marqueJournal, tempsCinematiques } from "./moteur.js";
import { jouerTourIA, tourXelor } from "./ia.js";
import { TAILLE_DECK, LIMITES_RARETE, MAX_LIEUX, NIVEAUX, exemplaires, verifierDeck, deckInitiation, deckAuto, deckIA, colonnesIA, deckAleatoire } from "./decks.js";
import { liensPublics } from "./liens.js";
import { progresser, jourDe } from "../progression.js";
import { gagnerXP, XP_GAINS } from "../passe.js";

const PARTIES_RECOMPENSEES = 10; /* par jour */

export function routesDuel(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, joueurPublic }){
  const catalogue = async () => (await col("cartes").find({ actif: true }));
  const cle = (req) => "duel:" + req.session.steamId;

  /* Ce qu'il faut pour construire un deck. */
  app.get("/api/duel/decks", connecte, asyncRoute(async (req, res) => {
    const [j, cat] = await Promise.all([obtenirJoueur(req.session.steamId), catalogue()]);
    const possedes = exemplaires(j.collection);
    const deck = (j.deck || []).filter(id => cat.some(c => c._id === id));
    res.json({
      taille: TAILLE_DECK, limites: LIMITES_RARETE, maxLieux: MAX_LIEUX, niveaux: NIVEAUX,
      possedes, deck, erreurs: deck.length ? verifierDeck(deck, cat, possedes) : [],
      initiation: deckInitiation(cat), suggestion: deckAuto(cat, possedes),
      stats: j.duels || { joues: 0, gagnes: 0, serie: 0 }, liens: liensPublics(cat)
    });
  }));

  /* Deck aléatoire équilibré, construit avec la collection du joueur. Il n'est pas enregistré : le joueur le garde ou en tire un autre. */
  app.post("/api/duel/deck/aleatoire", connecte, asyncRoute(async (req, res) => {
    const [j, cat] = await Promise.all([obtenirJoueur(req.session.steamId), catalogue()]);
    res.json(deckAleatoire(cat, exemplaires(j.collection), { faction: req.body?.faction, style: req.body?.style }));
  }));

  app.put("/api/duel/deck", connecte, asyncRoute(async (req, res) => {
    const ids = Array.isArray(req.body?.cartes) ? req.body.cartes.slice(0, 40).map(String) : null;
    if(!ids) return erreur(res, 400, "Deck invalide.");
    const r = await sousVerrou(req.session.steamId, async () => {
      const [j, cat] = await Promise.all([obtenirJoueur(req.session.steamId), catalogue()]);
      const erreurs = verifierDeck(ids, cat, exemplaires(j.collection)).filter(e => !e.startsWith("Le deck doit contenir"));
      if(erreurs.length) return { erreur: erreurs[0] };
      j.deck = ids;
      await col("joueurs").put(j);
      return { ok: true, complet: ids.length === TAILLE_DECK };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* 15 secondes par tour. Le serveur ajoute le temps des animations et une marge,
     puis termine lui-même le tour d'un joueur qui dépasse. */
  const DUREE_TOUR = 15000, MARGE = 5000, PAR_ETAPE = 1600;
  const LECTURE_REGLES = 25000; /* le premier tour laisse le temps de lire les règles */
  const lancerChrono = (e, etapes = 0, extra = 0) => { e.limiteTour = Date.now() + DUREE_TOUR + MARGE + etapes * PAR_ETAPE + extra; };
  const avecChrono = (e) => ({ ...vue(e), resteMs: e.actif === "j" && !e.fini && e.limiteTour ? Math.max(0, Math.min(DUREE_TOUR, e.limiteTour - MARGE - Date.now())) : null });

  /* Partie en cours (ou null). */
  app.get("/api/duel", connecte, asyncRoute(async (req, res) => {
    const d = await col("duels").get(cle(req));
    res.json({ partie: d && !(d.e.archive || d.e.version !== VERSION_DUEL) ? avecChrono(d.e) : null });
  }));

  app.post("/api/duel/nouveau", connecte, asyncRoute(async (req, res) => {
    const niveau = NIVEAUX[req.body?.niveau] ? req.body.niveau : "apprenti";
    const choix = req.body?.deck === "initiation" ? "initiation" : "perso";
    const r = await sousVerrou(cle(req), async () => {
      const [j, cat] = await Promise.all([obtenirJoueur(req.session.steamId), catalogue()]);
      const parId = Object.fromEntries(cat.map(c => [c._id, c]));
      let ids;
      if(choix === "initiation") ids = deckInitiation(cat);
      else{
        ids = j.deck || [];
        const erreurs = verifierDeck(ids, cat, exemplaires(j.collection));
        if(erreurs.length) return { erreur: erreurs[0] };
      }
      const adv = deckIA(cat, niveau);
      const e = creerDuel({ deckJ: avecFinitions(ids.map(id => parId[id]), choix === "initiation" ? null : finitionsDeck(ids, j.collection)),
        deckIA: avecFinitions(adv.deck.map(id => parId[id]), finitionsIA(adv.deck.length, niveau)),
        nomJ: j.nom || "Toi", nomIA: adv.nom, niveau, entrainement: choix === "initiation",
        colonnesJ: colonnesValides(req.body?.colonnes), colonnesIA: colonnesIA(adv.deck, cat, adv.faction) });
      e.catalogue = Object.fromEntries([...ids, ...adv.deck].map(id => [id, fiche(parId[id])]));
      armerXelor(e, cat);
      e.factionIA = adv.faction;
      lancerChrono(e, 0, LECTURE_REGLES);
      await col("duels").put({ _id: cle(req), e, le: Date.now() });
      return { partie: vue(e) };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* Une action du joueur ; si le tour passe à l'IA, elle joue aussitôt.
     etapes : la partie après chaque action de l'IA, pour l'animer côté navigateur. */
  app.post("/api/duel/action", connecte, asyncRoute(async (req, res) => {
    const r = await sousVerrou(cle(req), async () => {
      const d = await col("duels").get(cle(req));
      if(!d || (d.e.archive || d.e.version !== VERSION_DUEL)) return { erreur: "Aucun duel en cours." };
      const e = d.e;
      let a = req.body || {};
      let tempsEcoule = false;
      if(a.type !== "abandon" && a.type !== "finTour" && e.actif === "j" && !e.fini && e.limiteTour && Date.now() > e.limiteTour){
        a = { type: e.autopilote?.j ? "xelor" : "finTour" }; tempsEcoule = true;
        e.journal.push({ t: "Temps écoulé : ton tour se termine.", tour: e.tour, type: "effet" });
      }
      const tourAvant = e.tour;
      const marque = marqueJournal(e);
      const etapes = [];
      /* chaque frappe de fin de tour devient une étape animée (tout ceci est synchrone) */
      e.observe = true;
      observerEtapes((x) => etapes.push(vue(x)));
      let res1;
      try{
        res1 = a.type === "abandon" ? abandonner(e)
          : a.type === "xelor" ? tourXelor(e, "j", { apres: () => etapes.push(vue(e)) })
          : action(e, "j", a);
        if(!res1.erreur && !e.fini && e.actif === "ia") jouerTourIA(e, "ia", { apres: () => etapes.push(vue(e)) });
      }finally{ observerEtapes(null); e.observe = false; }
      if(res1.erreur) return { erreur: res1.erreur };
      if(e.tour !== tourAvant && e.actif === "j") lancerChrono(e, etapes.length, tempsCinematiques(e, marque));
      else if(e.limiteTour && !e.fini) e.limiteTour += tempsCinematiques(e, marque);
      let recompense = null;
      if(e.fini && !e.recompense) recompense = await recompenser(req.session.steamId, e);
      d.le = Date.now();
      await col("duels").put(d);
      return { partie: vue(e), etapes, recompense, tempsEcoule };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  app.post("/api/duel/quitter", connecte, asyncRoute(async (req, res) => {
    await sousVerrou(cle(req), async () => {
      const d = await col("duels").get(cle(req));
      if(d){ d.e.archive = true; await col("duels").put(d); }
    });
    res.json({ ok: true });
  }));

  function abandonner(e){
    if(e.fini) return { erreur: "Le duel est déjà terminé." };
    e.fini = true; e.gagnant = "ia"; e.abandon = true;
    e.journal.push({ t: "Tu abandonnes le duel.", tour: e.tour, type: "fin" });
    return { ok: true };
  }

  async function recompenser(steamId, e){
    e.recompense = true;
    return sousVerrou(steamId, async () => {
      const j = await obtenirJoueur(steamId);
      const s = j.duels ||= { joues: 0, gagnes: 0, serie: 0, meilleureSerie: 0, jour: null, recompensees: 0, parNiveau: {} };
      const jour = jourDe();
      if(s.jour !== jour){ s.jour = jour; s.recompensees = 0; }
      const gagne = e.gagnant === "j";
      s.joues++;
      s.parNiveau ||= {};
      const pn = s.parNiveau[e.niveau] ||= { joues: 0, gagnes: 0 };
      pn.joues++;
      if(gagne){ s.gagnes++; pn.gagnes++; s.serie++; s.meilleureSerie = Math.max(s.meilleureSerie || 0, s.serie); }
      else s.serie = 0;
      const n = NIVEAUX[e.niveau];
      let poussiere = 0;
      const limite = s.recompensees >= PARTIES_RECOMPENSEES;
      if(!limite && !e.abandon){
        poussiere = gagne ? n.gain : n.perte;
        if(gagne && e.entrainement) poussiere = Math.ceil(poussiere / 2);
        s.recompensees++;
        j.poussiere = (j.poussiere || 0) + poussiere;
      }
      const notifs = gagne ? progresser(j, "duel") : [];
      /* XP du passe : selon la difficulté, rien pour un abandon */
      let xpBase = e.abandon ? 0 : gagne ? (XP_GAINS.duelIA[e.niveau] || 60) : XP_GAINS.duelIADefaite;
      if(gagne && e.entrainement) xpBase = Math.ceil(xpBase / 2);
      const xp = gagnerXP(j, xpBase);
      await col("joueurs").put(j);
      return { gagne, poussiere, limite, serie: s.serie, notifs, xp, joueur: joueurPublic(j), restantes: Math.max(0, PARTIES_RECOMPENSEES - s.recompensees) };
    });
  }
}

export { LIMITES };
