import test from "node:test";
import assert from "node:assert/strict";
import { CARTES_DEPART } from "../server/cartes-depart.js";
import { creerDuel, action, fiche, vue } from "../server/duel/moteur.js";
import { jouerTourIA } from "../server/duel/ia.js";
import { verifierDeck, deckInitiation, deckIA, deckAuto, NIVEAUX } from "../server/duel/decks.js";

const cat = CARTES_DEPART.map(c => ({ ...c, actif: true }));
const parId = Object.fromEntries(cat.map(c => [c._id, c]));

test("les decks générés respectent les limites", () => {
  assert.deepEqual(verifierDeck(deckInitiation(cat), cat), []);
  for(const n of Object.keys(NIVEAUX)) for(let i = 0; i < 20; i++) assert.deepEqual(verifierDeck(deckIA(cat, n).deck, cat), []);
  const tout = Object.fromEntries(cat.map(c => [c._id, 3]));
  assert.deepEqual(verifierDeck(deckAuto(cat, tout), cat, tout), []);
});

test("une seule Mythique et pas de carte non possédée", () => {
  const mythiques = cat.filter(c => c.rarete === "mythique").map(c => c._id);
  const deck = [...mythiques.slice(0, 2), ...deckInitiation(cat).slice(0, 18)];
  assert.ok(verifierDeck(deck, cat).some(e => e.startsWith("Mythique")));
  assert.ok(verifierDeck(deckInitiation(cat), cat, {}).some(e => e.includes("tu n'en possèdes")));
});

test("des parties IA contre IA vont au bout sans erreur", () => {
  for(let i = 0; i < 15; i++){
    const a = deckIA(cat, "chevalier"), b = deckIA(cat, "apprenti");
    const e = creerDuel({ deckJ: a.deck.map(id => parId[id]), deckIA: b.deck.map(id => parId[id]), nomJ: "A", nomIA: "B", niveau: "chevalier" });
    e.catalogue = Object.fromEntries(cat.map(c => [c._id, fiche(c)]));
    while(!e.fini) jouerTourIA(e, e.actif);
    assert.ok(e.tour <= 81);
    vue(e);
  }
});

test("on ne joue pas hors de son tour ni sans mana", () => {
  const d = deckInitiation(cat).map(id => parId[id]);
  const e = creerDuel({ deckJ: d, deckIA: d, nomJ: "A", nomIA: "B", niveau: "apprenti" });
  assert.ok(action(e, "ia", { type: "finTour" }).erreur);
  const cher = e.joueurs.j.main.findIndex(c => c.cout > 1);
  if(cher >= 0) assert.ok(action(e, "j", { type: "jouer", index: cher }).erreur);
});

test("les bannières de colonnes filtrent les cartes posées", async () => {
  const { CARTES_DEPART } = await import("../server/cartes-depart.js");
  const cat = Object.fromEntries(CARTES_DEPART.map(c => [c._id, c]));
  const deck = Array(20).fill(cat["escargot"]);
  const e = creerDuel({ deckJ: deck, deckIA: deck, nomJ: "A", nomIA: "B", niveau: "apprenti", colonnesJ: ["spade", "clover", "neutre"] });
  const J = e.joueurs.j;
  J.main = [{ ...fiche(cat["escargot"]), uid: 900 }, { ...fiche(cat["lancelot"]), uid: 901 }, { ...fiche(cat["magie-feu"]), uid: 902 }];
  J.mana = 10;
  assert.ok(action(e, "j", { type: "jouer", index: 0, ligne: 0 }).erreur, "créature refusée en colonne Spade");
  assert.ok(action(e, "j", { type: "jouer", index: 1, ligne: 0 }).erreur, "carte Clover refusée en colonne Spade");
  assert.ok(action(e, "j", { type: "jouer", index: 1, ligne: 1 }).ok, "carte Clover acceptée en colonne Clover");
  const l = J.terrain.find(x => x.id === "lancelot");
  assert.equal(vue(e).moi.terrain.find(x => x.uid === l.uid).attaque, cat["lancelot"].attaque + 1, "bonus de bannière");
  assert.ok(action(e, "j", { type: "jouer", index: 1, ligne: 0, rang: 1 }).ok, "magie acceptée en colonne Spade");
  assert.ok(action(e, "j", { type: "jouer", index: 0, ligne: 2 }).ok, "créature acceptée en colonne neutre");
});
