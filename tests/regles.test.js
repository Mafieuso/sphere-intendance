import test from "node:test";
import assert from "node:assert/strict";
import { ouvrirBooster, BOOSTER, chancesAffichees, rareteIds } from "../server/regles.js";
import { CARTES_DEPART } from "../server/cartes-depart.js";

test("un booster contient toujours 7 cartes existantes", () => {
  const ids = new Set(CARTES_DEPART.map(c => c._id));
  for(let i = 0; i < 2000; i++){
    const b = ouvrirBooster(CARTES_DEPART);
    assert.equal(b.length, BOOSTER.taille);
    for(const t of b) assert.ok(ids.has(t.carteId));
  }
});

test("une rareté absente du catalogue est remplacée par la plus proche", () => {
  const seule = [{ _id: "x", rarete: "mythique" }];
  for(const t of ouvrirBooster(seule)) assert.equal(t.carteId, "x");
});

test("la dernière carte est toujours Rare ou mieux quand le catalogue est complet", () => {
  const complet = rareteIds.map(r => ({ _id: r, rarete: r }));
  for(let i = 0; i < 2000; i++){
    const derniere = ouvrirBooster(complet).at(-1);
    assert.ok(rareteIds.indexOf(derniere.carteId) >= rareteIds.indexOf("rare"));
  }
});

test("les chances affichées restent entre 0 et 100", () => {
  for(const v of Object.values(chancesAffichees())) assert.ok(v >= 0 && v <= 100);
});

test("le Sceau du destin donne toujours Légendaire ou mieux quand il en existe", () => {
  const complet = rareteIds.map(r => ({ _id: r, rarete: r }));
  for(let i = 0; i < 2000; i++){
    const derniere = ouvrirBooster(complet, { garanti: true }).at(-1);
    assert.ok(rareteIds.indexOf(derniere.carteId) >= rareteIds.indexOf("legendaire"));
  }
});
