/* Client commun : appels à l'API, session, règles du jeu, barre de navigation. */
const CLE = "grimoiresJeton";

/* Coquille : la page ouverte en premier devient un cadre qui ne se recharge jamais.
   Il garde la musique ; chaque page du site se charge dedans, donc la musique ne
   se coupe plus quand on change de page. */
const COQUILLE = window.top === window && !/^\/auth/.test(location.pathname) && !new URLSearchParams(location.search).has("seul");
export const DANS_COQUILLE = window.top !== window && (() => { try{ return !!window.top.__coquille; }catch{ return false; } })();
if(COQUILLE){
  document.documentElement.classList.add("coquille");
  window.__coquille = true;
  import("./audio.js").then((A) => {
    window.__audioSite = A;
    const f = document.createElement("iframe");
    f.id = "cadre-site"; f.title = "Sphère Intendance"; f.allow = "autoplay; fullscreen; clipboard-write";
    f.src = location.pathname + location.search + location.hash;
    const poser = () => document.body ? document.body.replaceChildren(f) : requestAnimationFrame(poser);
    poser();
    /* l'adresse et le titre de l'onglet suivent la page affichée dans le cadre */
    let vue = "";
    const suivre = () => { try{
      const w = f.contentWindow, u = w.location.pathname + w.location.search + w.location.hash;
      if(w.location.href !== "about:blank" && u !== vue){ vue = u; history.replaceState(null, "", u); }
      if(w.document.title && w.document.title !== document.title) document.title = w.document.title;
    }catch{} };
    f.addEventListener("load", suivre);
    setInterval(suivre, 400);
  });
}
if(DANS_COQUILLE){
  /* la connexion Steam et les sites extérieurs s'ouvrent en pleine page, pas dans le cadre */
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if(!a || a.target) return;
    const u = new URL(a.href, location.href);
    if(u.origin !== location.origin || u.pathname.startsWith("/auth")) a.target = "_top";
  }, true);
}

/* Fluidité : la barre de menu de la page précédente s'affiche tout de suite, en attendant la vraie
   (qui demande au serveur qui est connecté). Plus de page qui saute quand le menu arrive. */
const CLE_NAV = "grimoiresNav";
if(!COQUILLE){
  import("./fluide.js");
  addEventListener("pagehide", () => { try{
    const n = document.querySelector(".nav:not(.provisoire)");
    if(n) sessionStorage.setItem(CLE_NAV, n.outerHTML); else if(!localStorage.getItem(CLE)) sessionStorage.removeItem(CLE_NAV);
  }catch{} });
}

export const jeton = () => localStorage.getItem(CLE);
export const deconnecter = () => { localStorage.removeItem(CLE); try{ sessionStorage.removeItem(CLE_NAV); }catch{} location.href = "/"; };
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

/* Le Champion (détenteur de Xelor Mordriss) : demandé une fois par page */
let champ = null;
export const obtenirChampion = () => champ ||= api("/api/champion").catch(() => null);
export const marqueChampion = (steamId, ch) => ch && steamId && ch.steamId === steamId ? `<a href="/champion" class="titre-champion" title="Détient Xelor Mordriss">♛ Champion</a>` : "";

export const yulles = (n) => `${Number(n || 0).toLocaleString("fr-FR")} Yulles`;

export function toast(message, estErreur = false){
  let t = document.getElementById("toast");
  if(!t){ t = document.createElement("div"); t.id = "toast"; document.body.append(t); }
  t.textContent = message;
  t.classList.toggle("erreur", estErreur);
  t.classList.add("visible");
  if(estErreur) import("./audio.js").then(m => m.ui.erreur());
  clearTimeout(t._m);
  t._m = setTimeout(() => t.classList.remove("visible"), 3200);
}

export const echapper = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Joueurs qui attendent un adversaire : pastille sur « Duel » et bulle « Affronter » sur les autres pages. */
function surveillerAttente(nav){
  const lien = nav.querySelector('.liens a[href="/duel"]');
  const surDuel = location.pathname.startsWith("/duel");
  const vus = new Set(JSON.parse(sessionStorage.getItem("jcj-vus") || "[]"));
  let bulle = null;
  const fermer = () => { bulle?.remove(); bulle = null; };
  const tour = async () => {
    if(document.hidden) return;
    let a; try{ a = await api("/api/jcj/attente"); }catch{ return; }
    const n = a.amical + a.classe;
    lien?.querySelector(".nav-attente")?.remove();
    if(lien && n){
      lien.insertAdjacentHTML("beforeend", `<b class="nav-attente" title="${n} joueur${n > 1 ? "s" : ""} attend${n > 1 ? "ent" : ""} un adversaire">${n}</b>`);
      lien.dataset.nom = `Duel · ${n} en attente`;
    }else if(lien) lien.dataset.nom = "Duel";
    spectacle(a.spectacle);
    const j = a.joueurs[0];
    if(!j || surDuel || a.moiEnFile){ fermer(); return; }
    const cle = j.nom + "|" + j.depuis;
    if(vus.has(cle)) return;
    const secondes = Math.max(1, Math.round((Date.now() - j.depuis) / 1000));
    if(!bulle){ bulle = document.createElement("div"); bulle.className = "bulle-defi"; document.body.append(bulle); }
    bulle.innerHTML = `<span class="bulle-defi-ic">${j.mode === "classe" ? (j.rang?.icone || "♛") : "⚔"}</span>
      <div><b>${echapper(j.nom)}</b> attend un adversaire
        <div class="pale">${j.mode === "classe" ? `Partie classée${j.rang ? " · " + echapper(j.rang.nom) : ""}` : "Partie amicale"} · depuis ${secondes < 60 ? secondes + " s" : Math.round(secondes / 60) + " min"}${n > 1 ? ` · ${n} joueurs en attente` : ""}</div></div>
      <a class="btn petit" href="/duel?jcj=${j.mode}">Affronter</a><button class="bulle-defi-x" title="Masquer">✕</button>`;
    bulle.querySelector(".bulle-defi-x").onclick = () => { vus.add(cle); sessionStorage.setItem("jcj-vus", JSON.stringify([...vus].slice(-30))); fermer(); };
  };
  /* la partie du Champion avec Voxaris sur le terrain : tout le monde peut la regarder */
  let bulleSp = null;
  const spectacle = (sp) => {
    const regarde = new URLSearchParams(location.search).get("regarder");
    if(!sp || regarde || vus.has("sp|" + sp.id)){ bulleSp?.remove(); bulleSp = null; return; }
    if(!bulleSp){ bulleSp = document.createElement("div"); bulleSp.className = "bulle-defi spectacle"; document.body.append(bulleSp); }
    bulleSp.innerHTML = `<span class="bulle-defi-ic">👁</span>
      <div><b>Partie du Champion en direct</b><div class="pale">${echapper(sp.titre)} · Voxaris est sur le terrain</div></div>
      <a class="btn petit" href="/duel?regarder=${encodeURIComponent(sp.id)}">Regarder</a><button class="bulle-defi-x" title="Masquer">✕</button>`;
    bulleSp.querySelector(".bulle-defi-x").onclick = () => { vus.add("sp|" + sp.id); sessionStorage.setItem("jcj-vus", JSON.stringify([...vus].slice(-30))); bulleSp.remove(); bulleSp = null; };
    lien?.querySelector(".nav-direct")?.remove();
    lien?.insertAdjacentHTML("beforeend", '<b class="nav-direct" title="Partie du Champion en direct">●</b>');
  };
  tour();
  setInterval(tour, 12000);
  document.addEventListener("visibilitychange", () => { if(!document.hidden) tour(); });
}

/* Barre de navigation + profil. Renvoie le profil du joueur connecté (ou null). */
export async function initPage({ actif, exige } = {}){
  if(COQUILLE) return new Promise(() => {}); /* la vraie page s'affiche dans le cadre */
  let moi = null;
  if(jeton()){
    try{ moi = await api("/api/moi"); }catch{ moi = null; }
  }
  const regl = await obtenirRegles();
  document.title = `${document.title ? document.title + " — " : ""}${regl.JEU.site}`;

  const liens = [
    ["/", "Accueil", "accueil", "grimoire"],
    ["/codex", "Codex", "codex", "codex"],
    ...(moi ? [
      ["/collection", "Collection", "collection", "collection"],
      ["/quotidien", "Quotidien", "quotidien", "quotidien", moi.quotidienDispo || moi.piocheDispo],
      ["/passe", "Passe", "passe", "sceau", moi.passe?.aReclamer > 0],
      ["/atelier", "Atelier", "atelier", "atelier"],
      ["/duel", "Duel", "duel", "duel"],
      ["/echanges", "Échanges", "echanges", "echanges", moi.echangesRecus > 0]
    ] : [["/demo", "Démo", "demo", "booster"]]),
    ["/classement", "Classement", "classement", "classement"],
    ["/champion", "Champion", "champion", "badge"]
  ];
  const nb = moi?.infini ? "∞" : (moi?.boosters || 0);
  const menuCompte = moi ? [
    [`/profil?id=${moi.steamId}`, "👤 Mon profil"],
    ["/commande", "✎ Commander ma carte"],
    ["/demo", "✦ Booster de démo"],
    ...(["vendeur", "admin"].includes(moi.role) ? [["/staff", "⚖ Espace vente"]] : []),
    ...(moi.role === "admin" ? [["/admin", "⚙ Administration"]] : [])
  ] : [];
  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.innerHTML = `
    <a class="logo" href="/"><img class="logo-embleme" src="/assets/img/icones/grimoire.webp" alt=""><span class="logo-texte"><b>${echapper(regl.JEU.site || regl.JEU.nom)}</b><small>${echapper(regl.JEU.nom)}</small></span></a>
    <button class="burger" aria-label="Menu"><span></span><span></span><span></span></button>
    <div class="nav-menu">
      <div class="liens">${liens.map(([h, t, id, ic, point]) => `<a href="${h}" data-nom="${t}" class="${id === actif ? "actif" : ""}"><img class="ic" src="/assets/img/icones/${ic}.webp" alt="">${t}${point ? '<b class="point" title="Récompense disponible"></b>' : ""}</a>`).join("")}</div>
      <div class="compte">
        <button class="btn-icone" id="btn-reglages" title="Musique, sons et confort"><img class="ic" src="/assets/img/icones/reglages.webp" alt=""></button>
        ${moi
        ? `<a class="jeton-poussiere" href="/atelier" title="Poussière de grimoire : recycle tes doublons et fabrique les cartes qui te manquent"><img class="ic" src="/assets/img/icones/poussiere.webp" alt=""><b id="nav-poussiere">${moi.poussiere.toLocaleString("fr-FR")}</b></a>
           <a class="btn-boosters ${nb ? "plein" : ""} ${actif === "ouvrir" ? "actif" : ""}" href="/ouvrir">
             <img src="/assets/img/icones/booster.webp" alt="">Boosters<span class="pastille">${nb}</span></a>
           <div class="menu-compte">
             <button class="avatar-bouton" title="${echapper(moi.nom || "")}"><span class="avatar">${echapper((moi.nom || "?")[0].toUpperCase())}</span><span class="nom-joueur">${echapper(moi.nom || "Sans nom")}</span><span class="chevron">▾</span></button>
             <div class="menu-deroulant">
               ${menuCompte.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}
               <button id="deco">⏻ Se déconnecter</button>
             </div>
           </div>`
        : `<a class="btn petit btn-steam" href="/auth/steam"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-9.96 9.06l5.36 2.22a2.83 2.83 0 0 1 1.6-.5l2.4-3.47v-.05a3.79 3.79 0 1 1 3.79 3.79h-.09l-3.420 2.44a2.84 2.84 0 0 1-5.62.6L2.3 14.5A10 10 0 1 0 12 2Zm-4.7 15.17-1.23-.51a2.13 2.13 0 1 0 1.16-2.9l1.27.53a1.570 1.570 0 1 1-1.2 2.88Zm9.13-6.53a2.52 2.52 0 1 0-2.52-2.52 2.52 2.52 0 0 0 2.52 2.52Z"/></svg>Connexion Steam</a>`}</div>
    </div>`;
  const provisoire = document.querySelector(".nav.provisoire");
  if(provisoire){ nav.classList.add(...[...provisoire.classList].filter(c => ["serre", "icones"].includes(c))); provisoire.replaceWith(nav); }
  else document.body.prepend(nav);
  nav.querySelector("#deco")?.addEventListener("click", deconnecter);
  if(moi) obtenirChampion().then(ch => { if(ch?.steamId === moi.steamId) nav.querySelector(".avatar-bouton")?.classList.add("est-champion"); });
  nav.querySelector(".burger").addEventListener("click", () => nav.classList.toggle("ouvert"));
  const menu = nav.querySelector(".menu-compte");
  menu?.querySelector(".avatar-bouton").addEventListener("click", (e) => { e.stopPropagation(); menu.classList.toggle("ouvert"); });
  document.addEventListener("click", (e) => { if(menu && !menu.contains(e.target)) menu.classList.remove("ouvert"); });
  nav.querySelector("#btn-reglages").addEventListener("click", (e) => { e.stopPropagation(); ouvrirReglages(e.currentTarget); });
  addEventListener("scroll", () => nav.classList.toggle("defile", scrollY > 10), { passive: true });
  /* La barre se resserre d'elle-même quand tout ne tient plus sur une ligne : d'abord des liens plus petits,
     puis des icônes seules (le nom apparaît au survol). Le profil reste toujours visible. */
  const liensNav = nav.querySelector(".liens"), compteNav = nav.querySelector(".compte");
  const deborde = () => liensNav.scrollWidth > liensNav.clientWidth + 1 || compteNav.getBoundingClientRect().right > innerWidth - 4;
  const ajusterNav = () => {
    nav.classList.remove("serre", "icones");
    if(matchMedia("(max-width: 1100px)").matches) return;
    if(deborde()) nav.classList.add("serre");
    if(deborde()) nav.classList.add("icones");
  };
  ajusterNav();
  addEventListener("resize", ajusterNav);
  if(moi) surveillerAttente(nav);
  document.fonts?.ready.then(ajusterNav);
  import("./audio.js").then(m => m.brancherSonsInterface());

  const pied = document.createElement("footer");
  pied.className = "pied";
  pied.innerHTML = `<div><b>${echapper(regl.JEU.site)}</b> — ${echapper(regl.JEU.nom)}, ${echapper(regl.JEU.sousTitre.toLowerCase())}</div>
    <div class="pale">Boosters et commandes payés uniquement en jeu, en ${echapper(regl.JEU.monnaie)}, auprès d'un vendeur.</div>
    <div class="pied-liens"><a href="/codex">Codex</a><a href="/demo">Démo</a><a href="/classement">Classement</a><a href="/champion">Champion</a>${moi ? `<a href="/collection">Ma collection</a><a href="/quotidien">Quotidien</a><a href="/passe">Passe de combat</a><a href="/atelier">Atelier</a>` : `<a href="/auth/steam">Connexion</a>`}</div>`;
  document.body.append(pied);
  document.body.classList.add("avec-fond");
  /* l'icône peinte de la page, au-dessus de son titre */
  const ICONE_PAGE = { codex: "codex", collection: "collection", quotidien: "quotidien", passe: "sceau", atelier: "atelier", duel: "duel", echanges: "echanges", classement: "classement", ouvrir: "booster", demo: "booster", profil: "profil", commande: "grimoire", staff: "yulles", admin: "reglages" };
  const h1 = document.querySelector("main h1:not(.hero h1)");
  if(h1 && ICONE_PAGE[actif] && !h1.parentElement.querySelector(".entete-ic")){
    const ic = document.createElement("img");
    ic.className = "entete-ic"; ic.alt = ""; ic.src = `/assets/img/icones/${ICONE_PAGE[actif]}.webp`;
    h1.before(ic);
  }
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

/* Met à jour la barre (poussière, boosters) après une action du joueur. */
export function majCompte(joueur){
  if(!joueur) return;
  const p = document.getElementById("nav-poussiere");
  if(p && joueur.poussiere !== undefined){
    const avant = Number(p.textContent.replace(/\D/g, "")) || 0;
    compterVers(p, avant, joueur.poussiere);
    if(joueur.poussiere > avant){ p.parentElement.classList.remove("gain"); void p.offsetWidth; p.parentElement.classList.add("gain"); }
  }
  const b = document.querySelector(".btn-boosters");
  if(b && joueur.boosters !== undefined && !joueur.infini){ b.querySelector(".pastille").textContent = joueur.boosters; b.classList.toggle("plein", joueur.boosters > 0); }
}
function compterVers(el, de, a){
  const t0 = performance.now(), d = 700;
  const pas = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(de + (a - de) * (1 - Math.pow(1 - k, 3))).toLocaleString("fr-FR"); if(k < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}

/* Bannières de récompense (quêtes accomplies, gains) qui glissent l'une après l'autre. */
export async function afficherNotifs(notifs = []){
  if(!notifs?.length) return;
  const { ui } = await import("./audio.js");
  let pile = document.getElementById("notifs");
  if(!pile){ pile = document.createElement("div"); pile.id = "notifs"; document.body.append(pile); }
  notifs.forEach((n, i) => setTimeout(() => {
    const el = document.createElement("div");
    el.className = "notif";
    el.innerHTML = `<span class="notif-icone">${n.type === "quete" ? "📜" : "✧"}</span><div><b>${echapper(n.texte)}</b>${n.poussiere ? `<small>+${n.poussiere} poussière de grimoire</small>` : ""}</div>`;
    pile.append(el);
    ui.recompense();
    setTimeout(() => { el.classList.add("sort"); setTimeout(() => el.remove(), 400); }, 4200);
  }, i * 900));
  /* les quêtes donnent de la poussière : la barre se met à jour */
  if(notifs.some(n => n.poussiere)) api("/api/moi").then(majCompte).catch(() => {});
}

/* Panneau des réglages : musique, effets, volumes, ouverture rapide, animations réduites. */
async function ouvrirReglages(bouton){
  const A = await import("./audio.js");
  let p = document.getElementById("reglages");
  if(p){ p.remove(); return; }
  p = document.createElement("div");
  p.id = "reglages";
  p.className = "panneau-reglages";
  const ligne = (cle, titre, aide) => `<label class="interrupteur"><input type="checkbox" data-r="${cle}" ${A.reglage(cle) === "1" ? "checked" : ""}><span class="glissiere"></span><span><b>${titre}</b>${aide ? `<small>${aide}</small>` : ""}</span></label>`;
  p.innerHTML = `<h3>Ambiance</h3>
    ${ligne("musique", "Musique", "Les morceaux originaux du jeu")}
    <select data-m aria-label="Morceau" class="choix-morceau">
      <option value="auto" ${A.reglage("morceau") === "auto" ? "selected" : ""}>Selon la page (recommandé)</option>
      ${A.MORCEAUX_LISTE.map(m => `<option value="${m.id}" ${A.reglage("morceau") === m.id ? "selected" : ""}>${m.nom}</option>`).join("")}
    </select>
    <input type="range" min="0" max="1" step=".05" value="${A.reglage("volMusique")}" data-v="volMusique" aria-label="Volume de la musique">
    ${ligne("son", "Effets sonores", "Clics, révélations, récompenses")}
    <input type="range" min="0" max="1" step=".05" value="${A.reglage("volSon")}" data-v="volSon" aria-label="Volume des effets">
    <h3>Confort</h3>
    ${ligne("rapide", "Ouverture rapide", "Les cartes se retournent toutes seules")}
    ${ligne("reduit", "Animations réduites", "Moins de particules et de mouvements")}`;
  document.body.append(p);
  const r = bouton.getBoundingClientRect();
  p.style.top = `${r.bottom + 10}px`;
  p.style.right = `${Math.max(10, innerWidth - r.right)}px`;
  p.addEventListener("change", (e) => {
    if(e.target.dataset.r) A.regler(e.target.dataset.r, e.target.checked ? "1" : "0");
    if(e.target.dataset.m !== undefined){ A.regler("morceau", e.target.value); if(A.reglage("musique") !== "1"){ A.regler("musique", "1"); p.querySelector('[data-r="musique"]').checked = true; } }
    if(e.target.dataset.r === "son" && e.target.checked) A.ui.succes();
  });
  p.addEventListener("input", (e) => { if(e.target.dataset.v){ A.regler(e.target.dataset.v, e.target.value); if(e.target.dataset.v === "volSon") A.ui.puce(); } });
  setTimeout(() => document.addEventListener("click", function fermer(e){ if(!p.contains(e.target)){ p.remove(); document.removeEventListener("click", fermer); } }));
}

/* Temps écoulé lisible (« il y a 5 min »). */
export function ilYa(t){
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if(s < 60) return "à l'instant";
  if(s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if(s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return `il y a ${Math.round(s / 86400)} j`;
}
