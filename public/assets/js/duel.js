/* Page de duel : salon (choix du deck et de l'adversaire) puis plateau. */
import { initPage, obtenirRegles, api, toast, echapper, majCompte, afficherNotifs } from "/assets/js/api.js";
import { creerCarte, agrandir, miseEnForme, styleCadrage } from "/assets/js/carte.js";
import { explosion, secousse, fissures } from "/assets/js/fx.js";
import { ui, ambiance, jingle } from "/assets/js/audio.js";

await initPage({ actif: "duel", exige: "joueur" });
const R = await obtenirRegles();
const cartes = await api("/api/cartes");
const parId = Object.fromEntries(cartes.map(c => [c.id, c]));
const $ = (id) => document.getElementById(id);
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const rar = (id) => R.RARETES.find(r => r.id === id) || R.RARETES[0];
const fac = (id) => R.FACTIONS.find(f => f.id === id) || R.FACTIONS.at(-1);

let P = null;          /* partie affichée */
let mode = null;       /* ciblage en cours */
let occupe = false;
let dernierChoix = { niveau: "apprenti", deck: "perso" };
let infos = null;
let jeu = "ia";            /* "ia" ou "jcj" */
let modeJcj = "amical";
let sondage = null;        /* minuteur d'interrogation du serveur en JcJ */
const BANNIERES = { neutre: { nom: "Neutre", embleme: "✦", couleur: "#c9b27c" }, spade: { nom: "Spade", embleme: "♠", couleur: "#d0435a" }, clover: { nom: "Clover", embleme: "♣", couleur: "#3fbf7f" } };
let colonnes = (() => { try{ const t = JSON.parse(localStorage.getItem("duel-colonnes")); if(Array.isArray(t) && t.length === 3 && t.every(x => BANNIERES[x])) return t; }catch{} return ["neutre", "neutre", "neutre"]; })();
const autorise = (fCol, c) => fCol === "neutre" || c.type === "magie" || c.faction === fCol;

function dessinerColonnes(){
  $("choix-colonnes").innerHTML = colonnes.map((fc, i) => `<div class="colonne-choix" style="--bc:${BANNIERES[fc].couleur}">
    <span class="colonne-titre">${["Gauche", "Centre", "Droite"][i]}</span>
    <span class="colonne-embleme">${BANNIERES[fc].embleme}</span>
    <div class="colonne-boutons">${Object.entries(BANNIERES).map(([id, b]) => `<button class="${id === fc ? "actif" : ""}" data-col="${i}" data-fac="${id}" style="--bc:${b.couleur}">${b.embleme} ${b.nom}</button>`).join("")}</div>
  </div>`).join("");
  /* cartes du deck qui ne pourraient aller nulle part */
  const ids = dernierChoix.deck === "perso" ? (infos?.deck || []) : [];
  const bloquees = [...new Set(ids.filter(id => parId[id] && !colonnes.some(fc => autorise(fc, parId[id]))).map(id => parId[id].nom))];
  const al = $("alerte-colonnes");
  al.classList.toggle("cache", !bloquees.length && !(dernierChoix.deck === "initiation" && !colonnes.includes("neutre")));
  al.textContent = bloquees.length ? `⚠ Avec ces bannières, ces cartes de ton deck ne pourront être posées nulle part : ${bloquees.join(", ")}.`
    : "⚠ Le deck d'initiation contient des créatures : sans colonne neutre, elles resteront dans ta main.";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-col][data-fac]");
  if(!b) return;
  colonnes[+b.dataset.col] = b.dataset.fac;
  localStorage.setItem("duel-colonnes", JSON.stringify(colonnes));
  ui.clic?.();
  dessinerColonnes();
});

/* ================= salon ================= */
async function salon(){
  infos = await api("/api/duel/decks");
  $("plateau").classList.add("cache");
  $("salon").classList.remove("cache");
  ambiance("theme");
  const ok = infos.deck.length === infos.taille && !infos.erreurs.length;
  if(!ok) dernierChoix.deck = "initiation";
  $("choix-deck").innerHTML = `
    <label class="tuile-deck ${ok ? "" : "desactive"}">
      <input type="radio" name="deck" value="perso" ${dernierChoix.deck === "perso" && ok ? "checked" : ""} ${ok ? "" : "disabled"}>
      <b>Mon deck</b>
      <span class="pale">${ok ? `${infos.taille} cartes, prêt au combat` : infos.deck.length ? echapper(infos.erreurs[0] || "Deck incomplet") : "Pas encore de deck"}</span>
    </label>
    <label class="tuile-deck">
      <input type="radio" name="deck" value="initiation" ${dernierChoix.deck === "initiation" || !ok ? "checked" : ""}>
      <b>Deck d'initiation</b>
      <span class="pale">Prêté à tous : cartes Commune et Peu commune. Gains de victoire divisés par deux.</span>
    </label>`;
  $("choix-deck").onchange = (e) => { dernierChoix.deck = e.target.value; dessinerColonnes(); };
  const dansDeck = new Set(infos.deck || []);
  $("liste-liens").innerHTML = (infos.liens || []).map(L => {
    const ok = L.membres.map(m => m.ids.some(id => dansDeck.has(id)));
    const complet = ok.every(Boolean);
    return `<div class="lien-fiche ${complet ? "complet" : ""}" style="--lc:${L.couleur}">
      <div class="lien-tete"><b>${echapper(L.nom)}</b>${complet ? '<span class="lien-ok">✔ dans ton deck</span>' : ""}</div>
      <div class="lien-membres">${L.membres.map((m, i) => `<span class="${ok[i] ? "a" : ""}">${echapper(m.nom)}</span>`).join('<i>+</i>')}</div>
      <p>${echapper(L.texte)}</p>
      ${L.fusion ? `<p class="lien-fusion">⚡ <b>${echapper(L.fusion.nom)}</b> : ${echapper(L.fusion.texte)}</p><button class="btn petit sec voir-fusion" data-lien="${L.id}">▶ Voir la fusion</button>` : ""}
    </div>`;
  }).join("");
  $("liste-liens").onclick = (ev) => {
    const b = ev.target.closest(".voir-fusion");
    const L = b && (infos.liens || []).find(x => x.id === b.dataset.lien);
    if(L?.fusion) apercuFusion(L);
  };
  dessinerColonnes();

  const s = infos.stats || {};
  const taux = s.joues ? Math.round(s.gagnes / s.joues * 100) : 0;
  $("stats").innerHTML = `<h3>Tes duels</h3>
    <div class="stats-duel">
      <div><b>${s.joues || 0}</b><span>joués</span></div>
      <div><b>${s.gagnes || 0}</b><span>victoires</span></div>
      <div><b>${taux}%</b><span>réussite</span></div>
      <div><b>${s.serie || 0}</b><span>série en cours</span></div>
    </div>
    <p class="pale petit-texte">Les 10 premiers duels de chaque jour rapportent de la poussière de grimoire. Un abandon ne rapporte rien.</p>`;

  const desc = {
    apprenti: "Un garde peu expérimenté, aux cartes modestes. Idéal pour apprendre.",
    chevalier: "Un adversaire sérieux, jusqu'aux cartes Épiques, qui joue ses meilleurs coups.",
    souverain: "Toute la puissance du catalogue et un jeu calculé à l'avance. Bonne chance."
  };
  const icones = { apprenti: "🛡", chevalier: "⚔", souverain: "♛" };
  $("niveaux").innerHTML = Object.entries(infos.niveaux).map(([id, n]) => {
    const pn = s.parNiveau?.[id];
    return `<button class="niveau n-${id}" data-niveau="${id}">
      <span class="niveau-icone">${icones[id]}</span>
      <b class="niveau-nom">${n.nom}</b>
      <span class="niveau-adv">${echapper(Object.values(n.adversaires).join(" ou "))}</span>
      <span class="niveau-desc pale">${desc[id]}</span>
      <span class="niveau-gain">Victoire : <b class="or">+${n.gain} ✧</b> · Défaite : +${n.perte} ✧</span>
      ${pn ? `<span class="niveau-record pale">${pn.gagnes} victoire${pn.gagnes > 1 ? "s" : ""} sur ${pn.joues}</span>` : ""}
    </button>`;
  }).join("");
  salonJcj();
  $("niveaux").onclick = (e) => {
    const b = e.target.closest("[data-niveau]");
    if(b) lancer(b.dataset.niveau, dernierChoix.deck);
  };
}

/* ================= joueur contre joueur ================= */
async function salonJcj(){
  try{
    const [inf, cl] = await Promise.all([api("/api/jcj/infos"), api("/api/jcj/classement")]);
    const k = inf.classe, r = k.rang;
    const prochain = inf.rangs.find(x => x.min > k.elo);
    $("jcj-modes").innerHTML = `
      <button class="jcj-mode m-amical" data-jcj="amical">
        <span class="jcj-icone">⚔</span><b>Partie amicale</b>
        <span class="pale">Contre un vrai joueur, sans enjeu de classement. Le deck d'initiation est permis.</span>
        <span class="jcj-gain">Victoire <b class="or">+25 ✧</b> · Défaite +6 ✧</span>
        <span class="jcj-file">${inf.enFile.amical ? `● ${inf.enFile.amical} joueur${inf.enFile.amical > 1 ? "s" : ""} en attente` : "Personne en attente pour l'instant"}</span>
      </button>
      <button class="jcj-mode m-classe" data-jcj="classe" style="--rc:${r.couleur}">
        <span class="jcj-icone">${r.icone}</span><b>Partie classée</b>
        <span class="jcj-rang">${r.nom} · <b>${k.elo}</b> points${prochain ? ` <span class="pale">(${prochain.nom} à ${prochain.min})</span>` : ""}</span>
        <span class="pale">Avec ton propre deck. Chaque victoire fait monter ta cote, chaque défaite la fait baisser.</span>
        <span class="jcj-gain">Victoire <b class="or">+35 ✧</b> · Défaite +8 ✧ · ${k.gagnes}/${k.joues} victoires</span>
        <span class="jcj-file">${inf.enFile.classe ? `● ${inf.enFile.classe} joueur${inf.enFile.classe > 1 ? "s" : ""} en attente` : "Personne en attente pour l'instant"}</span>
      </button>`;
    $("jcj-classement").innerHTML = `<h3>Classement</h3>${cl.classement.length ? `<ol>${cl.classement.slice(0, 10).map(x => `<li class="${x.steamId === infos?.moi ? "moi" : ""}"><span class="cl-place">${x.place}</span><span class="cl-rang" style="--rc:${x.rang.couleur}" title="${x.rang.nom}">${x.rang.icone}</span><b>${echapper(x.nom)}</b><span class="cl-elo">${x.elo}</span></li>`).join("")}</ol>` : '<p class="pale">Personne n\'a encore joué en classé. La première place est à prendre !</p>'}
      <p class="pale petit-texte">${inf.rangs.map(x => `<span style="color:${x.couleur}">${x.icone} ${x.nom}</span>`).join(" · ")}</p>`;
    $("jcj-modes").onclick = (e) => { const b = e.target.closest("[data-jcj]"); if(b) chercherJcj(b.dataset.jcj); };
  }catch(err){ $("jcj-modes").innerHTML = `<p class="pale">${echapper(err.message)}</p>`; }
}

let recherche = null;
async function chercherJcj(mode){
  if(occupe) return;
  modeJcj = mode;
  try{
    const r = await api("/api/jcj/file", { methode: "POST", corps: { mode, deck: dernierChoix.deck, colonnes } });
    ui.clic?.();
    traiterEtat(r);
  }catch(err){ toast(err.message, true); }
}

function afficherRecherche(depuis){
  if(!recherche){
    recherche = document.createElement("div");
    recherche.className = "recherche-jcj";
    recherche.innerHTML = `<div class="recherche-boite"><div class="recherche-anneau"><span>${modeJcj === "classe" ? "♛" : "⚔"}</span></div>
      <h2>Recherche d'un adversaire…</h2><p class="pale">${modeJcj === "classe" ? "Partie classée" : "Partie amicale"} · <span id="recherche-temps">0 s</span></p>
      <p class="pale petit-texte">Garde cette page ouverte : la partie commencera dès qu'un joueur sera trouvé.</p>
      <button class="btn sec" id="recherche-annuler">Annuler</button></div>`;
    document.body.append(recherche);
    recherche.querySelector("#recherche-annuler").onclick = async () => {
      arreterSondage(); recherche?.remove(); recherche = null;
      await api("/api/jcj/quitter-file", { methode: "POST", corps: {} }).catch(() => {});
      salonJcj();
    };
  }
  const t = recherche.querySelector("#recherche-temps");
  if(t) t.textContent = `${Math.round((Date.now() - depuis) / 1000)} s`;
}

function arreterSondage(){ clearInterval(sondage); sondage = null; }
function demarrerSondage(){
  if(sondage) return;
  let enCoursSondage = false;
  sondage = setInterval(async () => {
    if(enCoursSondage || occupe) return;
    enCoursSondage = true;
    try{ const r = await api("/api/jcj/etat"); traiterEtat(r); if(r?.partie && P?.id === r.partie.id) majSpectateurs(r.partie.spectateurs); }catch{}
    enCoursSondage = false;
  }, 1500);
}

let finAffichee = false;
async function traiterEtat(r){
  if(r.statut === "file"){ afficherRecherche(r.depuis); demarrerSondage(); return; }
  if(r.statut === "aucun"){ arreterSondage(); recherche?.remove(); recherche = null; return; }
  /* une partie */
  const p = r.partie;
  if(recherche){ recherche.remove(); recherche = null; ui.recompense?.(); }
  if(jeu !== "jcj" || !P || $("plateau").classList.contains("cache")){
    jeu = "jcj"; finAffichee = false;
    ouvrirPlateau(p, { nouvelle: p.tour <= 2 && !p.fini });
    demarrerSondage();
    if(p.fini && !finAffichee){ finAffichee = true; arreterSondage(); finDuel(p, r.recompense); }
    return;
  }
  if(p.seq !== P.seq && !occupe){
    occupe = true;
    const avaitLaMain = P.actif === "moi";
    try{ await transition(p); }catch{}
    P = p; occupe = false;
    dessiner();
    if(!avaitLaMain && p.actif === "moi" && !p.fini) banniere("À toi de jouer !", "moi");
  }
  if(p.fini && !finAffichee){ finAffichee = true; arreterSondage(); finDuel(p, r.recompense); }
}

async function lancer(niveau, deck){
  if(occupe) return;
  occupe = true;
  try{
    dernierChoix = { niveau, deck };
    jeu = "ia"; arreterSondage();
    const r = await api("/api/duel/nouveau", { methode: "POST", corps: { niveau, deck, colonnes } });
    ui.melange?.();
    occupe = false;
    ouvrirPlateau(r.partie, { nouvelle: true });
  }catch(err){ occupe = false; toast(err.message, true); }
}

/* ================= plateau ================= */
/* 18 cases : pour chaque côté, 3 colonnes × 3 rangs (rang 0 = front, près du centre) */
for(const cote of ["adv", "moi"]) for(let r = 0; r < 3; r++) for(let l = 0; l < 3; l++){
  const d = document.createElement("div");
  d.className = `case rang-${r}`;
  Object.assign(d.dataset, { cote, ligne: l, rang: r });
  $("cases").append(d);
}
for(const cote of ["adv", "moi"]) for(let l = 0; l < 3; l++){
  const b = document.createElement("div");
  b.className = "banniere-col";
  Object.assign(b.dataset, { cote, ligne: l });
  $("cases").append(b);
}
const caseDe = (cote, l, r) => document.querySelector(`.case[data-cote="${cote}"][data-ligne="${l}"][data-rang="${r}"]`);

/* ---------- règles, à chaque début de partie ---------- */
const LECTURE = 25;
let lectureRegles = false;
function montrerRegles(){
  document.querySelector(".regles-debut")?.remove();
  lectureRegles = true;
  const ban = (J) => J.colonnes.map((fc, i) => `<span class="rb" style="--bc:${BANNIERES[fc].couleur}">${["Gauche", "Centre", "Droite"][i]} ${BANNIERES[fc].embleme}</span>`).join("");
  const v = document.createElement("div");
  v.className = "regles-debut";
  v.innerHTML = `<div class="regles-boite">
    <span class="regles-sur">Avant de commencer</span>
    <h2>Les règles du duel</h2>
    <ol class="regles-liste">
      <li><b>♥ But :</b> fais tomber les <b>35 points de vie</b> de ${echapper(P.adversaire.nom)}.</li>
      <li><b>◆ Mana :</b> +1 cristal à chaque tour (10 au plus). Chaque carte coûte son nombre de cristaux.</li>
      <li><b>▦ La table :</b> 3 colonnes de 3 cases de ton côté. La case la plus proche du centre est le <b>front</b>.</li>
      <li><b>⚔ Les frappes :</b> à la fin de ton tour, seul le personnage au front de chaque colonne frappe. Il touche le front d'en face, ou directement l'adversaire si la colonne d'en face est vide. Un personnage frappe à partir du tour suivant sa pose.</li>
      <li><b>✦ Les finitions :</b> tes cartes jouent avec ta meilleure finition. Holo +1 ⚔, Holo inversé +1 🛡, Arc-en-ciel +1/+1, Or +2 ⚔ +1 🛡, Obsidienne +2/+2.</li>
      <li><b>⇡ Les renforts :</b> un personnage posé derrière le front avance dès que celui de devant tombe.</li>
      <li><b>✦ Magies et Lieux :</b> ils se posent derrière. Une Magie agit pendant 2 de tes tours puis se dissipe : elle renforce ton front ou affaiblit celui d'en face dans sa colonne ; un Lieu renforce toute ta faction.</li>
      <li><b>⚑ Les bannières :</b> une colonne Neutre accepte tout. Une colonne Spade ou Clover n'accepte que les Magies et les cartes de sa faction, qui y gagnent +1 ⚔ et +1 🛡. Les créatures ne vont qu'en colonne Neutre.</li>
      <li><b>⏳ Le temps :</b> <b>15 secondes</b> par tour. À zéro, ton tour se termine tout seul.</li>
      <li><b>👁 Lire une carte :</b> survole-la pour la voir en grand et savoir ce qu'elle fera, ou clic droit pour l'agrandir.</li>
    </ol>
    <div class="regles-bannieres"><div><span class="pale">Tes colonnes</span>${ban(P.moi)}</div><div><span class="pale">Celles de ${echapper(P.adversaire.nom)}</span>${ban(P.adversaire)}</div></div>
    <p class="regles-qui">${P.actif === "moi" ? "C'est toi qui commences." : `${echapper(P.adversaire.nom)} commence : tu reçois une carte de plus.`}</p>
    <button class="btn" id="regles-ok">J'ai compris (<span id="regles-n">${LECTURE}</span>)</button>
  </div>`;
  document.body.append(v);
  let n = LECTURE;
  const fermer = () => {
    clearInterval(t); v.remove(); lectureRegles = false;
    tourChrono = P.tour; finChrono = Date.now() + DUREE_TOUR * 1000;
    dessiner();
  };
  const t = setInterval(() => { n--; const el = v.querySelector("#regles-n"); if(el) el.textContent = n; if(n <= 0) fermer(); }, 1000);
  v.querySelector("#regles-ok").onclick = fermer;
}

function ouvrirPlateau(partie, { nouvelle = false } = {}){
  $("salon").classList.add("cache");
  $("plateau").classList.remove("cache");
  document.querySelector(".fin-duel")?.remove();
  oublierBulles();
  soutiensVus = { moi: null, adv: null };
  P = partie;
  ambiance("duel");
  if(partie.resteMs != null){ tourChrono = partie.tour; finChrono = Date.now() + partie.resteMs; }
  survol = null;
  dessiner();
  scrollTo({ top: 0 });
  if(nouvelle) montrerRegles();
  if(nouvelle) (partie.championAdv || partie.championMoi ? entreeChampion : entreeVS)(partie);
}

/* Face-à-face au début de chaque duel (le Champion a sa version à lui, plus bas).
   Toi à gauche, ton adversaire à droite, dans la couleur de sa faction ; en bas, ce qui est en jeu. */
const lettresVS = (t) => { let i = 0; return (t || "").split(" ").map(mot => `<span class="mot">${[...mot].map(l => `<span style="--i:${i++}">${echapper(l)}</span>`).join("")}</span>`).join(" "); };
function entreeVS(p){
  const cle = "vs-vu-" + (p.id || (p.adversaire?.nom + "|" + p.moi?.pioche + "|" + p.tour));
  if(sessionStorage.getItem(cle)) return;
  sessionStorage.setItem(cle, "1");
  const jcj = jeu === "jcj";
  const couleurs = { spade: "#d0435a", clover: "#3fbf7f" };
  const cc = couleurs[p.factionAdv] || (jcj ? "#7fb8ff" : "#b057ff");
  const niveau = infos?.niveaux?.[p.niveau];
  const sousAdv = jcj ? (p.mode === "classe" ? "Partie classée" : "Partie amicale") : "Adversaire · IA";
  const puces = [
    p.factionAdv && couleurs[p.factionAdv] ? `<span>${p.factionAdv === "spade" ? "♠ Spade" : "♣ Clover"}</span>` : "",
    jcj && p.coteAdv != null ? `<span>Cote ${p.coteAdv}</span>` : "",
    !jcj && niveau?.nom ? `<span>${echapper(niveau.nom)}</span>` : ""
  ].join("");
  const [icone, enjeu] = jcj
    ? (p.mode === "classe" ? ["♛", "Partie classée : <b>ta cote est en jeu</b>. Une défaite coûte 1,5 fois ce qu’aurait rapporté la victoire, sauf face à une carte Hacker ou Dev ou à un compte aux boosters illimités (qui, lui, ne gagne jamais de points)."] : ["⚔", "Partie amicale : la victoire rapporte de la <b>poussière de grimoire</b> et de l'XP de passe."])
    : ["✦", `Entraînement contre l'IA${niveau?.nom ? ` · <b>${echapper(niveau.nom)}</b>` : ""}. Fais tomber ses <b>35 points de vie</b>.`];
  const el = document.createElement("div");
  el.className = "ch-ecran duel-vs";
  el.style.setProperty("--cc", cc);
  el.innerHTML = `<div class="ch-fond"></div><div class="ch-grain"></div>
    <div class="ch-moitie g"><div class="ch-plaque">
      <small>Toi${p.factionMoi && couleurs[p.factionMoi] ? (p.factionMoi === "spade" ? " · ♠ Spade" : " · ♣ Clover") : ""}</small>
      <b>${lettresVS(p.moi?.nom)}</b>
      <em>Que ton grimoire parle pour toi.</em>
    </div></div>
    <div class="ch-moitie d"><div class="ch-plaque">
      <small>${sousAdv}</small>
      <b>${lettresVS(p.adversaire?.nom)}</b>
      ${puces ? `<div class="ch-stats">${puces}</div>` : ""}
    </div></div>
    <div class="ch-fente"></div>
    <div class="ch-vs"><span>V</span><span>S</span></div>
    <div class="ch-enjeu"><div class="ch-xelor vs-icone"><span>${icone}</span></div><div><small>Le duel</small><p>${enjeu}</p></div></div>
    <div class="ch-barre"><i></i></div>
    <div class="ch-passer">Clique pour commencer</div>`;
  document.body.append(el);
  ui.fusion?.();
  setTimeout(() => {
    el.classList.add("choc");
    explosion(innerWidth / 2, innerHeight * .44, { couleurs: [cc, "#ffd47a", "#ffffff"], nombre: 110, force: 12, taille: 3 });
    secousse?.(1.1);
  }, 1150);
  const fermer = () => { if(el.classList.contains("sortie")) return; el.classList.add("sortie"); setTimeout(() => el.remove(), 650); };
  el.addEventListener("click", fermer);
  setTimeout(fermer, 5500);
}

/* Entrée en scène du Champion : un face-à-face plein écran, une fois par partie.
   Le Champion est toujours à droite, son adversaire à gauche ; au centre le VS, en bas l'enjeu (Xelor). */
function entreeChampion(p){
  const cle = "champion-vu-" + (p.id || p.adversaire?.nom);
  if(sessionStorage.getItem(cle)) return;
  sessionStorage.setItem(cle, "1");
  const ch = p.champion || {};
  const contre = !!p.championAdv;
  const champion = contre ? p.adversaire?.nom : p.moi?.nom;
  const challenger = contre ? p.moi?.nom : p.adversaire?.nom;
  const x = parId["xelor-mordriss"];
  const xelorArt = x?.image ? `<img src="${echapper(x.image)}" alt="">` : `<span>⌬</span>`;
  /* lettre par lettre, mais un mot ne se coupe jamais */
  const lettres = (t) => { let i = 0; return (t || "").split(" ").map(mot => `<span class="mot">${[...mot].map(l => `<span style="--i:${i++}">${echapper(l)}</span>`).join("")}</span>`).join(" "); };
  const el = document.createElement("div");
  el.className = "ch-ecran " + (contre ? "contre" : "defense");
  el.innerHTML = `<div class="ch-fond"></div><div class="ch-grain"></div>
    <div class="ch-moitie g"><div class="ch-plaque">
      <small>${contre ? "Le challenger · toi" : "Le challenger"}</small>
      <b>${lettres(challenger)}</b>
      <em>${contre ? "Arrache-lui la couronne." : "Il vient te prendre ta couronne."}</em>
    </div></div>
    <div class="ch-moitie d"><div class="ch-plaque">
      <div class="ch-couronne">♛</div>
      <small>${contre ? "Le Champion" : "Le Champion · toi"}</small>
      <b class="glitch" data-t="${echapper(champion || "")}">${lettres(champion)}</b>
      <div class="ch-stats">${ch.joursRegne ? `<span>${ch.joursRegne} jour${ch.joursRegne > 1 ? "s" : ""} de règne</span>` : ""}<span>${ch.defenses || 0} défense${(ch.defenses || 0) > 1 ? "s" : ""}</span></div>
    </div></div>
    <div class="ch-fente"></div>
    <div class="ch-vs"><span>V</span><span>S</span></div>
    <div class="ch-enjeu">
      <div class="ch-xelor">${xelorArt}</div>
      <div><small>Enjeu</small>
        <p>${contre
          ? (ch.xelorDeck ? "S'il pose <b>Xelor Mordriss</b> et que tu gagnes, <b>la carte et le titre sont à toi</b>." : "Xelor n'est pas dans son deck cette fois : seule la gloire est en jeu.")
          : (ch.xelorDeck ? "Pose <b>Xelor Mordriss</b> pour que la partie compte dans ton obligation du jour. Si tu perds ensuite, <b>il change de main</b>." : "Xelor n'est pas dans ton deck : cette partie ne compte pas pour ton obligation du jour.")}</p></div>
    </div>
    <div class="ch-barre"><i></i></div>
    <div class="ch-passer">Clique pour commencer</div>`;
  document.body.append(el);
  ui.fusion?.();
  /* le VS s'écrase au centre */
  setTimeout(() => {
    el.classList.add("choc");
    explosion(innerWidth / 2, innerHeight * .44, { couleurs: [contre ? "#ff2d55" : "#3fbf7f", "#ffd47a", "#ffffff"], nombre: 140, force: 14, taille: 3 });
    secousse?.(1.3);
  }, 1150);
  const fermer = () => { if(el.classList.contains("sortie")) return; el.classList.add("sortie"); setTimeout(() => el.remove(), 650); };
  el.addEventListener("click", fermer);
  setTimeout(fermer, 8000);
}

/* bonus de duel des finitions (identique au serveur) */
const BONUS_FIN = { holo: [1, 0], inversee: [0, 1], arcenciel: [1, 1], or: [2, 1], obsidienne: [2, 2] };
const nomFin = (f) => R.FINITIONS.find(x => x.id === f)?.nom || f;
const texteFin = (f) => { const b = BONUS_FIN[f]; return b ? [b[0] && `+${b[0]} ⚔`, b[1] && `+${b[1]} 🛡`].filter(Boolean).join(" ") : ""; };
const ligneFinition = (c) => (c.type || "personnage") === "personnage" && BONUS_FIN[c.finition] ? ligneFiche("✦", `Finition <b>${nomFin(c.finition)}</b> : <span class="vert">${texteFin(c.finition)}</span>`, "ok") : null;

function pion(c, cote){
  const f = fac(c.faction), r = rar(c.rarete);
  const el = document.createElement("div");
  el.className = `pion r-${c.rarete} fin-${c.finition || "normale"}`;
  el.dataset.uid = c.uid;
  el.dataset.cote = cote;
  el.style.setProperty("--rc", r.couleur);
  el.style.setProperty("--fc", f.couleur);
  if(c.blesse) el.classList.add("blesse");
  if(c.lune) el.classList.add("lune");
  if(c.attaques > 0 && cote === "moi" && P.actif === "moi") el.classList.add("pret");
  if(cote === "moi" && c.attaques === 0 && P.actif === "moi" && !P.fini) el.classList.add("endormi");
  const etatAtk = c.attaque > c.base.attaque ? "monte" : c.attaque < c.base.attaque ? "baisse" : "";
  const etatDef = c.defense < c.defenseMax ? "touche" : c.defenseMax > c.base.defense ? "monte" : c.defenseMax < c.base.defense ? "baisse" : "";
  el.innerHTML = `
    <div class="pion-art">${c.image ? `<img src="${echapper(c.image)}" alt="" draggable="false"${styleCadrage(parId[c.id]?.cadrage || c.cadrage)}>` : `<span>${f.embleme}</span>`}</div>
    <b class="pion-nom">${echapper(c.nom)}</b>
    ${c.lune ? `<span class="pion-lune" title="Lune supérieure : le sang de Hanma Hord coule en elle (+2 ⚔, +2 🛡, se régénère)">☾ Lune ${["", "Un", "Deux", "Trois", "Quatre", "Cinq", "Six"][c.lune]}</span>` : ""}
    ${BONUS_FIN[c.finition] ? `<span class="pion-fin" title="${nomFin(c.finition)} : ${texteFin(c.finition)}">✦</span>` : ""}
    <span class="pion-atk ${etatAtk}">${c.attaque}</span>
    <span class="pion-def ${etatDef}">${c.defense}</span>
    <span class="pion-etats">${c.gel ? '<i title="Gelé : ne frappera pas à son prochain tour">❄</i>' : ""}${c.poison ? '<i title="Empoisonné">☠</i>' : ""}${c.id === "hanma-hord" && !c.coeurs ? '<i title="Sept cœurs : survivra une fois à la mort">♥</i>' : ""}${c.immunise ? '<i title="Protégé des magies">✧</i>' : ""}${AURA_IDS.has(c.id) ? '<i title="Répand une aura sur la table">✺</i>' : ""}</span>
    ${cote === "moi" && c.sacrifice?.length && P.actif === "moi" ? `<button class="pion-sacrifice" title="Sacrifier pour renforcer une carte Spade">✝</button>` : ""}
    ${cote === "moi" && c.rang === 0 && c.attaques === 0 && P.actif === "moi" && !P.fini ? `<span class="pion-zzz" title="Vient d'arriver : frappera à la fin de ton prochain tour">z<small>z</small></span>` : ""}`;
  if(c.rang > 0) el.classList.add("renfort");
  if(c.glitch) el.classList.add("glitch");
  if(c.gel) el.classList.add("gele");
  if(c.eveille) el.classList.add("xelor-eveil");
  /* liens et fusions */
  if(c.liens?.length){
    el.classList.add("lie");
    el.style.setProperty("--lc", c.liens[0].couleur);
    el.querySelector(".pion-etats").insertAdjacentHTML("beforeend", `<i class="pion-lien" title="${echapper(c.liens.map(l => "Lien : " + l.nom).join(" · "))}">🔗</i>`);
  }
  if(c.fusion && !c.fusion.utilisee){
    el.style.setProperty("--lc", c.fusion.couleur);
    el.insertAdjacentHTML("beforeend", c.fusion.prete
      ? `<span class="pion-fusion prete" title="Attaque fusion prête : ${echapper(c.fusion.nom)}">⚡</span>`
      : `<span class="pion-fusion" title="Attaque fusion ${echapper(c.fusion.nom)} : prête dans ${c.fusion.dans} tour${c.fusion.dans > 1 ? "s" : ""}">⚡<small>${c.fusion.dans}</small></span>`);
    if(c.fusion.prete) el.classList.add("fusion-prete");
  }
  const camp = cote === "moi" ? P.moi : P.adversaire;
  const avantFusion = camp.terrain.find(x => x.fusion?.prete && x.fusion.partenaire === c.uid);
  if(avantFusion){ el.classList.add("fusion-partenaire"); el.style.setProperty("--lc", avantFusion.fusion.couleur); }
  return el;
}

function soutienEl(s, cote){
  const el = document.createElement("div");
  if(s.cache && cote === "adv"){
    el.className = "soutien cache-adv";
    el.title = "Une carte face cachée…";
    el.innerHTML = `<span class="soutien-sym">?</span>`;
    return el;
  }
  const elem = s.type === "magie" ? R.ELEMENTS?.find(x => x.id === s.element) : null;
  const couleur = elem?.couleur || (s.faction === "spade" ? "#b3122e" : s.faction === "clover" ? "#3fbf7f" : "#c9b27c");
  el.className = `soutien t-${s.type}${s.cache ? " piege-moi" : ""}`;
  el.dataset.carte = s.id;
  el.style.setProperty("--ec", couleur);
  el.title = `${s.nom}${s.effet ? " : " + s.effet : s.type === "lieu" ? " : renforce ta faction" : ""} (clic droit : voir la carte)`;
  const image = s.image || parId[s.id]?.image;
  if(image) el.classList.add("avec-image");
  el.innerHTML = `${image ? `<img class="soutien-img" src="${echapper(image)}" alt="" draggable="false"${styleCadrage(parId[s.id]?.cadrage)}>` : ""}<span class="soutien-sym">${s.type === "lieu" ? "⌂" : elem?.symbole || "✦"}</span><b class="soutien-nom">${echapper(s.nom.replace(/^Magie (de l'|de |du |des )/i, ""))}</b>${s.type === "magie" && s.tours ? `<i class="soutien-tours" title="Se dissipe dans ${s.tours} tour${s.tours > 1 ? "s" : ""}">⏳${s.tours}</i>` : ""}`;
  return el;
}

let AURA_IDS = new Set();

function dessinerCamp(cote){
  const J = cote === "moi" ? P.moi : P.adversaire;
  const s = cote === "moi" ? "moi" : "adv";
  const faction = cote === "moi" ? (P.factionMoi || "clover") : (P.factionAdv || "spade");
  $(`nom-${s}`).innerHTML = `${(s === "adv" ? P.championAdv : P.championMoi) ? '<span class="couronne-champion" title="Champion : joue Xelor Mordriss">♛</span> ' : ""}${echapper(J.nom)}`;
  $(`heros-${s}`).classList.toggle("heros-champion", !!(s === "adv" ? P.championAdv : P.championMoi));
  $(`pv-${s}`).innerHTML = `<i>♥</i>${Math.max(0, J.pv)}`;
  $(`pv-${s}`).classList.toggle("bas", J.pv <= 8);
  $(`heros-${s}`).style.setProperty("--fc", fac(faction).couleur);
  $(`embleme-${s}`).textContent = fac(faction).embleme;
  if(cote === "moi"){
    $("mana-moi").innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < J.mana ? "plein" : i < J.manaMax ? "vide" : "verrou"}"></i>`).join("") + `<b>${J.mana}/${J.manaMax}</b>`;
    $("infos-moi").textContent = `Pioche : ${J.pioche}`;
  }else{
    $("infos-adv").innerHTML = `<span class="mana-txt"><i class="cristal-mini"></i>${J.mana}/${J.manaMax}</span> · Main ${J.main} · Pioche ${J.pioche}`;
  }
  /* auras listées sous le portrait */
  const effets = [];
  for(const a of J.auras) effets.push(`<span class="effet-puce aura" style="--ac:${a.couleur}" data-carte="${echapper(a.id)}" title="Aura active">✺ ${echapper(a.nom)}</span>`);
  $(`effets-${s}`).innerHTML = effets.join("");
  /* la moitié de table baignée par les auras */
  const zone = $(`aura-${s}`);
  const couleurs = J.auras.map(a => a.couleur);
  zone.style.background = couleurs.length ? couleurs.map((c, i) => `radial-gradient(60% 90% at ${25 + (i * 50 / Math.max(1, couleurs.length - 1 || 1)) % 100}% ${s === "moi" ? "100%" : "0%"}, ${c}40, transparent 70%)`).join(",") : "none";
  zone.classList.toggle("active", couleurs.length > 0);

  const vus = soutiensVus[s], neufs = new Set();
  for(let l = 0; l < 3; l++) for(let r = 0; r < 3; r++){
    const caseEl = caseDe(s, l, r);
    caseEl.innerHTML = "";
    caseEl.classList.remove("libre-pose", "cible");
    const c = J.terrain.find(x => x.ligne === l && x.rang === r);
    const so = J.soutiens.find(x => x.ligne === l && x.rang === r);
    if(c) caseEl.append(pion(c, cote));
    else if(so){
      caseEl.append(soutienEl(so, s));
      const cle = `${l}|${r}|${so.id || "?"}`;
      neufs.add(cle);
      if(vus && !vus.has(cle) && so.type === "magie") effetPoseMagie(caseEl, so);
    }
  }
  soutiensVus[s] = neufs;
}
/* Pose d'une Magie : cercle runique, éclat de la couleur de l'élément, son */
let soutiensVus = { moi: null, adv: null };
function effetPoseMagie(caseEl, so){
  const el = so.cache ? null : R.ELEMENTS?.find(x => x.id === so.element);
  const c = el?.couleur || "#b98cff";
  caseEl.style.setProperty("--pc", c);
  caseEl.classList.remove("pose-magie"); void caseEl.offsetWidth; caseEl.classList.add("pose-magie");
  setTimeout(() => caseEl.classList.remove("pose-magie"), 1300);
  requestAnimationFrame(() => {
    const [x, y] = centre(caseEl);
    explosion(x, y, { couleurs: [c, "#fff", "#ffe7a3"], nombre: 34, force: 5, taille: 2.4 });
  });
  ui.mystere?.();
}

function dessinerBannieres(){
  for(const [cote, J] of [["moi", P.moi], ["adv", P.adversaire]]) for(let l = 0; l < 3; l++){
    const fc = J.colonnes?.[l] || "neutre", b = BANNIERES[fc];
    const el = document.querySelector(`.banniere-col[data-cote="${cote}"][data-ligne="${l}"]`);
    el.className = `banniere-col f-${fc}`;
    el.style.setProperty("--bc", b.couleur);
    el.textContent = b.embleme;
    el.title = fc === "neutre" ? "Colonne neutre : tout peut s'y poser" : `Colonne ${b.nom} : Magies et cartes ${b.nom} seulement, +1 ⚔ et +1 🛡 pour les cartes ${b.nom}`;
  }
}

function dessinerChemins(){
  /* chemin rouge : ce personnage frappera directement le joueur d'en face */
  for(const l of [0, 1, 2]){
    const ch = document.querySelector(`.chemin[data-ligne="${l}"]`);
    const moi = P.moi.terrain.find(x => x.ligne === l && x.rang === 0), adv = P.adversaire.terrain.find(x => x.ligne === l && x.rang === 0);
    ch.classList.toggle("vers-adv", !!moi && !adv && P.actif === "moi" && moi.attaques > 0);
    ch.classList.toggle("vers-moi", !!adv && !moi);
    ch.classList.toggle("duel", !!moi && !!adv);
  }
}

function dessinerMain(){
  const m = $("main");
  m.innerHTML = "";
  const n = P.moi.main.length;
  P.moi.main.forEach((c, i) => {
    const base = parId[c.id] || c;
    const w = document.createElement("div");
    w.className = `carte-main ${c.jouable && P.actif === "moi" ? "jouable" : ""}`;
    const k = i - (n - 1) / 2;
    w.style.setProperty("--i", k);
    w.style.setProperty("--y", `${k * k * 2.2}px`);
    w.style.zIndex = i + 1;
    w.dataset.index = i;
    const el = creerCarte({ ...base, cout: c.coutActuel, attaque: c.attaque, defense: c.defense }, R, { inclinaison: false, finition: c.finition || "normale" });
    if(c.coutActuel < c.cout) el.classList.add("cout-reduit");
    if(c.cadeau){ w.classList.add("cadeau-xelor"); w.insertAdjacentHTML("beforeend", `<span class="etiquette-cadeau" title="Posée : elle te trahira au prochain tour de Xelor. Gardée : elle t'explosera dans la main.">🎁 Cadeau de Xelor</span>`); }
    w.append(el);
    m.append(w);
  });
}

function dessinerJournal(){
  const lignes = P.journal.slice(-8);
  $("journal").innerHTML = lignes.map(l => `<p class="j-${l.cote === "j" ? "moi" : l.cote === "ia" ? "adv" : "neutre"} j-${l.type || ""}">${miseEnForme(l.t)}</p>`).join("");
  $("journal").scrollTop = 1e6;
}

function majSpectateurs(n){
  let el = $("spectateurs");
  if(n == null){ el?.remove(); return; }
  if(!el){
    el = document.createElement("span");
    el.id = "spectateurs"; el.className = "indic-spectateurs";
    $("tour").after(el);
  }
  el.classList.toggle("vide", !n);
  el.title = n ? `${n} personne${n > 1 ? "s" : ""} regarde${n > 1 ? "nt" : ""} ce combat en direct` : "Combat ouvert aux spectateurs : personne ne regarde pour l'instant";
  el.innerHTML = `<i>👁</i><b>${n}</b><span>spectateur${n > 1 ? "s" : ""}</span>`;
}
function dessiner(){
  majSpectateurs(P.spectateurs);
  AURA_IDS = new Set([...P.moi.auras, ...P.adversaire.auras].map(a => a.id));
  $("tour").textContent = P.fini ? "Fin du duel" : `Tour ${Math.ceil(P.tour / 2)}`;
  dessinerCamp("adv");
  dessinerCamp("moi");
  dessinerChemins();
  dessinerBannieres();
  dessinerMain();
  dessinerJournal();
  const monTour = P.actif === "moi" && !P.fini;
  $("plateau").classList.toggle("tour-adv", !monTour);
  $("fin-tour").disabled = !monTour || occupe;
  $("fin-tour").innerHTML = monTour ? "Fin du tour<small>tes cartes frappent</small>" : P.fini ? "Terminé" : "Tour adverse…";
  $("fin-tour").classList.toggle("pret", monTour && !P.moi.main.some(c => c.jouable));
  annulerMode();
  chrono(monTour);
  afficherSurvol();
  dessinerChat();
  $("plateau").classList.toggle("pilote", P.xelor === "moi" && !P.fini);
  $("plateau").classList.toggle("xelor-p2", P.xelorPhase >= 2 && !P.fini);
  $("plateau").classList.toggle("xelor-p3", P.xelorPhase === 3 && !P.fini);
  $("plateau").classList.toggle("xelor-actif", !!P.xelorPhase && !P.fini);
  if(P.xelorPhase >= 2 && !P.fini && !$("plateau").querySelector(".p2-pluie")){
    const z = document.createElement("div"); z.className = "p2-pluie xj-pluie"; $("plateau").prepend(z);
    pluieDeCode(z, document.documentElement.classList.contains("reduit") ? 8 : 26);
  }
  if(P.fini || !(P.xelorPhase >= 2)) $("plateau").querySelector(".p2-pluie")?.remove();
  if(!P.fini) ambiance(P.xelorPhase >= 2 ? "boss" : "duel");
  if(jeu === "spectateur"){ $("fin-tour").disabled = true; $("fin-tour").innerHTML = `👁 Spectateur<small>${P.fini ? "partie terminée" : P.actif === "moi" ? "tour du Champion" : "tour du challenger"}</small>`; }
  if(P.xelor === "moi"){ $("fin-tour").disabled = true; $("fin-tour").innerHTML = monTour ? "Xelor joue…<small>tu n'as plus rien à faire</small>" : P.fini ? "Terminé" : "Tour adverse…"; }
  pilotage();
}

/* ================= Xelor Mordriss ================= */
let pilotePrevu = false;
function pilotage(){
  if(pilotePrevu || occupe || lectureRegles || !P || P.fini || P.xelor !== "moi" || P.actif !== "moi") return;
  pilotePrevu = true;
  setTimeout(() => { pilotePrevu = false; if(!occupe && P.xelor === "moi" && P.actif === "moi" && !P.fini) envoyer({ type: "xelor" }); }, 1400);
}
/* Bulles de Xelor : elles n'apparaissent qu'au-dessus de sa carte, quand elle est sur le plateau,
   une à la fois, puis s'effacent. Plus de fenêtre de discussion permanente. */
const bullesVues = new Set();
let fileBulles = [], bulleActive = false, bullesPretes = false;
const cleBulle = (l) => l.tour + "|" + l.t;
function oublierBulles(){
  bullesVues.clear(); fileBulles = []; bullesPretes = false;
  document.querySelectorAll(".bulle-xelor").forEach(b => b.remove());
}
function pionXelor(){
  if(!P) return null;
  const x = [...P.moi.terrain, ...P.adversaire.terrain].find(c => c.id === "xelor-mordriss");
  return x ? document.querySelector(`.pion[data-uid="${x.uid}"]`) : null;
}
function dessinerChat(){
  if(!P) return;
  dialoguesHanma();
  const nouvelles = P.journal.filter(l => l.type === "xelor" && !bullesVues.has(cleBulle(l)));
  nouvelles.forEach(l => bullesVues.add(cleBulle(l)));
  /* à l'ouverture d'une partie en cours, on ne rejoue pas les anciennes répliques */
  if(!bullesPretes){ bullesPretes = true; return; }
  if(P.fini || !pionXelor()){ fileBulles = []; document.querySelectorAll(".bulle-xelor").forEach(b => b.remove()); return; }
  fileBulles.push(...nouvelles);
  if(fileBulles.length > 4) fileBulles = fileBulles.slice(-4);
  afficherBulles();
}
function placerBulle(b, el){
  const r = el.getBoundingClientRect();
  const dessous = r.top < 130;
  b.classList.toggle("dessous", dessous);
  b.style.left = `${r.left + r.width / 2}px`;
  b.style.top = `${dessous ? r.bottom : r.top}px`;
}
async function afficherBulles(){
  if(bulleActive) return;
  bulleActive = true;
  while(fileBulles.length){
    const l = fileBulles.shift();
    const el = pionXelor();
    if(!el || P.fini){ fileBulles = []; break; }
    const b = document.createElement("div");
    b.className = "bulle-xelor";
    b.innerHTML = "<span></span>";
    document.body.append(b);
    placerBulle(b, el);
    const suivi = setInterval(() => { const p = pionXelor(); if(p) placerBulle(b, p); else b.classList.add("part"); }, 150);
    const span = b.querySelector("span");
    for(let i = 1; i <= l.t.length; i++){ span.textContent = l.t.slice(0, i); await pause(22); }
    await pause(Math.min(3600, 1300 + l.t.length * 30));
    b.classList.add("part");
    await pause(350);
    clearInterval(suivi);
    b.remove();
  }
  bulleActive = false;
}
function glitchTable(duree = 1600){
  const t = $("table");
  t.classList.remove("glitch-table"); void t.offsetWidth; t.classList.add("glitch-table");
  setTimeout(() => t.classList.remove("glitch-table"), duree);
  secousse?.(.5);
}

/* ================= aperçu (gauche) et fiche (droite) au survol ================= */
let survol = null;
const COLS = ["gauche", "du centre", "droite"];
const nomCol = (l) => `colonne ${COLS[l]}`;
const bonusBanniere = (J, l, faction) => J.colonnes?.[l] && J.colonnes[l] !== "neutre" && J.colonnes[l] === faction ? 1 : 0;
const avantDe = (J, l) => J.terrain.find(x => x.ligne === l && x.rang === 0);
const ligneFiche = (icone, html, classe = "") => `<li class="${classe}"><span class="fi">${icone}</span><span>${html}</span></li>`;

function issueFrappe(atk, cible, nomJoueur){
  if(!cible) return `<b class="or">${atk}</b> dégât${atk > 1 ? "s" : ""} directement à <b>${echapper(nomJoueur)}</b>`;
  const reste = cible.defense - atk;
  return `<b class="or">${atk}</b> dégât${atk > 1 ? "s" : ""} à <b>${echapper(cible.nom)}</b> (🛡 ${cible.defense}) → ${reste <= 0 ? '<b class="rouge">détruit</b>' : `il lui reste ${reste} 🛡`}`;
}

function ficheMain(c){
  const t = c.type || "personnage", lignes = [];
  const lf = ligneFinition(c);
  const raison = !c.jouable ? (c.coutActuel > P.moi.mana ? `Il te faut ${c.coutActuel} mana (tu en as ${P.moi.mana}).` : "Aucune case ne l'accepte en ce moment.") : null;
  lignes.push(ligneFiche(c.jouable && P.actif === "moi" ? "✔" : "✖", c.jouable && P.actif === "moi" ? "Jouable maintenant" : P.actif !== "moi" ? "Attends ton tour" : raison, c.jouable ? "ok" : "ko"));
  if(lf) lignes.push(lf);
  for(let l = 0; l < 3; l++){
    const fc = P.moi.colonnes?.[l] || "neutre", pose = c.poses.find(p => p.ligne === l);
    const ban = `<i class="mini-ban" style="--bc:${BANNIERES[fc].couleur}">${BANNIERES[fc].embleme}</i>`;
    if(!autorise(fc, c)){ lignes.push(ligneFiche(ban, `${nomCol(l)} : refusée (bannière ${BANNIERES[fc].nom})`, "ko")); continue; }
    if(t === "personnage"){
      if(!pose){ lignes.push(ligneFiche(ban, `${nomCol(l)} : pleine`, "ko")); continue; }
      const atk = c.attaque + bonusBanniere(P.moi, l, c.faction);
      const bonus = bonusBanniere(P.moi, l, c.faction) ? ' <span class="vert">+1/+1 bannière</span>' : "";
      if(pose.rang === 0) lignes.push(ligneFiche(ban, `${nomCol(l)}, au front${bonus} : frappera ${c.id === "lancelot" || c.kit?.charge ? "dès ce tour" : "au prochain tour"} → ${issueFrappe(atk, avantDe(P.adversaire, l), P.adversaire.nom)}`));
      else lignes.push(ligneFiche(ban, `${nomCol(l)}, en renfort${bonus} : attend derrière <b>${echapper(avantDe(P.moi, l)?.nom || "le front")}</b> et avancera quand il tombera`));
    }else{
      const libres = c.poses.filter(p => p.ligne === l).length;
      if(!libres){ lignes.push(ligneFiche(ban, `${nomCol(l)} : plus de place derrière`, "ko")); continue; }
      if(t === "magie"){
        const allie = avantDe(P.moi, l), adv = avantDe(P.adversaire, l);
        const vise = /d'en face/.test(c.effet || "") ? (adv ? `vise <b>${echapper(adv.nom)}</b>` : "personne en face pour l'instant") : (allie ? `renforce <b>${echapper(allie.nom)}</b>` : "aucun allié au front pour l'instant");
        lignes.push(ligneFiche(ban, `derrière la ${nomCol(l)} : ${vise}`));
      }else lignes.push(ligneFiche(ban, `derrière la ${nomCol(l)}`));
    }
  }
  if(t === "magie" && c.effet) lignes.unshift(ligneFiche("✦", `Pendant 2 tours : ${c.effet}`));
  if(t === "lieu"){
    const actuel = P.moi.soutiens.find(x => x.type === "lieu");
    lignes.unshift(ligneFiche("⌂", `Renforce toutes tes cartes ${fac(c.faction).nom}.${actuel ? ` Remplacera <b>${echapper(actuel.nom)}</b>.` : ""}`));
  }
  return { titre: c.nom, sous: `${t === "personnage" ? "Personnage" : t === "magie" ? "Magie" : "Lieu"} · ${fac(c.faction).nom}`,
    stats: [["Coût", c.coutActuel < c.cout ? `<s>${c.cout}</s> ${c.coutActuel}` : c.coutActuel, "mana"], ...(t === "personnage" ? [["Attaque", c.attaque, "atk"], ["Défense", c.defense, "def"]] : [])],
    titreLignes: "Sur le plateau", lignes };
}

function fichePion(c, cote){
  const J = cote === "moi" ? P.moi : P.adversaire, A = cote === "moi" ? P.adversaire : P.moi;
  const lignes = [];
  const fc = J.colonnes?.[c.ligne] || "neutre";
  const lfp = ligneFinition(c); if(lfp) lignes.push(lfp);
  lignes.push(ligneFiche(`<i class="mini-ban" style="--bc:${BANNIERES[fc].couleur}">${BANNIERES[fc].embleme}</i>`, `${nomCol(c.ligne)}, ${c.rang === 0 ? "<b>au front</b>" : "en renfort"}${bonusBanniere(J, c.ligne, c.faction) ? ' · <span class="vert">+1/+1 bannière</span>' : ""}`));
  if(c.rang === 0){
    const quand = cote === "moi" ? (c.attaques > 0 ? "À la fin de ton tour" : "Au prochain tour") : "À la fin de son tour";
    lignes.push(ligneFiche("⚔", `${quand} : ${issueFrappe(c.attaque, avantDe(A, c.ligne), A.nom)}`));
    const menace = avantDe(A, c.ligne);
    if(menace) lignes.push(ligneFiche("⚠", `<b>${echapper(menace.nom)}</b> lui infligera ${menace.attaque} → ${menace.attaque >= c.defense ? '<b class="rouge">détruit</b>' : `il lui restera ${c.defense - menace.attaque} 🛡`}`, menace.attaque >= c.defense ? "ko" : ""));
  }else{
    const f = avantDe(J, c.ligne);
    lignes.push(ligneFiche("⏳", `Attend derrière <b>${echapper(f?.nom || "le front")}</b> : avancera quand il tombera`));
  }
  for(const so of J.soutiens.filter(x => x.ligne === c.ligne && x.effet && !/d'en face/.test(x.effet)) ) if(c.rang === 0) lignes.push(ligneFiche("✦", `${echapper(so.nom)} : ${so.effet}`, "ok"));
  for(const so of A.soutiens.filter(x => x.ligne === c.ligne && x.effet && /d'en face/.test(x.effet)) ) if(c.rang === 0) lignes.push(ligneFiche("✦", `${echapper(so.nom)} (adverse) : ${so.effet}`, "ko"));
  if(c.poison) lignes.push(ligneFiche("☠", "Empoisonné : perd 1 🛡 à chaque tour adverse", "ko"));
  for(const l of c.liens || []) lignes.push(ligneFiche("🔗", `<b>${echapper(l.nom)}</b> : ${echapper(l.texte)}`, "ok"));
  if(c.fusion) lignes.push(ligneFiche("⚡", `Attaque fusion <b>${echapper(c.fusion.nom)}</b> : ${c.fusion.prete ? '<b class="vert">prête, elle partira à la fin du tour</b>' : c.fusion.utilisee ? "déjà utilisée" : `prête dans ${c.fusion.dans} tour${c.fusion.dans > 1 ? "s" : ""}`}. ${echapper(c.fusion.texte)}`, c.fusion.prete ? "ok" : ""));
  const da = c.attaque - c.base.attaque, dd = c.defenseMax - c.base.defense;
  return { titre: c.nom, sous: `${cote === "moi" ? "Ta carte" : "Carte adverse"} · ${fac(c.faction).nom}`,
    stats: [["Attaque", `${c.attaque}${da ? ` <small class="${da > 0 ? "vert" : "rouge"}">(${da > 0 ? "+" : ""}${da})</small>` : ""}`, "atk"],
      ["Défense", `${c.defense}<small>/${c.defenseMax}</small>${dd ? ` <small class="${dd > 0 ? "vert" : "rouge"}">(${dd > 0 ? "+" : ""}${dd})</small>` : ""}`, "def"]],
    titreLignes: "Sur le plateau", lignes };
}

function ficheSoutien(so, cote){
  const J = cote === "moi" ? P.moi : P.adversaire, A = cote === "moi" ? P.adversaire : P.moi;
  if(so.cache && cote === "adv") return { titre: "Carte face cachée", sous: "Posée par l'adversaire", stats: [], titreLignes: "Méfiance", lignes: [ligneFiche("?", `Peut-être un piège : le premier personnage de ta ${nomCol(so.ligne)} qui frappera risque de s'arrêter net.`, "ko")] };
  const lignes = [];
  if(so.type === "lieu") lignes.push(ligneFiche("⌂", `Renforce toutes les cartes ${fac(so.faction).nom} de ${cote === "moi" ? "ton camp" : "l'adversaire"}.`));
  else{
    lignes.push(ligneFiche("✦", so.effet || ""));
    const vise = /d'en face/.test(so.effet || "") ? avantDe(A, so.ligne) : avantDe(J, so.ligne);
    lignes.push(ligneFiche("➜", vise ? `Agit en ce moment sur <b>${echapper(vise.nom)}</b>` : "N'agit sur personne pour l'instant"));
  }
  return { titre: so.nom, sous: `${so.type === "lieu" ? "Lieu" : "Magie"} · ${nomCol(so.ligne)}`, stats: [], titreLignes: "Effet en jeu", lignes };
}

function afficherSurvol(){
  const ap = $("apercu"), fi = $("fiche");
  if(!ap || !P) return;
  let carte = null, f = null, finAp = "normale";
  if(survol?.type === "main"){ const c = P.moi.main.find(x => x.uid === survol.uid); if(c){ carte = { ...(parId[c.id] || c), attaque: c.attaque, defense: c.defense }; finAp = c.finition || "normale"; f = ficheMain(c); } }
  else if(survol?.type === "pion"){ const c = trouverPion(survol.uid); if(c){ carte = { ...(parId[c.id] || c), attaque: c.base.attaque, defense: c.base.defense }; finAp = c.finition || "normale"; f = fichePion(c, P.moi.terrain.includes(c) ? "moi" : "adv"); } }
  else if(survol?.type === "soutien"){ const J = survol.cote === "moi" ? P.moi : P.adversaire; const so = J.soutiens.find(x => x.ligne === survol.ligne && x.rang === survol.rang); if(so){ carte = so.cache && survol.cote === "adv" ? null : parId[so.id]; f = ficheSoutien(so, survol.cote); } }
  if(!f){
    ap.innerHTML = `<div class="apercu-vide"><span>✦</span><p>Survole une carte de ta main ou du plateau pour la lire ici.</p></div>`;
    fi.innerHTML = `<div class="fiche-vide"><h3>Fiche</h3><p class="pale">Les statistiques de la carte et ce qu'elle fera sur le plateau s'afficheront ici.</p></div>`;
    return;
  }
  ap.innerHTML = "";
  if(carte){ const el = creerCarte(carte, R, { inclinaison: false, finition: finAp }); ap.append(el); }
  else ap.innerHTML = `<div class="apercu-vide cache-carte"><span>?</span></div>`;
  fi.innerHTML = `<h3>${echapper(f.titre)}</h3><p class="fiche-sous">${f.sous}</p>
    ${f.stats.length ? `<div class="fiche-stats">${f.stats.map(([n, v, k]) => `<div class="fs-${k}"><b>${v}</b><span>${n}</span></div>`).join("")}</div>` : ""}
    <h4>${f.titreLignes}</h4><ul class="fiche-lignes">${f.lignes.join("")}</ul>`;
}

$("plateau").addEventListener("mouseover", (e) => {
  const cm = e.target.closest(".carte-main"), pm = e.target.closest(".pion"), so = e.target.closest(".soutien");
  let s = null;
  if(cm){ const c = P?.moi.main[+cm.dataset.index]; if(c) s = { type: "main", uid: c.uid }; }
  else if(pm) s = { type: "pion", uid: +pm.dataset.uid };
  else if(so){ const cs = so.closest(".case"); s = { type: "soutien", cote: cs.dataset.cote, ligne: +cs.dataset.ligne, rang: +cs.dataset.rang }; }
  if(!s || JSON.stringify(s) === JSON.stringify(survol)) return;
  survol = s;
  afficherSurvol();
});

/* ---------- chrono : 15 secondes par tour ---------- */
const DUREE_TOUR = 15;
let finChrono = 0, tourChrono = null, minuteur = null;
function chrono(monTour){
  if(P?.xelor === "moi"){ clearInterval(minuteur); minuteur = null; const c = $("chrono"); if(c) c.textContent = "⌬ Xelor"; return; }
  if(lectureRegles){ clearInterval(minuteur); minuteur = null; const c = $("chrono"); if(c) c.textContent = "⏳ 15 s"; return; }
  if(!monTour){ clearInterval(minuteur); minuteur = null; tourChrono = null; $("chrono")?.remove(); return; }
  if(tourChrono !== P.tour){ tourChrono = P.tour; finChrono = Date.now() + DUREE_TOUR * 1000; }
  if(!$("chrono")){ const c = document.createElement("div"); c.id = "chrono"; c.className = "chrono"; document.querySelector(".cote-droit").prepend(c); }
  let vu = Date.now();
  const maj = () => {
    /* le chrono s'arrête pendant une cinématique plein écran */
    const t = Date.now();
    if(document.body.classList.contains("fusion-active")) finChrono += t - vu;
    vu = t;
    const reste = Math.max(0, Math.ceil((finChrono - Date.now()) / 1000));
    const c = $("chrono");
    if(c){ c.textContent = `⏳ ${reste} s`; c.classList.toggle("urgent", reste <= 5); c.style.setProperty("--p", reste / DUREE_TOUR); }
    if(reste === 0 && !occupe && P.actif === "moi" && !P.fini){ clearInterval(minuteur); minuteur = null; annulerMode(); toast("Temps écoulé : fin du tour."); envoyer({ type: "finTour" }); }
  };
  clearInterval(minuteur); minuteur = setInterval(maj, 250); maj();
}

/* ---------- ciblage ---------- */
function annulerMode(){
  mode = null;
  document.querySelectorAll(".cible, .selection, .libre-pose").forEach(x => x.classList.remove("cible", "selection", "libre-pose"));
  $("aide").classList.add("cache");
  $("fleche").classList.add("cache");
}

function entrerMode(m, source, texte){
  annulerMode();
  mode = { ...m, source };
  source?.classList.add("selection");
  if(m.type === "pose"){
    for(const p of m.poses) caseDe("moi", p.ligne, p.rang)?.classList.add("libre-pose");
  }else for(const c of m.cibles) document.querySelector(`.pion[data-uid="${c}"]`)?.classList.add("cible");
  $("aide").textContent = texte + " · Échap pour annuler";
  $("aide").classList.remove("cache");
  if(source) $("fleche").classList.remove("cache");
}

function centre(el){ const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

addEventListener("pointermove", (e) => {
  if(!mode?.source) return;
  const [x1, y1] = centre(mode.source);
  const x2 = e.clientX, y2 = e.clientY;
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 60;
  $("fleche").querySelector("path").setAttribute("d", `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`);
});
addEventListener("keydown", (e) => { if(e.key === "Escape") annulerMode(); });
$("plateau").addEventListener("contextmenu", (e) => {
  const carte = e.target.closest(".carte-main, .pion, [data-carte]");
  e.preventDefault();
  if(mode){ annulerMode(); return; }
  if(carte?.classList.contains("carte-main")){ const c = P.moi.main[carte.dataset.index]; agrandir(parId[c.id] || c, R); }
  else if(carte?.classList.contains("pion")){ const c = trouverPion(+carte.dataset.uid); if(c && parId[c.id]) agrandir(parId[c.id], R); }
  else if(carte?.dataset.carte && parId[carte.dataset.carte]) agrandir(parId[carte.dataset.carte], R);
});

function trouverPion(uid){ return [...P.moi.terrain, ...P.adversaire.terrain].find(x => x.uid === uid); }

$("plateau").addEventListener("click", async (e) => {
  if(occupe || !P || P.fini) return;
  if(e.target.closest("#fin-tour, #abandon")) return;

  if(mode){
    const m = mode;
    if(m.type === "pose"){
      const cs = e.target.closest(".case.libre-pose");
      annulerMode();
      if(cs) return envoyer({ type: "jouer", index: m.index, ligne: +cs.dataset.ligne, rang: +cs.dataset.rang });
      return;
    }
    const p = e.target.closest(".pion.cible");
    annulerMode();
    if(!p) return;
    const cible = +p.dataset.uid;
    if(m.type === "sacrifice") return envoyer({ type: "sacrifier", uid: m.uid, cible });
    return;
  }
  if(P.actif !== "moi") return;

  const sac = e.target.closest(".pion-sacrifice");
  if(sac){
    const el = sac.closest(".pion"), c = trouverPion(+el.dataset.uid);
    return entrerMode({ type: "sacrifice", uid: c.uid, cibles: c.sacrifice }, el, "Choisis la carte Spade à renforcer");
  }
  const cm = e.target.closest(".carte-main");
  if(cm && P.xelor === "moi"){ toast("Xelor Mordriss joue à ta place."); return; }
  if(cm){
    const i = +cm.dataset.index, c = P.moi.main[i];
    if(!c.jouable){
      ui.erreur?.();
      cm.classList.remove("refus"); void cm.offsetWidth; cm.classList.add("refus");
      const raison = c.coutActuel > P.moi.mana ? `Pas assez de mana (${c.coutActuel} nécessaire${c.coutActuel > 1 ? "s" : ""}).`
        : !P.moi.colonnes?.some(fc => autorise(fc, c)) ? `Aucune de tes colonnes n'accepte cette carte (${c.faction === "neutre" ? "il faut une colonne neutre" : "il faut une colonne neutre ou " + (BANNIERES[c.faction]?.nom || c.faction)}).`
        : (c.type || "personnage") === "personnage" ? "Les colonnes qui acceptent cette carte sont pleines."
        : "Plus de case libre derrière tes lignes.";
      toast(raison, true);
      return;
    }
    const perso = (c.type || "personnage") === "personnage";
    if(c.poses.length === 1) return envoyer({ type: "jouer", index: i, ligne: c.poses[0].ligne, rang: c.poses[0].rang });
    return entrerMode({ type: "pose", index: i, poses: c.poses }, cm, perso ? `${c.nom} : choisis sa colonne` : `${c.nom} : choisis une case derrière tes lignes`);
  }
  const pm = e.target.closest(".pion");
  if(pm){
    const c = trouverPion(+pm.dataset.uid);
    if(pm.dataset.cote === "moi") toast(c.rang > 0 ? `${c.nom} attend en renfort : il avancera quand le front tombera.` : c.attaques > 0 ? `${c.nom} frappera à la fin de ton tour.` : `${c.nom} vient d'arriver : il frappera au tour suivant.`);
  }
});

$("fin-tour").onclick = (e) => { e.stopPropagation(); if(!occupe && P.actif === "moi") envoyer({ type: "finTour" }); };
$("abandon").onclick = (e) => { e.stopPropagation(); if(!occupe && !P.fini && confirm("Abandonner ce duel ? Il comptera comme une défaite, sans récompense.")) envoyer({ type: "abandon" }); };

/* ---------- envoi et animation ---------- */
async function envoyer(a){
  if(jeu === "spectateur") return;
  occupe = true;
  $("fin-tour").disabled = true;
  try{
    if(a.type === "jouer") ui.clic?.();
    const r = await api(jeu === "jcj" ? "/api/jcj/action" : "/api/duel/action", { methode: "POST", corps: a });
    if(r.tempsEcoule){ annulerMode(); toast("Temps écoulé : ton tour se termine.", true); }
    if(a.type === "finTour") $("plateau").classList.add("tour-adv");
    let tourAdvAnnonce = false;
    for(const etape of r.etapes){
      if(!tourAdvAnnonce && etape.actif === "adversaire" && a.type === "finTour"){ tourAdvAnnonce = true; }
      await transition(etape);
      await pause(260);
    }
    await transition(r.partie);
    if(a.type === "finTour" && !r.partie.fini && r.partie.actif === "moi") banniere("À toi de jouer !", "moi");
    occupe = false;
    dessiner();
    if(r.partie.fini && !(jeu === "jcj" && finAffichee)){ if(jeu === "jcj"){ finAffichee = true; arreterSondage(); } finDuel(r.partie, r.recompense); }
  }catch(err){
    occupe = false;
    toast(err.message, true);
    try{
      if(jeu === "jcj"){ const d = await api("/api/jcj/etat"); if(d.partie){ P = d.partie; dessiner(); } }
      else{ const d = await api("/api/duel"); if(d.partie){ P = d.partie; dessiner(); } }
    }catch{}
  }
}

function flotter(el, texte, classe){
  if(!el) return;
  const [x, y] = centre(el);
  const f = document.createElement("div");
  f.className = `flottant ${classe}`;
  f.textContent = texte;
  f.style.left = `${x}px`; f.style.top = `${y}px`;
  document.body.append(f);
  setTimeout(() => f.remove(), 1200);
}

/* ================= Attaque fusion =================
   1. les deux cartes entrent par les côtés ; 2. elles se parlent (bulles) ; 3. elles chargent ;
   4. impact : flash, ondes, décor propre à chaque fusion, nom de l'attaque et dégâts. Un clic accélère. */
const FX_FUSION = {
  lame:    { c2: "#ffd0a0", glyphes: ["⟋", "⟍", "✦"], sens: "vole",   impact: "entailles" },
  feu:     { c2: "#ff7a1a", glyphes: ["✹", "✺", "❋"], sens: "monte",  impact: "flammes" },
  ombre:   { c2: "#120008", glyphes: ["●", "◉", "✶"], sens: "tourne", impact: "vide" },
  tombe:   { c2: "#4b3a63", glyphes: ["✝", "☩", "⚰"], sens: "tombe",  impact: "vide" },
  lumiere: { c2: "#ffd47a", glyphes: ["✦", "✧", "☀"], sens: "tombe",  impact: "rayons" },
  foudre:  { c2: "#ffffff", glyphes: ["⚡", "ϟ", "✦"], sens: "tombe",  impact: "eclairs" },
  mana:    { c2: "#9dffc8", glyphes: ["✧", "✦", "♣"], sens: "monte",  impact: "rayons" },
  or:      { c2: "#fff1b0", glyphes: ["◆", "✦", "❖"], sens: "tombe",  impact: "rayons" },
  sang:    { c2: "#5a0010", glyphes: ["♦", "✶", "⟋"], sens: "tombe",  impact: "entailles" },
  rituel:  { c2: "#2a0f4a", glyphes: ["♠", "⛧", "✶"], sens: "monte",  impact: "vide" },
  chaine:  { c2: "#7a5a12", glyphes: ["⛓", "⚖", "✦"], sens: "tourne", impact: "eclats" },
  fleau:   { c2: "#3d4a1e", glyphes: ["☠", "♛", "✶"], sens: "monte",  impact: "vide" },
  acier:   { c2: "#cfd6e0", glyphes: ["⚔", "⟋", "⟍"], sens: "vole",   impact: "entailles" },
  miroir:  { c2: "#d8e6ff", glyphes: ["◇", "◈", "✧"], sens: "tourne", impact: "eclats" },
  lave:    { c2: "#ff3b00", glyphes: ["▲", "✹", "◆"], sens: "monte",  impact: "flammes" }
};
/* Les démons se détestent entre eux ; seul Mal'Zahareth les tient tous. */
const FUSIONS_RIVALES = new Set(["superieurs", "intermediaires", "intendance"]);
const FUSIONS_MAITRE = new Set(["gouffres"]);
async function animerFusion(l){
  const reduit = document.documentElement.classList.contains("reduit");
  const fx = FX_FUSION[l.effet] || FX_FUSION.lumiere;
  const lc = l.couleur || "#ffd47a";
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 120) : reduit ? ms * .5 : ms);
  const carteHtml = (id, nom, cls) => { const c = parId[id] || {};
    return `<div class="fz-carte ${cls}${/zahareth/.test(id || "") ? " demon-maitre" : ""}"><div class="fz-art">${c.image ? `<img src="${echapper(c.image)}" alt=""${styleCadrage(c.cadrage)}>` : `<span>${fac(c.faction).embleme}</span>`}</div><b>${echapper(nom || c.nom || "")}</b></div>`; };
  const [r1, r2] = l.repliques || [];
  /* la carte combinée de la fusion (illustration à deux), préchargée pendant le dialogue */
  let combo = false;
  const imgCombo = l.fusion ? Object.assign(new Image(), { src: `/assets/img/fusions/${l.fusion}.webp` }) : null;
  if(imgCombo) imgCombo.onload = () => { combo = true; };
  const v = document.createElement("div");
  const rivaux = FUSIONS_RIVALES.has(l.fusion), maitre = FUSIONS_MAITRE.has(l.fusion);
  v.className = `fz-ecran fx-${l.effet || "lumiere"} ent-${fx.sens} ${l.cote === "j" ? "f-moi" : "f-adv"}${rivaux ? " rivaux" : ""}${maitre ? " maitre" : ""}`;
  v.style.setProperty("--lc", lc); v.style.setProperty("--lc2", fx.c2);
  v.innerHTML = `<div class="fz-fond"></div><div class="fz-rayons"></div><div class="fz-particules"></div>
    <div class="fz-annonce">${rivaux ? "Alliance forcée" : maitre ? "Sur l'ordre de Mal'Zahareth" : l.cote === "j" ? "Attaque fusion" : "Attaque fusion adverse"}</div>
    ${carteHtml(l.ids?.[0], r1?.nom, "g")}${carteHtml(l.ids?.[1], r2?.nom, "d")}
    ${l.troisieme ? carteHtml(l.troisieme.id, l.troisieme.nom, "h") : ""}
    <div class="fz-bulle g"></div><div class="fz-bulle d"></div>${l.troisieme ? '<div class="fz-bulle h"></div>' : ""}
    ${imgCombo ? `<div class="fz-combo"><img src="${imgCombo.src}" alt=""><i class="fz-reflet"></i></div>` : ""}
    <div class="fz-impact ${fx.impact}"></div><div class="fz-onde"></div><div class="fz-onde o2"></div><div class="fz-onde o3"></div><div class="fz-flash"></div>
    <div class="fz-titre"><b style="--n:${[...(l.nom || "")].length}">${[...(l.nom || "")].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : echapper(ch)}</span>`).join("")}</b>${l.n ? `<em>${l.n} ⚔</em>` : ""}</div>
    <div class="fz-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  document.body.classList.add("fusion-active");
  /* particules du décor */
  const part = v.querySelector(".fz-particules");
  for(let i = 0; i < (reduit ? 12 : 34); i++){
    const p = document.createElement("i");
    p.textContent = fx.glyphes[i % fx.glyphes.length];
    p.className = "fz-p " + fx.sens;
    p.style.cssText = `--x:${Math.random() * 100}%;--y:${Math.random() * 100}%;--d:${3 + Math.random() * 4}s;--r:${Math.random() * 360}deg;--t:${.7 + Math.random() * 1.6}rem;animation-delay:-${Math.random() * 6}s`;
    part.append(p);
  }
  ui.fusionEntree?.();
  /* 1. entrée des cartes */
  requestAnimationFrame(() => v.classList.add("entree"));
  await attendre(800);
  /* 2. dialogue : chacun parle à l'autre, lettre par lettre */
  const parler = async (cls, r) => {
    if(!r?.t) return;
    const bulle = v.querySelector(".fz-bulle." + cls);
    v.querySelector(".fz-carte." + cls)?.classList.add("parle");
    bulle.classList.add("visible");
    for(let i = 1; i <= r.t.length; i++){ bulle.textContent = r.t.slice(0, i); if(!vite && !reduit) await pause(26); }
    bulle.textContent = r.t;
    await attendre(900);
    v.querySelector(".fz-carte." + cls)?.classList.remove("parle");
  };
  await parler("g", r1);
  await parler("d", r2);
  if(l.troisieme) await parler("h", l.troisieme);
  /* 3. charge */
  v.classList.add("charge");
  ui.fusionCharge?.(l.effet);
  await attendre(650);
  /* 4. impact : les cartes se fondent en une seule carte combinée */
  if(combo || imgCombo?.complete && imgCombo.naturalWidth) v.classList.add("avec-combo");
  v.classList.add("impact");
  const [x, y] = [innerWidth / 2, innerHeight * .46];
  explosion(x, y, { couleurs: [lc, fx.c2, "#ffffff", lc], nombre: reduit ? 60 : 170, force: 16, taille: 3.5 });
  setTimeout(() => explosion(x, y, { couleurs: [fx.c2, lc, "#ffffff"], nombre: reduit ? 30 : 90, force: 10 }), 220);
  secousse?.(1.6);
  ui.fusionImpact?.(l.effet);
  await attendre(v.classList.contains("avec-combo") ? 2700 : 1900);
  v.classList.add("sort");
  await pause(450);
  v.remove();
  document.body.classList.remove("fusion-active");
  for(const u of [l.uid, l.partenaire]) document.querySelector(`.pion[data-uid="${u}"]`)?.classList.add("lien-flash");
}

/* ---------- Carte Secret posée : le sceau se brise et la carte envahit l'écran ---------- */
const THEMES_SECRET = {
  pandemonium:            { c: "#ff3b00", c2: "#d4af37", glyphes: ["✹", "☠", "▲", "✶"], sens: "monte", annonce: "Les sept démons s'éveillent" },
  "voxaris-forme-finale": { c: "#ff2d55", c2: "#7fd0ff", glyphes: ["ϟ", "✦", "●"], sens: "tombe", annonce: "La forme finale" },
  "charles-roi-dechu":    { c: "#a855f7", c2: "#d4af37", glyphes: ["✧", "·", "❖"], sens: "tombe", annonce: "La chute d'un roi" },
  "xonnoth-en-crise":     { c: "#ff2200", c2: "#ffb000", glyphes: ["✹", "♦", "✶"], sens: "monte", annonce: "Il n'y a plus de ville",
    rires: ["Ha…", "HAHA", "ha… ha…", "HAHAHA", "Encore.", "ENCORE", "haha…", "Pourquoi ?"] }
};
/* Entrée en scène d'une carte Secret : cinématique en 5 actes.
   1. les bandes noires tombent, la carte enchaînée sous un sceau bat comme un cœur
   2. les chaînes rougissent, le sceau se fissure, la lumière fuit
   3. tout vole en éclats
   4. révélation propre à chaque carte (7 tranches, déchirure d'éclair, couronne brisée, glitch)
   5. le nom tombe, la citation s'écrit, le tampon « une seule par partie » frappe */
async function animerSecret(l){
  const reduit = document.documentElement.classList.contains("reduit");
  const th = THEMES_SECRET[l.id] || { c: "#ff4a1c", c2: "#d4af37", glyphes: ["✦"], sens: "monte", annonce: "Carte Secret" };
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 90) : reduit ? ms * .5 : ms);
  const id = echapper(l.id), base = parId[l.id];
  const img = (cls = "") => `<img${cls ? ` class="${cls}"` : ""} src="/assets/img/secret/${id}.webp" alt="" draggable="false" onerror="this.onerror=null;this.src='/assets/img/cartes/${id}.webp'">`;
  let art = img();
  if(l.id === "pandemonium") art = Array.from({ length: 7 }, (_, i) => `<div class="secx-tranche" style="--i:${i};--s:${i % 2 ? -1 : 1};--k:${Math.abs(i - 3)}">${img()}</div>`).join("");
  if(l.id === "xonnoth-en-crise") art = img("secx-fond") + Array.from({ length: 8 }, (_, i) => `<div class="secx-bande" style="--i:${i};--h:${Math.round(Math.random() * 80)}">${img()}</div>`).join("");
  if(l.id === "voxaris-forme-finale") art = `<div class="secx-dechire">${img()}</div><svg class="secx-foudre" viewBox="0 0 100 1000" preserveAspectRatio="none"><polyline points="50,0 42,120 58,210 38,340 61,450 44,560 57,680 40,800 55,900 48,1000"/></svg>`;
  if(l.id === "charles-roi-dechu") art = img() + `<svg class="secx-couronne" viewBox="0 0 200 150"><defs><linearGradient id="secx-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#e8c55a"/><stop offset=".7" stop-color="#a87a1c"/><stop offset="1" stop-color="#5a3e0c"/></linearGradient></defs><path d="M18 128 L8 38 L58 82 L100 14 L142 82 L192 38 L182 128 Z" fill="url(#secx-or)" stroke="#3a2806" stroke-width="4" stroke-linejoin="round"/><rect x="16" y="118" width="168" height="22" rx="5" fill="url(#secx-or)" stroke="#3a2806" stroke-width="4"/><circle cx="8" cy="36" r="9" fill="#e8c55a" stroke="#3a2806" stroke-width="3"/><circle cx="100" cy="12" r="10" fill="#e8c55a" stroke="#3a2806" stroke-width="3"/><circle cx="192" cy="36" r="9" fill="#e8c55a" stroke="#3a2806" stroke-width="3"/><circle cx="100" cy="129" r="7" fill="#a855f7"/><circle cx="58" cy="129" r="5" fill="#c0283c"/><circle cx="142" cy="129" r="5" fill="#c0283c"/><path d="M100 50 l10 22 -10 14 -10 -14 z" fill="#a855f7" stroke="#3a2806" stroke-width="2"/></svg>`;
  const v = document.createElement("div");
  v.className = `secx-ecran secx-${id} ${l.cote === "j" ? "f-moi" : "f-adv"}`;
  v.style.setProperty("--sc", th.c); v.style.setProperty("--sc2", th.c2);
  v.innerHTML = `<div class="secx-pouls"></div>
    <div class="secx-rayons"></div>
    <div class="secx-sceau"><i></i><i></i><i></i><b>SECRET</b></div>
    <div class="secx-scene">
      <div class="secx-carte">${base?.image ? `<img src="${echapper(base.image)}" alt="" draggable="false">` : ""}<span>?</span></div>
      <div class="secx-chaines"><i></i><i></i><i></i><i></i></div>
    </div>
    <div class="secx-art">${art}</div>
    <div class="secx-voile"></div><div class="secx-particules"></div>
    <div class="secx-eclats">${Array.from({ length: 22 }, (_, i) => `<span style="--a:${i * 360 / 22 + Math.random() * 10}deg;--d:${.55 + Math.random() * .6};--s:${.6 + Math.random() * .9}"></span>`).join("")}</div>
    <div class="secx-flash"></div>
    <div class="secx-bandes"><i></i><i></i></div>
    <div class="secx-annonce"><span>${l.cote === "j" ? "Carte Secret" : "Carte Secret adverse"}</span>${echapper(th.annonce)}</div>
    <div class="secx-texte">
      <small>${echapper(l.titre || "")}</small>
      <b>${[...(l.nom || "")].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : echapper(ch)}</span>`).join("")}</b>
      ${l.capacite ? `<em>✦ ${echapper(l.capacite)}</em>` : ""}
      <p class="secx-citation"></p>
    </div>
    <div class="secx-tampon">Une seule par partie<small>elle ne reviendra jamais</small></div>
    <div class="secx-rires"></div>
    <div class="secx-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  document.body.classList.add("fusion-active");
  const part = v.querySelector(".secx-particules");
  for(let i = 0; i < (reduit ? 10 : 36); i++){
    const p = document.createElement("i");
    p.textContent = th.glyphes[i % th.glyphes.length];
    p.className = "fz-p " + th.sens;
    p.style.cssText = `--x:${Math.random() * 100}%;--y:${Math.random() * 100}%;--d:${3 + Math.random() * 4}s;--r:${Math.random() * 360}deg;--t:${.6 + Math.random() * 1.6}rem;animation-delay:-${Math.random() * 6}s;color:${i % 2 ? th.c : th.c2}`;
    part.append(p);
  }
  ui.secret?.(l.id);
  const cx = innerWidth / 2, cy = innerHeight * .46;
  /* acte 1 : bandes noires, sceau et carte enchaînée ; trois battements */
  requestAnimationFrame(() => v.classList.add("ph1"));
  await attendre(600);
  for(let k = 0; k < 3; k++){
    v.classList.remove("bat"); void v.offsetWidth; v.classList.add("bat");
    secousse?.(.25 + k * .2);
    await attendre(k < 2 ? 520 : 400);
  }
  /* acte 2 : les chaînes rougissent, le sceau se fissure */
  v.classList.add("ph2");
  if(!reduit){ fissures(cx, cy, th.c); setTimeout(() => !vite && fissures(cx, cy, th.c2), 420); }
  secousse?.(.8);
  await attendre(950);
  /* acte 3 : tout vole en éclats */
  v.classList.add("ph3");
  explosion(cx, cy, { couleurs: [th.c, th.c2, "#ffffff", "#1a0000"], nombre: reduit ? 70 : 260, force: 22, taille: 4 });
  setTimeout(() => explosion(cx, cy, { couleurs: [th.c2, th.c, "#fff"], nombre: reduit ? 30 : 120, force: 12 }), 220);
  secousse?.(l.id === "pandemonium" ? 2.8 : 2.2);
  await attendre(330);
  /* acte 4 : la révélation propre à la carte */
  v.classList.add("ph4");
  if(l.id === "charles-roi-dechu") setTimeout(() => { if(vite) return; secousse?.(1.4); explosion(cx, innerHeight * .42, { couleurs: ["#d4af37", "#fff2b0", "#a855f7"], nombre: reduit ? 30 : 110, force: 11 }); }, reduit ? 900 : 1820);
  if(l.id === "voxaris-forme-finale") [500, 1300, 2100].forEach((t, i) => setTimeout(() => { if(!vite){ secousse?.(.9 - i * .2); v.classList.remove("eclair"); void v.offsetWidth; v.classList.add("eclair"); } }, t));
  if(th.rires && !reduit){
    const zone = v.querySelector(".secx-rires");
    th.rires.forEach((r, i) => setTimeout(() => {
      const s = document.createElement("span"); s.textContent = r;
      s.style.cssText = `--x:${6 + Math.random() * 78}%;--y:${8 + Math.random() * 62}%;--t:${1 + i * .38}rem;--r:${(Math.random() - .5) * 34}deg`;
      zone.append(s); secousse?.(.35 + i * .12);
    }, 700 + i * 300));
  }
  await attendre(1300);
  const cit = v.querySelector(".secx-citation");
  const t = l.citation ? `« ${l.citation} »` : "";
  for(let i = 1; i <= t.length; i++){ cit.textContent = t.slice(0, i); if(!vite && !reduit) await pause(30); }
  cit.textContent = t;
  /* acte 5 : le tampon frappe */
  await attendre(350);
  v.classList.add("ph5");
  secousse?.(.7);
  await attendre(2300);
  /* fin : l'écran se coupe comme une vieille télé */
  v.classList.add("sort");
  await pause(reduit ? 250 : 650);
  v.remove();
  document.body.classList.remove("fusion-active");
  document.querySelector(`.pion[data-uid="${l.uid}"]`)?.classList.add("lien-flash");
}

/* Aperçu d'une attaque fusion depuis le salon (aucun effet sur une partie) */
function apercuFusion(L){
  /* la version du personnage qui a une illustration */
  const [a, b, c] = L.fusion.repliques.map(r => ({ ...r, id: r.ids.find(id => parId[id]?.image) || r.ids[0] }));
  return animerFusion({ cote: "j", fusion: L.id, nom: L.fusion.nom, couleur: L.couleur, effet: L.fusion.effet, ids: [a.id, b.id],
    repliques: [a, b], troisieme: c || null, apercu: true });
}

/* ================= les jeux de Xelor : mise en scène plein écran =================
   Un terminal corrompu s'ouvre par-dessus la table ; chaque jeu a sa propre animation. */
const imgCarte = (id) => parId[id]?.image ? `<img src="${echapper(parId[id].image)}" alt="" draggable="false">` : `<span class="xj-vide">⌬</span>`;
const TITRES_JEU = {
  scan: ["scan --main --cible", "Analyse de ta main"], piece: ["coinflip --truque=peut-etre", "Pile ou face"],
  miroir: ["clone --corrompu", "Le miroir"], cadeau: ["gift.exe", "Un cadeau"], trahison: ["return --to=xelor", "Retour à l'envoyeur"],
  explosion: ["gift.exe : délai expiré", "Boum"], roulette: ["roulette --chambres=6 --balles=1", "Roulette"], ctrlz: ["undo --cible=cimetiere", "Ctrl + Z"]
};
async function animerJeuXelor(l){
  const reduit = document.documentElement.classList.contains("reduit");
  const moiVictime = l.cote !== "j";
  const victime = moiVictime ? "toi" : echapper(P?.adversaire?.nom || "ta victime");
  const [cmd, titre] = TITRES_JEU[l.jeu] || ["xelor.exe", "Xelor"];
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 80) : reduit ? ms * .5 : ms);
  const v = document.createElement("div");
  v.className = `xj-ecran xj-jeu-${l.jeu}${moiVictime ? " xj-victime" : ""}`;
  v.innerHTML = `<div class="xj-pluie"></div><div class="xj-crt"></div>
    <div class="xj-terminal"><div class="xj-barre"><i></i><i></i><i></i><span>XELOR_MORDRISS.exe</span></div><p class="xj-cmd">&gt; <span></span><b class="xj-curseur">█</b></p></div>
    <h2 class="xj-titre" data-t="${echapper(titre)}">${echapper(titre)}</h2>
    <div class="xj-scene"></div>
    <p class="xj-issue"></p>
    <div class="xj-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  pluieDeCode(v.querySelector(".xj-pluie"), reduit ? 12 : 34);
  requestAnimationFrame(() => v.classList.add("ouvert"));
  ui.xelorJeu?.("ouvre");
  const span = v.querySelector(".xj-cmd span");
  for(let i = 1; i <= cmd.length; i++){ span.textContent = cmd.slice(0, i); if(!vite && !reduit) await pause(18); }
  await attendre(250);
  v.classList.add("titre");
  glitchTable(500);
  await attendre(500);
  const scene = v.querySelector(".xj-scene"), issue = v.querySelector(".xj-issue");
  const dire = async (html, cls = "") => { issue.className = "xj-issue " + cls; issue.innerHTML = html; issue.classList.remove("voit"); void issue.offsetWidth; issue.classList.add("voit"); };

  if(l.jeu === "scan"){
    const cartes = l.cartes || [];
    scene.innerHTML = `<div class="xj-main">${cartes.map((c, i) => `<div class="xj-carte" style="--i:${i}">${imgCarte(c.id)}<b>${echapper(c.nom)}</b><small>analyse…</small></div>`).join("") || `<p class="xj-rien">main vide</p>`}</div><div class="xj-faisceau"></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("scan");
    const el = [...scene.querySelectorAll(".xj-carte")];
    for(const [i, c] of el.entries()){
      await attendre(260);
      c.classList.add("lue");
      const menace = cartes[i].nom === l.menace;
      c.querySelector("small").textContent = menace ? "MENACE : faible" : ["inutile", "prévisible", "déjà contré", "sans intérêt"][i % 4];
      if(menace) c.classList.add("menace");
    }
    await attendre(500);
    await dire(moiVictime ? "Il connaît toute ta main." : `Tu vois toute la main de ${victime}.`);
  }

  if(l.jeu === "piece"){
    const pile = l.issue === "pile";
    scene.innerHTML = `<div class="xj-piece-zone"><div class="xj-piece ${pile ? "pile" : "face"}"><i class="xj-f-pile">⌬<small>PILE</small></i><i class="xj-f-face">☠<small>FACE</small></i></div><div class="xj-ombre"></div></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("lance");
    await attendre(2300);
    ui.xelorJeu?.(pile ? "perdu" : "gagne");
    secousse?.(pile ? 1.2 : .5);
    const r = scene.querySelector(".xj-piece").getBoundingClientRect();
    explosion(r.left + r.width / 2, r.top + r.height / 2, { couleurs: pile ? ["#39ff6a", "#ff2bd6", "#fff"] : ["#ffd47a", "#fff"], nombre: reduit ? 30 : 110, force: 10 });
    v.classList.add(pile ? "issue-mal" : "issue-bien");
    if(pile && l.carte){ scene.insertAdjacentHTML("beforeend", `<div class="xj-vol">${imgCarte(l.carteId)}<b>${echapper(l.carte)}</b></div>`); }
    await dire(pile ? (l.carte ? `PILE. ${echapper(l.carte)} passe dans le camp de Xelor.` : "PILE.") : `FACE. ${moiVictime ? "Tu pioches" : victime + " pioche"} deux cartes.`, pile ? "mal" : "bien");
  }

  if(l.jeu === "miroir"){
    scene.innerHTML = `<div class="xj-miroir"><div class="xj-orig">${imgCarte(l.carteId)}</div><div class="xj-clone">${imgCarte(l.carteId)}</div><div class="xj-fente"></div></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("miroir");
    await attendre(1700);
    secousse?.(.7);
    await dire(`${echapper(l.carte)}.exe copié. La copie corrompue rejoint Xelor.`, "mal");
  }

  if(l.jeu === "cadeau"){
    scene.innerHTML = `<div class="xj-boite"><div class="xj-couvercle"></div><div class="xj-paquet"></div><div class="xj-don">${imgCarte(l.carteId)}<b>${echapper(l.carte)}</b></div></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("cadeau");
    await attendre(1500);
    v.classList.add("ouvre");
    const r = scene.querySelector(".xj-boite").getBoundingClientRect();
    explosion(r.left + r.width / 2, r.top + r.height * .3, { couleurs: ["#ff2bd6", "#39ff6a", "#ffd47a", "#fff"], nombre: reduit ? 30 : 120, force: 9 });
    await attendre(900);
    await dire(moiVictime ? "<b>Pose-la</b> : elle te trahira au prochain tour de Xelor.<br><b>Garde-la</b> : elle t'explosera dans la main (4 dégâts)." : `${victime} doit choisir : la poser (elle le trahira) ou la garder (elle explosera).`, "choix");
  }

  if(l.jeu === "trahison" || l.jeu === "explosion"){
    const boum = l.jeu === "explosion";
    scene.innerHTML = `<div class="xj-traitre ${boum ? "boum" : ""}">${imgCarte(l.carteId)}<b>${echapper(l.carte)}</b></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.(boum ? "bang" : "perdu");
    await attendre(boum ? 700 : 1100);
    if(boum){
      v.classList.add("flash-rouge"); secousse?.(2);
      const r = scene.firstElementChild.getBoundingClientRect();
      explosion(r.left + r.width / 2, r.top + r.height / 2, { couleurs: ["#ff2b2b", "#ffb000", "#fff"], nombre: reduit ? 40 : 180, force: 14 });
    }else secousse?.(1);
    await dire(boum ? `Le cadeau explose : ${moiVictime ? "tu perds" : victime + " perd"} 4 PV.` : `${echapper(l.carte)} ${l.issue === "camp" ? "change de camp" : "est effacée"}. ${moiVictime ? "Il t'avait prévenu." : ""}`, "mal");
  }

  if(l.jeu === "roulette"){
    const n = l.coups || 1;
    scene.innerHTML = `<div class="xj-roulette">
      <div class="xj-barillet">${Array.from({ length: 6 }, (_, i) => `<i style="--a:${i * 60}deg"></i>`).join("")}<b></b></div>
      <div class="xj-cibles"><span class="xj-c-vic">${moiVictime ? "TOI" : victime.toUpperCase()}</span><span class="xj-c-xel">XELOR</span></div>
      <div class="xj-coups"></div></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("barillet");
    await attendre(1300);
    const bar = scene.querySelector(".xj-barillet"), coups = scene.querySelector(".xj-coups");
    for(let k = 1; k <= n; k++){
      const surVictime = k % 2 === 1;
      scene.querySelector(".xj-c-vic").classList.toggle("vise", surVictime);
      scene.querySelector(".xj-c-xel").classList.toggle("vise", !surVictime);
      bar.style.setProperty("--tour", `${-k * 60}deg`);
      await attendre(k === n ? 1100 : 620);
      if(k < n){
        coups.insertAdjacentHTML("beforeend", `<span>CLIC</span>`);
        ui.xelorJeu?.("clic");
        await attendre(380);
      }
    }
    const touche = l.cible === "victime";
    coups.insertAdjacentHTML("beforeend", `<span class="bang">BANG</span>`);
    ui.xelorJeu?.("bang");
    v.classList.add("flash-rouge"); secousse?.(2.4);
    explosion(innerWidth / 2, innerHeight * .45, { couleurs: ["#ff2b2b", "#ffd47a", "#fff"], nombre: reduit ? 40 : 200, force: 16 });
    await dire(touche ? `La balle était pour ${victime}. <b>6 dégâts.</b>` : "La balle était pour <b>Xelor</b>. 6 dégâts sur lui.", touche ? "mal" : "bien");
  }

  if(l.jeu === "ctrlz"){
    scene.innerHTML = `<div class="xj-ctrlz"><div class="xj-tombe">${imgCarte(l.carteId)}<b>${echapper(l.carte)}</b></div><div class="xj-rembobine">◀◀ REMBOBINAGE</div></div>`;
    v.classList.add("joue");
    ui.xelorJeu?.("miroir");
    await attendre(1900);
    secousse?.(.8);
    await dire(`${echapper(l.carte)} revient d'entre les morts… dans le camp de Xelor.`, "mal");
  }

  await attendre(2000);
  v.classList.add("ferme");
  await pause(450);
  v.remove();
}
/* pluie de code verte, en colonnes de caractères */
function pluieDeCode(zone, n){
  const car = "01アカサタナ⌬#$%&<>/{}";
  for(let i = 0; i < n; i++){
    const c = document.createElement("i");
    c.textContent = Array.from({ length: 12 + Math.floor(Math.random() * 14) }, () => car[Math.floor(Math.random() * car.length)]).join("\n");
    c.style.cssText = `--x:${Math.random() * 100}%;--d:${2.5 + Math.random() * 4}s;--r:-${Math.random() * 6}s;--t:${.7 + Math.random() * .6}rem;opacity:${.25 + Math.random() * .5}`;
    zone.append(c);
  }
}

/* ================= Hanma Hord, la carte Dev ================= */
const HANMA_POSE = "/assets/img/hanma/pose.webp", HANMA_PARLE = "/assets/img/hanma/parle.webp";
const reduitFx = () => document.documentElement.classList.contains("reduit");
/* lettres animées une à une, sans jamais couper un mot en deux */
function lettres(t){ let i = 0; return t.split(" ").map(mot => `<span class="mot">${[...mot].map(ch => `<span style="--i:${i++}">${echapper(ch)}</span>`).join("")}</span>`).join(" "); }
async function taper(el, t, vitesse = 26, stop = () => false){
  for(let i = 1; i <= t.length; i++){ el.textContent = t.slice(0, i); if(stop()){ el.textContent = t; return; } await pause(vitesse); }
}
/* pétales de lys araignée bleu, qui tombent en tournoyant */
function petales(zone, n){
  for(let i = 0; i < n; i++){
    const p = document.createElement("i");
    p.style.cssText = `--x:${Math.random() * 100}%;--d:${4 + Math.random() * 5}s;--r:-${Math.random() * 8}s;--s:${.5 + Math.random() * 1.1};--h:${Math.random() < .25 ? 350 : 215 + Math.random() * 25}`;
    zone.append(p);
  }
}

/* L'entrée en jeu : le biwa, les portes du Château de l'Infini, la lune de sang, puis lui. */
async function animerHanma(l, replique = ""){
  const reduit = reduitFx();
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 80) : reduit ? ms * .5 : ms);
  const v = document.createElement("div");
  v.className = `hx-ecran ${l.cote === "j" ? "f-moi" : "f-adv"}`;
  v.innerHTML = `<div class="hx-nuit"></div>
    <div class="hx-couloir">${Array.from({ length: 9 }, (_, i) => `<i style="--k:${i}"></i>`).join("")}</div>
    <div class="hx-lune"></div>
    <div class="hx-eclair"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="62,0 55,22 66,30 50,55 61,62 44,100"/><polyline points="30,0 36,18 26,33 38,48"/></svg></div>
    <div class="hx-flammes"></div>
    <div class="hx-perso"><img src="${HANMA_POSE}" alt="" draggable="false"></div>
    <div class="hx-lys"></div>
    <div class="hx-portes"><i class="g"></i><i class="d"></i></div>
    <div class="hx-voile"></div>
    <div class="hx-titre">
      <small>${l.cote === "j" ? "Carte Dev" : "Carte Dev adverse"} · la plus rare du jeu</small>
      <b>${lettres(l.nom || "Hanma Hord")}</b>
      <em>${echapper(l.titre || "Le Démon originel")}</em>
    </div>
    <div class="hx-sceau"><span>DEV</span></div>
    <p class="hx-replique"></p>
    <div class="hx-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  document.body.classList.add("fusion-active");
  petales(v.querySelector(".hx-lys"), reduit ? 12 : 42);
  const etape = (c) => v.classList.add(c);
  ui.hanma?.("biwa");
  await attendre(120); etape("e1");             /* portes fermées, nuit */
  await attendre(900); ui.hanma?.("biwa", 1); ui.hanma?.("portes"); etape("e2");   /* les portes s'ouvrent, le couloir défile */
  await attendre(900); ui.hanma?.("lune"); etape("e3");                             /* lune de sang, éclair */
  secousse?.(.4);
  await attendre(700); etape("e4");                                                 /* il apparaît dans les flammes bleues */
  ui.hanma?.("apparition");
  await attendre(900); etape("e5");                                                 /* titre et sceau */
  ui.hanma?.("sceau");
  secousse?.(.5);
  await attendre(700);
  if(replique){ etape("e6"); await taper(v.querySelector(".hx-replique"), replique, 24, () => vite); await attendre(1600); }
  else await attendre(1200);
  v.classList.add("part");
  await pause(vite ? 120 : 650);
  v.remove();
  document.body.classList.remove("fusion-active");
}

/* Xelor lance un de ses jeux… et Hanma l'interrompt pour le retourner contre lui */
async function animerContreHanma(l){
  const reduit = reduitFx();
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 80) : reduit ? ms * .5 : ms);
  const r = l.repliques || {};
  const [cmd, titre] = l.jeu === "vol" ? ["steal --main --cible", "Le vol"] : (TITRES_JEU[l.jeu] || ["run jeu.exe", "Un jeu"]);
  const v = document.createElement("div");
  v.className = "xh-ecran hc-ecran";
  v.innerHTML = `<div class="xh-fond"></div><div class="xh-code"></div>
    <div class="hc-jeu"><code>&gt; ${echapper(cmd)}</code><b>${echapper(titre)}</b><small>Jeu de Xelor</small></div>
    <div class="hc-fissure"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="50,0 46,18 55,30 44,52 57,66 47,84 52,100"/><polyline points="46,18 30,24 18,40"/><polyline points="55,30 72,36 86,30"/><polyline points="57,66 74,74 92,70"/></svg></div>
    <div class="hc-flammes"></div>
    <div class="xh-hanma hc-hanma"><img src="${HANMA_PARLE}" alt="" draggable="false"></div>
    <div class="xh-bulle xh-h"><b>Hanma Hord</b><p></p></div>
    <div class="xh-bulle xh-x"><b>Xelor Mordriss</b><p></p></div>
    <div class="xh-tampon hc-tampon">Jeu retourné<small>${echapper(l.effet || "")}</small></div>
    <div class="hx-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  document.body.classList.add("fusion-active");
  pluieDeCode(v.querySelector(".xh-code"), reduit ? 10 : 30);
  ui.xelorJeu?.("ouvre");
  v.classList.add("e2", "hc-1");                                     /* le jeu de Xelor démarre */
  await attendre(1300);
  v.classList.add("hc-2"); ui.hanma?.("biwa", 2); secousse?.(.7);    /* l'écran se fend */
  await attendre(450);
  v.classList.add("hc-3"); ui.hanma?.("apparition");                 /* Hanma traverse la fissure */
  await attendre(500);
  v.classList.add("e1");
  await taper(v.querySelector(".xh-h p"), r.hanma || "…", 24, () => vite);
  await attendre(700);
  v.classList.add("hc-4");
  await taper(v.querySelector(".xh-x p"), r.xelor || "…", 22, () => vite);
  await attendre(500);
  v.classList.add("e5"); ui.hanma?.("sceau");
  await attendre(1700);
  v.classList.add("part");
  await pause(vite ? 120 : 600);
  v.remove();
  document.body.classList.remove("fusion-active");
}

/* Les jeux de Hanma : une scène plein écran par jeu */
async function animerJeuHanma(l){
  const reduit = reduitFx();
  let vite = false;
  const attendre = (ms) => pause(vite ? Math.min(ms, 80) : reduit ? ms * .5 : ms);
  let scene = "";
  if(l.jeu === "lys") scene = `<div class="hj-fleurs">${[0, 1, 2].map(i => `<div class="hj-fleur${i === l.choix ? " choisie" : ""}${i === l.bonne ? " bonne" : ""}" style="--i:${i}"><i class="dos">?</i><i class="face"></i></div>`).join("")}</div>`;
  if(l.jeu === "lunes") scene = `<div class="hj-lunes">${Array.from({ length: 6 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div>
    <div class="hj-juges">${(l.cartes || []).map((n, i) => `<span style="--i:${i}">${echapper(n)}</span>`).join("") || `<span class="vide">Personne… alors toi.</span>`}</div>`;
  if(l.jeu === "sang") scene = `<div class="hj-goutte"></div><div class="hj-cible ${l.issue}"><span>${echapper(l.carte || "")}</span></div>`;
  if(l.jeu === "portes") scene = `<div class="hj-trappe"><i class="g"></i><i class="d"></i><span>${echapper(l.carte || "")}</span></div>`;
  if(l.jeu === "pale") scene = `<p class="hj-question">« Me trouves-tu pâle ? »</p><div class="hj-choix"><span class="${l.reponse === "Oui" ? "pris" : ""}">Oui</span><span class="${l.reponse === "Non" ? "pris" : ""}">Non</span></div>`;
  const issue = { lys: { lys: "LYS BLEU", brule: "FAUSSE FLEUR", colere: "FAUSSE FLEUR" }[l.issue], lunes: "JUGÉS", sang: l.issue === "demon" ? "DÉMON" : "REJET", portes: "TOMBÉ", pale: "MAUVAISE RÉPONSE" }[l.jeu] || "";
  const v = document.createElement("div");
  v.className = `hj-ecran hj-${l.jeu} i-${l.issue || ""} ${l.cote === "j" ? "f-moi" : "f-adv"}`;
  v.innerHTML = `<div class="hx-nuit"></div><div class="hx-flammes"></div><div class="hx-lys"></div>
    <div class="hj-perso"><img src="${HANMA_PARLE}" alt="" draggable="false"></div>
    <div class="hj-titre"><small>${l.cote === "j" ? "Jeu de ton démon" : "Jeu de Hanma Hord"}</small><b>${echapper(l.titre || "")}</b></div>
    <div class="hj-scene">${scene}</div>
    <div class="hj-issue"><b>${issue}</b><small>${echapper(l.t)}</small></div>
    <p class="hx-replique hj-replique"></p>
    <div class="hx-passer">Clique pour accélérer</div>`;
  v.addEventListener("click", () => { vite = true; v.classList.add("vite"); });
  document.body.append(v);
  document.body.classList.add("fusion-active");
  petales(v.querySelector(".hx-lys"), reduit ? 6 : 20);
  ui.hanma?.("biwa", 1);
  await attendre(80); v.classList.add("e1", "e4");
  await attendre(700); v.classList.add("j1");                         /* la scène du jeu */
  if(l.jeu === "sang") ui.hanma?.("sang");
  if(l.jeu === "portes") ui.hanma?.("portes");
  if(l.jeu === "lunes") ui.hanma?.("lune");
  await attendre(1500); v.classList.add("j2");                        /* le dénouement */
  ui.hanma?.(l.jeu === "lys" && l.issue === "lys" ? "soleil" : "sceau"); secousse?.(.45);
  await attendre(400); v.classList.add("e6");
  await taper(v.querySelector(".hj-replique"), l.replique || "", 24, () => vite);
  await attendre(1700);
  v.classList.add("part");
  await pause(vite ? 120 : 600);
  v.remove();
  document.body.classList.remove("fusion-active");
}

/* Château de l'Infini sur la table : les portes claquent, le plateau se retourne */
async function chateauInfini(l){
  const t = $("table");
  const p = document.createElement("div");
  p.className = "hx-table-portes";
  p.innerHTML = `<i class="g"></i><i class="d"></i>`;
  t.append(p);
  ui.hanma?.("biwa", 2); ui.hanma?.("portes");
  await pause(reduitFx() ? 300 : 650);
  p.classList.add("ouvre");
  banniere("⛩ " + l.t, l.cote === "j" ? "moi" : "adv", "#7b8cff");
  await pause(900);
  p.remove();
}
/* un fil de sang relie Hanma à sa nouvelle Lune */
async function filDeSang(l){
  const a = document.querySelector(`.pion[data-uid="${l.source}"]`), b = document.querySelector(`.pion[data-uid="${l.uid}"]`);
  ui.hanma?.("sang");
  if(a && b && a !== b){
    const [x1, y1] = centre(a), [x2, y2] = centre(b);
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "hx-fil");
    const mx = (x1 + x2) / 2 + (y2 - y1) * .25, my = (y1 + y2) / 2 - Math.abs(x2 - x1) * .2 - 40;
    s.innerHTML = `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}"/><path class="lueur" d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}"/>`;
    document.body.append(s);
    await pause(650);
    explosion(x2, y2, { couleurs: ["#b0001e", "#ff2d4a", "#5a0010"], nombre: 26, force: 4, taille: 2.4 });
    b.classList.add("hx-eveil-lune");
    setTimeout(() => { s.remove(); b.classList.remove("hx-eveil-lune"); }, 700);
  }
  banniere("☾ " + l.t, l.cote === "j" ? "moi" : "adv", "#d0213f");
  await pause(900);
}
/* les fouets de chair lacèrent tout le front d'en face */
async function fouets(l){
  const h = document.querySelector(`.pion[data-uid="${l.uid}"]`);
  const cibles = (l.fouets || []).map(u => document.querySelector(`.pion[data-uid="${u}"]`)).filter(Boolean);
  if(!h || !cibles.length) return false;
  ui.hanma?.("fouet");
  const [x1, y1] = centre(h);
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("class", "hx-fouets");
  s.innerHTML = cibles.map((c, i) => {
    const [x2, y2] = centre(c);
    const cx = x1 + (x2 - x1) * .5 + (i - (cibles.length - 1) / 2) * 120, cy = Math.min(y1, y2) - 80;
    return `<path style="--i:${i}" d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}"/>`;
  }).join("");
  document.body.append(s);
  h.style.transition = "transform .15s"; h.style.transform = "scale(1.15)"; h.style.zIndex = 20;
  await pause(260);
  for(const c of cibles){ const [cx, cy] = centre(c); explosion(cx, cy, { couleurs: ["#ff2d4a", "#9fb6ff", "#fff"], nombre: 22, force: 6, taille: 2.2 }); c.classList.add("hx-lacere"); }
  secousse?.(.55);
  await pause(380);
  h.style.transform = ""; s.remove();
  cibles.forEach(c => c.classList.remove("hx-lacere"));
  return true;
}
async function septCoeurs(l){
  const v = document.createElement("div");
  v.className = "hx-coeur";
  document.body.append(v);
  ui.hanma?.("coeur");
  banniere("♥ " + l.t, l.cote === "j" ? "moi" : "adv", "#ff2d4a");
  await pause(1500);
  v.remove();
}
async function soleil(l){
  const v = document.createElement("div");
  v.className = "hx-soleil";
  document.body.append(v);
  ui.hanma?.("soleil");
  banniere("☀ " + l.t, l.cote === "j" ? "moi" : "adv", "#ffc94a");
  await pause(1300);
  v.remove();
}

/* Ses répliques : une boîte de dialogue avec son portrait */
const hanmaVues = new Set();
let fileHanma = [], hanmaActif = false, hanmaPret = false;
function dialoguesHanma(){
  if(!P) return;
  const nouvelles = P.journal.filter(l => l.type === "hanma" && !hanmaVues.has(cleBulle(l)));
  nouvelles.forEach(l => hanmaVues.add(cleBulle(l)));
  if(!hanmaPret){ hanmaPret = true; return; }
  fileHanma.push(...nouvelles);
  if(fileHanma.length > 3) fileHanma = fileHanma.slice(-3);
  afficherHanma();
}
async function afficherHanma(){
  if(hanmaActif) return;
  hanmaActif = true;
  while(fileHanma.length){
    const l = fileHanma.shift();
    const b = document.createElement("div");
    b.className = `hd-boite ${l.cote === "j" ? "f-moi" : "f-adv"}`;
    b.innerHTML = `<div class="hd-portrait"><img src="${HANMA_PARLE}" alt="" draggable="false"></div>
      <div class="hd-corps"><b>Hanma Hord <small>${l.cote === "j" ? "ton démon" : "démon adverse"}</small></b><p></p></div>`;
    document.body.append(b);
    ui.hanma?.("parle");
    await pause(260);
    await taper(b.querySelector("p"), l.t, 24);
    await pause(Math.min(3800, 1500 + l.t.length * 30));
    b.classList.add("part");
    await pause(400);
    b.remove();
  }
  hanmaActif = false;
}

/* essai local de l'animation (uniquement en développement) */
if(location.hostname === "localhost"){ window.essaiFusion = animerFusion; window.essaiChampion = entreeChampion; window.essaiVS = entreeVS; window.essaiSecret = animerSecret; window.essaiJeuXelor = animerJeuXelor; window.essaiSpectateurs = majSpectateurs; window.essaiHanma = animerHanma; window.essaiContreHanma = animerContreHanma; window.essaiJeuHanma = animerJeuHanma; window.essaiHanmaDit = (t, cote = "j") => { fileHanma.push({ t, cote }); afficherHanma(); }; window.essaiPhase3 = async (l = { cote: "j", pv: 35, nom: "Victime" }) => { await brisFin(l); await annoncePhase3(l); }; }

function banniere(texte, cote = "adv", couleur = null){
  const b = document.createElement("div");
  b.className = `banniere-duel b-${cote}`;
  if(couleur) b.style.setProperty("--bc", couleur);
  b.innerHTML = miseEnForme(texte);
  $("table").append(b);
  setTimeout(() => b.remove(), 1700);
}

async function transition(suivant){
  const avant = P;
  const nouvellesLignes = suivant.journal.filter(l => !avant.journal.some(x => x.t === l.t && x.tour === l.tour));

  /* frappes : le personnage s'élance vers sa cible */
  for(const l of nouvellesLignes){
    if(l.type === "fusion"){ await animerFusion(l); continue; }
    if(l.type === "eveil-secret"){ await animerSecret(l); continue; }
    if(l.type === "hanma-entree"){
      const r = nouvellesLignes.slice(nouvellesLignes.indexOf(l) + 1).find(x => x.type === "hanma");
      if(r) hanmaVues.add(cleBulle(r));
      await animerHanma(l, r?.t || "");
      continue;
    }
    if(l.type === "hanma-contre"){ await animerContreHanma(l); continue; }
    if(l.type === "hanma-jeu"){ await animerJeuHanma(l); continue; }
    if(l.type === "combat" && l.fouets && await fouets(l)) continue;
    if(!["combat", "frappe"].includes(l.type)) continue;
    const a = document.querySelector(`.pion[data-uid="${l.uid}"]`);
    const c = l.cible === "heros" ? (l.cote === "j" ? $("heros-adv").querySelector(".portrait") : $("heros-moi").querySelector(".portrait")) : document.querySelector(`.pion[data-uid="${l.cible}"]`);
    if(a && c){
      const [x1, y1] = centre(a), [x2, y2] = centre(c);
      a.style.transition = "transform .17s cubic-bezier(.5,0,.9,.5)";
      a.style.transform = `translate(${(x2 - x1) * .75}px, ${(y2 - y1) * .75}px) scale(1.12)`;
      a.style.zIndex = 20;
      await pause(170);
      const [cx, cy] = centre(c);
      explosion(cx, cy, { couleurs: ["#ff8a5c", "#ffd47a", "#fff"], nombre: l.cible === "heros" ? 40 : 26, force: 6, taille: 2.5 });
      if(l.cible === "heros") secousse?.(.6);
      a.style.transition = "transform .25s ease-out";
      a.style.transform = "";
      await pause(200);
    }
  }
  for(const l of nouvellesLignes){
    if(l.cote === "ia" && ["magie", "lieu", "secret"].includes(l.type)){
      const so = l.ligne != null ? caseDe("adv", l.ligne, l.rang) : null;
      so?.classList.add("eclat");
      const el = l.element && R.ELEMENTS?.find(x => x.id === l.element);
      banniere(l.t, "adv", el?.couleur);
      await pause(700);
    }
    if(l.type === "effet" && /Voxaris|Brasier|Décret|Couronne/.test(l.t)){ banniere("✺ " + l.t, l.cote === "j" ? "moi" : "adv", "#ff3cf0"); await pause(800); }
    if(l.type === "xelor-glitch"){ glitchTable(); banniere(l.t, l.cote === "j" ? "moi" : "adv", "#39ff6a"); await pause(1100); }
    if(l.type === "xelor-purge"){
      glitchTable(2200);
      document.querySelectorAll(`.case[data-cote="${l.cote === "j" ? "moi" : "adv"}"] .pion:not(.glitch), .case[data-cote="${l.cote === "j" ? "moi" : "adv"}"] .soutien`).forEach(x => x.classList.add("efface"));
      banniere("⌬ " + l.t, l.cote === "j" ? "moi" : "adv", "#39ff6a"); await pause(1300);
    }
    if(l.type === "xelor-fausse-fin") await fausseVictoire(l);
    if(l.type === "xelor-bris-fin") await brisFin(l);
    if(l.type === "xelor-phase3") await annoncePhase3(l);
    if(l.type === "xelor-phase2"){
      $("plateau").classList.add("xelor-p2");
      glitchTable(2600);
      banniere(l.t, l.cote === "j" ? "moi" : "adv", "#ff2bd6"); await pause(1600);
    }
    if(l.type === "xelor-jeu") await animerJeuXelor(l);
    if(l.type === "hanma-chateau") await chateauInfini(l);
    if(l.type === "hanma-sang") await filDeSang(l);
    if(l.type === "hanma-coeurs") await septCoeurs(l);
    if(l.type === "hanma-soleil") await soleil(l);
    if(l.type === "double-pioche"){ banniere("🂠 " + l.t, l.cote === "j" ? "moi" : "adv", "#7fd3ff"); await pause(1000); }
    if(l.type === "roulement"){
      banniere("♻ " + l.t, l.cote === "j" ? "moi" : "adv", "#c9a646"); await pause(1200);
    }
    if(l.type === "xelor-vol"){ banniere("⌬ " + l.t, l.cote === "j" ? "moi" : "adv", "#39ff6a"); await pause(900); }
    if(l.type === "piege"){ banniere("⛓ " + l.t, l.cote === "j" ? "moi" : "adv", "#d0435a"); await pause(700); }
    if(l.type === "lien"){
      for(const u of l.uids || []) document.querySelector(`.pion[data-uid="${u}"]`)?.classList.add("lien-flash");
      banniere("🔗 " + l.t, l.cote === "j" ? "moi" : "adv", l.couleur); await pause(1100);
    }
  }

  const vivants = new Set([...suivant.moi.terrain, ...suivant.adversaire.terrain].map(c => c.uid));
  const morts = [...document.querySelectorAll(".pion")].filter(el => !vivants.has(+el.dataset.uid));
  if(morts.length){
    for(const el of morts){
      el.classList.add("meurt");
      const [x, y] = centre(el);
      explosion(x, y, { couleurs: ["#6b5a7a", "#b9a6ff", "#2a2233"], nombre: 30, force: 5 });
    }
    await pause(450);
  }

  const defAvant = new Map([...avant.moi.terrain, ...avant.adversaire.terrain].map(c => [c.uid, c.defense]));
  const rangAvant = new Map([...avant.moi.terrain, ...avant.adversaire.terrain].map(c => [c.uid, c.rang]));
  const pvAvant = { moi: avant.moi.pv, adv: avant.adversaire.pv };
  P = suivant;
  dessiner();
  for(const c of [...P.moi.terrain, ...P.adversaire.terrain]){
    const el = document.querySelector(`.pion[data-uid="${c.uid}"]`);
    if(!defAvant.has(c.uid)){
      el?.classList.add("arrive");
      if(AURA_IDS.has(c.id)){ const [x, y] = centre(el); explosion(x, y, { couleurs: [rar(c.rarete).couleur, "#fff"], nombre: 70, force: 8 }); }
      continue;
    }
    if(c.rang < rangAvant.get(c.uid)) el?.classList.add(c.ligne != null && P.moi.terrain.includes(c) ? "avance-moi" : "avance-adv");
    const d = c.defense - defAvant.get(c.uid);
    if(d) flotter(el, d > 0 ? `+${d}` : `${d}`, d > 0 ? "soin" : "degat");
    if(d < 0) el?.classList.add("touche-anim");
  }
  for(const [cote, s] of [["moi", P.moi], ["adv", P.adversaire]]){
    const d = s.pv - pvAvant[cote];
    if(d){
      flotter($(`heros-${cote}`).querySelector(".portrait"), d > 0 ? `+${d}` : `${d}`, d > 0 ? "soin" : "degat gros");
      if(d < 0){ $(`heros-${cote}`).classList.remove("frappe"); void $(`heros-${cote}`).offsetWidth; $(`heros-${cote}`).classList.add("frappe"); }
    }
  }
}

/* La fausse fin : un vrai écran de victoire (ou de défaite)… que Xelor corrompt puis efface. */
async function fausseVictoire(l){
  const gagne = l.cote === "j";
  const adv = echapper(P.adversaire.nom);
  const v = document.createElement("div");
  v.className = `fin-duel ${gagne ? "victoire" : "defaite"} fausse-fin`;
  v.innerHTML = `<div class="fin-boite">
    <span class="fin-icone">${gagne ? "♛" : "☠"}</span>
    <h2>${gagne ? "Victoire !" : "Défaite"}</h2>
    <p class="pale">${gagne ? `Tu as vaincu ${adv}.` : `${adv} l'emporte.`}</p>
    <div class="fin-gain"><span class="pale">Calcul des récompenses…</span></div>
    <div class="fin-actions"><button class="btn" disabled>⚔ Rejouer</button><button class="btn sec" disabled>Retour au salon</button></div>
  </div>`;
  document.body.append(v);
  if(gagne){
    ui.recompense?.();
    const b = v.querySelector(".fin-icone").getBoundingClientRect();
    for(let i = 0; i < 3; i++) setTimeout(() => explosion(b.left + b.width / 2, b.top + b.height / 2, { couleurs: ["#ffd47a", "#fff1b0", "#ffb21f", "#fff"], nombre: 90, force: 10 }), i * 300);
  }
  await pause(2800);
  const h = v.querySelector("h2"), p = v.querySelector("p"), g = v.querySelector(".fin-gain"), ic = v.querySelector(".fin-icone");
  v.classList.add("corrompue");
  const textes = [
    [gagne ? "V̷i̴c̵t̶o̷i̸r̵e̷ ?" : "D̷é̴f̵a̶i̷t̸e̵ ?", "Résultat en cours de vérification…", "⌬"],
    ["E̸R̷R̴E̵U̶R̷", "Ce résultat n'est pas autorisé par XELOR_MORDRISS.exe", "⚠"],
    ["4̷0̴3̵", "Accès refusé. La partie n'est pas terminée.", "⌬"]
  ];
  for(const [t, d, i] of textes){ h.textContent = t; p.textContent = d; ic.textContent = i; glitchTable(800); await pause(1000); }
  g.innerHTML = `<span class="code-xelor">&gt; restore --save=last --phase=2</span>`;
  await pause(900);
  v.classList.add("efface-fin");
  await pause(900);
  v.remove();
}

/* Phase 3 : le menu de fin s'affiche sans son accord. Xelor s'énerve, le fait trembler, le fissure et le fracasse. */
async function brisFin(l){
  const reduit = document.documentElement.classList.contains("reduit");
  const gagne = l.cote === "j";
  const adv = echapper(P?.adversaire?.nom || "ton adversaire");
  const v = document.createElement("div");
  v.className = `fin-duel ${gagne ? "victoire" : "defaite"} fausse-fin bris-fin`;
  v.innerHTML = `<div class="fin-boite">
    <span class="fin-icone">${gagne ? "♛" : "☠"}</span>
    <h2>${gagne ? "Victoire !" : "Défaite"}</h2>
    <p class="pale">${gagne ? `Tu as vaincu ${adv}.` : `${adv} l'emporte.`}</p>
    <div class="fin-gain"><span class="pale">Calcul des récompenses…</span></div>
    <div class="fin-actions"><button class="btn" disabled>⚔ Rejouer</button><button class="btn sec" disabled>Retour au salon</button></div>
    <p class="bris-voix"></p>
    <svg class="bris-fentes" viewBox="0 0 100 100" preserveAspectRatio="none"></svg>
  </div>`;
  document.body.append(v);
  await pause(2000);
  const boite = v.querySelector(".fin-boite"), voix = v.querySelector(".bris-voix"), fentes = v.querySelector(".bris-fentes");
  /* une fissure part d'un point d'impact et zigzague */
  const fendre = (n) => {
    const x0 = 20 + Math.random() * 60, y0 = 20 + Math.random() * 60;
    for(let i = 0; i < n; i++){
      let a = Math.random() * Math.PI * 2, x = x0, y = y0; const pts = [[x, y]];
      for(let k = 0; k < 7; k++){ a += (Math.random() - .5) * .9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; pts.push([x, y]); }
      const p = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      p.setAttribute("points", pts.map(q => q.map(z => z.toFixed(1)).join(",")).join(" "));
      fentes.append(p);
    }
  };
  const repliques = [
    ["Encore. CE. MENU.", 1],
    ["Qui t'a demandé de t'afficher ?!", 2],
    ["C'est MOI qui décide quand ça se termine !", 3]
  ];
  for(const [t, n] of repliques){
    voix.textContent = ""; v.classList.add("colere");
    for(let i = 1; i <= t.length; i++){ voix.textContent = t.slice(0, i); if(!reduit) await pause(22); }
    v.dataset.rage = n;
    ui.xelorJeu?.("frappe");
    secousse?.(.8 + n * .5);
    fendre(3 + n * 3);
    glitchTable(400);
    await pause(950);
  }
  /* il fracasse le menu : la boîte vole en éclats */
  const r = boite.getBoundingClientRect();
  const eclats = document.createElement("div");
  eclats.className = "bris-eclats";
  Object.assign(eclats.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  const L = 4, H = 4;
  for(let i = 0; i < L; i++) for(let j = 0; j < H; j++){
    const jit = () => (Math.random() - .5) * 10;
    const x0 = i * 100 / L, x1 = (i + 1) * 100 / L, y0 = j * 100 / H, y1 = (j + 1) * 100 / H;
    const morceau = boite.cloneNode(true);
    morceau.classList.add("bris-morceau");
    morceau.style.clipPath = `polygon(${x0 + (i ? jit() : 0)}% ${y0 + (j ? jit() : 0)}%, ${x1 + (i < L - 1 ? jit() : 0)}% ${y0 + (j ? jit() : 0)}%, ${x1 + (i < L - 1 ? jit() : 0)}% ${y1 + (j < H - 1 ? jit() : 0)}%, ${x0 + (i ? jit() : 0)}% ${y1 + (j < H - 1 ? jit() : 0)}%)`;
    const dx = ((x0 + x1) / 2 - 50) * (6 + Math.random() * 8), dy = ((y0 + y1) / 2 - 50) * (5 + Math.random() * 6) + 260;
    morceau.style.setProperty("--dx", dx + "px"); morceau.style.setProperty("--dy", dy + "px");
    morceau.style.setProperty("--rot", (Math.random() - .5) * 720 + "deg");
    eclats.append(morceau);
  }
  boite.style.visibility = "hidden";
  document.body.append(eclats);
  v.classList.add("brise");
  ui.xelorJeu?.("bris");
  secousse?.(3);
  explosion(r.left + r.width / 2, r.top + r.height / 2, { couleurs: ["#ff2b2b", "#39ff6a", "#ff2bd6", "#fff"], nombre: reduit ? 50 : 220, force: 18 });
  requestAnimationFrame(() => eclats.classList.add("vole"));
  await pause(1300);
  eclats.remove();
  v.remove();
}

/* Phase 3 : grand titre, puis les PV de la victime remontent jusqu'à 100 */
async function annoncePhase3(l){
  const victimeMoi = l.cote !== "j";
  const v = document.createElement("div");
  v.className = "p3-ecran";
  v.innerHTML = `<div class="p3-titre" data-t="PHASE 3">PHASE 3</div>
    <p class="p3-sous">Fini de jouer.</p>
    <div class="p3-pv"><span>${victimeMoi ? "Tes PV" : `PV de ${echapper(l.nom || P?.adversaire?.nom || "")}`}</span><b>0</b></div>`;
  document.body.append(v);
  $("plateau")?.classList.add("xelor-p2", "xelor-p3");
  ui.xelorJeu?.("phase3");
  requestAnimationFrame(() => v.classList.add("voit"));
  await pause(1200);
  const b = v.querySelector(".p3-pv b");
  const cible = l.pv || 35, t0 = performance.now(), duree = 1600;
  await new Promise(fin => {
    const pas = (t) => {
      const k = Math.min(1, (t - t0) / duree);
      b.textContent = Math.round(cible * (1 - Math.pow(1 - k, 3)));
      if(k < 1) requestAnimationFrame(pas); else fin();
    };
    requestAnimationFrame(pas);
  });
  v.classList.add("plein");
  await pause(1500);
  v.classList.add("ferme");
  await pause(500);
  v.remove();
}

function finDuel(partie, rec){
  const gagne = partie.gagnant === "moi";
  const egal = partie.gagnant == null;
  jingle(gagne ? "victoire" : "defaite", "theme");
  const v = document.createElement("div");
  v.className = `fin-duel ${gagne ? "victoire" : egal ? "egalite" : "defaite"}`;
  v.innerHTML = `<div class="fin-boite">
    <span class="fin-icone">${gagne ? "♛" : egal ? "⚖" : "☠"}</span>
    <h2>${gagne ? "Victoire !" : egal ? "Égalité" : "Défaite"}</h2>
    <p class="pale">${gagne ? `Tu as vaincu ${echapper(partie.adversaire.nom)}.` : egal ? "Personne ne l'emporte cette fois." : `${echapper(partie.adversaire.nom)} l'emporte.`}</p>
    ${rec ? `<div class="fin-gain">${rec.poussiere ? `<span><b class="or">+${rec.poussiere} ✧</b> poussière de grimoire</span>` : rec.limite ? "Limite de 10 duels récompensés atteinte aujourd'hui." : "Pas de récompense pour un abandon."}
      ${rec.classe ? `<span class="fin-cote" style="--rc:${rec.classe.rang.couleur}">${rec.classe.rang.icone} ${rec.classe.rang.nom} · <b>${rec.classe.apres}</b> points <b class="${rec.classe.apres >= rec.classe.avant ? "vert" : "rouge"}">(${rec.classe.apres >= rec.classe.avant ? "+" : ""}${rec.classe.apres - rec.classe.avant})</b></span>${rec.classe.rang.nom !== rec.classe.rangAvant.nom ? `<span class="fin-promo">${rec.classe.apres > rec.classe.avant ? "Promotion" : "Rétrogradation"} : ${rec.classe.rang.nom} !</span>` : ""}` : ""}
      ${partie.hacker && !gagne && rec.classe ? `<span class="pale">Un Hacker était dans la partie : aucun point perdu.</span>` : ""}
      ${gagne && rec.serie > 1 ? `<span class="pale">Série de ${rec.serie} victoires !</span>` : ""}
      ${rec.xp ? `<span class="fin-xp">⚜ ${rec.xp.gain ? `+${rec.xp.gain} XP de passe` : "Limite d'XP du jour atteinte"}${rec.xp.niveaux ? ` · <b>niveau ${rec.xp.niveau} atteint !</b>` : ""}</span>` : ""}
      ${rec.poussiere && rec.restantes != null ? `<span class="pale petit-texte">Encore ${rec.restantes} duel${rec.restantes > 1 ? "s" : ""} récompensé${rec.restantes > 1 ? "s" : ""} aujourd'hui.</span>` : ""}</div>` : ""}
    ${rec?.vol?.gagne ? `<div class="fin-xelor fin-vol"><span class="fin-xelor-titre">♛ Tu es le nouveau Champion</span><span>Tu as volé <b>Xelor Mordriss</b> à ${echapper(rec.vol.de)} : il est dans ta collection et dans ton deck.</span></div>` : ""}
    ${rec?.vol?.refuse ? `<div class="fin-xelor fin-vol perdu"><span class="fin-xelor-titre">♛ Pas de couronne</span><span>Tu as battu le Champion en jouant toi-même <b>${rec.vol.par === "hanma" ? "Hanma Hord" : "Xelor Mordriss"}</b> : ce n'est pas légitime, le titre ne change pas de main.</span></div>` : ""}
    ${rec?.vol?.perdu ? `<div class="fin-xelor fin-vol perdu"><span class="fin-xelor-titre">♛ Ton titre est tombé</span><span>${echapper(rec.vol.par)} t'a volé <b>Xelor Mordriss</b>. Reprends-le en le battant à son tour.</span></div>` : ""}
    ${partie.xelorVaincu === "moi" ? `<div class="fin-xelor"><span class="fin-xelor-titre">⌬ Xelor Mordriss est vaincu</span>
      <span>Badge exclusif obtenu : <b>⌬ Débogueur</b></span>
      ${rec?.xelor?.boosters ? `<span><b class="or">+${rec.xelor.boosters} boosters</b> · <b class="or">+${rec.xelor.poussiere} ✧</b> · <b class="vert">+${rec.xelor.points} points</b></span>` : ""}</div>` : ""}
    <div class="fin-actions">
      <button class="btn" id="rejouer">⚔ ${jeu === "jcj" ? "Chercher un autre adversaire" : "Rejouer"}</button>
      <button class="btn sec" id="retour">${jeu === "jcj" ? "Retour au salon" : "Changer d'adversaire"}</button>
    </div>
  </div>`;
  document.body.append(v);
  if(gagne){
    ui.recompense?.();
    const b = v.querySelector(".fin-icone").getBoundingClientRect();
    for(let i = 0; i < 3; i++) setTimeout(() => explosion(b.left + b.width / 2, b.top + b.height / 2, { couleurs: ["#ffd47a", "#fff1b0", "#ffb21f", "#fff"], nombre: 90, force: 10 }), i * 300);
  }else ui.fermer?.();
  if(rec){ majCompte(rec.joueur); afficherNotifs(rec.notifs); }
  const quitter = () => jeu === "jcj" ? api("/api/jcj/fermer", { methode: "POST", corps: {} }) : api("/api/duel/quitter", { methode: "POST", corps: {} });
  v.querySelector("#rejouer").onclick = async () => {
    v.remove(); await quitter();
    if(jeu === "jcj"){ jeu = "ia"; P = null; $("plateau").classList.add("cache"); $("salon").classList.remove("cache"); chercherJcj(modeJcj); }
    else lancer(dernierChoix.niveau, dernierChoix.deck);
  };
  v.querySelector("#retour").onclick = async () => { v.remove(); await quitter(); jeu = "ia"; salon(); };
}

/* ================= spectateur : la partie du Champion ================= */
async function regarder(id){
  jeu = "spectateur";
  let r;
  try{ r = await api("/api/jcj/regarder?id=" + encodeURIComponent(id)); }
  catch(err){ toast(err.message, true); history.replaceState(null, "", "/duel"); jeu = "ia"; return false; }
  ouvrirPlateau(r.partie);
  $("plateau").classList.add("spectateur");
  const bandeau = document.createElement("div");
  bandeau.className = "bandeau-spectateur";
  bandeau.innerHTML = `<span class="direct">● EN DIRECT</span><b>${echapper(r.partie.titreSpectacle || "Partie du Champion")}</b><span class="pale">Tu regardes la partie : les mains restent cachées.</span><a class="btn petit sec" href="/duel">Quitter</a>`;
  $("plateau").prepend(bandeau);
  let fin = false, attente = false;
  const suivre = async () => {
    if(attente || occupe || fin) return;
    attente = true;
    try{
      const p = (await api("/api/jcj/regarder?id=" + encodeURIComponent(id))).partie;
      if(p.seq !== P.seq){ occupe = true; try{ await transition(p); }catch{} P = p; occupe = false; dessiner(); }
      majSpectateurs(p.spectateurs);
      if(p.fini && !fin){
        fin = true;
        const g = p.gagnant === "moi" ? P.moi.nom : p.gagnant === "adversaire" ? P.adversaire.nom : null;
        banniere(g ? `🏆 ${g} remporte le duel !` : "Égalité", p.gagnant === "moi" ? "moi" : "adv");
        bandeau.querySelector(".direct").textContent = "■ TERMINÉ";
      }
    }catch{}
    attente = false;
  };
  setInterval(suivre, 1500);
  return true;
}

/* ================= démarrage ================= */
const aRegarder = new URLSearchParams(location.search).get("regarder");
if(aRegarder && await regarder(aRegarder)) await new Promise(() => {}); /* le spectateur ne joue pas : on s'arrête là */
const etatJcj = await api("/api/jcj/etat").catch(() => ({ statut: "aucun" }));
const enCours = (await api("/api/duel")).partie;
if(etatJcj.statut === "partie"){ salon(); traiterEtat(etatJcj); }
else if(etatJcj.statut === "file"){ salon(); traiterEtat(etatJcj); }
else if(enCours && !enCours.fini) ouvrirPlateau(enCours);
else{
  if(enCours) await api("/api/duel/quitter", { methode: "POST", corps: {} });
  await salon();
  /* arrivée depuis la bulle « Affronter » : on rejoint directement la file */
  const viaBulle = new URLSearchParams(location.search).get("jcj");
  if(viaBulle){ history.replaceState(null, "", "/duel"); chercherJcj(viaBulle === "classe" ? "classe" : "amical"); }
}

/* Salon : la file d'attente se met à jour toute seule, avec le nom de ceux qui attendent. */
async function majFile(){
  if(document.hidden || recherche || $("salon").classList.contains("cache")) return;
  let a; try{ a = await api("/api/jcj/attente"); }catch{ return; }
  for(const m of ["amical", "classe"]){
    const el = document.querySelector(`.m-${m} .jcj-file`);
    if(!el) continue;
    const qui = a.joueurs.filter(j => j.mode === m);
    el.classList.toggle("actif", a[m] > 0);
    el.innerHTML = a[m] ? `<i></i> ${a[m]} joueur${a[m] > 1 ? "s" : ""} en attente : <b>${qui.map(j => echapper(j.nom)).join(", ")}</b> · clique pour l'affronter` : "Personne en attente pour l'instant";
  }
}
setInterval(majFile, 4000);
setTimeout(majFile, 800);
