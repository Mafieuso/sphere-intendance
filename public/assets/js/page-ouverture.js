/* Page d'ouverture commune à /ouvrir (vrais boosters) et /demo (gratuit, rien n'est gardé). */
import { obtenirRegles, api, toast, echapper } from "./api.js";
import { creerBooster, attendreDechirure, ouvrirPaquet, revelation, recapitulatif } from "./ouverture.js";
import { son, sonActif, basculerSon } from "./fx.js";
import { reglage, regler } from "./audio.js";

/* nombres : choix proposés avant d'ouvrir (ex. [1, 5, 10]). obtenirTirage(nombre) renvoie
   soit les cartes d'un booster, soit une liste de boosters (tableau de tableaux). */
export async function pageOuverture({ racine, obtenirTirage, restants, apresOuverture, sousTitre, nombres = [1], possedees = null, variante = "" }){
  const R = await obtenirRegles();
  racine.classList.toggle("ouverture-noel", variante === "noel");
  const catalogue = Object.fromEntries((await api("/api/cartes")).map(c => [c.id, c]));

  racine.innerHTML = `
    <div class="outils-ouverture" style="display:flex;justify-content:flex-end;gap:10px">
      <label class="interrupteur compact" title="Les cartes se retournent toutes seules"><input type="checkbox" id="rapide" ${reglage("rapide") === "1" ? "checked" : ""}><span class="glissiere"></span><span>Ouverture rapide</span></label>
      <button class="son-bouton" id="son" title="Son">${sonActif() ? "🔊" : "🔇"}</button>
    </div>
    <div class="scene" id="scene"></div>
    <div id="fin" class="cache centre">
      <h2 class="titre">Ton tirage</h2>
      <div class="recap" id="recap"></div>
      <p style="margin-top:34px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap" id="actions-fin"></p>
    </div>
    <p class="centre" style="margin-top:10px"><button class="btn sec petit cache" id="tout">Tout révéler</button></p>`;
  const $ = (id) => racine.querySelector("#" + id);
  const rangDe = Object.fromEntries(R.RARETES.map(r => [r.id, r.ordre]));
  const FIN_RARE = { arcenciel: 2, or: 3, obsidienne: 4 };
  const valeur = (t) => rangDe[catalogue[t.carteId].rarete] * 10 + (FIN_RARE[t.finition] || 0);
  /* choix : 1, 5, 10, 100… ou "tout" (tous les boosters qui restent) */
  let choix = localStorage.getItem("grimoiresNombre") === "tout" ? "tout" : Number(localStorage.getItem("grimoiresNombre")) || 1;
  const TOUT_MAX = 500;
  const combien = (x, n) => x === "tout" ? (n === Infinity ? 100 : Math.min(n, TOUT_MAX)) : x;
  let avant = null;
  /* sous le récapitulatif : nouvelles cartes et progression de la collection */
  const total = Object.keys(catalogue).length;
  function progression(toutes){
    const nouvelles = new Set(toutes.filter(t => t.nouvelle).map(t => t.carteId)).size;
    const apres = possedees?.() ?? null;
    let html = `<div class="recap-progres revele vu">`;
    if(nouvelles) html += `<div class="rp-nouvelles"><b>+${nouvelles}</b> nouvelle${nouvelles > 1 ? "s" : ""} carte${nouvelles > 1 ? "s" : ""} dans ta collection !</div>`;
    if(apres !== null && total){
      const de = avant ?? apres;
      html += `<div class="rp-ligne"><span>Collection</span><b class="rp-compte">${de}</b><span class="pale">/ ${total}</span></div>
        <div class="jauge rp-jauge"><i style="width:${de / total * 100}%"></i></div>`;
    }
    html += "</div>";
    $("recap").insertAdjacentHTML("afterend", html);
    const bloc = racine.querySelector(".recap-progres");
    if(apres !== null && avant !== null && apres > avant){
      setTimeout(() => {
        bloc.querySelector(".rp-jauge i").style.width = `${apres / total * 100}%`;
        const el = bloc.querySelector(".rp-compte"), d = performance.now();
        const anim = (m) => { const k = Math.min(1, (m - d) / 1200); el.textContent = Math.round(avant + (apres - avant) * k); if(k < 1) requestAnimationFrame(anim); else { el.classList.add("rp-pop"); son.whoosh(); } };
        requestAnimationFrame(anim);
      }, 900);
    }
  }
  $("son").addEventListener("click", (e) => { e.target.textContent = basculerSon() ? "🔊" : "🔇"; });
  $("rapide").addEventListener("change", (e) => regler("rapide", e.target.checked ? "1" : "0"));

  async function nouveauBooster(){
    $("fin").classList.add("cache");
    racine.querySelector(".recap-progres")?.remove();
    $("recap").classList.remove("multiple");
    $("fin").querySelector(".titre").textContent = "Ton tirage";
    const scene = $("scene");
    scene.innerHTML = "";
    const n = restants();
    if(n === 0){
      scene.innerHTML = apresOuverture.vide(R);
      return;
    }
    const zone = creerBooster(R, { sousTitre, variante });
    scene.append(zone);
    if(n !== Infinity) zone.insertAdjacentHTML("beforeend", `<p class="compteur-boosters">✦ ${n} booster${n > 1 ? "s" : ""} à ouvrir</p>`);

    /* choix ×1 / ×5 / ×10 */
    /* « Tout » n'a de sens qu'avec plus d'un booster, et pas pour un compte illimité */
    const offerts = nombres.filter(x => x !== "tout" || (n > 1 && n !== Infinity));
    const possibles = offerts.filter(x => x === "tout" || x <= n);
    if(!possibles.includes(choix)) choix = possibles.filter(x => x !== "tout").pop() || 1;
    const majPile = () => {
      const k = combien(choix, n);
      zone.classList.toggle("pile-multiple", k > 1);
      zone.style.setProperty("--pile", k >= 10 ? 3 : k > 1 ? 2 : 0);
      let et = zone.querySelector(".pack-multiple");
      if(k > 1){ if(!et){ et = document.createElement("div"); et.className = "pack-multiple"; zone.querySelector(".pack3d").append(et); } et.textContent = `×${k}`; }
      else et?.remove();
    };
    if(nombres.length > 1){
      const barre = document.createElement("div");
      barre.className = "choix-nombre";
      barre.innerHTML = `<span class="pale">Ouvrir</span>` + offerts.map(x => x === "tout"
        ? `<button class="puce-nombre puce-tout ${x === choix ? "actif" : ""}" data-n="tout" title="Ouvrir tous tes boosters${n > TOUT_MAX ? ` (${TOUT_MAX} par ouverture)` : ""}">Tout · ${Math.min(n, TOUT_MAX)}</button>`
        : `<button class="puce-nombre ${x === choix ? "actif" : ""}" data-n="${x}" ${x > n ? "disabled title=\"Pas assez de boosters\"" : ""}>×${x}</button>`).join("");
      barre.addEventListener("click", (e) => {
        const b = e.target.closest(".puce-nombre");
        if(!b || b.disabled || zone.classList.contains("ouvert")) return;
        choix = b.dataset.n === "tout" ? "tout" : Number(b.dataset.n);
        localStorage.setItem("grimoiresNombre", choix);
        barre.querySelectorAll(".puce-nombre").forEach(x => x.classList.toggle("actif", x === b));
        majPile();
      });
      zone.insertAdjacentElement("afterbegin", barre);
      majPile();
    }

    await attendreDechirure(zone);
    zone.querySelector(".choix-nombre")?.remove();
    let paquets;
    avant = possedees?.() ?? null;
    try{
      /* dès que le tirage arrive, le paquet prend la couleur de sa meilleure carte */
      const demande = obtenirTirage(choix).then(async (brut) => {
        const toutes = (Array.isArray(brut[0]) ? brut : [brut]).flat();
        if(toutes.some(t => !catalogue[t.carteId])){
          const [cartes, regles] = await Promise.all([api("/api/cartes"), api("/api/regles")]);
          for(const c of cartes) catalogue[c.id] = c;
          Object.assign(R, regles);
          Object.assign(rangDe, Object.fromEntries(R.RARETES.map(r => [r.id, r.ordre])));
        }
        const top = toutes.reduce((m, t) => (valeur(t) > valeur(m) ? t : m), toutes[0]);
        const rar = R.RARETES.find(r => r.id === catalogue[top.carteId].rarete);
        zone.style.setProperty("--lueur", rar.couleur);
        zone.dataset.niveau = rar.ordre - 1;
        return brut;
      });
      const [brut] = await Promise.all([demande, ouvrirPaquet(zone)]);
      paquets = Array.isArray(brut[0]) ? brut : [brut];
    }catch(e){
      toast(e.message, true);
      return nouveauBooster();
    }
    zone.remove();

    if(paquets.length > 1) return ouvertureMultiple(paquets);
    const tirage = paquets[0];
    $("tout").classList.remove("cache");
    const rev = revelation({
      scene, tirage, catalogue, regles: R,
      onFin: (resultat) => {
        $("tout").classList.add("cache");
        scene.innerHTML = "";
        $("fin").classList.remove("cache");
        recapitulatif($("recap"), resultat, R);
        progression(resultat.map(x => x.t));
        $("fin").scrollIntoView({ behavior: "smooth", block: "start" });
        actionsFin();
      }
    });
    $("tout").onclick = () => rev.toutReveler();
    if(reglage("rapide") === "1") setTimeout(() => rev.toutReveler(), 500);
  }

  function actionsFin(){
    const encore = restants() > 0;
    $("actions-fin").innerHTML = (encore ? `<button class="btn" id="encore">Ouvrir encore</button>` : "") + apresOuverture.liens;
    $("encore")?.addEventListener("click", () => { son.whoosh(); nouveauBooster(); window.scrollTo({ top: 0, behavior: "smooth" }); });
  }

  /* Plusieurs boosters : seules les grandes cartes (Épique ou mieux, finitions rares) se retournent
     une par une, la meilleure en dernier ; tout le reste arrive directement dans le récapitulatif. */
  function ouvertureMultiple(paquets){
    const toutes = paquets.flat();
    const temps = toutes.map(t => ({ t, c: catalogue[t.carteId] })).sort((a, b) => valeur(b.t) - valeur(a.t));
    const fortes = toutes.filter(t => rangDe[catalogue[t.carteId].rarete] >= 5 || FIN_RARE[t.finition])
      .sort((a, b) => valeur(a) - valeur(b)).slice(-7);
    const scene = $("scene");
    const finir = () => {
      $("tout").classList.add("cache");
      scene.innerHTML = "";
      $("fin").classList.remove("cache");
      const nouvelles = new Set(toutes.filter(t => t.nouvelle).map(t => t.carteId)).size;
      const meilleure = temps[0];
      $("fin").querySelector(".titre").innerHTML = `Ton tirage <small class="pale">· ${paquets.length} boosters · ${toutes.length} cartes</small>`;
      $("recap").classList.add("multiple");
      /* doublons regroupés : une carte par carte + finition, avec ×N */
      const groupes = new Map();
      for(const x of temps){
        const k = x.t.carteId + "|" + x.t.finition;
        const g = groupes.get(k);
        if(g){ g.n++; if(x.t.nouvelle) g.t = { ...g.t, nouvelle: true }; }
        else groupes.set(k, { ...x, n: 1 });
      }
      const liste = [...groupes.values()];
      /* beaucoup de cartes : seules les meilleures s'affichent (leurs effets font ramer à plusieurs centaines),
         le reste se déploie sur demande */
      const MONTREES = 12;
      const tete = liste.slice(0, MONTREES), reste = liste.slice(MONTREES);
      const badges = (racine, l) => racine.querySelectorAll(".recap-carte").forEach((el, i) => {
        if(l[i].n > 1) el.insertAdjacentHTML("beforeend", `<span class="badge-nombre">×${l[i].n}</span>`);
      });
      recapitulatif($("recap"), tete, R, { pas: 40 });
      progression(toutes);
      badges($("recap"), tete);
      if(reste.length){
        const nbReste = reste.reduce((t, x) => t + x.n, 0);
        const bouton = document.createElement("button");
        bouton.className = "btn sec recap-deployer";
        bouton.innerHTML = `▾ Voir les ${reste.length} autres cartes <small class="pale">(${nbReste} exemplaires)</small>`;
        const zoneReste = document.createElement("div");
        zoneReste.className = "recap-reste";
        bouton.addEventListener("click", () => {
          if(zoneReste.childElementCount){ zoneReste.classList.toggle("cache"); }
          else { recapitulatif(zoneReste, reste, R, { pas: 0, marquerMeilleure: false }); badges(zoneReste, reste); }
          const ouvert = !zoneReste.classList.contains("cache");
          bouton.innerHTML = ouvert ? "▴ Replier les autres cartes" : `▾ Voir les ${reste.length} autres cartes <small class="pale">(${nbReste} exemplaires)</small>`;
        });
        const ligne = document.createElement("div"); ligne.className = "recap-deployer-ligne"; ligne.append(bouton);
        $("recap").append(ligne, zoneReste);
      }
      $("recap").insertAdjacentHTML("afterbegin", `<div class="recap-resume">
        <span>✦ <b>${nouvelles}</b> nouvelle${nouvelles > 1 ? "s" : ""} carte${nouvelles > 1 ? "s" : ""}</span>
        <span>Meilleure : <b style="color:${R.RARETES.find(r => r.id === meilleure.c.rarete).couleur}">${echapper(meilleure.c.nom)}</b></span></div>`);
      $("fin").scrollIntoView({ behavior: "smooth", block: "start" });
      actionsFin();
    };
    if(!fortes.length){ finir(); return; }
    $("tout").classList.remove("cache");
    const aide = document.createElement("p");
    aide.className = "pale centre";
    aide.textContent = `${fortes.length} grande${fortes.length > 1 ? "s" : ""} carte${fortes.length > 1 ? "s" : ""} parmi ${toutes.length}…`;
    scene.append(aide);
    const rev = revelation({ scene, tirage: fortes, catalogue, regles: R, onFin: finir });
    $("tout").onclick = () => rev.toutReveler();
    if(reglage("rapide") === "1") setTimeout(() => rev.toutReveler(), 500);
  }
  nouveauBooster();
}
