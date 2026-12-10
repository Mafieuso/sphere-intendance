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
    ["/", "Accueil", "accueil"],
    ["/codex", "Codex", "codex"],
    ["/demo", "Démo", "demo"],
    ...(moi ? [["/ouvrir", "Boosters", "ouvrir"], ["/collection", "Ma collection", "collection"], ["/commande", "Commander une carte", "commande"]] : []),
    ...(moi && ["vendeur", "admin"].includes(moi.role) ? [["/staff", "Vente", "staff"]] : []),
    ...(moi?.role === "admin" ? [["/admin", "Admin", "admin"]] : [])
  ];
  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.innerHTML = `
    <a class="logo" href="/">${echapper(regl.JEU.nom.toUpperCase())}</a>
    <div class="liens">${liens.map(([h, t, id]) => `<a href="${h}" class="${id === actif ? "actif" : ""}">${t}${id === "ouvrir" && moi?.boosters ? ` <span class="pastille">${moi.boosters}</span>` : ""}</a>`).join("")}</div>
    <div class="compte">${moi
      ? `<span>${echapper(moi.nom || "Sans nom")}</span><button class="btn sec petit" id="deco">Quitter</button>`
      : `<a class="btn petit" href="/auth/steam">Connexion Steam</a>`}</div>`;
  document.body.prepend(nav);
  document.body.classList.add("avec-fond");
  import("./fx.js").then(m => m.fondAnime());
  animerEntrees();
  nav.querySelector("#deco")?.addEventListener("click", deconnecter);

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
  const obs = new IntersectionObserver((entrees) => entrees.forEach(e => { if(e.isIntersecting){ e.target.classList.add("vu"); obs.unobserve(e.target); } }), { threshold: .12 });
  racine.querySelectorAll(".revele:not(.vu)").forEach(el => obs.observe(el));
}
