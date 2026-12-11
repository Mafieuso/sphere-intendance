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

  const params = new URLSearchParams(location.search);
  const etat = { type: params.get("type") || "", faction: params.get("faction") || "", rarete: params.get("rarete") || "", possede: "", texte: "", tri: "numero" };
  const compte = (f) => cartes.filter(f).length;
  const puce = (groupe, val, texte, couleur = "", n = null) =>
    `<button class="puce ${etat[groupe] === val ? "actif" : ""}" data-g="${groupe}" data-v="${val}" ${couleur ? `style="--pc:${couleur}"` : ""}>${texte}${n !== null ? `<small>${n}</small>` : ""}</button>`;
  const rangR = Object.fromEntries(regles.RARETES.map((r, i) => [r.id, i]));

  function dessinerFiltres(){
    filtres.innerHTML = `
      <div class="filtres-haut">
        <label class="recherche"><span>⌕</span><input data-t="texte" placeholder="Rechercher une carte…" value="${etat.texte}"></label>
        <select data-t="tri">
          <option value="numero">Trier par numéro</option>
          <option value="rarete-desc">Plus rares d'abord</option>
          <option value="rarete-asc">Plus communes d'abord</option>
          <option value="nom">Par nom</option>
          <option value="attaque">Par attaque</option>
        </select>
      </div>
      ${cartes.some(c => (c.type || "personnage") !== "personnage") ? `<div class="puces">${puce("type", "", "Tous types")}${(regles.TYPES || []).filter(t => compte(c => (c.type || "personnage") === t.id)).map(t => puce("type", t.id, t.nom, "", compte(c => (c.type || "personnage") === t.id))).join("")}</div>` : ""}
      <div class="puces">${puce("faction", "", "Toutes")}${regles.FACTIONS.filter(f => compte(c => c.faction === f.id)).map(f => puce("faction", f.id, `${f.embleme} ${f.nom}`, f.couleur, compte(c => c.faction === f.id))).join("")}</div>
      <div class="puces">${puce("rarete", "", "Toutes raretés")}${regles.RARETES.filter(r => compte(c => c.rarete === r.id)).map(r => puce("rarete", r.id, r.nom, r.couleur, compte(c => c.rarete === r.id))).join("")}</div>
      ${collection ? `<div class="puces">${puce("possede", "", "Tout")}${puce("possede", "oui", "✔ Possédées")}${puce("possede", "non", "✖ Manquantes")}</div>` : ""}
      <p class="pale compte-resultats" id="compte-resultats"></p>`;
    filtres.querySelector("[data-t=tri]").value = etat.tri;
  }
  filtres.addEventListener("click", (e) => {
    const b = e.target.closest(".puce");
    if(!b) return;
    etat[b.dataset.g] = b.dataset.v;
    filtres.querySelectorAll(`.puce[data-g="${b.dataset.g}"]`).forEach(x => x.classList.toggle("actif", x === b));
    dessiner();
  });
  filtres.addEventListener("input", (e) => { if(e.target.dataset.t){ etat[e.target.dataset.t] = e.target.value; dessiner(); } });

  function dessiner(){
    const v = { ...etat, texte: etat.texte.trim().toLowerCase() };
    conteneur.innerHTML = "";
    const liste = cartes.filter(c =>
      (!v.type || (c.type || "personnage") === v.type) &&
      (!v.faction || c.faction === v.faction) &&
      (!v.rarete || c.rarete === v.rarete) &&
      (!v.texte || `${c.nom} ${c.titre}`.toLowerCase().includes(v.texte)) &&
      (!v.possede || (possession(c.id).total > 0) === (v.possede === "oui")));
    const tris = {
      numero: (a, b) => a.numero - b.numero,
      "rarete-desc": (a, b) => rangR[b.rarete] - rangR[a.rarete] || a.numero - b.numero,
      "rarete-asc": (a, b) => rangR[a.rarete] - rangR[b.rarete] || a.numero - b.numero,
      nom: (a, b) => a.nom.localeCompare(b.nom, "fr"),
      attaque: (a, b) => (b.attaque || 0) - (a.attaque || 0)
    };
    liste.sort(tris[v.tri] || tris.numero);
    const cr = filtres.querySelector("#compte-resultats");
    if(cr) cr.textContent = `${liste.length} carte${liste.length > 1 ? "s" : ""} affichée${liste.length > 1 ? "s" : ""}`;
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
      slot.addEventListener("click", () => !absente && !c.secrete && agrandir(c, regles, {
        liste: liste.filter(x => !collection || possession(x.id).total > 0),
        finitionDe: (x) => possession(x.id)?.meilleure || "normale",
        possession: collection ? (x) => { const q = possession(x.id); return `<b>Tu en as ${q.total}</b><br>${ordreFin.filter(f => q.parFin[f]).map(f => `${regles.FINITIONS.find(y => y.id === f).nom} ×${q.parFin[f]}`).join(" · ")}`; } : null
      }));
      conteneur.append(slot);
    }
  }
  dessinerFiltres();
  dessiner();
}
