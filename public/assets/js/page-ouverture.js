/* Page d'ouverture commune à /ouvrir (vrais boosters) et /demo (gratuit, rien n'est gardé). */
import { obtenirRegles, api, toast } from "./api.js";
import { creerBooster, attendreDechirure, ouvrirPaquet, revelation, recapitulatif } from "./ouverture.js";
import { son, sonActif, basculerSon } from "./fx.js";
import { reglage, regler } from "./audio.js";

export async function pageOuverture({ racine, obtenirTirage, restants, apresOuverture, sousTitre }){
  const R = await obtenirRegles();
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
  $("son").addEventListener("click", (e) => { e.target.textContent = basculerSon() ? "🔊" : "🔇"; });
  $("rapide").addEventListener("change", (e) => regler("rapide", e.target.checked ? "1" : "0"));

  async function nouveauBooster(){
    $("fin").classList.add("cache");
    const scene = $("scene");
    scene.innerHTML = "";
    const n = restants();
    if(n === 0){
      scene.innerHTML = apresOuverture.vide(R);
      return;
    }
    const zone = creerBooster(R, { sousTitre });
    scene.append(zone);
    if(n !== Infinity) zone.insertAdjacentHTML("beforeend", `<p class="compteur-boosters">✦ ${n} booster${n > 1 ? "s" : ""} à ouvrir</p>`);

    await attendreDechirure(zone);
    let tirage;
    try{
      [tirage] = await Promise.all([obtenirTirage(), ouvrirPaquet(zone)]);
    }catch(e){
      toast(e.message, true);
      return nouveauBooster();
    }
    zone.remove();
    $("tout").classList.remove("cache");
    const rev = revelation({
      scene, tirage, catalogue, regles: R,
      onFin: (resultat) => {
        $("tout").classList.add("cache");
        scene.innerHTML = "";
        $("fin").classList.remove("cache");
        recapitulatif($("recap"), resultat, R);
        $("fin").scrollIntoView({ behavior: "smooth", block: "start" });
        const encore = restants() > 0;
        $("actions-fin").innerHTML = (encore ? `<button class="btn" id="encore">Ouvrir un autre booster</button>` : "") + apresOuverture.liens;
        $("encore")?.addEventListener("click", () => { son.whoosh(); nouveauBooster(); window.scrollTo({ top: 0, behavior: "smooth" }); });
      }
    });
    $("tout").onclick = () => rev.toutReveler();
    if(reglage("rapide") === "1") setTimeout(() => rev.toutReveler(), 500);
  }
  nouveauBooster();
}
