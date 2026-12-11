import test from "node:test";
import assert from "node:assert/strict";
import { progresser, badgesDe, scoreDe, possedeesDe, jourDe, QUETES } from "../server/progression.js";

const joueur = (extra = {}) => ({ _id: "76561190000000009", collection: {}, ...extra });

test("une quête du jour finie donne sa récompense une seule fois", () => {
  const j = joueur();
  /* force une quête connue pour aujourd'hui */
  j.quetes = { jour: jourDe(), liste: [{ id: "recycler", texte: "x", objectif: 3, recompense: 30, fait: 0, finie: false }] };
  assert.equal(progresser(j, "recycler", 2).length, 0);
  assert.equal(j.poussiere || 0, 0);
  assert.equal(progresser(j, "recycler", 5).length, 1);
  assert.equal(j.poussiere, 30);
  assert.equal(progresser(j, "recycler", 1).length, 0);
  assert.equal(j.poussiere, 30);
});

test("chaque joueur reçoit 3 quêtes différentes par jour", () => {
  const j = joueur();
  progresser(j, "rien");
  assert.equal(j.quetes.liste.length, 3);
  assert.equal(new Set(j.quetes.liste.map(q => q.id)).size, 3);
  for(const q of j.quetes.liste) assert.ok(QUETES.some(x => x.id === q.id));
});

test("badges et score suivent la collection", () => {
  const cartes = [{ _id: "a", rarete: "commune", faction: "spade" }, { _id: "b", rarete: "legendaire", faction: "spade" }];
  const j = joueur({ ouverts: 1, collection: { "a|normale": 2, "b|or": 1 } });
  const b = Object.fromEntries(badgesDe(j, cartes).map(x => [x.id, x.obtenu]));
  assert.ok(b["premier-booster"] && b.legendaire && b.or && b.complet && b["faction-spade"]);
  assert.ok(!b.mythique && !b.obsidienne);
  /* 1 (commune) + 30 (légendaire) + 8 (bonus or) */
  assert.equal(scoreDe(j, Object.fromEntries(cartes.map(c => [c._id, c]))), 39);
  assert.deepEqual([...possedeesDe({ "a|normale": 0, "b|holo": 1 })], ["b"]);
});
