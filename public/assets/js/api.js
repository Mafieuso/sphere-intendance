/* Client commun : appels à l'API, session, règles du jeu, barre de navigation. */
const CLE = "grimoiresJeton";

export const jeton = () => localStorage.getItem(CLE);
export const deconnecter = () => { localStorage.removeItem(CLE); location.href = "/"; };
export const enregistrerJeton = (t) => localStorage.setItem(CLE, t);

export async function api(chemin, { methode = "GET", corps } = {}){
  const r = await fetch(chemin, {
    method: methode,
    headers: {
      ...(corps !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(jeton() ? { Authorization: `Bearer ${jeton()}` } : {})
    },
    body: corps !== undefined ? JSON.stringify(corps) : undefined
  });
  const donnees = await r.json().catch(() => ({}));
  if(r.status === 401 && jeton()){ localStorage.removeItem(CLE); }
  if(!r.ok) throw new Error(donnees.error || "Erreur réseau.");
  return donnees;
}

let regles = null;
export async function obtenirRegles(){
  regles ||= await api("/api/regles");
  return regles;
}

export const yulles = (n) => `${Number(n || 0).toLocaleString("fr-FR")} Yulles`;

export function toast(message, estErreur = false){
  let t = document.getElementById("toast");
  if(!t){ t = document.createElement("div"); t.id = "toast"; document.body.append(t); }
  t.textContent = message;
  t.classList.toggle("erreur", estErreur);
  t.classList.add("visible");
  clearTimeout(t._m);
  t._m = setTimeout(() => t.classList.remove("visible"), 3200);
}

export const echapper = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Barre de navigation + profil. Renvoie le profil du joueur connecté (ou null). */
export async function initPage({ actif, exige } = {}){
  let moi = null;
  if(jeton()){
    try{ moi = await api("/api/moi"); }catch{ moi = null; }
  }
  const regl = await obtenirRegles();
  document.title = `${document.title ? document.title + " — " : ""}${regl.JEU.nom}`;

  const liens = [
    ["/", "Accueil", "accueil", "⌂"],
    ["/codex", "Codex", "codex", "❖"],
    ["/demo", "Démo", "demo", "✦"],
    ...(moi ? [["/collection", "Collection", "collection", "▦"], ["/commande", "Commander", "commande", "✎"]] : []),
    ...(moi && ["vendeur", "admin"].includes(moi.role) ? [["/staff", "Vente", "staff", "⚖"]] : []),
    ...(moi?.role === "admin" ? [["/admin", "Admin", "admin", "⚙"]] : [])
  ];
  const nb = moi?.boosters || 0;
  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.innerHTML = `
    <a class="logo" href="/"><span class="logo-embleme">♠</span>${echapper(regl.JEU.nom.toUpperCase())}</a>
    <button class="burger" aria-label="Menu"><span></span><span></span><span></span></button>
    <div class="nav-menu">
      <div class="liens">${liens.map(([h, t, id, ic]) => `<a href="${h}" class="${id === actif ? "actif" : ""}"><i>${ic}</i>${t}</a>`).join("")}</div>
      <div class="compte">${moi
        ? `<a class="btn-boosters ${nb ? "plein" : ""} ${actif === "ouvrir" ? "actif" : ""}" href="/ouvrir">
             <img src="/img/site/booster" alt="">Boosters<span class="pastille">${nb}</span></a>
           <span class="avatar" title="${echapper(moi.nom || "")}">${echapper((moi.nom || "?")[0].toUpperCase())}</span>
           <span class="nom-joueur">${echapper(moi.nom || "Sans nom")}</span>
           <button class="btn-icone" id="deco" title="Se déconnecter">⏻</button>`
        : `<a class="btn petit btn-steam" href="/auth/steam"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-9.96 9.06l5.36 2.22a2.83 2.83 0 0 1 1.6-.5l2.4-3.47v-.05a3.79 3.79 0 1 1 3.79 3.79h-.09l-3.42 2.44a2.84 2.84 0 0 1-5.62.6L2.3 14.5A10 10 0 1 0 12 2Zm-4.7 15.17-1.23-.51a2.13 2.13 0 1 0 1.16-2.9l1.27.53a1.57 1.57 0 1 1-1.2 2.88Zm9.13-6.53a2.52 2.52 0 1 0-2.52-2.52 2.52 2.52 0 0 0 2.52 2.52Z"/></svg>Connexion Steam</a>`}</div>
    </div>`;
  document.body.prepend(nav);
  nav.querySelector("#deco")?.addEventListener("click", deconnecter);
  nav.querySelector(".burger").addEventListener("click", () => nav.classList.toggle("ouvert"));
  addEventListener("scroll", () => nav.classList.toggle("defile", scrollY > 10), { passive: true });

  const pied = document.createElement("footer");
  pied.className = "pied";
  pied.innerHTML = `<div><b>${echapper(regl.JEU.nom)}</b> — ${echapper(regl.JEU.sousTitre)}</div>
    <div class="pale">Boosters et commandes payés uniquement en jeu, en ${echapper(regl.JEU.monnaie)}, auprès d'un vendeur.</div>
    <div class="pied-liens"><a href="/codex">Codex</a><a href="/demo">Démo</a>${moi ? `<a href="/collection">Ma collection</a>` : `<a href="/auth/steam">Connexion</a>`}</div>`;
  document.body.append(pied);
  document.body.classList.add("avec-fond");
  import("./fx.js").then(m => m.fondAnime());
  animerEntrees();

  if(exige === "joueur" && !moi){ location.href = "/?connexion=1"; return null; }
  if(exige === "vendeur" && !["vendeur", "admin"].includes(moi?.role)){ location.href = "/"; return null; }
  if(exige === "admin" && moi?.role !== "admin"){ location.href = "/"; return null; }
  if(moi && !moi.nom && !location.pathname.startsWith("/connexion")) demanderNom(moi);
  return moi;
}

/* Premier passage : le joueur donne son nom RP, celui que les vendeurs verront. */
function demanderNom(moi){
  const v = document.createElement("div");
  v.className = "voile";
  v.innerHTML = `<form class="panneau" style="max-width:440px">
    <h2>Bienvenue</h2>
    <p class="pale">Quel est le nom de ton personnage sur le serveur ? C'est ce nom que verront les vendeurs.</p>
    <input name="nom" maxlength="40" required placeholder="Nom RP" autofocus>
    <p style="margin-top:16px"><button class="btn">Valider</button></p>
    <p class="pale" style="font-size:.85rem">SteamID : ${moi.steamId}</p></form>`;
  document.body.append(v);
  v.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try{
      await api("/api/moi/nom", { methode: "PUT", corps: { nom: e.target.nom.value } });
      location.reload();
    }catch(err){ toast(err.message, true); }
  });
}

/* Les blocs marqués .revele apparaissent en glissant quand ils entrent à l'écran. */
export function animerEntrees(racine = document){
  const els = [...racine.querySelectorAll(".revele:not(.vu)")];
  const voir = (el) => el.classList.add("vu");
  /* ce qui est déjà à l'écran apparaît tout de suite */
  requestAnimationFrame(() => els.forEach(el => { if(el.getBoundingClientRect().top < innerHeight) voir(el); }));
  if(!("IntersectionObserver" in window)) return els.forEach(voir);
  const obs = new IntersectionObserver((entrees) => entrees.forEach(e => { if(e.isIntersecting){ voir(e.target); obs.unobserve(e.target); } }), { threshold: .05 });
  els.forEach(el => obs.observe(el));
  /* filet de sécurité : rien ne doit rester invisible */
  setTimeout(() => els.forEach(voir), 4000);
}
