/* Le Champion : le joueur qui détient Xelor Mordriss. Tout le monde le voit sur le site.
   - Celui qui le bat en duel (joueur contre joueur) après qu'il a posé Xelor lui vole la carte.
   - Il doit poser Xelor dans au moins 10 duels contre des joueurs par jour (le jour où il gagne le titre est offert),
     sinon la carte retourne au propriétaire du site et le titre reste vacant jusqu'à ce qu'il la remette en jeu.
   - Chaque jour de règne débloque une récompense (10 jours, 10 récompenses). */
import { randomUUID } from "node:crypto";
import { RARETES } from "./regles.js";
import { TAILLE_DECK } from "./duel/decks.js";
import { proprietaires } from "./auth.js";

export const QUOTA = 10;
const jourDe = (t = Date.now()) => new Date(t).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
const jourSuivant = (j) => new Date(new Date(j + "T12:00:00Z").getTime() + 86400000).toISOString().slice(0, 10);
const ecartJours = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);

/* 10 jours de règne, 10 récompenses */
export const REGNE = [
  { jour: 1, titre: "Le sacre", icone: "booster", dons: [{ type: "booster", n: 3 }] },
  { jour: 2, titre: "Tribut", icone: "poussiere", dons: [{ type: "poussiere", n: 400 }, { type: "booster", n: 1 }] },
  { jour: 3, titre: "Présents d'hiver", icone: "noel", dons: [{ type: "noel", n: 2 }] },
  { jour: 4, titre: "Lame d'élite", icone: "carte", dons: [{ type: "carte", rarete: "epique", finition: "holo" }] },
  { jour: 5, titre: "Trésor royal", icone: "booster", dons: [{ type: "booster", n: 5 }] },
  { jour: 6, titre: "Poussière d'étoiles", icone: "poussiere", dons: [{ type: "poussiere", n: 1000 }] },
  { jour: 7, titre: "Orbe runique", icone: "orbe", dons: [{ type: "orbe", n: 1 }] },
  { jour: 8, titre: "Relique légendaire", icone: "carte", dons: [{ type: "carte", rarete: "legendaire", finition: "arcenciel" }] },
  { jour: 9, titre: "Butin du conquérant", icone: "noel", dons: [{ type: "noel", n: 3 }, { type: "booster", n: 3 }] },
  { jour: 10, titre: "Règne absolu", icone: "couronne", dons: [{ type: "carte", rarete: "mythique", finition: "or" }, { type: "orbe", n: 1 }, { type: "badge" }] }
];

export const XELOR = "xelor-mordriss";
export const aXelor = (j) => Object.entries(j?.collection || {}).some(([k, n]) => k.startsWith(XELOR + "|") && n > 0);

let cache = null;
export const oublierChampion = () => { cache = null; };

export async function championActuel(col){
  if(cache && Date.now() - cache.le < 20_000) return cache.c;
  const r = await col("reglages").get("champion");
  if(r?.vacant){ cache = { le: Date.now(), c: null }; return null; }
  let j = r?.steamId ? await col("joueurs").get(r.steamId) : null;
  let doc = r;
  if(!aXelor(j)){
    j = (await col("joueurs").find()).find(aXelor) || null;
    doc = j ? { _id: "champion", steamId: j._id, depuis: Date.now(), defenses: 0 } : null;
    if(doc) await col("reglages").put(doc);
  }
  const c = j ? { steamId: j._id, nom: j.nom || "Sans nom", depuis: doc.depuis, defenses: doc.defenses || 0 } : null;
  if(c){
    const auj = jourDe();
    c.joursRegne = ecartJours(jourDe(doc.depuis), auj) + 1;
    c.quota = { n: doc.quotas?.[auj] || 0, objectif: QUOTA, offert: jourDe(doc.depuis) === auj || doc.offertJusqua >= auj };
    c.recompenses = doc.recompenses || [];
  }
  cache = { le: Date.now(), c };
  return c;
}

/* Le Champion a gagné avec Xelor dans son deck : une défense de plus. */
export async function defenseReussie(col, steamId){
  const r = await col("reglages").get("champion");
  if(r?.steamId !== steamId || r.vacant) return;
  await col("reglages").put({ ...r, defenses: (r.defenses || 0) + 1 });
  const j = await col("joueurs").get(steamId);
  if(j){ j.stats ||= {}; j.stats.championDefenses = (j.stats.championDefenses || 0) + 1; await col("joueurs").put(j); }
  oublierChampion();
}

/* Le vol : retire un Xelor au perdant (collection et deck), le donne au gagnant (collection et deck). */
export async function volerXelor({ col, obtenirJoueur, sousVerrou }, perdantId, gagnantId){
  let finition = null, nomP = "", nomG = "";
  await sousVerrou(perdantId, async () => {
    const j = await obtenirJoueur(perdantId);
    const cle = Object.keys(j.collection || {}).find(k => k.startsWith(XELOR + "|") && j.collection[k] > 0);
    if(!cle) return;
    finition = cle.split("|")[1] || "normale";
    j.collection[cle]--;
    if(!j.collection[cle]) delete j.collection[cle];
    if(!aXelor(j)) j.deck = (j.deck || []).filter(id => id !== XELOR);
    nomP = j.nom || "Un joueur";
    await col("joueurs").put(j);
  });
  if(!finition) return null;
  const rangs = Object.fromEntries(RARETES.map((r, i) => [r.id, i]));
  const cartes = Object.fromEntries((await col("cartes").find()).map(c => [c._id, c]));
  await sousVerrou(gagnantId, async () => {
    const j = await obtenirJoueur(gagnantId);
    const cle = `${XELOR}|${finition}`;
    j.collection = { ...(j.collection || {}), [cle]: (j.collection?.[cle] || 0) + 1 };
    const deck = [...(j.deck || [])];
    if(!deck.includes(XELOR)){
      if(deck.length < TAILLE_DECK) deck.push(XELOR);
      else {
        /* deck plein : Xelor prend la place de la carte la plus modeste */
        let pire = 0;
        deck.forEach((id, i) => { if((rangs[cartes[id]?.rarete] ?? 0) < (rangs[cartes[deck[pire]]?.rarete] ?? 0)) pire = i; });
        deck[pire] = XELOR;
      }
    }
    j.deck = deck;
    nomG = j.nom || "Un joueur";
    j.stats ||= {}; j.stats.championRegnes = (j.stats.championRegnes || 0) + 1;
    await col("joueurs").put(j);
  });
  await col("reglages").put(nouveauRegne(gagnantId));
  await col("fil").put({ _id: randomUUID(), le: Date.now(), type: "champion", joueur: nomG, avec: nomP });
  oublierChampion();
  return { finition, nomG, nomP };
}

/* Xelor a-t-il vraiment été joué par ce côté ? (posé sur le plateau, éveillé, ou mort au combat) */
export function xelorJoue(e, cote){
  const J = e?.joueurs?.[cote];
  if(!J) return false;
  return !!(e.xelorPose?.[cote] || e.autopilote?.[cote] || e.xelorPhase?.[cote]
    || (J.terrain || []).some(c => c.id === XELOR) || (J.cimetiere || []).includes(XELOR));
}

/* Historique des passations du titre (gardé dans les réglages, 50 dernières) */
export async function noterVol(col, entree){
  const h = (await col("reglages").get("champion-historique"))?.liste || [];
  await col("reglages").put({ _id: "champion-historique", liste: [entree, ...h].slice(0, 50) });
}
export async function historiqueChampion(col){
  return ((await col("reglages").get("champion-historique"))?.liste || []).map(({ gagnantId, perdantId, partie, ...x }) => x);
}

/* Revérifie tous les vols déjà faits avec la bonne règle (Xelor posé sur le plateau).
   On rejoue la chaîne depuis le premier détenteur : un vol n'est valable que si le perdant détenait
   vraiment la carte à ce moment-là et l'avait jouée. La carte finit chez son détenteur légitime. */
export async function verifierVols({ col, obtenirJoueur, sousVerrou }){
  const autre = (c) => c === "j" ? "ia" : "j";
  const parties = (await col("jcj").find())
    .filter(m => m.e?.recompenses && Object.values(m.e.recompenses).some(r => r?.vol?.gagne))
    .sort((a, b) => a.cree - b.cree);
  if(!parties.length) return null;
  const noms = Object.fromEntries((await col("joueurs").find()).map(j => [j._id, j.nom || "Un joueur"]));
  let detenteur = null;
  const liste = [];
  for(const m of parties){
    const g = m.e.gagnant, p = autre(g), ids = { j: m.a, ia: m.b };
    if(detenteur == null) detenteur = ids[p];
    const valide = ids[p] === detenteur && xelorJoue(m.e, p);
    if(valide) detenteur = ids[g];
    liste.unshift({ le: m.cree, gagnantId: ids[g], gagnant: noms[ids[g]], perdantId: ids[p], perdant: noms[ids[p]], valide, partie: m._id, xelorJoue: xelorJoue(m.e, p) });
  }
  await col("reglages").put({ _id: "champion-historique", liste });
  /* le fil en direct ne garde que les vols valables */
  for(const f of (await col("fil").find()).filter(f => f.type === "champion")){
    const ok = liste.some(x => x.valide && x.gagnant === f.joueur && x.perdant === f.avec);
    if(!ok) await col("fil").del(f._id);
  }
  const actuel = (await col("joueurs").find()).find(aXelor);
  let rendu = null;
  if(actuel && actuel._id !== detenteur){
    rendu = await volerXelor({ col, obtenirJoueur, sousVerrou }, actuel._id, detenteur);
    /* volerXelor annonce un vol : on remplace par une annonce de restitution */
    for(const f of (await col("fil").find()).filter(f => f.type === "champion" && f.le > Date.now() - 60_000)) await col("fil").del(f._id);
    await col("fil").put({ _id: randomUUID(), le: Date.now(), type: "champion-rendu", joueur: noms[detenteur] });
  }
  oublierChampion();
  return { detenteur: noms[detenteur], rendu: !!rendu, liste };
}

const nouveauRegne = (steamId) => ({ _id: "champion", steamId, depuis: Date.now(), defenses: 0, quotas: {}, verifie: jourDe(), recompenses: [] });

/* Le Champion a posé Xelor dans un duel contre un joueur : une partie de plus pour le quota du jour. */
export async function compterPartieChampion(col, steamId){
  const r = await col("reglages").get("champion");
  if(!r || r.vacant || r.steamId !== steamId) return;
  const auj = jourDe();
  /* un compteur par jour (on garde les 7 derniers) */
  const q = { ...(r.quotas || {}), [auj]: (r.quotas?.[auj] || 0) + 1 };
  r.quotas = Object.fromEntries(Object.entries(q).sort().slice(-7));
  await col("reglages").put(r);
  oublierChampion();
}

/* retire un exemplaire de Xelor à un joueur ; renvoie la finition retirée */
async function enleverXelor({ col, obtenirJoueur, sousVerrou }, steamId){
  let finition = null, nom = "";
  await sousVerrou(steamId, async () => {
    const j = await obtenirJoueur(steamId);
    const cle = Object.keys(j.collection || {}).find(k => k.startsWith(XELOR + "|") && j.collection[k] > 0);
    if(!cle) return;
    finition = cle.split("|")[1] || "normale";
    j.collection[cle]--;
    if(!j.collection[cle]) delete j.collection[cle];
    if(!aXelor(j)) j.deck = (j.deck || []).filter(id => id !== XELOR);
    nom = j.nom || "Un joueur";
    await col("joueurs").put(j);
  });
  return finition ? { finition, nom } : null;
}

/* Quota manqué (ou décision de l'admin) : Xelor retourne au propriétaire du site, le titre devient vacant. */
export async function rendreXelor(ctx, raison){
  const { col, obtenirJoueur, sousVerrou } = ctx;
  const r = await col("reglages").get("champion");
  if(!r?.steamId || r.vacant) return null;
  const pris = await enleverXelor(ctx, r.steamId);
  const proprio = proprietaires()[0];
  if(pris && proprio) await sousVerrou(proprio, async () => {
    const j = await obtenirJoueur(proprio);
    const cle = `${XELOR}|${pris.finition}`;
    j.collection = { ...(j.collection || {}), [cle]: (j.collection?.[cle] || 0) + 1 };
    await col("joueurs").put(j);
  });
  const nom = pris?.nom || (await col("joueurs").get(r.steamId))?.nom || "Le Champion";
  await col("reglages").put({ _id: "champion", vacant: true, depuis: Date.now(), finition: pris?.finition || null, precedent: { steamId: r.steamId, nom, raison } });
  await col("fil").put({ _id: randomUUID(), le: Date.now(), type: "champion-retour", joueur: nom, raison });
  await noterVol(col, { le: Date.now(), type: "retour", perdant: nom, perdantId: r.steamId, gagnant: "Le trône (vacant)", raison, valide: true });
  oublierChampion();
  return { nom };
}

/* L'admin remet Xelor en jeu : la carte va au joueur choisi, qui devient Champion. */
export async function couronner(ctx, steamId){
  const { col, obtenirJoueur, sousVerrou } = ctx;
  const cible = await col("joueurs").get(steamId);
  if(!cible) return { erreur: "Ce joueur ne s'est jamais connecté au site." };
  if(aXelor(cible)) return { erreur: "Ce joueur a déjà Xelor Mordriss." };
  const avant = await col("reglages").get("champion");
  /* on reprend la carte à son détenteur actuel (le propriétaire, ou l'ancien Champion) */
  const detenteur = (await col("joueurs").find()).find(aXelor);
  const pris = detenteur ? await enleverXelor(ctx, detenteur._id) : null;
  const finition = pris?.finition || avant?.finition || "obsidienne";
  let nom = "";
  await sousVerrou(steamId, async () => {
    const j = await obtenirJoueur(steamId);
    const cle = `${XELOR}|${finition}`;
    j.collection = { ...(j.collection || {}), [cle]: (j.collection?.[cle] || 0) + 1 };
    if(!(j.deck || []).includes(XELOR) && (j.deck || []).length < TAILLE_DECK) j.deck = [...(j.deck || []), XELOR];
    j.stats ||= {}; j.stats.championRegnes = (j.stats.championRegnes || 0) + 1;
    nom = j.nom || "Un joueur";
    await col("joueurs").put(j);
  });
  await col("reglages").put(nouveauRegne(steamId));
  await col("fil").put({ _id: randomUUID(), le: Date.now(), type: "champion-sacre", joueur: nom });
  await noterVol(col, { le: Date.now(), type: "sacre", gagnant: nom, gagnantId: steamId, perdant: avant?.vacant ? "Le trône (vacant)" : (pris?.nom || "—"), valide: true });
  oublierChampion();
  return { nom };
}

/* Chaque jour terminé de règne (sauf le premier, offert) doit compter au moins QUOTA parties avec Xelor posé. */
export async function verifierQuota(ctx){
  const r = await ctx.col("reglages").get("champion");
  if(!r?.steamId || r.vacant) return null;
  const auj = jourDe(), hier = jourDe(Date.now() - 86400000);
  const depart = jourSuivant(r.verifie && r.verifie > jourDe(r.depuis) ? r.verifie : jourDe(r.depuis));
  for(let d = depart; d < auj; d = jourSuivant(d)){
    const n = r.quotas?.[d] || 0;
    if(n < QUOTA) return rendreXelor(ctx, `quota manqué le ${d.split("-").reverse().join("/")} (${n}/${QUOTA} parties)`);
  }
  if(depart <= hier) await ctx.col("reglages").put({ ...r, verifie: hier });
  return null;
}

/* ---------- routes ---------- */
export function routesChampion(app, ctx, { connecte, admin, erreur, asyncRoute, texte, joueurPublic }){
  const { col, obtenirJoueur, sousVerrou } = ctx;
  let derniereVerif = 0;
  const verif = async () => { if(Date.now() - derniereVerif < 60_000) return; derniereVerif = Date.now(); await verifierQuota(ctx).catch(e => console.error("quota champion", e)); };
  setInterval(verif, 10 * 60_000).unref?.();

  app.get("/api/champion", asyncRoute(async (req, res) => {
    await verif();
    const c = await championActuel(col);
    if(c) return res.json(c);
    const r = await col("reglages").get("champion");
    res.json(r?.vacant ? { vacant: true, depuis: r.depuis, precedent: r.precedent ? { nom: r.precedent.nom, raison: r.precedent.raison } : null } : null);
  }));
  /* la carte du trône est publique ici (le titre est connu de tous), avec sa rareté pour l'afficher */
  app.get("/api/champion/regne", asyncRoute(async (req, res) => {
    const x = await col("cartes").get(XELOR);
    const { _id, ...c } = x || {};
    res.json({ recompenses: REGNE, quota: QUOTA, carte: x ? { id: _id, ...c } : null, rarete: x ? RARETES.find(r => r.id === x.rarete) : null });
  }));

  app.post("/api/champion/reclamer", connecte, asyncRoute(async (req, res) => {
    const c = await championActuel(col);
    if(c?.steamId !== req.session.steamId) return erreur(res, 403, "Seul le Champion peut réclamer les récompenses du règne.");
    const dus = REGNE.filter(x => x.jour <= c.joursRegne && !c.recompenses.includes(x.jour));
    if(!dus.length) return erreur(res, 400, "Rien à réclamer pour l'instant : reviens demain.");
    const cartes = await col("cartes").find({ actif: true });
    const gains = { boosters: 0, noel: 0, poussiere: 0, orbes: 0, cartes: [], badge: false };
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      for(const x of dus) for(const d of x.dons){
        if(d.type === "booster"){ j.boosters = (j.boosters || 0) + d.n; gains.boosters += d.n; }
        if(d.type === "noel"){ j.boostersNoel = (j.boostersNoel || 0) + d.n; gains.noel += d.n; }
        if(d.type === "poussiere"){ j.poussiere = (j.poussiere || 0) + d.n; gains.poussiere += d.n; }
        if(d.type === "orbe") gains.orbes += d.n;
        if(d.type === "badge"){ j.stats ||= {}; j.stats.regneAbsolu = (j.stats.regneAbsolu || 0) + 1; gains.badge = true; }
        if(d.type === "carte"){
          const pool = cartes.filter(k => k.rarete === d.rarete && !k.edition && (k.type || "personnage") === "personnage");
          const k = pool[Math.floor(Math.random() * pool.length)];
          if(k){ const cle = `${k._id}|${d.finition}`; j.collection = { ...(j.collection || {}), [cle]: (j.collection?.[cle] || 0) + 1 }; gains.cartes.push({ id: k._id, nom: k.nom, rarete: k.rarete, finition: d.finition }); }
          else { j.boosters = (j.boosters || 0) + 3; gains.boosters += 3; }
        }
      }
      await col("joueurs").put(j);
      return j;
    });
    if(gains.orbes) await col("orbes").put({ _id: randomUUID(), steamId: r._id, joueurNom: r.nom || "", n: gains.orbes, statut: "a_remettre", le: Date.now(), origine: "Règne du Champion" });
    const doc = await col("reglages").get("champion");
    await col("reglages").put({ ...doc, recompenses: [...(doc.recompenses || []), ...dus.map(x => x.jour)] });
    oublierChampion();
    res.json({ gains, jours: dus.map(x => x.jour), joueur: joueurPublic(r), champion: await championActuel(col) });
  }));

  app.post("/api/admin/champion/couronner", admin, asyncRoute(async (req, res) => {
    const id = texte(req.body?.steamId, 20);
    if(!/^7656\d{13}$/.test(id)) return erreur(res, 400, "SteamID64 invalide (17 chiffres, commence par 7656).");
    const r = await couronner(ctx, id);
    if(r.erreur) return erreur(res, 400, r.erreur);
    res.json(await championActuel(col));
  }));
  app.post("/api/admin/champion/retirer", admin, asyncRoute(async (req, res) => {
    const r = await rendreXelor(ctx, "retiré par l'administration");
    if(!r) return erreur(res, 400, "Il n'y a pas de Champion en ce moment.");
    res.json({ ok: true });
  }));
}
