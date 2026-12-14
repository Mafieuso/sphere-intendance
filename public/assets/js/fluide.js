/* Fluidité du site : tout ce qui rend la navigation douce, sans toucher aux pages une par une.
   - pages préchargées au survol des liens (elles s'ouvrent quasi instantanément)
   - fondu entre deux pages (géré par le CSS, @view-transition)
   - barre dorée en haut pendant qu'une page se charge
   - cartes et listes qui apparaissent en cascade
   - onde lumineuse au clic sur les boutons
   - images qui apparaissent en fondu au lieu de « tomber » d'un coup
   Rien de tout ça ne tourne quand les animations sont réduites. */

const reduit = () => document.documentElement.classList.contains("reduit") || matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- préchargement des pages au survol (Chrome, Edge) ----------
   Seulement le HTML (prefetch), jamais de rendu en avance : aucune page n'est « ouverte » sans clic. */
if(HTMLScriptElement.supports?.("speculationrules")){
  const s = document.createElement("script");
  s.type = "speculationrules";
  s.textContent = JSON.stringify({ prefetch: [{
    where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/auth/*" } }, { not: { href_matches: "/api/*" } }, { not: { selector_matches: "[target], [download]" } }] },
    eagerness: "moderate"
  }] });
  document.head.append(s);
}

/* ---------- barre de chargement entre deux pages ---------- */
const barre = document.createElement("div");
barre.id = "barre-chargement";
document.documentElement.append(barre);
document.addEventListener("click", (e) => {
  if(e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.("a[href]");
  if(!a || a.target || a.hasAttribute("download")) return;
  const u = new URL(a.href, location.href);
  if(u.origin !== location.origin || u.pathname.startsWith("/auth")) return;
  if(u.pathname === location.pathname && u.search === location.search) return;   /* simple ancre */
  barre.className = "part";
});
addEventListener("pageshow", () => { barre.className = ""; });

/* ---------- apparitions en cascade ----------
   Animations Web (opacity + translate) : elles se superposent aux effets propres à chaque carte
   (Hacker, arc-en-ciel…) sans les écraser. */
const CASCADE = ".grille-cartes > *, main .panneau ol > li, main .panneau ul > li, .liste-liens > *, .cascade > *";
let lot = [], prevu = false;
function cascade(){
  prevu = false;
  const els = lot.filter(el => el.isConnected); lot = [];
  if(reduit()) return;
  let rang = 0;
  for(const el of els){
    const r = el.getBoundingClientRect();
    if(r.top > innerHeight + 200 || r.width === 0) continue;      /* hors écran : pas la peine */
    el.animate([{ opacity: 0, translate: "0 18px", scale: ".97" }, { opacity: 1, translate: "0 0", scale: "1" }],
      { duration: 420, delay: Math.min(rang++, 18) * 32, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  }
}

/* ---------- images en fondu ---------- */
function fondre(img){
  if(img.complete || img.dataset.fondu || reduit()) return;
  img.dataset.fondu = "1";
  img.classList.add("img-attend");
  const fin = () => img.classList.remove("img-attend");
  img.addEventListener("load", fin, { once: true });
  img.addEventListener("error", fin, { once: true });
  setTimeout(fin, 3000);
}

new MutationObserver((muts) => {
  for(const m of muts) for(const n of m.addedNodes){
    if(n.nodeType !== 1) continue;
    if(n.matches(CASCADE)) lot.push(n);
    if(n.tagName === "IMG") fondre(n);
    else if(n.querySelectorAll) n.querySelectorAll("main img").forEach(fondre);
  }
  if(lot.length && !prevu){ prevu = true; requestAnimationFrame(cascade); }
}).observe(document.body, { childList: true, subtree: true });

/* ---------- onde au clic sur les boutons ---------- */
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest?.(".btn, .onglets button, .puce");
  if(!b || b.disabled || reduit()) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const o = document.createElement("span");
  o.className = "onde-clic";
  o.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(o);
  o.addEventListener("animationend", () => o.remove(), { once: true });
}, { passive: true });

/* ---------- économie : les cartes hors de l'écran mettent leurs effets en pause ----------
   Les auras (étincelles, reflets, couleurs holo) redessinent la carte à chaque image :
   inutile pour celles qu'on ne voit pas, et c'est ce qui faisait ramer les grandes grilles. */
const vue = "IntersectionObserver" in window ? new IntersectionObserver((entrees) => {
  for(const e of entrees) e.target.classList.toggle("hors-vue", !e.isIntersecting);
}, { rootMargin: "150px" }) : null;
const suivreCartes = (racine) => {
  if(!vue) return;
  if(racine.classList?.contains("carte")) vue.observe(racine);
  racine.querySelectorAll?.(".carte").forEach(c => vue.observe(c));
};
suivreCartes(document.body);
new MutationObserver((muts) => { for(const m of muts) for(const n of m.addedNodes) if(n.nodeType === 1) suivreCartes(n); })
  .observe(document.body, { childList: true, subtree: true });

/* ---------- beaucoup de cartes à l'écran : on calme le fond ---------- */
const visibles = new Set();
const SEUIL = 6;
const compteur = "IntersectionObserver" in window ? new IntersectionObserver((entrees) => {
  for(const e of entrees){ if(e.isIntersecting) visibles.add(e.target); else visibles.delete(e.target); }
  for(const c of visibles) if(!c.isConnected) visibles.delete(c);
  document.documentElement.classList.toggle("beaucoup-cartes", visibles.size >= SEUIL);
}) : null;
const compterCartes = (racine) => {
  if(!compteur) return;
  if(racine.classList?.contains("carte")) compteur.observe(racine);
  racine.querySelectorAll?.(".carte").forEach(c => compteur.observe(c));
};
compterCartes(document.body);
new MutationObserver((muts) => {
  let retire = false;
  for(const m of muts){ for(const n of m.addedNodes) if(n.nodeType === 1) compterCartes(n); if(m.removedNodes.length) retire = true; }
  if(retire){ for(const c of visibles) if(!c.isConnected) visibles.delete(c); document.documentElement.classList.toggle("beaucoup-cartes", visibles.size >= SEUIL); }
}).observe(document.body, { childList: true, subtree: true });
