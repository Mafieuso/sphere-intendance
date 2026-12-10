/* Dessin d'une carte. Le cadre, le texte et les statistiques sont faits ici :
   l'image (générée par Gemini) n'est que l'illustration, sans aucun texte. */
import { echapper } from "./api.js";

export function creerCarte(c, regles, { finition = "normale", compte = 0, absente = false, inclinaison = true } = {}){
  const rarete = regles.RARETES.find(r => r.id === c.rarete) || regles.RARETES[0];
  const faction = regles.FACTIONS.find(f => f.id === c.faction) || regles.FACTIONS.at(-1);
  const fin = regles.FINITIONS.find(f => f.id === finition);

  const el = document.createElement("div");
  el.className = `carte r-${rarete.id} f-${faction.id} fin-${finition}${absente ? " absente" : ""}`;
  el.style.setProperty("--rc", rarete.couleur);
  el.style.setProperty("--fc", faction.couleur);
  el.innerHTML = `
    <div class="c-cadre">
      <div class="c-tete">
        <div class="c-cout" title="Coût">${c.cout ?? 0}</div>
        <div class="c-noms">
          <div class="c-nom">${echapper(c.nom)}</div>
          <div class="c-titre">${echapper(c.titre || "")}</div>
        </div>
        <div class="c-embleme" title="${faction.nom}">${faction.embleme}</div>
      </div>
      <div class="c-art">${c.image
        ? `<img src="${echapper(c.image)}" alt="" loading="lazy" draggable="false">`
        : `<div class="vide">${faction.embleme}</div>`}</div>
      <div class="c-bandeau"><span>${faction.nom}${c.magie && c.magie !== "—" ? " · " + echapper(c.magie) : ""}</span><span class="c-gemme" title="${rarete.nom}"></span></div>
      <div class="c-texte">
        ${c.capacite?.nom ? `<b>${echapper(c.capacite.nom)}</b> — ` : ""}${echapper(c.capacite?.texte || "")}
        ${c.citation ? `<span class="c-citation">« ${echapper(c.citation)} »</span>` : ""}
      </div>
      <div class="c-pied">
        <div class="c-stat atk" title="Attaque">⚔ ${c.attaque ?? 0}</div>
        <div class="c-rarete">${rarete.nom}<small>N° ${String(c.numero || 0).padStart(3, "0")}</small></div>
        <div class="c-stat def" title="Défense">🛡 ${c.defense ?? 0}</div>
      </div>
    </div>
    <div class="c-reflet"></div>
    ${finition !== "normale" ? `<div class="c-finition">${fin?.nom.toUpperCase() || ""}</div>` : ""}
    ${compte > 1 ? `<div class="compteur">×${compte}</div>` : ""}`;

  if(inclinaison && !absente) incliner(el);
  return el;
}

export function incliner(el){
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateY(${(x - .5) * 18}deg) rotateX(${(.5 - y) * 18}deg) scale(1.03)`;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  });
  el.addEventListener("pointerleave", () => { el.style.transform = ""; });
}

/* Affiche une carte en grand par-dessus la page. */
export function agrandir(c, regles, options = {}){
  const v = document.createElement("div");
  v.className = "voile";
  v.append(creerCarte(c, regles, options));
  v.addEventListener("click", (e) => { if(e.target === v) v.remove(); });
  document.addEventListener("keydown", function esc(e){ if(e.key === "Escape"){ v.remove(); document.removeEventListener("keydown", esc); } });
  document.body.append(v);
}
