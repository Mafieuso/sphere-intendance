import { existsSync, readdirSync } from "fs";
/* TCG Black Clover (site Sphère Intendance) — JCC de Yügen. Serveur Express : API JSON + site statique.
   Toute décision qui compte (contenu d'un booster, crédit de boosters,
   rôles) est prise ici, jamais dans le navigateur. */
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

import { initStockage, col } from "./stockage.js";
import { lireSession, roleDe, estProprietaire, proprietaires, boostersInfinis, tresorerie, estCache } from "./auth.js";
import { routesSteam } from "./steam.js";
import { CARTES_DEPART, CARTES_ORIGINE } from "./cartes-depart.js";
import { TEXTES_V2, TEXTES_PRECEDENTS, PASSIFS_V3, XONNOTH_NOEL , CARTES_JOUEURS_1 } from "./textes-cartes.js";
import { routesDuel } from "./duel/routes.js";
import { routesJcj } from "./duel/jcj.js";
import { championActuel, verifierVols, historiqueChampion, routesChampion, volerXelor, oublierChampion, XELOR } from "./champion.js";
import { routesPasse, etatPasse, reclamables, gagnerXP, XP_GAINS, PRIX_PASSE } from "./passe.js";
import { routesProgression, etatJeu, POUSSIERE, RECOMPENSES_SERIE } from "./progression.js";
import {
  JEU, RARETES, FACTIONS, FINITIONS, BOOSTER, GRANDES, PRIX_DEFAUT,
  rareteIds, factionIds, ouvrirBooster, chancesAffichees, chancesExactes, BOOSTER_NOEL, noelEnVente, chancesNoel, TYPES, ELEMENTS, typeIds, elementIds
} from "./regles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(__dirname, "..");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "3mb" }));

/* ---------- utilitaires ---------- */
const erreur = (res, code, message) => res.status(code).json({ ok: false, error: message });
const asyncRoute = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e);
  erreur(res, 500, "Erreur serveur.");
});
const texte = (v, max) => String(v ?? "").trim().slice(0, max);
const entier = (v, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

async function prix(){
  const doc = await col("reglages").get("prix");
  return { booster: doc?.booster ?? PRIX_DEFAUT.booster, boosterNoel: doc?.boosterNoel ?? PRIX_DEFAUT.boosterNoel, commande: doc?.commande ?? PRIX_DEFAUT.commande, passe: doc?.passe ?? PRIX_PASSE };
}

function joueurPublic(j){
  return {
    steamId: j._id, nom: j.nom || "", boosters: j.boosters || 0, boostersNoel: j.boostersNoel || 0,
    collection: j.collection || {}, ouverts: j.ouverts || 0, creeLe: j.creeLe,
    ...etatJeu(j),
    infini: boostersInfinis(j._id)
  };
}

async function obtenirJoueur(steamId){
  let j = await col("joueurs").get(steamId);
  if(!j){
    j = { _id: steamId, nom: "", boosters: 0, collection: {}, ouverts: 0, creeLe: Date.now() };
    await col("joueurs").put(j);
  }
  return j;
}

/* Un seul traitement à la fois par joueur : deux clics rapides sur « Ouvrir »
   ne peuvent pas consommer un booster deux fois ni en ouvrir un de trop. */
const verrous = new Map();
function sousVerrou(cle, fn){
  const avant = verrous.get(cle) || Promise.resolve();
  const suite = avant.catch(() => {}).then(fn);
  verrous.set(cle, suite);
  suite.finally(() => { if(verrous.get(cle) === suite) verrous.delete(cle); });
  return suite;
}

/* ---------- authentification ---------- */
async function session(req, res, next){
  req.session = lireSession(req);
  if(req.session) req.role = await roleDe(req.session.steamId);
  next();
}
const connecte = (req, res, next) => req.session ? next() : erreur(res, 401, "Connecte-toi avec Steam.");
const vendeur = (req, res, next) => ["vendeur", "admin"].includes(req.role) ? next() : erreur(res, 403, "Réservé aux vendeurs.");
const admin = (req, res, next) => req.role === "admin" ? next() : erreur(res, 403, "Réservé à l'administration.");

routesSteam(app);
app.use("/api", session);
const prog = routesProgression(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, texte, joueurPublic });
routesPasse(app, { col, obtenirJoueur, sousVerrou, connecte, vendeur, erreur, asyncRoute, texte, joueurPublic, prix });
routesChampion(app, { col, obtenirJoueur, sousVerrou }, { connecte, admin, erreur, asyncRoute, texte, joueurPublic });
routesDuel(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, joueurPublic });
routesJcj(app, { col, obtenirJoueur, sousVerrou, connecte, erreur, asyncRoute, joueurPublic });

/* ---------- public ---------- */
/* Rareté secrète : ses cartes et la rareté elle-même n'existent pour un joueur
   qu'une fois qu'il en a obtenu une. Ailleurs, seul le Codex montre une carte scellée. */
const RARETES_SECRETES = ["hacker", "dev"];
async function secretsConnus(req){
  if(!req.session) return new Set();
  /* l'administration voit toujours toutes les raretés, même sans posséder la carte */
  if(req.role === "admin") return new Set(RARETES_SECRETES.concat((await col("cartes").find()).filter(c => RARETES_SECRETES.includes(c.rarete)).map(c => c._id)));
  const j = await col("joueurs").get(req.session.steamId);
  const ids = new Set(Object.entries(j?.collection || {}).filter(([, n]) => n > 0).map(([k]) => k.split("|")[0]));
  const secretes = (await col("cartes").find()).filter(c => RARETES_SECRETES.includes(c.rarete));
  return new Set(secretes.filter(c => ids.has(c._id)).map(c => c.rarete).concat(secretes.filter(c => ids.has(c._id)).map(c => c._id)));
}
/* Rareté voilée (Secret) : la rareté est connue de tous, mais ses cartes restent voilées
   (ni image, ni nom, ni texte) tant que le joueur ne les a pas obtenues. */
const RARETES_VOILEES = ["secret"];
async function voileesConnues(req){
  if(!req.session) return new Set();
  const voilees = (await col("cartes").find()).filter(c => RARETES_VOILEES.includes(c.rarete)).map(c => c._id);
  if(req.role === "admin") return new Set(voilees);
  const j = await col("joueurs").get(req.session.steamId);
  const ids = new Set(Object.entries(j?.collection || {}).filter(([, n]) => n > 0).map(([k]) => k.split("|")[0]));
  return new Set(voilees.filter(id => ids.has(id)));
}
const sansSecret = (objet, connus) => Object.fromEntries(Object.entries(objet).filter(([r]) => !RARETES_SECRETES.includes(r) || connus.has(r)));

app.get("/api/regles", asyncRoute(async (req, res) => {
  const connus = await secretsConnus(req);
  res.set("Cache-Control", "no-store");
  res.json({ JEU, RARETES: RARETES.filter(r => !RARETES_SECRETES.includes(r.id) || connus.has(r.id)), FACTIONS, FINITIONS, TYPES, ELEMENTS, BOOSTER: { taille: BOOSTER.taille, garantie: BOOSTER.garantie },
    BOOSTER_NOEL: { id: BOOSTER_NOEL.id, nom: BOOSTER_NOEL.nom, fin: BOOSTER_NOEL.fin, enVente: noelEnVente(), chances: chancesNoel(), normales: 4, exclusives: 3 },
    chances: sansSecret(chancesAffichees(), connus), chancesExactes: sansSecret(chancesExactes(), connus), prix: await prix(), progression: { poussiere: { ...POUSSIERE, recyclage: sansSecret(POUSSIERE.recyclage || {}, connus) }, serie: RECOMPENSES_SERIE } });
}));

app.get("/api/cartes", asyncRoute(async (req, res) => {
  const tout = req.role === "admin" && req.query.tout === "1";
  const connus = tout ? null : await secretsConnus(req);
  const vus = tout ? null : await voileesConnues(req);
  const cartes = (await col("cartes").find()).filter(c => tout || c.actif);
  cartes.sort((a, b) => a.numero - b.numero);
  const liste = [];
  for(const { _id, ...c } of cartes){
    if(!tout && RARETES_VOILEES.includes(c.rarete) && !vus.has(_id)){
      /* carte Secret pas encore obtenue : le Codex n'en montre qu'une silhouette voilée */
      if(req.query.codex === "1") liste.push({ id: "voilee-" + c.numero, voilee: true, numero: c.numero, nom: "???", titre: "Carte Secret", type: "personnage", faction: "scellee", rarete: c.rarete, serie: c.serie, edition: c.edition });
      continue;
    }
    if(tout || !RARETES_SECRETES.includes(c.rarete) || connus.has(_id)) liste.push({ id: _id, ...c });
    /* le Codex garde une place scellée, sans rien dévoiler de la carte */
    else if(req.query.codex === "1") liste.push({ id: "scellee-" + liste.length, secrete: true, numero: 9999, nom: "???", titre: "Carte scellée", type: "personnage", faction: "scellee", rarete: "scellee" });
  }
  res.set("Cache-Control", "no-store");
  res.json(liste);
}));

app.get("/img/cartes/:id", asyncRoute(async (req, res) => {
  const img = await col("images").get(req.params.id);
  if(!img) return res.status(404).end();
  res.set("Content-Type", img.type);
  res.set("Cache-Control", "public, max-age=31536000, immutable");
  res.send(Buffer.from(img.data, "base64"));
}));

/* Images de décor (booster, dos des cartes, fond) envoyées depuis /admin.
   Sans image, on renvoie un pixel transparent : le site garde son décor dessiné. */
const DECORS = ["booster", "booster-noel", "dos", "dos-noel", "fond", "accueil", "spade", "clover", "diamond", "heart"];
/* image livrée avec le site pour chaque décor : le premier fichier trouvé parmi ces extensions */
const decorFichier = (nom) => ["webp", "jpg", "png"].map(ext => path.join(RACINE, "public", "assets", "img", `${nom}.${ext}`)).find(f => existsSync(f));
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
app.get("/img/site/:nom", asyncRoute(async (req, res) => {
  const img = DECORS.includes(req.params.nom) ? await col("images").get("site-" + req.params.nom) : null;
  res.set("Cache-Control", "public, max-age=300");
  if(!img){
    /* Pas d'image envoyée depuis l'admin : celle livrée avec le site, sinon un pixel vide. */
    const fichier = decorFichier(req.params.nom);
    if(fichier) return res.sendFile(fichier);
    res.set("Content-Type", "image/gif"); return res.send(PIXEL);
  }
  res.set("Content-Type", img.type);
  res.send(Buffer.from(img.data, "base64"));
}));

/* Le Champion (détenteur de Xelor Mordriss), affiché à tous. */
app.get("/api/champion/historique", asyncRoute(async (req, res) => { res.json(await historiqueChampion(col)); }));

/* Booster de démonstration : même tirage que les vrais, rien n'est enregistré. */
let demoCompteur = new Map();
setInterval(() => demoCompteur.clear(), 60_000).unref();
app.post("/api/demo/ouvrir", asyncRoute(async (req, res) => {
  const ip = req.ip || "?";
  const n = (demoCompteur.get(ip) || 0) + 1;
  demoCompteur.set(ip, n);
  if(n > 30) return erreur(res, 429, "Doucement ! Réessaie dans une minute.");
  /* la démo ne tire jamais de carte Hacker ou Secret : elle les dévoilerait */
  const actives = (await col("cartes").find({ actif: true })).filter(c => !RARETES_SECRETES.includes(c.rarete) && !RARETES_VOILEES.includes(c.rarete));
  if(!actives.length) return erreur(res, 400, "Le catalogue est vide pour l'instant.");
  res.json({ cartes: ouvrirBooster(actives) });
}));

/* Fil des belles ouvertures (Légendaire et Mythique) pour la page d'accueil. */
app.get("/api/tirages-recents", asyncRoute(async (req, res) => {
  /* une carte secrète ne s'affiche jamais dans les tirages publics */
  const docs = (await col("grandsTirages").find()).filter(d => !RARETES_SECRETES.includes(d.rarete) && !RARETES_VOILEES.includes(d.rarete));
  docs.sort((a, b) => b.le - a.le);
  res.json(docs.slice(0, 12).map(({ _id, ...d }) => d));
}));

/* ---------- joueur ---------- */
app.get("/api/moi", connecte, asyncRoute(async (req, res) => {
  const j = await sousVerrou(req.session.steamId, async () => {
    const j = await obtenirJoueur(req.session.steamId);
    const avant = j.quetes?.jour;
    if(prog.quetesDuJour(j).jour !== avant) await col("joueurs").put(j);
    return j;
  });
  const echangesRecus = (await col("echanges").find({ a: j._id })).filter(e => e.statut === "attente").length;
  const pa = etatPasse(j);
  res.json({ ...joueurPublic(j), role: req.role, echangesRecus, passe: { niveau: pa.niveau, premium: pa.premium, aReclamer: reclamables(pa).length } });
}));

app.put("/api/moi/nom", connecte, asyncRoute(async (req, res) => {
  const nom = texte(req.body.nom, 40);
  if(nom.length < 2) return erreur(res, 400, "Nom trop court.");
  const j = await obtenirJoueur(req.session.steamId);
  j.nom = nom;
  await col("joueurs").put(j);
  res.json(joueurPublic(j));
}));

/* Ouvre 1, 5, 10 ou 100 boosters d'un coup ({ nombre }), ou tous ceux qui restent ({ nombre: "tout" },
   500 au plus par ouverture). Chaque booster est tiré séparément : le Sceau du destin compte booster par booster. */
const NOMBRES_OUVERTURE = [1, 5, 10, 100];
const TOUT_MAX = 500;
app.post("/api/boosters/ouvrir", connecte, asyncRoute(async (req, res) => {
  const steamId = req.session.steamId;
  const tout = req.body?.nombre === "tout";
  let nombre = NOMBRES_OUVERTURE.includes(Number(req.body?.nombre)) ? Number(req.body.nombre) : 1;
  const type = req.body?.type === "noel" ? "noel" : "normal";
  const champ = type === "noel" ? "boostersNoel" : "boosters";
  const resultat = await sousVerrou(steamId, async () => {
    const j = await obtenirJoueur(steamId);
    /* l'illimité vaut pour le booster de Noël seulement pendant la période de vente */
    const infini = boostersInfinis(steamId) && (type === "normal" || noelEnVente());
    const dispo = j[champ] || 0;
    const nomB = type === "noel" ? "booster de Noël" : "booster";
    if(!infini && dispo < 1) return { erreur: `Tu n'as aucun ${nomB} à ouvrir.` };
    /* « tout ouvrir » : ce qui reste (les comptes illimités ouvrent 100 d'un coup) */
    if(tout) nombre = infini ? 100 : Math.min(dispo, TOUT_MAX);
    if(!infini && dispo < nombre) return { erreur: `Tu n'as que ${dispo} ${nomB}${dispo > 1 ? "s" : ""}.` };
    const actives = await col("cartes").find({ actif: true });
    if(!actives.length) return { erreur: "Le catalogue est vide pour l'instant." };
    const parId = Object.fromEntries(actives.map(c => [c._id, c]));

    j.collection ||= {};
    const paquets = [];
    let garanti = false;
    for(let i = 0; i < nombre; i++){
      /* Sceau du destin : le BOOSTER.garantie-ième booster sans grande carte en donne forcément une */
      const g = (j.sansGrand || 0) >= BOOSTER.garantie - 1;
      garanti ||= g;
      const tirage = ouvrirBooster(actives, { garanti: g, type });
      const grande = tirage.some(t => GRANDES.includes(parId[t.carteId].rarete));
      j.sansGrand = grande ? 0 : (j.sansGrand || 0) + 1;
      if(!infini) j[champ] -= 1;
      j.ouverts = (j.ouverts || 0) + 1;
      for(const t of tirage){
        const cle = `${t.carteId}|${t.finition}`;
        const dejaPossedee = Object.keys(j.collection).some(k => k.startsWith(t.carteId + "|") && j.collection[k] > 0);
        if(!dejaPossedee) t.nouvelle = true;
        j.collection[cle] = (j.collection[cle] || 0) + 1;
      }
      paquets.push(tirage);
    }
    const notifs = prog.progresser(j, "ouvrir", nombre);
    await col("joueurs").put(j);

    const le = Date.now();
    /* l'historique des ouvertures s'écrit en parallèle : 100 boosters ne doivent pas faire attendre */
    await Promise.all(paquets.map(tirage => col("ouvertures").put({ _id: randomUUID(), steamId, cartes: tirage, le, ...(type === "noel" ? { type } : {}), ...(infini ? { infini: true } : {}) })));
    for(const tirage of paquets){
      /* les ouvertures illimitées du propriétaire ne s'affichent ni dans les grands tirages ni dans le fil */
      if(infini) continue;
      for(const t of tirage){
        const carte = parId[t.carteId];
        if(GRANDES.includes(carte.rarete) || ["or", "obsidienne"].includes(t.finition)){
          await col("grandsTirages").put({
            _id: randomUUID(), joueur: j.nom || "Un joueur", carteId: carte._id,
            carteNom: carte.nom, rarete: carte.rarete, finition: t.finition, le
          });
        }
        if(["epique", ...GRANDES].includes(carte.rarete) || ["or", "obsidienne"].includes(t.finition))
          await prog.evenement({ type: "tirage", joueur: j.nom || "Un joueur", carteId: carte._id, carteNom: carte.nom, rarete: carte.rarete, finition: t.finition });
      }
    }
    return { cartes: paquets[0], paquets, garanti, notifs, joueur: joueurPublic(j) };
  });
  if(resultat.erreur) return erreur(res, 400, resultat.erreur);
  res.json(resultat);
}));

app.get("/api/commandes/miennes", connecte, asyncRoute(async (req, res) => {
  const docs = await col("commandes").find({ steamId: req.session.steamId });
  docs.sort((a, b) => b.le - a.le);
  res.json(docs.map(({ _id, ...d }) => ({ id: _id, ...d })));
}));

app.post("/api/commandes", connecte, asyncRoute(async (req, res) => {
  const personnage = texte(req.body.personnage, 60);
  const description = texte(req.body.description, 1500);
  const faction = factionIds.includes(req.body.faction) ? req.body.faction : "neutre";
  if(personnage.length < 2 || description.length < 10) return erreur(res, 400, "Indique le personnage et une description.");
  const enCours = (await col("commandes").find({ steamId: req.session.steamId }))
    .filter(c => ["en_attente", "payee", "en_creation"].includes(c.statut));
  if(enCours.length >= 3) return erreur(res, 400, "Tu as déjà 3 commandes en cours.");
  const j = await obtenirJoueur(req.session.steamId);
  const doc = {
    _id: randomUUID(), steamId: j._id, joueurNom: j.nom || "", personnage, faction, description,
    liens: texte(req.body.liens, 500), prix: (await prix()).commande,
    statut: "en_attente", noteStaff: "", le: Date.now(), majLe: Date.now()
  };
  await col("commandes").put(doc);
  res.json({ id: doc._id });
}));

/* ---------- vendeurs ---------- */
app.get("/api/staff/joueurs", vendeur, asyncRoute(async (req, res) => {
  const q = texte(req.query.q, 60).toLowerCase();
  const tous = await col("joueurs").find();
  const liste = tous
    .filter(j => !q || j._id.includes(q) || (j.nom || "").toLowerCase().includes(q))
    .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
    .slice(0, 30);
  res.json(liste.map(joueurPublic));
}));

app.post("/api/staff/crediter", vendeur, asyncRoute(async (req, res) => {
  const steamId = texte(req.body.steamId, 20);
  if(!/^7656\d{13}$/.test(steamId)) return erreur(res, 400, "SteamID64 invalide (17 chiffres, commence par 7656).");
  /* Une vente peut mêler boosters classiques et boosters de Noël, chacun avec sa quantité.
     (L'ancien formulaire envoyait « type » + « boosters » : toujours accepté.) */
  let nbB = entier(req.body.boosters || 0, 0, 100), nbN = entier(req.body.noel || 0, 0, 100);
  if(req.body.type === "noel" && req.body.noel === undefined){ nbN = nbB; nbB = 0; }
  if(nbB + nbN < 1) return erreur(res, 400, "Indique au moins 1 booster (100 maximum par sorte).");
  if(nbN && !noelEnVente()) return erreur(res, 400, "Le booster de Noël 2026 n'est plus en vente.");
  const p = await prix();
  const prixListe = nbB * p.booster + nbN * p.boosterNoel;
  const yulles = entier(req.body.yulles === undefined || req.body.yulles === "" ? prixListe : req.body.yulles, 0, 1e12);
  /* part de chaque sorte dans le montant reçu (au prorata du prix affiché), pour des totaux justes par sorte */
  const yN = prixListe ? Math.round(yulles * nbN * p.boosterNoel / prixListe) : 0;

  const j = await sousVerrou(steamId, async () => {
    const j = await obtenirJoueur(steamId);
    if(!j.nom && req.body.nom) j.nom = texte(req.body.nom, 40);
    if(nbN) j.boostersNoel = (j.boostersNoel || 0) + nbN;
    if(nbB) j.boosters = (j.boosters || 0) + nbB;
    await col("joueurs").put(j);
    return j;
  });
  const staff = await col("staff").get(req.session.steamId);
  await col("ventes").put({
    _id: randomUUID(), steamId, joueurNom: j.nom || "", boosters: nbB, boostersNoel: nbN, yulles, parts: { booster: yulles - yN, noel: yN },
    note: texte(req.body.note, 200), vendeurId: req.session.steamId,
    vendeurNom: staff?.nom || req.session.steamId, le: Date.now()
  });
  res.json(joueurPublic(j));
}));

app.get("/api/staff/ventes", vendeur, asyncRoute(async (req, res) => {
  const docs = await col("ventes").find();
  docs.sort((a, b) => b.le - a.le);
  res.json(docs.slice(0, 100).map(({ _id, ...d }) => ({ id: _id, ...d })));
}));

app.get("/api/staff/commandes", vendeur, asyncRoute(async (req, res) => {
  const docs = await col("commandes").find();
  docs.sort((a, b) => b.le - a.le);
  res.json(docs.map(({ _id, ...d }) => ({ id: _id, ...d })));
}));

const STATUTS = ["en_attente", "payee", "en_creation", "livree", "refusee"];
app.put("/api/staff/commandes/:id", vendeur, asyncRoute(async (req, res) => {
  const doc = await col("commandes").get(req.params.id);
  if(!doc) return erreur(res, 404, "Commande introuvable.");
  if(req.body.statut){
    if(!STATUTS.includes(req.body.statut)) return erreur(res, 400, "Statut inconnu.");
    doc.statut = req.body.statut;
  }
  if(req.body.noteStaff !== undefined) doc.noteStaff = texte(req.body.noteStaff, 500);
  doc.majLe = Date.now();
  await col("commandes").put(doc);
  res.json({ ok: true });
}));

/* ---------- administration ---------- */
/* Pouvoirs en duel choisis dans l'Admin : on ne garde que les effets que le moteur connaît, avec des bornes. */
/* Cadrage de l'illustration : position (0-100 %) et zoom (1 à 3). null = cadrage par défaut. */
function cadragePropre(c){
  if(!c || typeof c !== "object") return null;
  const borne = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n * 10) / 10)) : d; };
  const r = { x: borne(c.x, 0, 100, 50), y: borne(c.y, 0, 100, 20), z: borne(c.z, 1, 3, 1) };
  return r.x === 50 && r.y === 20 && r.z === 1 ? null : r;
}
function kitPropre(k){
  if(!k || typeof k !== "object") return null;
  const n = (v, max) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };
  const effet = (t, bannir) => {
    if(!t || typeof t !== "object") return null;
    const o = {};
    for(const [cle, max] of [["degatsFront", 10], ["degatsTous", 5], ["heros", 10], ["soinAllies", 10], ["soinHeros", 10], ["pioche", 3]]) if(n(t[cle], max)) o[cle] = n(t[cle], max);
    if(bannir && t.bannir) o.bannir = true;
    if(t.geler) o.geler = true;
    if(t.gelerTous) o.gelerTous = true;
    if(t.empoisonnerTous) o.empoisonnerTous = true;
    return Object.keys(o).length ? o : null;
  };
  const r = {};
  for(const cle of ["charge", "percee", "volVie", "pacifiste"]) if(k[cle]) r[cle] = true;
  /* chances (esquive, gel au début du tour) et mana en plus : à garder aussi quand l'Admin enregistre */
  const p = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? Math.min(Math.round(x * 100) / 100, .75) : 0; };
  if(p(k.esquive)) r.esquive = p(k.esquive);
  if(p(k.gelChance)) r.gelChance = p(k.gelChance);
  if(n(k.manaTour, 3)) r.manaTour = n(k.manaTour, 3);
  if(n(k.epines, 5)) r.epines = n(k.epines, 5);
  if(n(k.froid, 3)) r.froid = n(k.froid, 3);
  if(k.aura && factionIds.includes(k.aura.faction) && (n(k.aura.atk, 3) || n(k.aura.def, 3))) r.aura = { faction: k.aura.faction, ...(n(k.aura.atk, 3) ? { atk: n(k.aura.atk, 3) } : {}), ...(n(k.aura.def, 3) ? { def: n(k.aura.def, 3) } : {}) };
  if(k.soutien && (n(k.soutien.atk, 3) || n(k.soutien.def, 3))) r.soutien = { ...(n(k.soutien.atk, 3) ? { atk: n(k.soutien.atk, 3) } : {}), ...(n(k.soutien.def, 3) ? { def: n(k.soutien.def, 3) } : {}) };
  for(const [cle, bannir] of [["entree", true], ["chaqueTour", false], ["dernierSouffle", false]]){ const e = effet(k[cle], bannir); if(e) r[cle] = e; }
  return Object.keys(r).length ? r : null;
}
/* premier numéro libre de la collection (pas de trou) */
async function numeroLibre(){
  const pris = new Set((await col("cartes").find()).map(c => c.numero));
  let i = 1; while(pris.has(i)) i++;
  return i;
}

function validerCarte(b, existante){
  const nom = texte(b.nom, 50);
  if(nom.length < 2) return { erreur: "Nom manquant." };
  if(!rareteIds.includes(b.rarete)) return { erreur: "Rareté inconnue." };
  if(!factionIds.includes(b.faction)) return { erreur: "Faction inconnue." };
  const type = typeIds.includes(b.type) ? b.type : "personnage";
  if(type === "magie" && !elementIds.includes(b.element)) return { erreur: "Choisis l'élément de la carte Magie." };
  return { carte: {
    ...(existante || {}),
    type, element: type === "magie" ? b.element : null,
    nom, titre: texte(b.titre, 70), faction: b.faction, rarete: b.rarete,
    magie: texte(b.magie, 40),
    numero: entier(b.numero, 1, 9999) ?? existante?.numero ?? 1,
    cout: entier(b.cout, 0, 20) ?? 0,
    attaque: entier(b.attaque, 0, 99) ?? 0,
    defense: entier(b.defense, 0, 99) ?? 0,
    capacite: { nom: texte(b.capacite?.nom, 40), texte: texte(b.capacite?.texte, 220) },
    citation: texte(b.citation, 140),
    serie: texte(b.serie, 60),
    actif: !!b.actif,
    /* booster d'origine : vide = booster classique, sinon l'édition limitée (ex. noel-2026) */
    ...(b.edition !== undefined ? { edition: b.edition === BOOSTER_NOEL.edition ? b.edition : null } : {}),
    ...(b.kit !== undefined ? { kit: type === "personnage" ? kitPropre(b.kit) : null } : {}),
    ...(b.cadrage !== undefined ? { cadrage: cadragePropre(b.cadrage) } : {})
  }};
}

const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "carte";

app.post("/api/admin/cartes", admin, asyncRoute(async (req, res) => {
  const { carte, erreur: e } = validerCarte(req.body);
  if(e) return erreur(res, 400, e);
  if(!entier(req.body.numero, 1, 9999)) carte.numero = await numeroLibre();
  let id = slug(carte.nom);
  while(await col("cartes").get(id)) id += "-2";
  await col("cartes").put({ _id: id, ...carte, image: null, creeLe: Date.now() });
  res.json({ id });
}));

app.put("/api/admin/cartes/:id", admin, asyncRoute(async (req, res) => {
  const existante = await col("cartes").get(req.params.id);
  if(!existante) return erreur(res, 404, "Carte introuvable.");
  const { carte, erreur: e } = validerCarte(req.body, existante);
  if(e) return erreur(res, 400, e);
  await col("cartes").put(carte);
  res.json({ ok: true });
}));

app.put("/api/admin/cartes/:id/image", admin, asyncRoute(async (req, res) => {
  const carte = await col("cartes").get(req.params.id);
  if(!carte) return erreur(res, 404, "Carte introuvable.");
  const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(req.body.image || "");
  if(!m) return erreur(res, 400, "Image invalide (webp, png ou jpeg).");
  await col("images").put({ _id: carte._id, type: m[1], data: m[2], le: Date.now() });
  carte.image = `/img/cartes/${carte._id}?v=${Date.now()}`;
  await col("cartes").put(carte);
  res.json({ image: carte.image });
}));

app.put("/api/admin/decor/:nom", admin, asyncRoute(async (req, res) => {
  if(!DECORS.includes(req.params.nom)) return erreur(res, 404, "Décor inconnu.");
  const m = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(req.body.image || "");
  if(!m) return erreur(res, 400, "Image invalide.");
  await col("images").put({ _id: "site-" + req.params.nom, type: m[1], data: m[2], le: Date.now() });
  res.json({ ok: true });
}));

app.get("/api/admin/reglages", admin, asyncRoute(async (req, res) => res.json(await prix())));
app.put("/api/admin/reglages", admin, asyncRoute(async (req, res) => {
  const booster = entier(req.body.booster, 1, 1e12);
  const boosterNoel = entier(req.body.boosterNoel, 1, 1e12) ?? (await prix()).boosterNoel;
  const commande = entier(req.body.commande, 1, 1e12);
  const passe = entier(req.body.passe, 1, 1e12) ?? (await prix()).passe;
  if(!booster || !commande) return erreur(res, 400, "Prix invalides.");
  await col("reglages").put({ _id: "prix", booster, boosterNoel, commande, passe });
  res.json({ booster, boosterNoel, commande, passe });
}));

app.get("/api/admin/staff", admin, asyncRoute(async (req, res) => {
  const docs = await col("staff").find();
  res.json(docs.map(({ _id, ...d }) => ({ steamId: _id, ...d })));
}));
app.post("/api/admin/staff", admin, asyncRoute(async (req, res) => {
  const steamId = texte(req.body.steamId, 20);
  if(!/^7656\d{13}$/.test(steamId)) return erreur(res, 400, "SteamID64 invalide.");
  const role = ["vendeur", "admin"].includes(req.body.role) ? req.body.role : "vendeur";
  await col("staff").put({ _id: steamId, nom: texte(req.body.nom, 40) || steamId, role, le: Date.now() });
  res.json({ ok: true });
}));
app.delete("/api/admin/staff/:steamId", admin, asyncRoute(async (req, res) => {
  if(req.params.steamId === req.session.steamId) return erreur(res, 400, "Tu ne peux pas te retirer toi-même.");
  await col("staff").del(req.params.steamId);
  res.json({ ok: true });
}));

/* Ce que contient une vente (quantités et Yulles par sorte), anciennes ventes comprises. */
function detailVente(v){
  const y = v.yulles || 0;
  if(v.type === "passe") return { nb: { booster: 0, noel: 0, commande: 0, passe: 1 }, parts: { booster: 0, noel: 0, commande: 0, passe: y }, yulles: y };
  if(v.type === "noel") return { nb: { booster: 0, noel: v.boosters || 0, commande: 0, passe: 0 }, parts: { booster: 0, noel: y, commande: 0, passe: 0 }, yulles: y };
  const nb = { booster: v.boosters || 0, noel: v.boostersNoel || 0, commande: 0, passe: 0 };
  const parts = v.parts ? { booster: v.parts.booster || 0, noel: v.parts.noel || 0, commande: 0, passe: 0 } : { booster: y, noel: 0, commande: 0, passe: 0 };
  return { nb, parts, yulles: y };
}

/* Tous les paiements : boosters crédités par les vendeurs, et commandes de cartes payées. */
/* L'administration se donne (ou donne à un joueur) une carte précise, ou toutes les cartes du catalogue. */
app.post("/api/admin/donner", admin, asyncRoute(async (req, res) => {
  const steamId = /^7656\d{13}$/.test(texte(req.body.steamId, 20)) ? texte(req.body.steamId, 20) : req.session.steamId;
  const j = await col("joueurs").get(steamId);
  if(!j) return erreur(res, 404, "Ce joueur ne s'est encore jamais connecté au site.");
  const finition = FINITIONS.some(x => x.id === req.body.finition) ? req.body.finition : "normale";
  const nombre = Math.min(99, Math.max(1, parseInt(req.body.nombre, 10) || 1));
  const catalogue = await col("cartes").find();
  let ids;
  if(req.body.tout === true || req.body.tout === "1"){
    const raretes = Array.isArray(req.body.raretes) ? req.body.raretes : null;
    ids = catalogue.filter(c => c.actif && c._id !== XELOR && (!raretes || raretes.includes(c.rarete))).map(c => c._id);
  }else{
    const c = catalogue.find(x => x._id === req.body.carteId);
    if(!c) return erreur(res, 404, "Carte introuvable.");
    if(c._id === XELOR) return erreur(res, 400, "Xelor Mordriss est unique : il ne se donne pas, il passe par le titre de Champion.");
    ids = [c._id];
  }
  j.collection ||= {};
  for(const id of ids) j.collection[`${id}|${finition}`] = (j.collection[`${id}|${finition}`] || 0) + nombre;
  await col("joueurs").put(j);
  res.json({ ok: true, nom: j.nom || steamId, cartes: ids.length, exemplaires: ids.length * nombre, finition });
}));

/* Recensement : combien d'exemplaires de chaque carte existent, dans quelles finitions, et qui les possède */
app.get("/api/admin/recensement", admin, asyncRoute(async (req, res) => {
  const [tousBruts, catalogue] = await Promise.all([col("joueurs").find(), col("cartes").find()]);
  const tous = tousBruts.filter(j => !estCache(j._id));   /* les comptes cachés n'apparaissent jamais */
  /* les comptes à boosters infinis (Voxaris, Merydvia…) faussent les chiffres : ils sont exclus, sauf demande */
  const avecInfinis = req.query.infinis === "1";
  const exclus = avecInfinis ? [] : tous.filter(j => boostersInfinis(j._id));
  const joueurs = avecInfinis ? tous : tous.filter(j => !boostersInfinis(j._id));
  const parCarte = Object.fromEntries(catalogue.map(c => [c._id, { id: c._id, total: 0, finitions: {}, proprietaires: {} }]));
  for(const j of joueurs){
    for(const [cle, q] of Object.entries(j.collection || {})){
      if(!(q > 0)) continue;
      const [id, finition = "normale"] = cle.split("|");
      const c = parCarte[id] ||= { id, total: 0, finitions: {}, proprietaires: {}, inconnue: true };
      c.total += q;
      c.finitions[finition] = (c.finitions[finition] || 0) + q;
      const p = c.proprietaires[j._id] ||= { steamId: j._id, nom: j.nom || "", total: 0, finitions: {} };
      p.total += q;
      p.finitions[finition] = (p.finitions[finition] || 0) + q;
    }
  }
  const cartes = Object.values(parCarte).map(c => ({ ...c, proprietaires: Object.values(c.proprietaires).sort((a, b) => b.total - a.total) }));
  res.json({ joueurs: joueurs.length, exemplaires: cartes.reduce((t, c) => t + c.total, 0), cartes, exclus: exclus.map(j => j.nom || j._id) });
}));

app.get("/api/admin/paiements", admin, asyncRoute(async (req, res) => {
  let [ventes, commandes, joueurs] = await Promise.all([col("ventes").find(), col("commandes").find(), col("joueurs").find()]);
  ventes = ventes.filter(v => !tresorerie(v.steamId)); commandes = commandes.filter(c => !tresorerie(c.steamId));
  const noms = Object.fromEntries(joueurs.map(j => [j._id, j.nom || ""]));
  const lignes = [
    ...ventes.map(v => {
      const d = detailVente(v);
      return { id: v._id, le: v.le, steamId: v.steamId, joueur: noms[v.steamId] || v.joueurNom || "", ...d,
        vendeur: v.vendeurNom || v.vendeurId || "", vendeurId: v.vendeurId || "", note: v.note || "" };
    }),
    ...commandes.filter(c => ["payee", "en_creation", "livree"].includes(c.statut)).map(c => ({ id: c._id, le: c.le, steamId: c.steamId, joueur: noms[c.steamId] || c.joueurNom || "",
      nb: { booster: 0, noel: 0, commande: 1, passe: 0 }, parts: { booster: 0, noel: 0, commande: c.prix || 0, passe: 0 }, yulles: c.prix || 0,
      vendeur: "", vendeurId: "", note: `Carte personnalisée : ${c.personnage}`, statut: c.statut }))
  ].sort((a, b) => b.le - a.le);
  res.json(lignes);
}));

app.get("/api/admin/stats", admin, asyncRoute(async (req, res) => {
  const [tousJ, toutes, commandes] = await Promise.all([col("joueurs").find(), col("ventes").find(), col("commandes").find()]);
  const joueurs = tousJ.filter(j => !estCache(j._id));
  const ventes = toutes.filter(v => !tresorerie(v.steamId) && !estCache(v.steamId));
  res.json({
    joueurs: joueurs.length,
    boostersVendus: ventes.reduce((s, v) => s + (v.boosters || 0) + (v.boostersNoel || 0), 0),
    yulles: ventes.reduce((s, v) => s + (v.yulles || 0), 0),
    boostersOuverts: joueurs.reduce((s, j) => s + (j.ouverts || 0), 0),
    boostersEnAttente: joueurs.reduce((s, j) => s + (j.boosters || 0), 0),
    commandesEnCours: commandes.filter(c => ["en_attente", "payee", "en_creation"].includes(c.statut)).length
  });
}));

app.use("/api", (req, res) => erreur(res, 404, "Route inconnue."));

/* ---------- site ---------- */
app.use(express.static(path.join(RACINE, "public"), {
  extensions: ["html"],
  /* les pages, scripts et styles sont revalidés à chaque visite : une mise à jour du site est vue tout de suite */
  setHeaders: (res, fichier) => { if(/\.(html|js|css)$/.test(fichier)) res.set("Cache-Control", "no-cache"); }
}));

export async function demarrer(){
  await initStockage(RACINE);
  const existantes = new Set((await col("cartes").find()).map(c => c._id));
  const manquantes = CARTES_DEPART.filter(c => !existantes.has(c._id));
  for(const carte of manquantes) await col("cartes").put(carte);
  /* Refonte « TCG Black Clover » (décembre 2026) : les décors envoyés autrefois depuis l'Admin
     masqueraient les nouvelles images livrées avec le site. On les retire une seule fois. */
  if(!(await col("reglages").get("refonte-2026"))){
    for(const nom of ["booster", "dos", "fond", "accueil", "spade", "clover", "diamond", "heart"]) await col("images").del("site-" + nom);
    await col("reglages").put({ _id: "refonte-2026", le: Date.now() });
    console.log("Refonte 2026 : anciens décors de l'Admin retirés.");
  }
  /* Xelor rééquilibré (9/30 → 7/20), seulement s'il n'a pas été retouché dans l'Admin */
  const xelor = await col("cartes").get("xelor-mordriss");
  if(xelor && xelor.attaque === 9 && xelor.defense === 30){
    await col("cartes").put({ ...xelor, attaque: 7, defense: 20, capacite: { ...xelor.capacite, texte: "Glitch 2 tours, intouchable. Puis prend le contrôle : vous à 1 PV, l'adversaire à 50, et il joue avec toutes les cartes du jeu. Le battre une fois ne suffit pas." } });
    console.log("Xelor Mordriss rééquilibré.");
  }
  /* Démons rééquilibrés après leur passage en Divine (Karthuun, Sylvareth, Dorgathul) et Mythique (Grizzak),
     seulement s'ils ont encore leurs anciennes stats */
  const NERFS = { karthuun: [8, 9, 6], sylvareth: [7, 6, 5], dorgathul: [8, 5, 13], grizzak: [3, 2, 3] };
  for(const [id, [cout, attaque, defense]] of Object.entries(NERFS)){
    const actuelle = await col("cartes").get(id), neuve = CARTES_ORIGINE.find(x => x._id === id);
    if(!actuelle || !neuve || actuelle.cout !== cout || actuelle.attaque !== attaque || actuelle.defense !== defense) continue;
    await col("cartes").put({ ...actuelle, cout: neuve.cout, attaque: neuve.attaque, defense: neuve.defense, kit: neuve.kit,
      capacite: { ...actuelle.capacite, texte: neuve.capacite.texte } });
    console.log(`${actuelle.nom} rééquilibré.`);
  }
  /* pouvoirs que l'Admin effaçait en enregistrant (esquive, gel au hasard, mana, poison) : on les rend aux cartes du site */
  for(const neuve of CARTES_ORIGINE){
    if(!neuve.kit) continue;
    const perdus = ["esquive", "gelChance", "manaTour"].filter(k => neuve.kit[k]);
    const poison = neuve.kit.entree?.empoisonnerTous;
    if(!perdus.length && !poison) continue;
    const actuelle = await col("cartes").get(neuve._id);
    if(!actuelle?.kit) continue;
    const manque = perdus.filter(k => actuelle.kit[k] === undefined);
    if(!manque.length && (!poison || actuelle.kit.entree?.empoisonnerTous)) continue;
    const kit = { ...actuelle.kit };
    for(const k of manque) kit[k] = neuve.kit[k];
    if(poison) kit.entree = { ...(kit.entree || {}), empoisonnerTous: true };
    await col("cartes").put({ ...actuelle, kit });
    console.log(`${actuelle.nom} : pouvoirs rendus (${[...manque, ...(poison && !actuelle.kit.entree?.empoisonnerTous ? ["poison"] : [])].join(", ")}).`);
  }
  /* cartes créées dans l'Admin : vrais textes et vrais pouvoirs, seulement si elles ont encore leur texte d'origine */
  const REECRITURES = {
    "numero-20": { avant: "Est capable de faire disparaitre les question les plus basique, il n'ait pas très important donc osef",
      cout: 2, attaque: 2, defense: 2, magie: "Ténèbres",
      capacite: { nom: "Déni", texte: "Entrée en jeu : fait disparaître 1 de défense à la carte d'en face. Dernier souffle : piochez 1 carte. Personne ne remarque son départ." },
      citation: "Un jour peut-être, je serai quelqu'un.", kit: { entree: { degatsFront: 1 }, dernierSouffle: { pioche: 1 } } },
    "zelios-vermillion": { avant: "L'utilisateur s'assoie et ne joue pas dans la partie par contre il résiste au moquerie.",
      cout: 2, attaque: 0, defense: 6, magie: "Aucune",
      capacite: { nom: "Discussion", texte: "Ne frappe jamais : il s'assoit et discute. En renfort, l'avant de sa colonne gagne +2 de défense. Au début de chacun de vos tours : votre joueur récupère 1 PV." },
      citation: "Si personne ne m'aime, alors je peux m'aimer moi-même.", kit: { pacifiste: true, soutien: { def: 2 }, chaqueTour: { soinHeros: 1 } } },
    "karl-hord": { avant: "Capable de mettre un coup de marteau définitif",
      cout: 8, attaque: 6, defense: 8, magie: "Fondatrice",
      capacite: { nom: "Ban Perm", texte: "Entrée en jeu : bannit définitivement la carte d'en face, sans retour possible. Passif : vos autres cartes Spade gagnent +1 de défense." },
      citation: "Un coup de marteau. Pas de recours.", kit: { entree: { bannir: true }, aura: { faction: "spade", def: 1 } } }
  };
  /* Noël 2026, version 2 : des pouvoirs vraiment différents des cartes d'origine (Gel, Froid) */
  Object.assign(REECRITURES, {
    "noel-bonhomme-de-neige-maudit": {
      "avant": "Épines : qui le frappe perd 1 de défense.",
      "cout": 2,
      "attaque": 2,
      "defense": 3,
      "capacite": {
        "nom": "Regard glacé",
        "texte": "Froid : la carte d'en face perd 1 d'attaque."
      },
      "kit": {
        "froid": 1
      }
    },
    "noel-renne-des-brumes": {
      "avant": "Frappe dès le tour où il est posé.",
      "cout": 3,
      "attaque": 3,
      "defense": 2,
      "capacite": {
        "nom": "Galop céleste",
        "texte": "Frappe dès le tour où il est posé. Dernier souffle : il laisse un cadeau, piochez 1 carte."
      },
      "kit": {
        "charge": true,
        "dernierSouffle": {
          "pioche": 1
        }
      }
    },
    "noel-krampus-de-spade": {
      "avant": "Entrée en jeu : inflige 2 dégâts à la carte d'en face.",
      "cout": 4,
      "attaque": 4,
      "defense": 4,
      "capacite": {
        "nom": "Sac de punition",
        "texte": "Entrée en jeu : enferme la carte d'en face dans son sac : 1 dégât et elle est gelée (elle saute sa prochaine attaque)."
      },
      "kit": {
        "entree": {
          "degatsFront": 1,
          "geler": true
        }
      }
    },
    "noel-gardienne-du-solstice": {
      "avant": "Passif : vos autres cartes Clover gagnent +1 de défense.",
      "cout": 4,
      "attaque": 3,
      "defense": 5,
      "capacite": {
        "nom": "Flamme du solstice",
        "texte": "Passif : sa lanterne donne +1 d'attaque à vos autres cartes Clover."
      },
      "kit": {
        "aura": {
          "faction": "clover",
          "atk": 1
        }
      }
    },
    "noel-golem-de-glace": {
      "avant": "Épines : qui le frappe perd 2 de défense.",
      "cout": 5,
      "attaque": 4,
      "defense": 6,
      "capacite": {
        "nom": "Givre éternel",
        "texte": "Au début de chacun de vos tours : gèle la carte d'en face (elle saute sa prochaine attaque)."
      },
      "kit": {
        "chaqueTour": {
          "geler": true
        }
      }
    },
    "noel-lancelot-solstice": {
      "avant": "Frappe dès le tour où il est posé. Dernier souffle : votre joueur récupère 3 PV.",
      "cout": 6,
      "attaque": 6,
      "defense": 6,
      "capacite": {
        "nom": "Charge enneigée",
        "texte": "Percée : les dégâts en trop passent au joueur adverse. Dernier souffle : votre joueur récupère 3 PV."
      },
      "kit": {
        "percee": true,
        "dernierSouffle": {
          "soinHeros": 3
        }
      }
    },
    "noel-merydvia-brasier-hiver": {
      "avant": "Entrée en jeu : inflige 2 dégâts à chaque carte adverse et 2 dégâts au joueur adverse.",
      "cout": 7,
      "attaque": 7,
      "defense": 6,
      "capacite": {
        "nom": "Feu de l'hiver",
        "texte": "Entrée en jeu : inflige 3 dégâts à la carte d'en face. Au début de chacun de vos tours : son feu réchauffe vos cartes (1 de défense) et brûle le joueur adverse (1 dégât)."
      },
      "kit": {
        "entree": {
          "degatsFront": 3
        },
        "chaqueTour": {
          "soinAllies": 1,
          "heros": 1
        }
      }
    },
    "noel-voxaris-roi-hiver": {
      "avant": "Entrée en jeu : le blizzard inflige 3 dégâts à chaque carte adverse. Passif : vos autres cartes Spade gagnent +1 d'attaque.",
      "cout": 10,
      "attaque": 9,
      "defense": 9,
      "capacite": {
        "nom": "Hiver éternel",
        "texte": "Entrée en jeu : le blizzard inflige 1 dégât à chaque carte adverse et les gèle toutes. Froid : la carte d'en face perd 2 d'attaque."
      },
      "kit": {
        "entree": {
          "degatsTous": 1,
          "gelerTous": true
        },
        "froid": 2
      }
    },
    "noel-charles-noel-royal": {
      "avant": "Entrée en jeu : vos cartes retrouvent toute leur défense et votre joueur récupère 5 PV. Passif : vos autres cartes Clover gagnent +1 de défense.",
      "cout": 10,
      "attaque": 8,
      "defense": 10,
      "capacite": {
        "nom": "Festin royal",
        "texte": "Entrée en jeu : votre joueur récupère 5 PV et vous piochez 2 cartes. Au début de chacun de vos tours : le festin rend 2 de défense à vos cartes."
      },
      "kit": {
        "entree": {
          "soinHeros": 5,
          "pioche": 2
        },
        "chaqueTour": {
          "soinAllies": 2
        }
      }
    }
  });
  for(const [id, r] of Object.entries(REECRITURES)){
    const carte = await col("cartes").get(id);
    if(!carte || carte.capacite?.texte !== r.avant) continue;
    const { avant, ...nouveau } = r;
    await col("cartes").put({ ...carte, ...nouveau });
    console.log("Carte réécrite :", carte.nom);
  }
  /* texte de Xelor : deux phases */
  const xelorTxt = await col("cartes").get("xelor-mordriss");
  if(xelorTxt && xelorTxt.capacite?.texte === "Glitch 2 tours, intouchable. Puis efface vos autres cartes et joue à votre place : fait venir des cartes de votre pioche, vole des cartes adverses. S'il tombe, vous reprenez la main.") await col("cartes").put({ ...xelorTxt, capacite: { ...xelorTxt.capacite, texte: "Glitch 2 tours, intouchable. Puis prend le contrôle : vous à 1 PV, l'adversaire à 50, et il joue avec toutes les cartes du jeu. Le battre une fois ne suffit pas." } });
  /* illustrations des cartes intermédiaires livrées avec le site (une image posée via l'Admin n'est jamais écrasée) */
  const illustrations = readdirSync(new URL("../public/assets/img/cartes/", import.meta.url)).filter(n => n.endsWith(".webp"));
  for(const n of illustrations){
    const carte = await col("cartes").get(n.slice(0, -5));
    if(carte && !carte.image){ await col("cartes").put({ ...carte, image: "/assets/img/cartes/" + n }); console.log("Illustration posée :", carte.nom); }
  }
  /* illustration de Xelor livrée avec le site (nom de fichier impossible à deviner : la carte reste secrète) */
  const xelorImg = await col("cartes").get("xelor-mordriss");
  const hanmaImg = await col("cartes").get("hanma-hord");
  if(hanmaImg && !hanmaImg.image){ await col("cartes").put({ ...hanmaImg, image: "/assets/img/scelle/h-44df57610e5580d65fef11fc.webp" }); console.log("Illustration de Hanma Hord posée."); }
  if(xelorImg && !xelorImg.image){ await col("cartes").put({ ...xelorImg, image: "/assets/img/scelle/x-ef8b13892dc5dc7f2af45d51.jpg" }); console.log("Illustration de Xelor posée."); }
  if(manquantes.length) console.log(`Catalogue : ${manquantes.length} carte(s) de départ ajoutée(s).`);
  /* Textes v2 : seulement pour les cartes qui ont encore leurs textes d'origine. */
  const origine = Object.fromEntries(CARTES_ORIGINE.map(c => [c._id, c]));
  let majTextes = 0;
  for(const carte of await col("cartes").find()){
    const t = TEXTES_V2[carte._id], o = origine[carte._id];
    const p = TEXTES_PRECEDENTS[carte._id];
    const intacte = o && carte.capacite?.texte === o.capacite.texte && (carte.citation || "") === (o.citation || "");
    const versionPrecedente = p && p.includes(carte.capacite?.texte);
    if(!t || !(intacte || versionPrecedente)) continue;
    if(carte.capacite.texte === t[1] && carte.citation === t[2]) continue;
    await col("cartes").put({ ...carte, capacite: { nom: t[0], texte: t[1] }, citation: t[2] });
    majTextes++;
  }
  if(majTextes) console.log(`Catalogue : textes mis à jour sur ${majTextes} carte(s).`);
  /* Passifs v3 : un effet permanent pour les personnages qui n'avaient que des effets ponctuels (une seule fois) */
  if(!(await col("reglages").get("passifs-v3"))){
    let n = 0;
    for(const [id, [ajout, phrase]] of Object.entries(PASSIFS_V3)){
      const carte = await col("cartes").get(id);
      if(!carte) continue;
      const kit = { ...(carte.kit || {}) };
      if(Object.keys(ajout).some(k => kit[k])) continue;
      Object.assign(kit, ajout);
      const texte = (carte.capacite?.texte || "").trim();
      await col("cartes").put({ ...carte, kit, capacite: { nom: carte.capacite?.nom || "", texte: texte.includes(phrase) ? texte : `${texte} ${phrase}`.trim() } });
      n++;
    }
    const xn = await col("cartes").get("xonnoth-de-noel");
    if(xn && !xn.capacite?.texte){ await col("cartes").put({ ...xn, ...XONNOTH_NOEL }); n++; }
    await col("reglages").put({ _id: "passifs-v3", le: Date.now() });
    if(n) console.log(`Catalogue : passifs ajoutés sur ${n} carte(s).`);
  }
  /* une seule fois : stats et pouvoirs des cartes ajoutées par des joueurs */
  if(!(await col("reglages").get("cartes-joueurs-1"))){
    for(const [id, maj] of Object.entries(CARTES_JOUEURS_1)){
      const carte = await col("cartes").get(id);
      if(carte) await col("cartes").put({ ...carte, ...maj, citation: carte.citation || maj.citation, kit: { ...(carte.kit || {}), ...maj.kit } });
    }
    await col("reglages").put({ _id: "cartes-joueurs-1", le: Date.now() });
  }
  /* filet : une carte de la série de Noël sans édition est rangée dans le Booster de Noël */
  for(const carte of await col("cartes").find()){
    if(!carte.edition && /No[eë]l 2026/i.test(carte.serie || "")) await col("cartes").put({ ...carte, edition: BOOSTER_NOEL.edition });
  }
  /* Xelor Mordriss, la carte Hacker du propriétaire : remise une seule fois dans l'histoire du site
     (ensuite elle se gagne en battant le Champion : on ne la redonne jamais). */
  if(!(await col("reglages").get("xelor-remis"))) for(const id of proprietaires()){
    const j = await col("joueurs").get(id);
    if(!j || Object.keys(j.collection || {}).some(k => k.startsWith("xelor-mordriss|"))) continue;
    j.collection = { ...(j.collection || {}), "xelor-mordriss|obsidienne": 1 };
    await col("joueurs").put(j);
    console.log("Xelor Mordriss remis au propriétaire.");
  }
  if(!(await col("reglages").get("xelor-remis"))) await col("reglages").put({ _id: "xelor-remis", le: Date.now() });
  /* une seule fois : revérifier les vols de Xelor faits avec l'ancienne règle (Xelor seulement dans le deck) */
  if(!(await col("reglages").get("xelor-verif-1"))){
    const r = await verifierVols({ col, obtenirJoueur, sousVerrou });
    await col("reglages").put({ _id: "xelor-verif-1", le: Date.now(), resultat: r ? { detenteur: r.detenteur, rendu: r.rendu } : null });
    if(r) console.log(`Xelor : vols revérifiés, détenteur légitime ${r.detenteur}${r.rendu ? " (carte rendue)" : ""}.`);
  }
  /* une seule fois : le 13/12/2026 est offert au Champion en place (la règle des 10 parties date de ce jour-là) */
  if(!(await col("reglages").get("champion-grace-1"))){
    const r = await col("reglages").get("champion");
    if(r?.steamId && !r.vacant && (!r.verifie || r.verifie < "2026-12-13")) await col("reglages").put({ ...r, verifie: "2026-12-13", offertJusqua: "2026-12-13" });
    await col("reglages").put({ _id: "champion-grace-1", le: Date.now() });
  }
  /* une seule fois : badge Champion pour ceux qui ont déjà porté le titre légitimement */
  if(!(await col("reglages").get("champion-badges-1"))){
    const h = (await col("reglages").get("champion-historique"))?.liste || [];
    const ids = new Set([...proprietaires(), ...h.filter(x => x.valide && x.gagnantId).map(x => x.gagnantId)]);
    const ch = await championActuel(col); if(ch) ids.add(ch.steamId);
    for(const id of ids){ const j = await col("joueurs").get(id); if(!j) continue; j.stats ||= {}; j.stats.championRegnes = Math.max(1, j.stats.championRegnes || 0); await col("joueurs").put(j); }
    await col("reglages").put({ _id: "champion-badges-1", le: Date.now() });
  }
  /* une seule fois : remise à zéro du classé pour tout le monde (14/12/2026), avec le nouveau barème */
  if(!(await col("reglages").get("classe-reset-1"))){
    let n = 0;
    for(const j of await col("joueurs").find()){ if(!j.classe) continue; delete j.classe; await col("joueurs").put(j); n++; }
    await col("reglages").put({ _id: "classe-reset-1", le: Date.now(), joueurs: n });
    console.log(`Classé remis à zéro pour ${n} joueur(s).`);
  }
  /* une seule fois : on rend à chacun la cote qu'il avait avant la remise à zéro (14/12/2026), reconstruite
     depuis l'historique des parties classées, plus ce qu'il a gagné ou perdu depuis.
     Merydvia et Voxaris gardent leur cote d'après la remise à zéro. */
  const remise = await col("reglages").get("classe-reset-1");
  if(remise && !(await col("reglages").get("classe-restaure-1"))){
    const EXCLUS = ["76561198435054977", "76561199161160614"];
    const parties = (await col("jcj").find())
      .filter(m => m.mode === "classe" && m.e?.fini && m.e.recompenses && (m.finLe || m.cree) < remise.le)
      .sort((x, y) => (x.finLe || x.cree) - (y.finLe || y.cree));
    const avant = {};
    for(const m of parties) for(const c of ["j", "ia"]){
      const id = c === "j" ? m.a : m.b, r = m.e.recompenses[c]?.classe;
      if(!id || !r || typeof r.apres !== "number") continue;
      const k = avant[id] ||= { elo: 1000, joues: 0, gagnes: 0, serie: 0, pic: 1000 };
      const gagne = m.e.gagnant === c;
      k.elo = r.apres; k.joues++; if(gagne){ k.gagnes++; k.serie++; } else k.serie = 0;
      k.pic = Math.max(k.pic, r.apres);
    }
    const rendus = [];
    for(const [id, k] of Object.entries(avant)){
      if(EXCLUS.includes(id)) continue;
      const j = await col("joueurs").get(id);
      if(!j) continue;
      const now = j.classe;
      const elo = Math.max(0, k.elo + (now ? now.elo - 1000 : 0));
      j.classe = { elo, joues: k.joues + (now?.joues || 0), gagnes: k.gagnes + (now?.gagnes || 0),
        serie: now?.joues ? now.serie : k.serie, pic: Math.max(k.pic, now?.pic || 0, elo) };
      await col("joueurs").put(j);
      rendus.push({ id, nom: j.nom, avant: k.elo, maintenant: elo });
    }
    await col("reglages").put({ _id: "classe-restaure-1", le: Date.now(), rendus });
    console.log(`Classé restauré pour ${rendus.length} joueur(s) :`, rendus.map(r => `${r.nom} ${r.maintenant}`).join(", "));
  }
  /* une seule fois chacun : annule un vol du titre fait en test entre Voxaris et Merydvia (14/12/2026).
     Ne fait rien si le titre a changé de main depuis : on ne touche qu'à ce vol précis. */
  for(const [cle, quand] of [["champion-restaure-1", 1797258319135], ["champion-restaure-2", 1797259291889]]){
    if(await col("reglages").get(cle)) continue;
    const h = (await col("reglages").get("champion-historique"))?.liste || [];
    const r = await col("reglages").get("champion");
    const vol = h[0];
    let resultat = "rien à faire";
    if(vol && vol.le === quand && vol.gagnantId && vol.perdantId && r?.steamId === vol.gagnantId && !r.vacant){
      const rendu = await volerXelor({ col, obtenirJoueur, sousVerrou }, vol.gagnantId, vol.perdantId);
      if(rendu){
        /* le règne reprend là où il en était : depuis le moment où elle avait pris le titre */
        const debut = h[1]?.gagnantId === vol.perdantId ? h[1].le : Date.now();
        const doc = await col("reglages").get("champion");
        await col("reglages").put({ ...doc, depuis: debut });
        /* ni le vol annulé ni la restitution ne comptent comme un règne de plus */
        for(const id of [vol.gagnantId, vol.perdantId]){
          const j = await col("joueurs").get(id);
          if(j?.stats?.championRegnes > 1){ j.stats.championRegnes--; await col("joueurs").put(j); }
        }
        await col("reglages").put({ _id: "champion-historique", liste: h.slice(1) });
        for(const x of (await col("fil").find()).filter(x => x.type === "champion" && x.le >= vol.le - 5000)) await col("fil").del(x._id);
        await col("fil").put({ _id: randomUUID(), le: Date.now(), type: "champion-rendu", joueur: rendu.nomG });
        oublierChampion();
        resultat = `titre rendu à ${rendu.nomG}`;
        console.log(`Champion : ${resultat}.`);
      }
    }
    await col("reglages").put({ _id: cle, le: Date.now(), resultat });
  }
  /* à chaque démarrage : un compte à boosters infinis (propriétaire, Merydvia…) ne garde Xelor que s'il est Champion,
     et un seul exemplaire ; quand le trône est vacant, le propriétaire du site garde la carte en réserve. */
  {
    const r = await col("reglages").get("champion");
    const gardien = r?.vacant ? proprietaires()[0] : r?.steamId;
    if(gardien) for(const j of await col("joueurs").find()){
      if(!boostersInfinis(j._id)) continue;
      const cles = Object.keys(j.collection || {}).filter(k => k.startsWith(XELOR + "|") && j.collection[k] > 0);
      if(!cles.length) continue;
      const total = cles.reduce((t, k) => t + j.collection[k], 0);
      if(j._id === gardien && total <= 1) continue;
      await sousVerrou(j._id, async () => {
        const x = await obtenirJoueur(j._id);
        const garde = j._id === gardien ? (cles.find(k => k.endsWith("|obsidienne")) || cles[0]) : null;
        for(const k of cles) delete x.collection[k];
        if(garde) x.collection[garde] = 1;
        else x.deck = (x.deck || []).filter(id => id !== XELOR);
        await col("joueurs").put(x);
      });
      console.log(`Xelor : ${j.nom || j._id} ${j._id === gardien ? "garde un seul exemplaire" : "n'est pas Champion, la carte lui est retirée"}.`);
    }
  }
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`${JEU.nom} — en écoute sur le port ${port}`));
}

if(process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) demarrer();

