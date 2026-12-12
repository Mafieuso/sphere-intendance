/* Passe de combat : 50 niveaux gagnés en jouant (XP), avec une limite d'XP par jour.
   Chaque niveau demande 7 % d'XP de plus que le précédent : 100 XP pour le 1er, ~2 750 pour le 50e,
   ~40 000 au total, soit au moins ~68 jours en atteignant la limite chaque jour.
   - Version gratuite : une récompense tous les 3 niveaux (donc tous les 3 jours).
   - Premium (acheté en jeu, 10 000 000 Yulles, crédité par un vendeur) : une récompense chaque niveau,
     en plus des gratuites. Acheté en cours de route, il débloque aussi les niveaux déjà atteints.
   Les orbes de runes sont des objets du serveur de jeu : le site les note « à remettre »,
   un vendeur les donne en jeu puis coche « remis ». Ils restent rares (une orbe vaut 950 000 Yulles en jeu). */
import { randomUUID } from "node:crypto";
/* même découpage des jours que le reste du site (heure de Paris) ; défini ici pour éviter un import circulaire */
const jourDe = (t = Date.now()) => new Date(t).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });

/* ---------- XP ---------- */
export const XP_NIVEAU = (n) => Math.round(100 * 1.07 ** (n - 1));
export const XP_JOUR = 600;
export const XP_GAINS = {
  duelJcjVictoire: 150, duelJcjDefaite: 60, bonusClasse: 1.25, toursMinimum: 6,
  duelIA: { apprenti: 50, chevalier: 80, souverain: 120 }, duelIADefaite: 20,
  quete: 60, quotidien: 25, booster: 5, pioche: 15, fabriquer: 20, echange: 20
};
/* ajoute de l'XP (bornée par la limite du jour) et fait monter les niveaux */
export function gagnerXP(j, montant){
  const p = etatPasse(j);
  montant = Math.round(montant || 0);
  if(montant <= 0 || p.niveau >= SAISON.niveaux) return null;
  const jour = jourDe();
  if(p.xpJour?.jour !== jour) p.xpJour = { jour, total: 0 };
  const gain = Math.min(montant, XP_JOUR - p.xpJour.total);
  if(gain <= 0) return { gain: 0, niveaux: 0, niveau: p.niveau, plafond: true };
  p.xpJour.total += gain; p.xp += gain;
  let niveaux = 0;
  while(p.niveau < SAISON.niveaux && p.xp >= XP_NIVEAU(p.niveau + 1)){ p.xp -= XP_NIVEAU(p.niveau + 1); p.niveau++; niveaux++; }
  if(p.niveau >= SAISON.niveaux) p.xp = 0;
  return { gain, niveaux, niveau: p.niveau, plafond: p.xpJour.total >= XP_JOUR };
}

export const SAISON = { id: "s1", nom: "Saison 1 — L'Éveil des Grimoires", niveaux: 50 };
export const PRIX_PASSE = 10_000_000;

const P = (n) => ({ type: "poussiere", n }), B = (n) => ({ type: "booster", n }), N = (n) => ({ type: "noel", n }), O = (n) => ({ type: "orbe", n });
/* gratuit : niveaux 3, 6, 9… 48 (16 récompenses : 6 boosters, 2 boosters de Noël, 1 seule orbe) */
const GRATUIT = { 3: P(50), 6: B(1), 9: P(100), 12: N(1), 15: B(1), 18: P(150), 21: B(1), 24: P(200),
  27: P(200), 30: B(1), 33: N(1), 36: P(250), 39: B(1), 42: P(300), 45: B(1), 48: O(1) };
/* premium : chaque niveau (20 boosters, 5 boosters de Noël, 4 orbes, une Légendaire Éclat d'Or au bout) */
const PREMIUM = {};
for(let n = 1; n <= 50; n++) PREMIUM[n] = P(40 + Math.floor(n / 5) * 20);
for(const n of [2, 4, 6, 9, 11, 14, 16, 19, 21, 23, 26, 29, 31, 33, 36, 39, 41, 43, 47, 49]) PREMIUM[n] = B(1);
for(const n of [7, 17, 27, 35, 45]) PREMIUM[n] = N(1);
for(const n of [12, 25, 37]) PREMIUM[n] = O(1);
PREMIUM[50] = { type: "legendaire", n: 1, plus: O(1) };

export const PISTE = Array.from({ length: SAISON.niveaux }, (_, i) => ({ niveau: i + 1, gratuit: GRATUIT[i + 1] || null, premium: PREMIUM[i + 1] }));

export function etatPasse(j){
  let p = j.passe;
  if(!p || p.saison !== SAISON.id) p = j.passe = { saison: SAISON.id, niveau: 0, xp: 0, premium: false, gratuit: [], prem: [] };
  p.xp ||= 0;
  return p;
}
export const reclamables = (p) => PISTE.filter(l => l.niveau <= p.niveau).flatMap(l => [
  ...(l.gratuit && !p.gratuit.includes(l.niveau) ? [{ niveau: l.niveau, piste: "gratuit", r: l.gratuit }] : []),
  ...(p.premium && !p.prem.includes(l.niveau) ? [{ niveau: l.niveau, piste: "premium", r: l.premium }] : [])
]);
export const vuePasse = (j) => {
  const p = etatPasse(j);
  return { saison: SAISON, piste: PISTE, niveau: p.niveau, premium: p.premium, gratuit: p.gratuit, prem: p.prem,
    xp: p.xp, xpNiveau: p.niveau < SAISON.niveaux ? XP_NIVEAU(p.niveau + 1) : 0, xpJour: p.xpJour?.jour === jourDe() ? p.xpJour.total : 0, xpMaxJour: XP_JOUR,
    gainsXP: XP_GAINS, aReclamer: reclamables(p).length, prix: PRIX_PASSE };
};

export function routesPasse(app, { col, obtenirJoueur, sousVerrou, connecte, vendeur, erreur, asyncRoute, texte, joueurPublic, prix }){
  app.get("/api/passe", connecte, asyncRoute(async (req, res) => {
    const j = await obtenirJoueur(req.session.steamId);
    const orbes = (await col("orbes").find({ steamId: j._id })).filter(o => o.statut === "a_remettre").reduce((s, o) => s + o.n, 0);
    res.json({ ...vuePasse(j), prix: (await prix()).passe, orbesARemettre: orbes });
  }));

  /* récupère toutes les récompenses débloquées (ou celles d'un seul niveau) */
  app.post("/api/passe/reclamer", connecte, asyncRoute(async (req, res) => {
    const seul = req.body?.niveau ? Number(req.body.niveau) : null;
    const cartes = await col("cartes").find({ actif: true });
    const r = await sousVerrou(req.session.steamId, async () => {
      const j = await obtenirJoueur(req.session.steamId);
      const p = etatPasse(j);
      const liste = reclamables(p).filter(x => !seul || x.niveau === seul);
      if(!liste.length) return { erreur: "Rien à récupérer pour l'instant." };
      const gains = { poussiere: 0, boosters: 0, noel: 0, orbes: 0, cartes: [] };
      const donner = (rec) => {
        if(rec.type === "poussiere"){ j.poussiere = (j.poussiere || 0) + rec.n; gains.poussiere += rec.n; }
        if(rec.type === "booster"){ j.boosters = (j.boosters || 0) + rec.n; gains.boosters += rec.n; }
        if(rec.type === "noel"){ j.boostersNoel = (j.boostersNoel || 0) + rec.n; gains.noel += rec.n; }
        if(rec.type === "orbe") gains.orbes += rec.n;
        if(rec.type === "legendaire"){
          const pool = cartes.filter(c => c.rarete === "legendaire" && !c.edition && (c.type || "personnage") === "personnage");
          const c = pool[Math.floor(Math.random() * pool.length)];
          if(c){ const k = `${c._id}|or`; j.collection = { ...(j.collection || {}), [k]: (j.collection?.[k] || 0) + 1 }; gains.cartes.push({ id: c._id, nom: c.nom, finition: "or" }); }
          else { j.boosters = (j.boosters || 0) + 3; gains.boosters += 3; }
        }
        if(rec.plus) donner(rec.plus);
      };
      for(const x of liste){
        donner(x.r);
        (x.piste === "gratuit" ? p.gratuit : p.prem).push(x.niveau);
      }
      await col("joueurs").put(j);
      return { j, gains };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    if(r.gains.orbes) await col("orbes").put({ _id: randomUUID(), steamId: r.j._id, joueurNom: r.j.nom || "", n: r.gains.orbes, statut: "a_remettre", le: Date.now(), origine: "Passe de combat" });
    res.json({ gains: r.gains, passe: vuePasse(r.j), joueur: joueurPublic(r.j) });
  }));

  /* ----- vendeurs : activer le premium (après avoir reçu les Yulles), remettre les orbes ----- */
  app.post("/api/staff/passe", vendeur, asyncRoute(async (req, res) => {
    const steamId = texte(req.body.steamId, 20);
    if(!/^7656\d{13}$/.test(steamId)) return erreur(res, 400, "SteamID64 invalide (17 chiffres, commence par 7656).");
    const yulles = Math.max(0, Math.round(Number(req.body.yulles ?? (await prix()).passe)) || 0);
    const r = await sousVerrou(steamId, async () => {
      const j = await obtenirJoueur(steamId);
      const p = etatPasse(j);
      if(p.premium) return { erreur: "Ce joueur a déjà le passe premium pour cette saison." };
      p.premium = true; p.premiumLe = Date.now();
      await col("joueurs").put(j);
      return { j };
    });
    if(r.erreur) return erreur(res, 400, r.erreur);
    const staff = await col("staff").get(req.session.steamId);
    await col("ventes").put({ _id: randomUUID(), steamId, joueurNom: r.j.nom || "", boosters: 0, yulles, type: "passe", saison: SAISON.id,
      note: texte(req.body.note, 200), vendeurId: req.session.steamId, vendeurNom: staff?.nom || req.session.steamId, le: Date.now() });
    res.json(joueurPublic(r.j));
  }));
  app.get("/api/staff/orbes", vendeur, asyncRoute(async (req, res) => {
    const docs = (await col("orbes").find()).sort((a, b) => (a.statut === "a_remettre" ? 0 : 1) - (b.statut === "a_remettre" ? 0 : 1) || b.le - a.le);
    res.json(docs.slice(0, 200).map(({ _id, ...d }) => ({ id: _id, ...d })));
  }));
  app.post("/api/staff/orbes/:id/remis", vendeur, asyncRoute(async (req, res) => {
    const o = await col("orbes").get(req.params.id);
    if(!o) return erreur(res, 404, "Introuvable.");
    if(o.statut !== "a_remettre") return erreur(res, 400, "Déjà remis.");
    const staff = await col("staff").get(req.session.steamId);
    await col("orbes").put({ ...o, statut: "remis", remisLe: Date.now(), remisPar: staff?.nom || req.session.steamId });
    res.json({ ok: true });
  }));
}
