/* Tout ce qui fait revenir les joueurs : poussière et Atelier, connexion
   quotidienne, Pioche du destin, quêtes du jour, badges, profils, vitrine,
   classement, échanges et fil des événements. Toutes les décisions sont
   prises ici ; le navigateur ne fait qu'afficher. */
import { randomUUID, randomInt, createHash } from "crypto";
import { RARETES, FINITIONS, FACTIONS, BOOSTER, GRANDES, rareteIds, finitionIds, ouvrirBooster } from "./regles.js";
import { gagnerXP, XP_GAINS } from "./passe.js";
import { boostersInfinis, estCache } from "./auth.js";

/* ---------- économie de la poussière ---------- */
export const POUSSIERE = {
  recyclage: { commune: 5, peu_commune: 10, rare: 25, super_rare: 60, epique: 150, legendaire: 400, mythique: 1000, divine: 2500, interdite: 6000, secret: 15000, hacker: 0, dev: 0 },
  multiplicateur: { normale: 1, holo: 2, inversee: 3, arcenciel: 5, or: 10, obsidienne: 25 },
  /* fabriquer coûte 5 fois ce que rapporte le recyclage ; Divine et Interdite ne se fabriquent pas */
  fabrication: { commune: 25, peu_commune: 50, rare: 125, super_rare: 300, epique: 750, legendaire: 2000, mythique: 5000 }
};
/* Magies et Lieux rapportent moitié plus : ils ne servent pas encore en jeu, autant qu'ils nourrissent l'Atelier. */
const valeurRecyclage = (carte, finition) => Math.ceil(POUSSIERE.recyclage[carte.rarete] * (POUSSIERE.multiplicateur[finition] || 1) * ((carte.type || "personnage") === "personnage" ? 1 : 1.5));

/* ---------- connexion quotidienne et quêtes ---------- */
export const RECOMPENSES_SERIE = [20, 25, 30, 40, 50, 60, 120];
export const QUETES = [
  { id: "pioche",    texte: "Tente ta Pioche du destin",          objectif: 1, recompense: 30 },
  { id: "ouvrir",    texte: "Ouvre un booster",                    objectif: 1, recompense: 40 },
  { id: "recycler",  texte: "Recycle 3 cartes à l'Atelier",        objectif: 3, recompense: 30 },
  { id: "fabriquer", texte: "Fabrique une carte à l'Atelier",      objectif: 1, recompense: 40 },
  { id: "echange",   texte: "Propose un échange à un joueur",      objectif: 1, recompense: 40 },
  { id: "vitrine",   texte: "Expose une carte dans ta vitrine",    objectif: 1, recompense: 20 },
  { id: "profil",    texte: "Visite le profil d'un autre joueur",  objectif: 1, recompense: 15 },
  { id: "duel",      texte: "Remporte un duel contre l'IA",        objectif: 1, recompense: 40 }
];

/* journée de jeu à l'heure de Paris, au format AAAA-MM-JJ */
export const jourDe = (t = Date.now()) => new Date(t).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
const veille = (jour) => jourDe(new Date(jour + "T12:00:00Z").getTime() - 86400000);

function quetesDuJour(j){
  const jour = jourDe();
  if(j.quetes?.jour === jour) return j.quetes;
  /* 3 quêtes tirées au hasard, mais toujours les mêmes pour un joueur donné ce jour-là */
  const graine = createHash("sha256").update(j._id + jour).digest();
  const pool = [...QUETES];
  const liste = [];
  for(let i = 0; i < 3; i++){
    const q = pool.splice(graine[i] % pool.length, 1)[0];
    liste.push({ id: q.id, texte: q.texte, objectif: q.objectif, recompense: q.recompense, fait: 0, finie: false });
  }
  j.quetes = { jour, liste };
  return j.quetes;
}

/* Fait avancer une quête du jour ; la récompense est donnée dès qu'elle est finie.
   Renvoie les messages à afficher au joueur. */
/* XP du passe de combat pour les activités (en plus des duels, comptés à part) */
const XP_ACTIVITE = { ouvrir: XP_GAINS.booster, pioche: XP_GAINS.pioche, fabriquer: XP_GAINS.fabriquer, echange: XP_GAINS.echange };
export function progresser(j, id, n = 1){
  const notifs = [];
  if(XP_ACTIVITE[id]) gagnerXP(j, XP_ACTIVITE[id] * n);
  for(const q of quetesDuJour(j).liste){
    if(q.id !== id || q.finie) continue;
    q.fait = Math.min(q.objectif, q.fait + n);
    if(q.fait >= q.objectif){
      q.finie = true;
      j.poussiere = (j.poussiere || 0) + q.recompense;
      notifs.push({ type: "quete", texte: `Quête accomplie : ${q.texte}`, poussiere: q.recompense });
      gagnerXP(j, XP_GAINS.quete);
    }
  }
  return notifs;
}

const stat = (j, cle, n = 1) => { j.stats ||= {}; j.stats[cle] = (j.stats[cle] || 0) + n; };

/* ---------- collection : outils ---------- */
export const possedeesDe = (collection = {}) => new Set(Object.entries(collection).filter(([, n]) => n > 0).map(([k]) => k.split("|")[0]));
const cleValide = (cle) => typeof cle === "string" && /^[a-z0-9-]{1,60}\|[a-z]+$/.test(cle) && finitionIds.includes(cle.split("|")[1]);
const retirer = (j, cle, n = 1) => { j.collection[cle] -= n; if(j.collection[cle] <= 0) delete j.collection[cle]; };
const ajouter = (j, cle, n = 1) => { j.collection ||= {}; j.collection[cle] = (j.collection[cle] || 0) + n; };

/* points de collection : chaque carte différente selon sa rareté, plus un bonus par finition spéciale */
const POINTS_RARETE = { commune: 1, peu_commune: 2, rare: 4, super_rare: 8, epique: 15, legendaire: 30, mythique: 60, divine: 120, interdite: 250, secret: 500, hacker: 1000, dev: 3000 };
const POINTS_FINITION = { holo: 1, inversee: 2, arcenciel: 4, or: 8, obsidienne: 20 };
export function scoreDe(j, parId){
  let score = 0;
  for(const id of possedeesDe(j.collection)) if(parId[id]) score += POINTS_RARETE[parId[id].rarete] || 0;
  for(const [cle, n] of Object.entries(j.collection || {})){
    const [id, fin] = cle.split("|");
    if(n > 0 && parId[id] && POINTS_FINITION[fin]) score += POINTS_FINITION[fin];
  }
  return score;
}

/* ---------- badges ---------- */
export function badgesDe(j, actives){
  const parId = Object.fromEntries(actives.map(c => [c._id, c]));
  const eues = [...possedeesDe(j.collection)].filter(id => parId[id]);
  const raretes = new Set(eues.map(id => parId[id].rarete));
  const finitions = new Set(Object.entries(j.collection || {}).filter(([, n]) => n > 0).map(([k]) => k.split("|")[1]));
  const ratio = actives.length ? eues.length / actives.length : 0;
  const s = j.stats || {};
  const liste = [
    ["premier-booster", "🎴", "Premier booster", "Ouvrir son premier booster", (j.ouverts || 0) >= 1],
    ["habitue", "📚", "Habitué", "Ouvrir 10 boosters", (j.ouverts || 0) >= 10],
    ["veteran", "🏛", "Vétéran", "Ouvrir 50 boosters", (j.ouverts || 0) >= 50],
    ["centurion", "👑", "Centurion", "Ouvrir 100 boosters", (j.ouverts || 0) >= 100],
    ["legendaire", "🌟", "Éclat légendaire", "Obtenir une carte Légendaire", raretes.has("legendaire")],
    ["mythique", "🔥", "Mythe vivant", "Obtenir une carte Mythique", raretes.has("mythique")],
    ["divine", "😇", "Touché par la grâce", "Obtenir une carte Divine", raretes.has("divine")],
    ["interdite", "👁", "Savoir interdit", "Obtenir une carte Interdite", raretes.has("interdite")],
    ["secret", "🗝", "Le sceau brisé", "Obtenir une carte Secret", raretes.has("secret")],
    ["arcenciel", "🌈", "Prisme", "Obtenir une finition Arc-en-ciel", finitions.has("arcenciel")],
    ["or", "🪙", "Main d'or", "Obtenir une finition Éclat d'Or", finitions.has("or")],
    ["obsidienne", "🖤", "Cœur d'obsidienne", "Obtenir une finition Obsidienne", finitions.has("obsidienne")],
    ["quart", "📖", "Apprenti archiviste", "Compléter 25 % du Codex", ratio >= .25],
    ["moitie", "📘", "Archiviste", "Compléter 50 % du Codex", ratio >= .5],
    ["trois-quarts", "📕", "Grand archiviste", "Compléter 75 % du Codex", ratio >= .75],
    ["complet", "🏆", "Maître des Grimoires", "Compléter tout le Codex", actives.length > 0 && ratio >= 1],
    ...FACTIONS.filter(f => actives.some(c => c.faction === f.id)).map(f => [
      `faction-${f.id}`, f.embleme, `Fidèle de ${f.nom}`, `Posséder toutes les cartes ${f.nom}`,
      actives.filter(c => c.faction === f.id).every(c => eues.includes(c._id))
    ]),
    ...[["magie", "✨", "Maître des éléments", "Posséder toutes les cartes Magie"], ["lieu", "🗺", "Grand voyageur", "Posséder toutes les cartes Lieu"]]
      .filter(([type]) => actives.some(c => c.type === type))
      .map(([type, icone, nom, description]) => [`type-${type}`, icone, nom, description, actives.filter(c => c.type === type).every(c => eues.includes(c._id))]),
    ["marchand", "🤝", "Marchand", "Conclure un échange", (s.echanges || 0) >= 1],
    ["negociant", "⚖", "Négociant", "Conclure 10 échanges", (s.echanges || 0) >= 10],
    ["artisan", "🔨", "Artisan", "Fabriquer une carte", (s.fabriques || 0) >= 1],
    ["recycleur", "♻", "Alchimiste", "Recycler 50 cartes", (s.recycles || 0) >= 50],
    ["assidu", "📅", "Assidu", "Se connecter 7 jours de suite", (j.quotidien?.meilleure || 0) >= 7],
    ["fidele", "🗓", "Pilier de la bibliothèque", "Se connecter 30 jours de suite", (j.quotidien?.meilleure || 0) >= 30],
    ["destin", "🔮", "Favori du destin", "Tenter 10 Pioches du destin", (s.pioches || 0) >= 10],
    /* badge exclusif : n'apparaît que chez ceux qui l'ont */
    ["debogueur", "⌬", "Débogueur", "A vaincu Xelor Mordriss dans sa phase 2", (s.xelorVaincu || 0) >= 1, true],
    /* badges du Champion : exclusifs eux aussi */
    ["champion", "♛", "Champion", "A porté le titre de Champion et Xelor Mordriss", (s.championRegnes || 0) >= 1, true],
    ["rempart", "🛡", "Rempart du trône", "A défendu son titre 10 fois", (s.championDefenses || 0) >= 10, true],
    ["regne-absolu", "👑", "Règne absolu", "A gardé le titre de Champion 10 jours", (s.regneAbsolu || 0) >= 1, true]
  ];
  return liste.filter(([, , , , obtenu, secret]) => !secret || obtenu)
    .map(([id, icone, nom, description, obtenu, secret]) => ({ id, icone, nom, description, obtenu: !!obtenu, ...(secret ? { exclusif: true } : {}) }));
}

/* ---------- routes ---------- */
export function routesProgression(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, texte, joueurPublic }){
  const actives = () => col("cartes").find({ actif: true });
  const parIdDe = (liste) => Object.fromEntries(liste.map(c => [c._id, c]));

  /* Fil des événements (grands tirages, échanges, fabrications). On garde les 200 derniers. */
  let ecritures = 0;
  async function evenement(doc){
    await col("fil").put({ _id: randomUUID(), le: Date.now(), ...doc });
    if(++ecritures % 25 === 0){
      const tous = (await col("fil").find()).sort((a, b) => b.le - a.le);
      for(const d of tous.slice(200)) await col("fil").del(d._id);
    }
  }

  app.get("/api/fil", asyncRoute(async (req, res) => {
    const docs = (await col("fil").find()).filter(d => d.rarete !== "hacker" && d.rarete !== "dev").sort((a, b) => b.le - a.le).slice(0, 30);
    res.json(docs.map(({ _id, ...d }) => d));
  }));

  /* Connexion quotidienne : une récompense par jour, plus grosse si la série continue. */
  app.post("/api/quotidien", connecte, asyncRoute(async (req, res) => {
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      const jour = jourDe();
      const q = j.quotidien ||= { serie: 0, dernier: null, meilleure: 0 };
      if(q.dernier === jour) return { erreur: "Récompense déjà récupérée aujourd'hui. Reviens demain !" };
      q.serie = q.dernier === veille(jour) ? q.serie + 1 : 1;
      q.meilleure = Math.max(q.meilleure || 0, q.serie);
      q.dernier = jour;
      const gain = RECOMPENSES_SERIE[(q.serie - 1) % RECOMPENSES_SERIE.length];
      j.poussiere = (j.poussiere || 0) + gain;
      gagnerXP(j, XP_GAINS.quotidien);
      quetesDuJour(j);
      await col("joueurs").put(j);
      return { gain, serie: q.serie, joueur: joueurPublic(j) };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* Pioche du destin : une fois par jour, 5 cartes tirées d'un vrai booster ouvert par
     un autre joueur ; on en prend une au hasard, face cachée. */
  async function preparerPioche(j){
    const jour = jourDe();
    if(j.pioche?.jour === jour) return j.pioche;
    const recentes = (await col("ouvertures").find()).filter(o => o.steamId !== j._id && !o.infini && !o.type).sort((a, b) => b.le - a.le).slice(0, 40);
    let cartes, source = null;
    if(recentes.length){
      const o = recentes[randomInt(recentes.length)];
      cartes = o.cartes.map(({ carteId, finition }) => ({ carteId, finition }));
      source = (await col("joueurs").get(o.steamId))?.nom || "Un joueur";
    }else cartes = ouvrirBooster(await actives());
    /* sécurité : jamais de carte d'édition limitée (Noël…) dans la Pioche du destin */
    const limitees = new Set((await actives()).filter(c => c.edition).map(c => c._id));
    cartes = cartes.filter(c => !limitees.has(c.carteId));
    if(cartes.length < 5) cartes = ouvrirBooster(await actives());
    const options = [];
    const reste = [...cartes];
    /* la carte vedette (la dernière) reste toujours dans le lot : c'est elle qui fait rêver */
    options.push(reste.pop());
    while(options.length < 5 && reste.length) options.push(reste.splice(randomInt(reste.length), 1)[0]);
    j.pioche = { jour, options, source, choix: null };
    return j.pioche;
  }

  app.get("/api/pioche", connecte, asyncRoute(async (req, res) => {
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      const avant = j.pioche?.jour;
      const p = await preparerPioche(j);
      if(avant !== p.jour) await col("joueurs").put(j);
      return p;
    });
    res.json({ options: r.options, source: r.source, choix: r.choix });
  }));

  app.post("/api/pioche", connecte, asyncRoute(async (req, res) => {
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      const p = await preparerPioche(j);
      if(p.choix !== null) return { erreur: "Tu as déjà tenté ta Pioche aujourd'hui." };
      const parId = parIdDe(await actives());
      const valides = p.options.map((o, i) => parId[o.carteId] ? i : -1).filter(i => i >= 0);
      if(!valides.length) return { erreur: "Pioche indisponible." };
      p.choix = valides[randomInt(valides.length)];
      const t = p.options[p.choix];
      const nouvelle = !possedeesDe(j.collection).has(t.carteId);
      ajouter(j, `${t.carteId}|${t.finition}`);
      stat(j, "pioches");
      const notifs = progresser(j, "pioche");
      await col("joueurs").put(j);
      const carte = parId[t.carteId];
      if(!estCache(j._id) && (GRANDES.includes(carte.rarete) || ["or", "obsidienne"].includes(t.finition)))
        await evenement({ type: "pioche", joueur: j.nom || "Un joueur", carteId: carte._id, carteNom: carte.nom, rarete: carte.rarete, finition: t.finition });
      return { choix: p.choix, options: p.options, nouvelle, notifs, joueur: joueurPublic(j) };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* ---------- Atelier : recycler et fabriquer ---------- */
  app.get("/api/atelier", asyncRoute(async (req, res) => res.json(POUSSIERE)));

  /* doublons = copies « normales » en trop ; on garde toujours au moins un exemplaire de chaque carte */
  function doublons(j){
    const parCarte = {};
    for(const [cle, n] of Object.entries(j.collection || {})){
      if(n <= 0) continue;
      const [id, fin] = cle.split("|");
      (parCarte[id] ||= { total: 0, normales: 0 });
      parCarte[id].total += n;
      if(fin === "normale") parCarte[id].normales += n;
    }
    const res = {};
    for(const [id, { total, normales }] of Object.entries(parCarte)){
      const garder = total - normales > 0 ? 0 : 1;
      const enTrop = Math.min(normales, total - 1, normales - garder);
      if(enTrop > 0) res[`${id}|normale`] = enTrop;
    }
    return res;
  }

  async function recycler(req, choisir){
    return sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      const parId = parIdDe(await col("cartes").find());
      const lot = choisir(j);
      let gain = 0, nombre = 0;
      for(const [cle, n] of Object.entries(lot)){
        const q = Math.floor(Number(n));
        if(!cleValide(cle) || !(q > 0)) return { erreur: "Sélection invalide." };
        if((j.collection?.[cle] || 0) < q) return { erreur: "Tu n'as pas assez d'exemplaires de cette carte." };
        const carte = parId[cle.split("|")[0]];
        if(!carte) return { erreur: "Carte inconnue." };
        if(carte.rarete === "hacker" || carte.rarete === "dev") return { erreur: `Une carte ${carte.rarete === "dev" ? "Dev" : "Hacker"} ne se recycle pas.` };
        gain += valeurRecyclage(carte, cle.split("|")[1]) * q;
        nombre += q;
      }
      if(!nombre) return { erreur: "Rien à recycler." };
      for(const [cle, n] of Object.entries(lot)) retirer(j, cle, Math.floor(Number(n)));
      j.poussiere = (j.poussiere || 0) + gain;
      stat(j, "recycles", nombre);
      const notifs = progresser(j, "recycler", nombre);
      await col("joueurs").put(j);
      return { gain, nombre, notifs, joueur: joueurPublic(j) };
    });
  }

  app.get("/api/atelier/doublons", connecte, asyncRoute(async (req, res) => {
    const j = await obtenirJoueur(req.session.steamId);
    const parId = parIdDe(await col("cartes").find());
    const lot = doublons(j);
    const nombre = Object.values(lot).reduce((a, b) => a + b, 0);
    const gain = Object.entries(lot).reduce((s, [cle, n]) => s + (parId[cle.split("|")[0]] ? valeurRecyclage(parId[cle.split("|")[0]], "normale") * n : 0), 0);
    res.json({ lot, nombre, gain });
  }));

  app.post("/api/atelier/doublons", connecte, asyncRoute(async (req, res) => {
    const r = await recycler(req, doublons);
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  app.post("/api/atelier/recycler", connecte, asyncRoute(async (req, res) => {
    const lot = req.body?.lot;
    if(!lot || typeof lot !== "object" || Object.keys(lot).length > 200) return erreur(res, 400, "Sélection invalide.");
    const r = await recycler(req, () => lot);
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  app.post("/api/atelier/fabriquer", connecte, asyncRoute(async (req, res) => {
    const r = await sousVerrou(req.session.steamId, async () => {
      const carte = await col("cartes").get(String(req.body?.carteId || ""));
      if(!carte || !carte.actif) return { erreur: "Carte introuvable." };
      if(carte.edition) return { erreur: "Les cartes d'édition limitée ne se fabriquent pas : elles ne sortent que de leur booster." };
      const cout = POUSSIERE.fabrication[carte.rarete];
      if(!cout) return { erreur: "Les cartes Divines et Interdites ne se fabriquent pas : seul le destin les donne." };
      const j = await obtenirJoueur(req.session.steamId);
      if((j.poussiere || 0) < cout) return { erreur: `Il te faut ${cout} poussières (tu en as ${j.poussiere || 0}).` };
      const nouvelle = !possedeesDe(j.collection).has(carte._id);
      j.poussiere -= cout;
      ajouter(j, `${carte._id}|normale`);
      stat(j, "fabriques");
      const notifs = progresser(j, "fabriquer");
      await col("joueurs").put(j);
      if(!estCache(j._id) && rareteIds.indexOf(carte.rarete) >= rareteIds.indexOf("epique"))
        await evenement({ type: "fabrication", joueur: j.nom || "Un joueur", carteId: carte._id, carteNom: carte.nom, rarete: carte.rarete, finition: "normale" });
      return { carteId: carte._id, cout, nouvelle, notifs, joueur: joueurPublic(j) };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* ---------- profils, vitrine et classement ---------- */
  app.get("/api/joueurs", asyncRoute(async (req, res) => {
    const q = texte(req.query.q, 40).toLowerCase();
    const tous = (await col("joueurs").find()).filter(j => j.nom && !estCache(j._id) && (!q || j.nom.toLowerCase().includes(q)));
    tous.sort((a, b) => (b.ouverts || 0) - (a.ouverts || 0));
    res.json(tous.slice(0, 20).map(j => ({ steamId: j._id, nom: j.nom, ouverts: j.ouverts || 0 })));
  }));

  app.get("/api/joueurs/:id", asyncRoute(async (req, res) => {
    const j = await col("joueurs").get(texte(req.params.id, 20));
    if(!j || !j.nom) return erreur(res, 404, "Joueur introuvable.");
    const liste = await actives();
    const parId = parIdDe(liste);
    let notifs = [];
    /* quête « visiter un profil » */
    if(req.session && req.session.steamId !== j._id){
      notifs = await sousVerrou(req.session.steamId, async () => {
        const moi = await obtenirJoueur(req.session.steamId);
        const n = progresser(moi, "profil");
        if(n.length) await col("joueurs").put(moi);
        return n;
      });
    }
    const eues = [...possedeesDe(j.collection)].filter(id => parId[id]);
    res.json({
      steamId: j._id, nom: j.nom, creeLe: j.creeLe, ouverts: j.ouverts || 0,
      stats: j.stats || {}, serie: j.quotidien?.meilleure || 0,
      score: scoreDe(j, parId), possedees: eues.length, total: liste.length,
      badges: badgesDe(j, liste), vitrine: (j.vitrine || []).filter(cle => (j.collection?.[cle] || 0) > 0),
      collection: j.collection || {}, notifs
    });
  }));

  app.put("/api/moi/vitrine", connecte, asyncRoute(async (req, res) => {
    const cles = Array.isArray(req.body?.cles) ? [...new Set(req.body.cles)].slice(0, 6) : null;
    if(!cles || !cles.every(cleValide)) return erreur(res, 400, "Vitrine invalide.");
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      if(!cles.every(cle => (j.collection?.[cle] || 0) > 0)) return { erreur: "Tu ne peux exposer que des cartes que tu possèdes." };
      j.vitrine = cles;
      const notifs = cles.length ? progresser(j, "vitrine") : [];
      await col("joueurs").put(j);
      return { vitrine: cles, notifs };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  app.get("/api/classement", asyncRoute(async (req, res) => {
    const liste = await actives();
    const parId = parIdDe(liste);
    const joueurs = (await col("joueurs").find()).filter(j => j.nom && !boostersInfinis(j._id) && ((j.ouverts || 0) > 0 || Object.keys(j.collection || {}).length));
    const lignes = joueurs.map(j => {
      const eues = [...possedeesDe(j.collection)].filter(id => parId[id]).length;
      return {
        steamId: j._id, nom: j.nom, score: scoreDe(j, parId), possedees: eues,
        completion: liste.length ? Math.round(eues / liste.length * 1000) / 10 : 0,
        ouverts: j.ouverts || 0, badges: badgesDe(j, liste).filter(b => b.obtenu).length
      };
    });
    const top = (cle) => [...lignes].sort((a, b) => b[cle] - a[cle] || b.score - a.score).slice(0, 25);
    res.json({ score: top("score"), completion: top("completion"), ouverts: top("ouverts"), badges: top("badges") });
  }));

  /* ---------- échanges entre joueurs ---------- */
  const lotValide = (l) => Array.isArray(l) && l.length <= 6 && l.every(cleValide);
  const compter = (l) => l.reduce((m, cle) => (m[cle] = (m[cle] || 0) + 1, m), {});
  const possede = (j, lot) => Object.entries(compter(lot)).every(([cle, n]) => (j.collection?.[cle] || 0) >= n);

  app.get("/api/echanges", connecte, asyncRoute(async (req, res) => {
    const id = req.session.steamId;
    const tous = (await col("echanges").find()).filter(e => e.de === id || e.a === id);
    tous.sort((a, b) => b.le - a.le);
    res.json(tous.slice(0, 50).map(({ _id, ...e }) => ({ id: _id, ...e, sens: e.de === id ? "envoye" : "recu" })));
  }));

  app.post("/api/echanges", connecte, asyncRoute(async (req, res) => {
    const { a, donne = [], demande = [] } = req.body || {};
    if(!lotValide(donne) || !lotValide(demande) || !(donne.length + demande.length)) return erreur(res, 400, "Choisis au moins une carte (6 maximum de chaque côté).");
    if(a === req.session.steamId) return erreur(res, 400, "Tu ne peux pas échanger avec toi-même.");
    if(estCache(req.session.steamId)) return erreur(res, 403, "Ce compte ne peut pas faire d'échanges.");
    if(estCache(a)) return erreur(res, 403, "Ce joueur ne fait pas d'échanges.");
    const secretes = new Set((await col("cartes").find()).filter(c => c.rarete === "hacker" || c.rarete === "dev").map(c => c._id));
    if([...donne, ...demande].some(cle => secretes.has(cle.split("|")[0]))) return erreur(res, 400, "Cette carte ne s'échange pas.");
    const cible = await col("joueurs").get(texte(a, 20));
    if(!cible || !cible.nom) return erreur(res, 404, "Joueur introuvable.");
    if(!possede(cible, demande)) return erreur(res, 400, "Ce joueur n'a plus certaines des cartes demandées.");
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      if(!possede(j, donne)) return { erreur: "Tu ne possèdes pas toutes les cartes proposées." };
      const enCours = (await col("echanges").find({ de: j._id })).filter(e => e.statut === "attente");
      if(enCours.length >= 10) return { erreur: "Tu as déjà 10 propositions en attente." };
      await col("echanges").put({ _id: randomUUID(), de: j._id, deNom: j.nom || "Un joueur", a: cible._id, aNom: cible.nom, donne, demande, statut: "attente", le: Date.now() });
      const notifs = progresser(j, "echange");
      await col("joueurs").put(j);
      return { ok: true, notifs };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  /* accepter : les deux joueurs sont verrouillés (toujours dans le même ordre) et tout est revérifié */
  app.post("/api/echanges/:id/:action", connecte, asyncRoute(async (req, res) => {
    const action = req.params.action;
    if(!["accepter", "refuser", "annuler"].includes(action)) return erreur(res, 404, "Action inconnue.");
    const e0 = await col("echanges").get(req.params.id);
    if(!e0) return erreur(res, 404, "Échange introuvable.");
    const moi = req.session.steamId;
    if(action === "annuler" ? e0.de !== moi : e0.a !== moi) return erreur(res, 403, "Ce n'est pas ton échange.");
    if(action === "accepter" && (estCache(e0.de) || estCache(e0.a))) return erreur(res, 403, "Ce compte ne peut pas faire d'échanges.");
    const [x, y] = [e0.de, e0.a].sort();
    const r = await sousVerrou(x, () => sousVerrou(y, async () => {
      const e = await col("echanges").get(req.params.id);
      if(e.statut !== "attente") return { erreur: "Cet échange n'est plus en attente." };
      if(action !== "accepter"){
        e.statut = action === "annuler" ? "annulee" : "refusee";
        e.fini = Date.now();
        await col("echanges").put(e);
        return { statut: e.statut };
      }
      const [de, a] = await Promise.all([obtenirJoueur(e.de), obtenirJoueur(e.a)]);
      if(!possede(de, e.donne) || !possede(a, e.demande)){
        e.statut = "expiree"; e.fini = Date.now();
        await col("echanges").put(e);
        return { erreur: "Une des cartes n'est plus disponible : l'échange a expiré." };
      }
      for(const cle of e.donne){ retirer(de, cle); ajouter(a, cle); }
      for(const cle of e.demande){ retirer(a, cle); ajouter(de, cle); }
      stat(de, "echanges"); stat(a, "echanges");
      e.statut = "acceptee"; e.fini = Date.now();
      await Promise.all([col("joueurs").put(de), col("joueurs").put(a), col("echanges").put(e)]);
      await evenement({ type: "echange", joueur: e.deNom, avec: e.aNom, nombre: e.donne.length + e.demande.length });
      return { statut: e.statut, joueur: joueurPublic(a) };
    }));
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(r);
  }));

  return { evenement, progresser, quetesDuJour, preparerPioche };
}

/* état « jeu » ajouté au profil du joueur connecté */
export function etatJeu(j){
  const jour = jourDe();
  const q = j.quetes?.jour === jour ? j.quetes.liste : null;
  return {
    poussiere: j.poussiere || 0,
    sansGrand: j.sansGrand || 0,
    quotidienDispo: j.quotidien?.dernier !== jour,
    serie: j.quotidien?.dernier === jour || j.quotidien?.dernier === veille(jour) ? (j.quotidien?.serie || 0) : 0,
    piocheDispo: !(j.pioche?.jour === jour && j.pioche.choix !== null),
    quetes: q,
    vitrine: j.vitrine || []
  };
}
export { RARETES, FINITIONS, BOOSTER };
