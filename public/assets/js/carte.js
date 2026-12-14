/* Dessin d'une carte. Le cadre, le texte et les statistiques sont faits ici :
   l'image (générée par Gemini) n'est que l'illustration, sans aucun texte. */
import { echapper } from "./api.js";

/* Effet d'une carte : mots-clés en étiquette, nombres d'attaque, de défense et de dégâts colorés. */
const MOTS_CLES = ["Secret", "Prix", "Entrée en jeu", "Passif", "Dernier souffle", "Une fois par tour", "Une fois par partie", "En renfort", "Épines", "Froid", "Percée", "Vol de vie", "Esquive", "Au début de chacun de vos tours", "À chacun de vos tours"];
/* style du cadrage choisi dans l'Admin (position et zoom de l'illustration) */
export const styleCadrage = (k) => k ? ` style="object-position:${+k.x}% ${+k.y}%;transform:scale(${+k.z});transform-origin:${+k.x}% ${+k.y}%"` : "";
export function miseEnForme(texte){
  let h = echapper(texte);
  for(const m of MOTS_CLES) h = h.replaceAll(`${m} :`, `<i class="k-mot">${m}</i>`);
  return h
    .replace(/([+-]?\d+) d(?:'|&#39;|&#x27;)attaque/g, '<span class="k-atk">$1 ⚔</span>')
    .replace(/([+-]?\d+) de défense/g, '<span class="k-def">$1 🛡</span>')
    .replace(/(\d+) (dégâts?)/g, '<span class="k-deg">$1 $2</span>');
}

/* carte scellée du Codex : rien n'est dévoilé tant que le joueur ne l'a pas obtenue */
function carteScellee(){
  const el = document.createElement("div");
  el.className = "carte scellee";
  el.innerHTML = `<div class="sc-sceau" aria-hidden="true">?</div><div class="sc-nom">Carte scellée</div><div class="sc-texte">Elle ne se révèle qu'à celui qui l'obtient.</div>`;
  return el;
}

/* carte Secret pas encore obtenue : un cadre noyé dans l'ombre, rien de la carte ne se devine */
function carteVoilee(){
  const el = document.createElement("div");
  el.className = "carte voilee";
  el.innerHTML = `<div class="vo-cadre" aria-hidden="true"></div><div class="vo-brume"></div>
    <div class="vo-serrure" aria-hidden="true"><i></i></div>
    <div class="vo-nom">Carte Secret</div><div class="vo-texte">Elle ne se dévoile qu'à celui qui l'obtient.</div>`;
  return el;
}

export function creerCarte(c, regles, { finition = "normale", compte = 0, absente = false, inclinaison = true } = {}){
  if(c.secrete) return carteScellee();
  if(c.voilee) return carteVoilee();
  const rarete = regles.RARETES.find(r => r.id === c.rarete) || regles.RARETES[0];
  const faction = regles.FACTIONS.find(f => f.id === c.faction) || regles.FACTIONS.at(-1);
  const fin = regles.FINITIONS.find(f => f.id === finition);
  const type = c.type || "personnage";
  const element = type === "magie" ? (regles.ELEMENTS || []).find(e => e.id === c.element) : null;
  const typeNom = (regles.TYPES || []).find(t => t.id === type)?.nom || "";
  const symbole = element?.symbole || faction.embleme;

  const el = document.createElement("div");
  /* les cartes de Noël ont leurs propres cadres, sauf pour les raretés Divine et Interdite */
  const cadreNoel = c.edition === "noel-2026" && CADRES_NOEL.includes(rarete.id);
  el.className = `carte avec-cadre t-${type} r-${rarete.id} f-${faction.id} fin-${finition}${c.edition ? " ed-" + c.edition : ""}${cadreNoel ? " cadre-noel" : ""}${absente ? " absente" : ""}`;
  if(element) el.style.setProperty("--ec", element.couleur);
  el.style.setProperty("--rc", rarete.couleur);
  el.style.setProperty("--fc", faction.couleur);
  /* aura autour des grandes cartes, plus forte selon la finition */
  const aura = rarete.ordre >= 5 || finition !== "normale";
  el.innerHTML = `${aura ? `<div class="c-aura" aria-hidden="true"></div>` : ""}
    <div class="c-cadre">
      <div class="c-cadre-img" aria-hidden="true"></div>
      ${finition !== "normale" ? `<div class="c-fx" aria-hidden="true"></div>` : ""}
      <div class="c-tete">
        <div class="c-cout" title="Coût">${c.cout ?? 0}</div>
        <div class="c-noms">
          <div class="c-nom">${echapper(c.nom)}</div>
          <div class="c-titre">${echapper(c.titre || "")}</div>
        </div>
        <div class="c-embleme" title="${element ? element.nom : faction.nom}">${symbole}</div>
      </div>
      <div class="c-art">${c.image
        ? `<img src="${echapper(c.image)}" alt="" loading="lazy" draggable="false"${c.cadrage ? ` style="object-position:${+c.cadrage.x}% ${+c.cadrage.y}%;transform:scale(${+c.cadrage.z});transform-origin:${+c.cadrage.x}% ${+c.cadrage.y}%"` : ""}>`
        : `<div class="vide">${symbole}</div>`}${finition !== "normale" ? `<span class="c-fx-art" aria-hidden="true"></span><span class="c-fin-tag">✦ ${echapper(fin?.nom || "")}</span>` : ""}</div>
      <div class="c-bandeau"><span>${type === "magie" ? `Magie · ${element?.nom || ""}` : type === "lieu" ? `Lieu · ${faction.nom}` : faction.nom + (c.magie && c.magie !== "—" ? " · " + echapper(c.magie) : "")}</span><span class="c-gemme" title="${rarete.nom}"></span></div>
      <div class="c-texte">
        ${c.capacite?.nom ? `<b class="c-cap">${echapper(c.capacite.nom)}</b>` : ""}
        <span class="c-effet">${miseEnForme(c.capacite?.texte || "")}</span>
        ${c.citation ? `<span class="c-citation">« ${echapper(c.citation)} »</span>` : ""}
      </div>
      <div class="c-pied">
        ${type === "personnage" ? `<div class="c-stat atk" title="Attaque">⚔ ${c.attaque ?? 0}</div>` : `<div class="c-stat c-type">${typeNom}</div>`}
        <div class="c-rarete">${rarete.nom}<small>N° ${String(c.numero || 0).padStart(3, "0")}</small></div>
        ${type === "personnage" ? `<div class="c-stat def" title="Défense">🛡 ${c.defense ?? 0}</div>` : `<div class="c-stat c-symbole">${symbole}</div>`}
      </div>
    </div>
    <div class="c-reflet"></div>
    ${compte > 1 ? `<div class="compteur">×${compte}</div>` : ""}`;

  if(inclinaison && !absente) incliner(el);
  ajusterTexte(el);
  return el;
}

/* Le texte d'une carte rétrécit jusqu'à tenir dans son encadré (mesuré quand la carte devient visible).
   Tout est en unités relatives à la carte : le rapport trouvé reste juste à toutes les tailles. */
const CADRES_NOEL = ["commune", "peu_commune", "rare", "super_rare", "epique", "legendaire", "mythique"];
const aAjuster = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((entrees) => {
  for(const e of entrees){
    if(!e.isIntersecting) continue;
    aAjuster.unobserve(e.target);
    ajusterMaintenant(e.target);
  }
}) : null;
export function ajusterTexte(el){ aAjuster ? aAjuster.observe(el) : setTimeout(() => ajusterMaintenant(el), 50); }
export function ajusterMaintenant(el){
  const t = el.querySelector(".c-texte");
  if(!t || !t.clientHeight) return;
  let k = 1;
  t.style.setProperty("--k", 1);
  while(t.scrollHeight > t.clientHeight + 1 && k > .5){ k -= .04; t.style.setProperty("--k", k.toFixed(2)); }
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

/* Affiche une carte en grand par-dessus la page, avec sa fiche.
   options.liste : cartes voisines pour passer de l'une à l'autre (flèches). */
export function agrandir(c, regles, options = {}){
  const { liste = null, finitionDe = null, possession = null } = options;
  let index = liste ? liste.findIndex(x => x.id === c.id) : -1;
  const v = document.createElement("div");
  v.className = "voile voile-carte";
  const fermer = () => { v.classList.add("ferme"); setTimeout(() => v.remove(), 200); document.removeEventListener("keydown", clavier); };
  function afficher(carte){
    const rar = regles.RARETES.find(r => r.id === carte.rarete) || regles.RARETES[0];
    const fac = regles.FACTIONS.find(f => f.id === carte.faction) || regles.FACTIONS.at(-1);
    const finition = finitionDe ? finitionDe(carte) : (options.finition || "normale");
    const p = possession ? possession(carte) : null;
    v.style.setProperty("--rc", rar.couleur);
    v.innerHTML = `
      <button class="fermer" title="Fermer (Échap)">✕</button>
      ${liste ? `<button class="fleche g" title="Précédente">‹</button><button class="fleche d" title="Suivante">›</button>` : ""}
      <div class="fiche-carte">
        <div class="fiche-visuel"></div>
        <div class="fiche-infos">
          <span class="etiquette" style="color:${rar.couleur}">${rar.nom}</span>
          <h2>${echapper(carte.nom)}</h2>
          <p class="pale fiche-titre">${echapper(carte.titre || "")}</p>
          <dl>
            <dt>Faction</dt><dd style="color:${fac.couleur}">${fac.embleme} ${fac.nom}</dd>
            ${carte.magie && carte.magie !== "—" ? `<dt>Magie</dt><dd>${echapper(carte.magie)}</dd>` : ""}
            <dt>Numéro</dt><dd>N° ${String(carte.numero || 0).padStart(3, "0")}</dd>
            ${carte.serie ? `<dt>Série</dt><dd>${echapper(carte.serie)}</dd>` : ""}
            ${(carte.type || "personnage") === "personnage" ? `<dt>Stats</dt><dd>Coût ${carte.cout ?? 0} · ⚔ ${carte.attaque ?? 0} · 🛡 ${carte.defense ?? 0}</dd>` : `<dt>Type</dt><dd>${carte.type === "magie" ? "Magie" : "Lieu"} · coût ${carte.cout ?? 0}</dd>`}
          </dl>
          ${p ? `<div class="fiche-possession">${p}</div>` : ""}
          <p class="pale aide-fiche">Bouge la souris sur la carte pour la faire pivoter.</p>
        </div>
      </div>`;
    const el = creerCarte(carte, regles, { finition });
    v.querySelector(".fiche-visuel").append(el);
    v.querySelector(".fermer").onclick = fermer;
    if(liste){
      v.querySelector(".g").onclick = (e) => { e.stopPropagation(); aller(-1); };
      v.querySelector(".d").onclick = (e) => { e.stopPropagation(); aller(1); };
    }
  }
  function aller(d){ index = (index + d + liste.length) % liste.length; afficher(liste[index]); }
  function clavier(e){
    if(e.key === "Escape") fermer();
    if(liste && e.key === "ArrowLeft") aller(-1);
    if(liste && e.key === "ArrowRight") aller(1);
  }
  v.addEventListener("click", (e) => { if(e.target === v || e.target.classList.contains("fiche-carte")) fermer(); });
  document.addEventListener("keydown", clavier);
  afficher(c);
  document.body.append(v);
}

/* Aperçu en grand quand la souris passe sur une petite carte (échanges, listes). */
export function apercuSurvol(racine = document){
  if(!matchMedia("(hover: hover)").matches) return;
  let bulle = null;
  racine.addEventListener("pointerover", (e) => {
    const m = e.target.closest(".mini-carte, .mini");
    if(!m || m === bulle?._source) return;
    bulle?.remove();
    const carte = m.querySelector(".carte");
    if(!carte) return;
    bulle = document.createElement("div");
    bulle.className = "apercu-survol";
    bulle._source = m;
    const copie = carte.cloneNode(true);
    copie.style.transform = "";
    copie.querySelector(".compteur")?.remove();
    bulle.append(copie);
    document.body.append(bulle);
    const r = m.getBoundingClientRect();
    const gauche = r.right + 250 < innerWidth ? r.right + 12 : r.left - 232;
    bulle.style.left = `${Math.max(8, gauche)}px`;
    bulle.style.top = `${Math.min(innerHeight - 330, Math.max(70, r.top - 60))}px`;
  });
  racine.addEventListener("pointerout", (e) => {
    const m = e.target.closest(".mini-carte, .mini");
    if(m && !m.contains(e.relatedTarget)){ bulle?.remove(); bulle = null; }
  });
}
