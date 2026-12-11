/* Compteur « 1 sur N » joué avant de retourner une très bonne carte :
   la rareté fait chuter la chance, puis le personnage, puis la finition. */
import { son, explosion } from "./fx.js";

const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const FINITIONS_SPECIALES = ["or", "obsidienne"];

export function meriteChance(c, t, regles){
  const ordre = regles.RARETES.find(r => r.id === c.rarete)?.ordre || 1;
  return ordre >= 6 || (ordre >= 5 && t.finition !== "normale") || (ordre >= 3 && FINITIONS_SPECIALES.includes(t.finition));
}

export function etapesChance({ c, t, regles, catalogue }){
  const rar = regles.RARETES.find(r => r.id === c.rarete);
  const pR = regles.chancesExactes?.[c.rarete] ?? (regles.chances?.[c.rarete] || 1) / 100;
  const n = Object.values(catalogue).filter(x => x.rarete === c.rarete).length || 1;
  const totalF = regles.FINITIONS.reduce((s, f) => s + f.poids, 0);
  const fin = regles.FINITIONS.find(f => f.id === t.finition);
  const etapes = [{ titre: rar.nom, detail: "rareté", couleur: rar.couleur, p: pR }];
  let p = pR;
  if(n > 1){ p /= n; etapes.push({ titre: "Personnage", detail: `1 sur ${n} ${rar.nom.toLowerCase()}s`, couleur: rar.couleur, p }); }
  if(fin && t.finition !== "normale"){
    p *= fin.poids / totalF;
    etapes.push({ titre: fin.nom, detail: `finition ×${Math.round(totalF / fin.poids)}`, couleur: rar.couleur, p, finition: t.finition });
  }
  return etapes;
}

const nf = new Intl.NumberFormat("fr-FR");
function pourcent(p){
  const x = p * 100;
  if(x >= 10) return `${nf.format(Math.round(x))} %`;
  if(x >= 1) return `${x.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
  return `${x.toLocaleString("fr-FR", { maximumSignificantDigits: 2 })} %`;
}

/* Joue l'animation au-dessus de la carte encore face cachée.
   Renvoie une fonction qui fait disparaître le compteur. */
export async function compteurChance(slot, etapes, { rapide = false } = {}){
  const pile = slot.closest(".pile") || slot.parentElement;
  const boite = document.createElement("div");
  boite.className = "chance-tirage";
  boite.innerHTML = `
    <div class="ct-titre">Chance de tirage</div>
    <div class="ct-valeur"><span class="ct-un">1</span><span class="ct-sur">sur</span><span class="ct-n">1</span></div>
    <div class="ct-pct">100 %</div>
    <div class="ct-etapes"></div>`;
  pile.append(boite);
  const elN = boite.querySelector(".ct-n"), elP = boite.querySelector(".ct-pct"), liste = boite.querySelector(".ct-etapes");
  slot.classList.add("suspense");
  await attendre(rapide ? 120 : 450);

  let p = 1;
  for(let i = 0; i < etapes.length; i++){
    const e = etapes[i], de = p, a = e.p;
    const duree = (rapide ? 520 : 1250 + i * 350) * (e.finition ? 1.25 : 1);
    boite.style.setProperty("--ct", e.couleur);
    if(e.finition) boite.classList.add("ct-fin", "fin-" + e.finition);
    slot.style.setProperty("--rc", e.couleur);
    const debut = performance.now();
    let dernierTic = 0;
    await new Promise(fin => {
      const pas = (maintenant) => {
        const x = Math.min(1, (maintenant - debut) / duree);
        const k = 1 - Math.pow(1 - x, 3); /* ralentit en arrivant */
        /* interpolation logarithmique : le nombre grimpe de façon régulière, des unités aux millions */
        const cur = Math.exp(Math.log(de) + (Math.log(a) - Math.log(de)) * k);
        elN.textContent = nf.format(Math.max(1, Math.round(1 / cur)));
        elP.textContent = pourcent(cur);
        if(maintenant - dernierTic > 55 + k * 90){ dernierTic = maintenant; son.tic(k * .6 + i * .15); }
        x < 1 ? requestAnimationFrame(pas) : fin();
      };
      requestAnimationFrame(pas);
    });
    p = a;
    /* l'étape se verrouille */
    son.verrou(.6 + i * .25 + (e.finition ? .4 : 0));
    boite.classList.remove("verrou"); void boite.offsetWidth; boite.classList.add("verrou");
    const puce = document.createElement("div");
    puce.className = "ct-puce" + (e.finition ? " fin-" + e.finition : "");
    puce.innerHTML = `<b></b><small></small>`;
    puce.querySelector("b").textContent = e.titre;
    puce.querySelector("small").textContent = e.detail;
    liste.append(puce);
    slot.classList.add("suspense-" + Math.min(3, i + 1));
    if(e.finition){
      const r = boite.getBoundingClientRect();
      explosion(r.left + r.width / 2, r.top + r.height / 2, { couleurs: [e.couleur, "#fff", "#ffd47a"], nombre: 40, force: 7 });
    }
    await attendre(rapide ? 220 : 650);
  }
  await attendre(rapide ? 150 : 500);
  slot.classList.remove("suspense", "suspense-1", "suspense-2", "suspense-3");
  return () => { boite.classList.add("part"); setTimeout(() => boite.remove(), 900); };
}
