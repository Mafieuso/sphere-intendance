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

test("Xelor Mordriss : glitch, purge, pilotage automatique et vol", async () => {
  const { CARTES_DEPART } = await import("../server/cartes-depart.js");
  const { tourXelor, jouerTourIA } = await import("../server/duel/ia.js");
  const cat = Object.fromEntries(CARTES_DEPART.map(c => [c._id, c]));
  const deck = Array(20).fill(cat["golem"]);
  const e = creerDuel({ deckJ: deck, deckIA: Array(20).fill(cat["lancelot"]), nomJ: "Proprio", nomIA: "B", niveau: "chevalier" });
  const J = e.joueurs.j;
  J.mana = 10;
  J.main = [{ ...fiche(cat["golem"]), uid: 800 }, { ...fiche(cat["xelor-mordriss"]), uid: 801 }];
  assert.ok(action(e, "j", { type: "jouer", index: 0, ligne: 0 }).ok);
  assert.ok(action(e, "j", { type: "jouer", index: 0, ligne: 1 }).ok, "Xelor ignore les bannières et coûte 1");
  const x = J.terrain.find(c => c.id === "xelor-mordriss");
  assert.equal(x.glitch, 2);
  /* intouchable pendant le glitch, même s'il est en face d'une frappe */
  x.blessures = 0;
  const avant = J.pv;
  for(let i = 0; i < 2; i++){
    assert.ok(action(e, "j", { type: "finTour" }).ok);
    jouerTourIA(e, "ia");
    if(i === 0){ assert.equal(x.glitch, 1, "toujours en glitch au tour suivant"); assert.ok(J.terrain.includes(x)); assert.ok(J.terrain.length > 1); }
  }
  assert.ok(x.eveille, "éveillé au bout de 2 tours");
  assert.deepEqual(J.terrain.map(c => c.id), ["xelor-mordriss"], "il efface le reste du plateau de son propriétaire");
  assert.ok(e.autopilote.j);
  assert.ok(action(e, "j", { type: "jouer", index: 0, ligne: 0 }).erreur, "le propriétaire ne joue plus lui-même");
  const mainAdv = e.joueurs.ia.main.length;
  assert.ok(tourXelor(e, "j").ok);
  assert.ok(e.journal.some(l => l.type === "xelor-vol") || !mainAdv, "un tour sur deux, il vole une carte de la main adverse");
  if(!e.fini){ jouerTourIA(e, "ia"); if(!e.fini && J.terrain.some(c => c.id === "xelor-mordriss")){ assert.ok(tourXelor(e, "j").ok); assert.ok(e.journal.some(l => /fait venir/.test(l.t)), "l'autre tour, il fait venir une carte de la pioche"); } }
  assert.ok(e.journal.some(l => l.type === "xelor"), "il parle");
  for(let i = 0; i < 60 && !e.fini; i++){
    if(e.actif === "ia") jouerTourIA(e, "ia"); else tourXelor(e, "j");
  }
  assert.ok(e.fini, "la partie se termine");
  assert.ok(avant > 0);
});
