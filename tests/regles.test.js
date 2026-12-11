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

test("Magies et Lieux : environ une carte de base par booster, jamais la vedette", async () => {
  const { ouvrirBooster } = await import("../server/regles.js");
  const cartes = [
    ...["a", "b", "c"].map(id => ({ _id: id, rarete: "commune" })),
    ...["r", "s"].map(id => ({ _id: id, rarete: "rare" })),
    { _id: "l", rarete: "legendaire" },
    { _id: "m1", rarete: "commune", type: "magie", element: "feu" },
    { _id: "lieu1", rarete: "peu_commune", type: "lieu" }
  ];
  const autres = new Set(["m1", "lieu1"]);
  let total = 0, vedette = 0;
  const N = 4000;
  for(let i = 0; i < N; i++){
    const t = ouvrirBooster(cartes);
    t.forEach((x, k) => { if(autres.has(x.carteId)){ total++; if(k === 6) vedette++; } });
  }
  assert.equal(vedette, 0);
  const moyenne = total / N;
  assert.ok(moyenne > .9 && moyenne < 1.5, `moyenne ${moyenne}`);
});

test("sans Magie ni Lieu, le tirage reste celui d'avant", async () => {
  const { ouvrirBooster } = await import("../server/regles.js");
  const t = ouvrirBooster([{ _id: "a", rarete: "commune" }]);
  assert.equal(t.length, 7);
  assert.ok(t.every(x => x.carteId === "a"));
});
