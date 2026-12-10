/* Grille de cartes filtrable, utilisée par le Codex et par Ma collection. */
import { creerCarte, agrandir } from "./carte.js";

export function galerie({ conteneur, filtres, cartes, regles, collection = null }){
  const ordreFin = ["obsidienne", "or", "arcenciel", "inversee", "holo", "normale"];
  const possession = (id) => {
    if(!collection) return null;
    const parFin = {};
    for(const f of ordreFin) parFin[f] = collection[`${id}|${f}`] || 0;
    const total = Object.values(parFin).reduce((a, b) => a + b, 0);
    return { total, parFin, meilleure: ordreFin.find(f => parFin[f] > 0) || "normale" };
  };

  filtres.innerHTML = `
    <select data-f="faction"><option value="">Toutes les factions</option>${regles.FACTIONS.map(f => `<option value="${f.id}">${f.embleme} ${f.nom}</option>`).join("")}</select>
    <select data-f="rarete"><option value="">Toutes les raretés</option>${regles.RARETES.map(r => `<option value="${r.id}">${r.nom}</option>`).join("")}</select>
    ${collection ? `<select data-f="possede"><option value="">Possédées et manquantes</option><option value="oui">Possédées</option><option value="non">Manquantes</option></select>` : ""}
    <input data-f="texte" placeholder="Rechercher un nom…">`;

  function dessiner(){
    const v = Object.fromEntries([...filtres.querySelectorAll("[data-f]")].map(e => [e.dataset.f, e.value.trim().toLowerCase()]));
    conteneur.innerHTML = "";
    const liste = cartes.filter(c =>
      (!v.faction || c.faction === v.faction) &&
      (!v.rarete || c.rarete === v.rarete) &&
      (!v.texte || `${c.nom} ${c.titre}`.toLowerCase().includes(v.texte)) &&
      (!v.possede || (possession(c.id).total > 0) === (v.possede === "oui")));
    if(!liste.length) conteneur.innerHTML = `<p class="pale">Aucune carte ne correspond.</p>`;
    for(const c of liste){
      const p = possession(c.id);
      const absente = !!p && p.total === 0;
      const slot = document.createElement("div");
      slot.className = "emplacement";
      slot.style.animationDelay = `${Math.min(liste.indexOf(c), 20) * 45}ms`;
      slot.append(creerCarte(c, regles, { finition: p?.meilleure || "normale", compte: p?.total || 0, absente }));
      if(p && p.total){
        const detail = ordreFin.filter(f => p.parFin[f]).map(f => `${regles.FINITIONS.find(x => x.id === f).nom} ×${p.parFin[f]}`).join(" · ");
        slot.insertAdjacentHTML("beforeend", `<p class="pale centre" style="font-size:.85rem;margin:8px 0 0">${detail}</p>`);
      }
      slot.addEventListener("click", () => !absente && agrandir(c, regles, { finition: p?.meilleure || "normale" }));
      conteneur.append(slot);
    }
  }
  filtres.addEventListener("input", dessiner);
  dessiner();
}
