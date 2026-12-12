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
