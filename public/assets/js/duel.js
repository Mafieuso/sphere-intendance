/* Page de duel : salon (choix du deck et de l'adversaire) puis plateau. */
import { initPage, obtenirRegles, api, toast, echapper, majCompte, afficherNotifs } from "/assets/js/api.js";
import { creerCarte, agrandir, miseEnForme } from "/assets/js/carte.js";
import { explosion, secousse } from "/assets/js/fx.js";
import { ui } from "/assets/js/audio.js";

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

/* ================= salon ================= */
async function salon(){
  infos = await api("/api/duel/decks");
  $("plateau").classList.add("cache");
  $("salon").classList.remove("cache");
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
  $("choix-deck").onchange = (e) => { dernierChoix.deck = e.target.value; };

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
  $("niveaux").onclick = (e) => {
    const b = e.target.closest("[data-niveau]");
    if(b) lancer(b.dataset.niveau, dernierChoix.deck);
  };
}

async function lancer(niveau, deck){
  if(occupe) return;
  occupe = true;
  try{
    dernierChoix = { niveau, deck };
    const r = await api("/api/duel/nouveau", { methode: "POST", corps: { niveau, deck } });
    ui.melange?.();
    occupe = false;
    ouvrirPlateau(r.partie);
  }catch(err){ occupe = false; toast(err.message, true); }
}

/* ================= plateau ================= */
function ouvrirPlateau(partie){
  $("salon").classList.add("cache");
  $("plateau").classList.remove("cache");
  document.querySelector(".fin-duel")?.remove();
  P = partie;
  dessiner();
  scrollTo({ top: 0 });
}

function pion(c, cote){
  const f = fac(c.faction), r = rar(c.rarete);
  const el = document.createElement("div");
  el.className = `pion r-${c.rarete}`;
  el.dataset.uid = c.uid;
  el.dataset.cote = cote;
  el.style.setProperty("--rc", r.couleur);
  el.style.setProperty("--fc", f.couleur);
  const peut = cote === "moi" && P.actif === "moi" && !P.fini && c.attaques > 0 && c.cibles.length;
  if(peut) el.classList.add("peut");
  if(c.blesse) el.classList.add("blesse");
  el.innerHTML = `
    <div class="pion-art">${c.image ? `<img src="${echapper(c.image)}" alt="" draggable="false">` : `<span>${f.embleme}</span>`}</div>
    <b class="pion-nom">${echapper(c.nom)}</b>
    <span class="pion-atk">${c.attaque}</span>
    <span class="pion-def ${c.defense < c.defenseMax ? "touche" : ""}">${c.defense}</span>
    <span class="pion-etats">${c.poison ? '<i title="Empoisonné">☠</i>' : ""}${c.immunise ? '<i title="Protégé des magies">✧</i>' : ""}</span>
    ${cote === "moi" && c.sacrifice?.length && P.actif === "moi" ? `<button class="pion-sacrifice" title="Sacrifier pour renforcer une carte Spade">✝</button>` : ""}`;
  return el;
}

function dessinerCamp(cote){
  const J = cote === "moi" ? P.moi : P.adversaire;
  const s = cote === "moi" ? "moi" : "adv";
  $(`nom-${s}`).textContent = J.nom;
  $(`pv-${s}`).innerHTML = `<i>♥</i>${Math.max(0, J.pv)}`;
  $(`pv-${s}`).classList.toggle("bas", J.pv <= 8);
  if(cote === "moi"){
    $("mana-moi").innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < J.mana ? "plein" : i < J.manaMax ? "vide" : "verrou"}"></i>`).join("") + `<b>${J.mana}/${J.manaMax}</b>`;
    $("pioche-moi").textContent = `Pioche : ${J.pioche}`;
  }else{
    $("mana-adv").innerHTML = `<i class="cristal-mini"></i>${J.mana}/${J.manaMax}`;
    $("main-adv").textContent = `Main : ${J.main}`;
    $("pioche-adv").textContent = `Pioche : ${J.pioche}`;
    $("embleme-adv").textContent = fac(P.factionAdv || "spade").embleme;
    $("heros-adv").style.setProperty("--fc", fac(P.factionAdv || "spade").couleur);
  }
  $(`lieu-${s}`).innerHTML = J.lieu ? `<span class="lieu-puce" data-carte="${echapper(J.lieu.id)}" title="Lieu en jeu">⌂ ${echapper(J.lieu.nom)}</span>` : "";
  $(`secret-${s}`).innerHTML = J.secret ? `<span class="secret-puce" title="${cote === "moi" ? "Ton piège est posé" : "Une carte face cachée…"}">${cote === "moi" ? "⛓ Piège posé" : "?"}</span>` : "";
  const t = $(`terrain-${s}`);
  t.innerHTML = "";
  for(const c of J.terrain) t.append(pion(c, cote));
  if(!J.terrain.length) t.innerHTML = `<span class="terrain-vide">${cote === "moi" ? "Pose tes personnages ici" : ""}</span>`;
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
    const el = creerCarte({ ...base, cout: c.coutActuel }, R, { inclinaison: false });
    if(c.coutActuel < c.cout) el.classList.add("cout-reduit");
    w.append(el);
    m.append(w);
  });
}

function dessinerJournal(){
  const lignes = P.journal.slice(-7);
  $("journal").innerHTML = lignes.map(l => `<p class="j-${l.cote === "j" ? "moi" : l.cote === "ia" ? "adv" : "neutre"} j-${l.type || ""}">${miseEnForme(l.t)}</p>`).join("");
  $("journal").scrollTop = 1e6;
}

function dessiner(){
  $("tour").textContent = P.fini ? "Fin" : `Tour ${Math.ceil(P.tour / 2)}`;
  dessinerCamp("adv");
  dessinerCamp("moi");
  dessinerMain();
  dessinerJournal();
  const monTour = P.actif === "moi" && !P.fini;
  $("plateau").classList.toggle("tour-adv", !monTour);
  $("fin-tour").disabled = !monTour || occupe;
  $("fin-tour").textContent = monTour ? "Fin du tour" : P.fini ? "Terminé" : "Tour adverse…";
  /* plus rien à faire : le bouton brille */
  const reste = P.moi.main.some(c => c.jouable) || P.moi.terrain.some(c => c.attaques > 0 && c.cibles.length);
  $("fin-tour").classList.toggle("pret", monTour && !reste);
  annulerMode();
}

/* ---------- ciblage ---------- */
function annulerMode(){
  mode = null;
  document.querySelectorAll(".cible, .selection").forEach(x => x.classList.remove("cible", "selection"));
  $("aide").classList.add("cache");
  $("fleche").classList.add("cache");
}

function entrerMode(m, source, texte){
  annulerMode();
  mode = { ...m, source };
  source?.classList.add("selection");
  for(const c of m.cibles){
    if(c === "heros") $("heros-adv").classList.add("cible");
    else document.querySelector(`.pion[data-uid="${c}"]`)?.classList.add("cible");
  }
  $("aide").textContent = texte + " · Échap pour annuler";
  $("aide").classList.remove("cache");
  if(source){ $("fleche").classList.remove("cache"); }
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
  const carte = e.target.closest(".carte-main, .pion, .lieu-puce");
  e.preventDefault();
  if(mode){ annulerMode(); return; }
  if(carte?.classList.contains("carte-main")){ const c = P.moi.main[carte.dataset.index]; agrandir(parId[c.id] || c, R); }
  else if(carte?.classList.contains("pion")){ const c = trouverPion(+carte.dataset.uid); if(c && parId[c.id]) agrandir(parId[c.id], R); }
  else if(carte?.dataset.carte && parId[carte.dataset.carte]) agrandir(parId[carte.dataset.carte], R);
});

function trouverPion(uid){ return [...P.moi.terrain, ...P.adversaire.terrain].find(x => x.uid === uid); }

$("plateau").addEventListener("click", async (e) => {
  if(occupe || !P || P.fini) return;
  const monTour = P.actif === "moi";

  /* choix d'une cible */
  if(mode){
    const p = e.target.closest(".pion.cible");
    const h = e.target.closest("#heros-adv.cible");
    if(!p && !h){ annulerMode(); return; }
    const cible = h ? "heros" : +p.dataset.uid;
    const m = mode;
    annulerMode();
    if(m.type === "attaque") return envoyer({ type: "attaquer", uid: m.uid, cible });
    if(m.type === "magie") return envoyer({ type: "jouer", index: m.index, cible });
    if(m.type === "sacrifice") return envoyer({ type: "sacrifier", uid: m.uid, cible });
    return;
  }
  if(!monTour) return;

  const sac = e.target.closest(".pion-sacrifice");
  if(sac){
    const el = sac.closest(".pion"), c = trouverPion(+el.dataset.uid);
    return entrerMode({ type: "sacrifice", uid: c.uid, cibles: c.sacrifice }, el, "Choisis la carte Spade à renforcer");
  }
  const pm = e.target.closest(".pion[data-cote='moi']");
  if(pm){
    const c = trouverPion(+pm.dataset.uid);
    if(!c.attaques || !c.cibles.length){ ui.erreur?.(); toast(c.attaques ? "Aucune cible possible." : "Ce personnage ne peut pas encore attaquer.", true); return; }
    return entrerMode({ type: "attaque", uid: c.uid, cibles: c.cibles }, pm, `${c.nom} attaque : choisis sa cible`);
  }
  const cm = e.target.closest(".carte-main");
  if(cm){
    const i = +cm.dataset.index, c = P.moi.main[i];
    if(!c.jouable){
      ui.erreur?.();
      cm.classList.remove("refus"); void cm.offsetWidth; cm.classList.add("refus");
      const raison = c.coutActuel > P.moi.mana ? `Pas assez de mana (${c.coutActuel} nécessaire${c.coutActuel > 1 ? "s" : ""}).`
        : (c.type || "personnage") === "personnage" ? "Ton terrain est plein (5 personnages)."
        : c.cible ? "Aucune cible possible pour cette magie." : "Impossible pour l'instant.";
      toast(raison, true);
      return;
    }
    if(c.cible) return entrerMode({ type: "magie", index: i, cibles: c.cibles }, cm, `${c.nom} : choisis une cible`);
    return envoyer({ type: "jouer", index: i });
  }
});

$("fin-tour").onclick = (e) => { e.stopPropagation(); if(!occupe && P.actif === "moi") envoyer({ type: "finTour" }); };
$("abandon").onclick = (e) => { e.stopPropagation(); if(!occupe && !P.fini && confirm("Abandonner ce duel ? Il comptera comme une défaite, sans récompense.")) envoyer({ type: "abandon" }); };

/* ---------- envoi et animation ---------- */
async function envoyer(a){
  occupe = true;
  $("fin-tour").disabled = true;
  try{
    if(a.type === "jouer") ui.clic?.();
    const r = await api("/api/duel/action", { methode: "POST", corps: a });
    /* d'abord le résultat de mon action (s'il n'y a pas de tour adverse, c'est l'état final) */
    if(!r.etapes.length) await transition(r.partie);
    else{
      if(a.type === "finTour") $("plateau").classList.add("tour-adv");
      for(const etape of r.etapes){ await transition(etape); await pause(380); }
      await transition(r.partie);
      if(!r.partie.fini) banniere("À toi de jouer !", "moi");
    }
    occupe = false;
    dessiner();
    if(r.partie.fini) finDuel(r.partie, r.recompense);
  }catch(err){
    occupe = false;
    toast(err.message, true);
    try{ const d = await api("/api/duel"); if(d.partie){ P = d.partie; dessiner(); } }catch{}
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

function banniere(texte, cote = "adv", couleur = null){
  const b = document.createElement("div");
  b.className = `banniere-duel b-${cote}`;
  if(couleur) b.style.setProperty("--bc", couleur);
  b.innerHTML = miseEnForme(texte);
  $("plateau").append(b);
  setTimeout(() => b.remove(), 1700);
}

async function transition(suivant){
  const avant = P;
  const nouvellesLignes = suivant.journal.filter(l => !avant.journal.some(x => x.t === l.t && x.tour === l.tour));

  /* attaques : l'attaquant s'élance vers sa cible */
  for(const l of nouvellesLignes){
    if(!["combat", "frappe"].includes(l.type)) continue;
    const a = document.querySelector(`.pion[data-uid="${l.uid}"]`);
    const c = l.cible === "heros" ? (l.cote === "j" ? $("heros-adv") : $("heros-moi")) : document.querySelector(`.pion[data-uid="${l.cible}"]`);
    if(a && c){
      const [x1, y1] = centre(a), [x2, y2] = centre(c);
      a.style.transition = "transform .18s cubic-bezier(.5,0,.9,.5)";
      a.style.transform = `translate(${(x2 - x1) * .8}px, ${(y2 - y1) * .8}px) scale(1.1)`;
      a.style.zIndex = 20;
      await pause(180);
      const [cx, cy] = centre(c);
      explosion(cx, cy, { couleurs: ["#ff8a5c", "#ffd47a", "#fff"], nombre: 26, force: 6, taille: 2.5 });
      if(l.cible === "heros") secousse?.(.5);
      a.style.transition = "transform .25s ease-out";
      a.style.transform = "";
      await pause(200);
      break;
    }
  }
  /* magies, lieux et pièges de l'adversaire annoncés */
  for(const l of nouvellesLignes){
    if(l.cote === "ia" && ["magie", "lieu", "secret", "pose"].includes(l.type)){
      const el = l.element && R.ELEMENTS?.find(x => x.id === l.element);
      banniere(l.t, "adv", el?.couleur);
      await pause(l.type === "pose" ? 350 : 650);
    }
    if(l.type === "piege"){ banniere("⛓ " + l.t, l.cote === "j" ? "moi" : "adv", "#d0435a"); await pause(700); }
  }

  /* morts */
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

  /* dégâts et soins */
  const defAvant = new Map([...avant.moi.terrain, ...avant.adversaire.terrain].map(c => [c.uid, c.defense]));
  const anciens = new Set(defAvant.keys());
  const pvAvant = { moi: avant.moi.pv, adv: avant.adversaire.pv };
  P = suivant;
  dessiner();
  for(const c of [...P.moi.terrain, ...P.adversaire.terrain]){
    const el = document.querySelector(`.pion[data-uid="${c.uid}"]`);
    if(!anciens.has(c.uid)){ el?.classList.add("arrive"); continue; }
    const d = c.defense - defAvant.get(c.uid);
    if(d) flotter(el, d > 0 ? `+${d}` : `${d}`, d > 0 ? "soin" : "degat");
    if(d < 0){ el?.classList.add("touche-anim"); }
  }
  for(const [cote, s] of [["moi", P.moi], ["adv", P.adversaire]]){
    const d = s.pv - pvAvant[cote];
    if(d){
      flotter($(`heros-${cote}`).querySelector(".portrait"), d > 0 ? `+${d}` : `${d}`, d > 0 ? "soin" : "degat gros");
      if(d < 0){ $(`heros-${cote}`).classList.remove("frappe"); void $(`heros-${cote}`).offsetWidth; $(`heros-${cote}`).classList.add("frappe"); }
    }
  }
  if(nouvellesLignes.some(l => l.type === "pose" && l.cote === "j")) ui.clic?.();
}

function finDuel(partie, rec){
  const gagne = partie.gagnant === "moi";
  const egal = partie.gagnant == null;
  const v = document.createElement("div");
  v.className = `fin-duel ${gagne ? "victoire" : egal ? "egalite" : "defaite"}`;
  v.innerHTML = `<div class="fin-boite">
    <span class="fin-icone">${gagne ? "♛" : egal ? "⚖" : "☠"}</span>
    <h2>${gagne ? "Victoire !" : egal ? "Égalité" : "Défaite"}</h2>
    <p class="pale">${gagne ? `Tu as vaincu ${echapper(partie.adversaire.nom)}.` : egal ? "Personne ne l'emporte cette fois." : `${echapper(partie.adversaire.nom)} l'emporte.`}</p>
    ${rec ? `<div class="fin-gain">${rec.poussiere ? `<span><b class="or">+${rec.poussiere} ✧</b> poussière de grimoire</span>` : rec.limite ? "Limite de 10 duels récompensés atteinte aujourd'hui." : "Pas de récompense pour un abandon."}
      ${gagne && rec.serie > 1 ? `<span class="pale">Série de ${rec.serie} victoires !</span>` : ""}
      ${rec.poussiere && rec.restantes != null ? `<span class="pale petit-texte">Encore ${rec.restantes} duel${rec.restantes > 1 ? "s" : ""} récompensé${rec.restantes > 1 ? "s" : ""} aujourd'hui.</span>` : ""}</div>` : ""}
    <div class="fin-actions">
      <button class="btn" id="rejouer">⚔ Rejouer</button>
      <button class="btn sec" id="retour">Changer d'adversaire</button>
    </div>
  </div>`;
  document.body.append(v);
  if(gagne){
    ui.recompense?.();
    const b = v.querySelector(".fin-icone").getBoundingClientRect();
    for(let i = 0; i < 3; i++) setTimeout(() => explosion(b.left + b.width / 2, b.top + b.height / 2, { couleurs: ["#ffd47a", "#fff1b0", "#ffb21f", "#fff"], nombre: 90, force: 10 }), i * 300);
  }else ui.fermer?.();
  if(rec){ majCompte(rec.joueur); afficherNotifs(rec.notifs); }
  v.querySelector("#rejouer").onclick = async () => { v.remove(); await api("/api/duel/quitter", { methode: "POST", corps: {} }); lancer(dernierChoix.niveau, dernierChoix.deck); };
  v.querySelector("#retour").onclick = async () => { v.remove(); await api("/api/duel/quitter", { methode: "POST", corps: {} }); salon(); };
}

/* ================= démarrage ================= */
const enCours = (await api("/api/duel")).partie;
if(enCours && !enCours.fini) ouvrirPlateau(enCours);
else{
  if(enCours) await api("/api/duel/quitter", { methode: "POST", corps: {} });
  salon();
}
