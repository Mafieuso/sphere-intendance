/* Duels entre joueurs : deux faux joueurs passent par les vraies routes. */
import test from "node:test";
import assert from "node:assert/strict";
import { routesJcj, nouvelleCote, rangDe } from "../server/duel/jcj.js";
import { CARTES_DEPART } from "../server/cartes-depart.js";
import { deckAuto } from "../server/duel/decks.js";
import { choisir } from "../server/duel/ia.js";

function banc(){
  const tables = {};
  const col = (nom) => {
    const t = tables[nom] ||= {};
    return {
      get: async (id) => t[id] ? structuredClone(t[id]) : null,
      put: async (d) => { t[d._id] = structuredClone(d); },
      del: async (id) => { delete t[id]; },
      find: async (f = {}) => Object.values(t).filter(d => Object.entries(f).every(([k, v]) => d[k] === v)).map(d => structuredClone(d))
    };
  };
  const cat = CARTES_DEPART.map(c => ({ ...c, actif: true }));
  for(const c of cat) tables.cartes = { ...(tables.cartes || {}), [c._id]: c };
  const verrous = new Map();
  const sousVerrou = (cle, fn) => { const a = verrous.get(cle) || Promise.resolve(); const s = a.catch(() => {}).then(fn); verrous.set(cle, s); return s; };
  const obtenirJoueur = async (id) => (await col("joueurs").get(id)) || { _id: id, nom: id, collection: {} };
  const routes = {};
  const app = { get: (p, ...h) => { routes["GET " + p] = h.at(-1); }, post: (p, ...h) => { routes["POST " + p] = h.at(-1); }, put(){} };
  routesJcj(app, { col, obtenirJoueur, sousVerrou, connecte: null, erreur: (res, code, msg) => res.status(code).json({ error: msg }),
    asyncRoute: (f) => f, joueurPublic: (j) => ({ steamId: j._id }) });
  const appel = async (verbe, chemin, steamId, body = {}) => {
    let code = 200, sortie;
    const res = { status(c){ code = c; return this; }, json(d){ sortie = d; } };
    await routes[`${verbe} ${chemin}`]({ session: { steamId }, body, query: {} }, res);
    return { code, ...sortie };
  };
  return { appel, col, cat };
}

/* joue une partie entière : chaque joueur choisit ses coups avec l'IA « chevalier » */
async function jouer(b, A, B, { tours = 200 } = {}){
  for(let i = 0; i < tours; i++){
    const m = (await b.col("jcj").find())[0];
    if(m.e.fini) return m;
    const qui = m.e.actif === "j" ? m.a : m.b;
    const c = choisir(m.e, m.e.actif, "chevalier") || { type: "finTour" };
    const r = await b.appel("POST", "/api/jcj/action", qui, c);
    assert.equal(r.code, 200, r.error);
  }
  return (await b.col("jcj").find())[0];
}

test("deux joueurs sont appariés et jouent une partie amicale jusqu'au bout", async () => {
  const b = banc();
  const r1 = await b.appel("POST", "/api/jcj/file", "A", { mode: "amical", deck: "initiation", colonnes: ["neutre", "neutre", "neutre"] });
  assert.equal(r1.statut, "file");
  const r2 = await b.appel("POST", "/api/jcj/file", "B", { mode: "amical", deck: "initiation" });
  assert.equal(r2.statut, "partie");
  const eA = await b.appel("GET", "/api/jcj/etat", "A");
  assert.equal(eA.statut, "partie");
  assert.notEqual(eA.partie.actif, r2.partie.actif, "un seul des deux a la main");
  assert.equal(eA.partie.adversaire.main, r2.partie.moi.main.length, "la main adverse reste cachée (seulement son nombre)");
  /* l'adversaire ne peut pas jouer à la place de l'autre */
  const pasLui = eA.partie.actif === "moi" ? "B" : "A";
  assert.equal((await b.appel("POST", "/api/jcj/action", pasLui, { type: "finTour" })).code, 400);
  const m = await jouer(b, "A", "B");
  assert.ok(m.e.fini, "la partie se termine");
  const fA = await b.appel("GET", "/api/jcj/etat", "A");
  assert.ok(fA.recompense, "récompense remise");
  await b.appel("POST", "/api/jcj/fermer", "A");
  assert.equal((await b.appel("GET", "/api/jcj/etat", "A")).statut, "aucun");
});

test("le classé exige son propre deck et fait bouger la cote", async () => {
  const b = banc();
  for(const id of ["C", "D"]){
    const collection = Object.fromEntries(b.cat.map(c => [`${c._id}|normale`, 2]));
    const sansHacker = b.cat.filter(c => !["hacker", "dev"].includes(c.rarete));
    await b.col("joueurs").put({ _id: id, nom: id, collection, deck: deckAuto(sansHacker, Object.fromEntries(sansHacker.map(c => [c._id, 2]))) });
  }
  await b.col("joueurs").put({ _id: "E", nom: "E", collection: {} });
  assert.equal((await b.appel("POST", "/api/jcj/file", "E", { mode: "classe" })).code, 400, "pas de deck, pas de classé");
  await b.appel("POST", "/api/jcj/file", "C", { mode: "classe" });
  const r = await b.appel("POST", "/api/jcj/file", "D", { mode: "classe" });
  assert.equal(r.statut, "partie");
  const qui = r.partie.actif === "moi" ? "C" : "D";
  await b.appel("POST", "/api/jcj/action", qui, { type: "abandon" });
  const perdant = await b.col("joueurs").get(qui), gagnant = await b.col("joueurs").get(qui === "C" ? "D" : "C");
  assert.ok(perdant.classe.elo < 1000 && gagnant.classe.elo > 1000);
  assert.equal(perdant.jcj.recompensees, 0, "pas de poussière pour un abandon");
});

test("un joueur absent perd après trois tours dépassés", async () => {
  const b = banc();
  await b.appel("POST", "/api/jcj/file", "A", { mode: "amical", deck: "initiation" });
  await b.appel("POST", "/api/jcj/file", "B", { mode: "amical", deck: "initiation" });
  for(let i = 0; i < 6; i++){
    const m = (await b.col("jcj").find())[0];
    if(m.e.fini) break;
    m.e.limiteTour = Date.now() - 1;        /* le temps du joueur actif est écoulé */
    if(m.e.actif === "j") m.e.absences = { ...(m.e.absences || {}), ia: 0 }; /* B joue toujours, A jamais */
    await b.col("jcj").put(m);
    await b.appel("GET", "/api/jcj/etat", "B");
  }
  const m = (await b.col("jcj").find())[0];
  assert.ok(m.e.fini);
  assert.equal(m.e.gagnant === "j" ? m.a : m.b, m.e.abandon === "j" ? m.b : m.a);
});

test("cote Elo et rangs", () => {
  assert.equal(nouvelleCote(1000, 1000, 1, 20), 1016);
  assert.equal(nouvelleCote(1000, 1000, 0, 20), 976, "une défaite coûte 1,5 fois le gain");
  assert.ok(nouvelleCote(1000, 1400, 1, 20) - 1000 > 16, "battre plus fort rapporte plus");
  assert.equal(rangDe(1000).nom, "Bronze");
  assert.equal(rangDe(1720).nom, "Légende");
});

test("face à une carte Dev, le perdant ne perd pas de points", async () => {
  const b = banc();
  const sans = b.cat.filter(c => !["hacker", "dev"].includes(c.rarete));
  for(const id of ["F", "G"]){
    const collection = Object.fromEntries(b.cat.map(c => [`${c._id}|normale`, 2]));
    let deck = deckAuto(sans, Object.fromEntries(sans.map(c => [c._id, 2])));
    if(id === "G") deck = [...deck.slice(0, -1), "hanma-hord"];
    await b.col("joueurs").put({ _id: id, nom: id, collection, deck });
  }
  await b.appel("POST", "/api/jcj/file", "F", { mode: "classe" });
  await b.appel("POST", "/api/jcj/file", "G", { mode: "classe" });
  await b.appel("POST", "/api/jcj/action", "F", { type: "abandon" });
  const f = await b.col("joueurs").get("F"), g = await b.col("joueurs").get("G");
  assert.equal(f.classe.elo, 1000, "F a affronté Hanma Hord : pas de perte");
  assert.ok(g.classe.elo > 1000);
});

test("compte illimité : il ne gagne pas de points, son adversaire n'en perd pas", async () => {
  const b = banc();
  const sans = b.cat.filter(c => !["hacker", "dev"].includes(c.rarete));
  const INF = "76561198435054977", N = "N";
  for(const id of [INF, N]){
    const collection = Object.fromEntries(b.cat.map(c => [`${c._id}|normale`, 2]));
    await b.col("joueurs").put({ _id: id, nom: id, collection, deck: deckAuto(sans, Object.fromEntries(sans.map(c => [c._id, 2]))) });
  }
  await b.appel("POST", "/api/jcj/file", INF, { mode: "classe" });
  await b.appel("POST", "/api/jcj/file", N, { mode: "classe" });
  await b.appel("POST", "/api/jcj/action", N, { type: "abandon" });
  assert.equal((await b.col("joueurs").get(INF)).classe.elo, 1000, "le compte illimité gagne mais ne prend rien");
  assert.equal((await b.col("joueurs").get(N)).classe.elo, 1000, "perdre contre lui ne coûte rien");
});
