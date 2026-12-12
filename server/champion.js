/* Le Champion : le joueur qui détient Xelor Mordriss. Tout le monde le voit sur le site.
   Celui qui le bat en duel (joueur contre joueur) pendant qu'il a Xelor dans son deck
   lui vole la carte : elle passe dans sa collection et dans son deck. */
import { randomUUID } from "node:crypto";
import { RARETES } from "./regles.js";
import { TAILLE_DECK } from "./duel/decks.js";

export const XELOR = "xelor-mordriss";
export const aXelor = (j) => Object.entries(j?.collection || {}).some(([k, n]) => k.startsWith(XELOR + "|") && n > 0);

let cache = null;
export const oublierChampion = () => { cache = null; };

export async function championActuel(col){
  if(cache && Date.now() - cache.le < 20_000) return cache.c;
  const r = await col("reglages").get("champion");
  let j = r?.steamId ? await col("joueurs").get(r.steamId) : null;
  let doc = r;
  if(!aXelor(j)){
    j = (await col("joueurs").find()).find(aXelor) || null;
    doc = j ? { _id: "champion", steamId: j._id, depuis: Date.now(), defenses: 0 } : null;
    if(doc) await col("reglages").put(doc);
  }
  const c = j ? { steamId: j._id, nom: j.nom || "Sans nom", depuis: doc.depuis, defenses: doc.defenses || 0 } : null;
  cache = { le: Date.now(), c };
  return c;
}

/* Le Champion a gagné avec Xelor dans son deck : une défense de plus. */
export async function defenseReussie(col, steamId){
  const r = await col("reglages").get("champion");
  if(r?.steamId !== steamId) return;
  await col("reglages").put({ ...r, defenses: (r.defenses || 0) + 1 });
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
    await col("joueurs").put(j);
  });
  await col("reglages").put({ _id: "champion", steamId: gagnantId, depuis: Date.now(), defenses: 0 });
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
