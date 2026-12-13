/* Audio du site : les musiques du jeu (mp3), les sons d'interaction
   (synthétisés en direct) et les réglages du joueur. Deux bus : musique et effets, chacun avec son volume. */

/* Dans le cadre du site, la musique est jouée par la coquille (qui ne se recharge jamais). */
const HAUT = (() => { try{ return window.top !== window ? window.top.__audioSite || null : null; }catch{ return null; } })();
let ambianceDemandee = false;
const REG = {
  musique: ["grimoiresMusique", "1"], volMusique: ["grimoiresVolMusique", "0.45"],
  son: ["grimoiresSon", "1"], volSon: ["grimoiresVolSon", "0.8"],
  rapide: ["grimoiresRapide", "0"], reduit: ["grimoiresReduit", "0"],
  morceau: ["grimoiresMorceauChoisi", "auto"]
};
export const reglage = (k) => localStorage.getItem(REG[k][0]) ?? REG[k][1];
export function regler(k, v){
  localStorage.setItem(REG[k][0], String(v));
  appliquerVolumes();
  if(HAUT && ["musique", "volMusique", "morceau"].includes(k)) return HAUT.regler(k, v);
  if(k === "musique") v === "1" || v === true ? demarrerMusique() : arreterMusique();
  if(k === "morceau") changerMorceau();
  if(k === "reduit") document.documentElement.classList.toggle("reduit", String(v) === "1");
}
document.documentElement.classList.toggle("reduit", reglage("reduit") === "1");

let ctx = null, busMusique = null, busEffets = null, reverbe = null, compresseur = null;
export function contexte(){
  if(!ctx){
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    compresseur = ctx.createDynamicsCompressor();
    compresseur.threshold.value = -14; compresseur.ratio.value = 4;
    compresseur.connect(ctx.destination);
    busMusique = ctx.createGain(); busEffets = ctx.createGain();
    busMusique.connect(compresseur); busEffets.connect(compresseur);
    reverbe = ctx.createConvolver();
    reverbe.buffer = reponseSalle(4.2);
    const retour = ctx.createGain(); retour.gain.value = .5;
    reverbe.connect(retour).connect(busMusique);
    appliquerVolumes();
  }
  if(ctx.state === "suspended") ctx.resume();
  return ctx;
}
/* réverbération de grande bibliothèque : bruit qui s'éteint lentement */
function reponseSalle(duree){
  const sr = ctx.sampleRate, pre = Math.floor(sr * .022), n = Math.floor(sr * duree);
  const b = ctx.createBuffer(2, n + pre, sr);
  for(let c = 0; c < 2; c++){
    const d = b.getChannelData(c);
    let lp = 0;
    for(let i = 0; i < n; i++){
      const x = i / n;
      lp += (.75 - .62 * x) * ((Math.random() * 2 - 1) - lp); /* les aigus meurent plus vite que les graves */
      d[pre + i] = lp * Math.pow(1 - x, 2.2) * (x < .02 ? .6 + x * 20 : 1);
    }
    /* premières réflexions sur les rayonnages */
    for(const [ms, g] of [[11, .5], [19, .35], [27, .3], [41, .22], [53, .16]]) d[pre + Math.floor(sr * (ms + c * 3) / 1000)] += g * (c ? -1 : 1);
  }
  return b;
}
function appliquerVolumes(){
  if(!ctx) return;
  const t = ctx.currentTime;
  busMusique.gain.setTargetAtTime(reglage("musique") === "1" ? Number(reglage("volMusique")) * .5 : 0, t, .3);
  busEffets.gain.setTargetAtTime(reglage("son") === "1" ? Number(reglage("volSon")) : 0, t, .05);
}
/* sortie des effets sonores (utilisée aussi par fx.js) */
export function sortieEffets(){ return reglage("son") === "1" ? (contexte(), busEffets) : null; }

/* baisse la musique le temps d'une grande révélation */
export function etoufferMusique(duree = 3){
  if(HAUT) return HAUT.etoufferMusique(duree);
  if(!ctx || reglage("musique") !== "1") return;
  const t = ctx.currentTime, v = Number(reglage("volMusique")) * .5;
  busMusique.gain.cancelScheduledValues(t);
  busMusique.gain.setTargetAtTime(v * .2, t, .15);
  busMusique.gain.setTargetAtTime(v, t + duree, .8);
}

/* ======================================================================
   Musique : les morceaux originaux du jeu (fichiers mp3), un par ambiance.
   Chaque page choisit son ambiance ; on passe de l'une à l'autre en fondu,
   et le morceau reprend où il en était quand on change de page.
   ====================================================================== */
const MORCEAUX = {
  theme:    { nom: "L'aube du royaume", fichier: "theme" },
  booster:  { nom: "Arpèges célestes", fichier: "booster" },
  duel:     { nom: "Trancher le fil", fichier: "duel" },
  boss:     { nom: "Ostinato corrompu", fichier: "boss" },
  noel:     { nom: "Valse de la première neige", fichier: "noel" },
  victoire: { nom: "Fanfare de victoire", fichier: "victoire", une: true },
  defaite:  { nom: "Le dernier repos", fichier: "defaite", une: true }
};
const ORDRE = ["theme", "booster", "duel", "boss", "noel"];
export const MORCEAUX_LISTE = ORDRE.map(id => ({ id, nom: MORCEAUX[id].nom }));
const AMBIANCE_PAGE = () => /^\/(ouvrir|demo)/.test(location.pathname) ? "booster" : "theme";

let enCours = false, actuel = null, lecteur = null, ambianceVoulue = null, apresUne = null;
const morceauChoisi = () => MORCEAUX[reglage("morceau")] ? reglage("morceau") : null; /* null = selon la page */

function nouveauLecteur(id){
  const a = new Audio(`/assets/audio/${MORCEAUX[id].fichier}.mp3`);
  a.preload = "auto"; a.loop = !MORCEAUX[id].une; a.crossOrigin = "anonymous";
  const g = ctx.createGain(); g.gain.value = 0;
  ctx.createMediaElementSource(a).connect(g).connect(busMusique);
  return { id, a, g };
}
function fondu(vers, { depart = 0 } = {}){
  const t = ctx.currentTime, ancien = lecteur;
  if(ancien){
    ancien.g.gain.cancelScheduledValues(t); ancien.g.gain.setTargetAtTime(0, t, .5);
    setTimeout(() => { ancien.a.pause(); ancien.a.src = ""; }, 2500);
  }
  lecteur = null; actuel = vers;
  if(!vers) return;
  const l = nouveauLecteur(vers);
  lecteur = l;
  const jouer = () => { if(depart && isFinite(l.a.duration)) l.a.currentTime = depart % l.a.duration; l.a.play().catch(() => {}); l.g.gain.setTargetAtTime(1, ctx.currentTime, .6); };
  if(depart) l.a.addEventListener("loadedmetadata", jouer, { once: true }); else jouer();
  l.a.addEventListener("ended", () => { if(lecteur === l && apresUne){ const p = apresUne; apresUne = null; fondu(p); } });
}
/* mémorise la position pour la page suivante */
setInterval(() => { if(lecteur && !MORCEAUX[lecteur.id].une) sessionStorage.setItem("grimoiresMorceau", JSON.stringify({ id: lecteur.id, t: lecteur.a.currentTime })); }, 1000);

/* Une page (ou un moment du jeu) demande son ambiance : theme, booster, duel, boss, noel. */
export function ambiance(id){
  ambianceDemandee = true;
  if(HAUT) return HAUT.ambiance(id);
  ambianceVoulue = id;
  if(!enCours) return;
  const vise = morceauChoisi() || id;
  if(vise !== actuel) fondu(vise);
}
/* Courte musique (victoire, défaite), puis retour à l'ambiance. */
export function jingle(id, ensuite){
  if(HAUT) return HAUT.jingle(id, ensuite);
  if(ensuite) ambianceVoulue = ensuite;
  if(!enCours || !MORCEAUX[id]) return;
  apresUne = morceauChoisi() || ambianceVoulue || AMBIANCE_PAGE();
  fondu(id);
}
export function demarrerMusique(){
  if(HAUT) return HAUT.demarrerMusique();
  if(enCours || reglage("musique") !== "1") return;
  contexte();
  enCours = true;
  const vise = morceauChoisi() || ambianceVoulue || AMBIANCE_PAGE();
  let repris = null;
  try{ repris = JSON.parse(sessionStorage.getItem("grimoiresMorceau")); }catch{}
  fondu(vise, { depart: repris?.id === vise ? repris.t : 0 });
}
export function arreterMusique(){
  if(HAUT) return HAUT.arreterMusique();
  if(!enCours) return;
  enCours = false;
  fondu(null);
}
export function changerMorceau(){
  if(HAUT) return HAUT.changerMorceau();
  if(!enCours) return;
  fondu(morceauChoisi() || ambianceVoulue || AMBIANCE_PAGE());
}
export const musiqueEnCours = () => HAUT ? HAUT.musiqueEnCours() : enCours;
export const morceauEnCours = () => HAUT ? HAUT.morceauEnCours() : actuel && MORCEAUX[actuel].nom;

/* ======================================================================
   Sons d'interaction
   ====================================================================== */
function ton(freq, debut, duree, { type = "sine", vol = .1, glisse = null, attaque = .005 } = {}){
  const sortie = sortieEffets(); if(!sortie) return;
  const t = ctx.currentTime + debut, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if(glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attaque);
  g.gain.exponentialRampToValueAtTime(.0001, t + duree);
  o.connect(g).connect(sortie);
  o.start(t); o.stop(t + duree + .05);
}
function souffle(duree, { vol = .08, filtre = 1500, debut = 0, q = 1 } = {}){
  const sortie = sortieEffets(); if(!sortie) return;
  const n = Math.floor(ctx.sampleRate * duree), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = filtre; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(sortie);
  s.start(ctx.currentTime + debut);
}
let dernierSurvol = 0;
export const ui = {
  survol(){ const t = performance.now(); if(t - dernierSurvol < 70) return; dernierSurvol = t; ton(2400 + Math.random() * 300, 0, .05, { vol: .018, type: "triangle" }); },
  clic(){ ton(700, 0, .07, { vol: .07, type: "triangle", glisse: 380 }); souffle(.05, { vol: .04, filtre: 3500 }); },
  page(){ souffle(.28, { vol: .07, filtre: 2200, q: .7 }); },
  ouvrir(){ ton(440, 0, .18, { vol: .05, glisse: 880 }); souffle(.2, { vol: .05, filtre: 2600 }); },
  fermer(){ ton(660, 0, .15, { vol: .04, glisse: 330 }); },
  puce(){ ton(1200, 0, .06, { vol: .045, type: "triangle" }); },
  recompense(){ [784, 988, 1175, 1568].forEach((f, i) => ton(f, i * .07, .5, { vol: .06, type: "triangle" })); ton(2093, .3, .9, { vol: .03 }); },
  poussiere(){ for(let i = 0; i < 7; i++) ton(1800 + Math.random() * 1600, i * .045, .18, { vol: .025, type: "sine" }); },
  erreur(){ ton(180, 0, .12, { vol: .08, type: "square", glisse: 140 }); ton(150, .14, .16, { vol: .07, type: "square", glisse: 110 }); },
  succes(){ ton(523, 0, .2, { vol: .06, type: "triangle" }); ton(784, .09, .35, { vol: .06, type: "triangle" }); },
  echange(){ [392, 523, 659].forEach((f, i) => ton(f, i * .1, .4, { vol: .06, type: "triangle" })); souffle(.4, { vol: .05, filtre: 1800, debut: .1 }); },
  forge(){ souffle(.15, { vol: .25, filtre: 900, q: 3 }); ton(1568, .02, .9, { vol: .05, type: "triangle" }); ton(2349, .02, .7, { vol: .03 }); },
  melange(){ for(let i = 0; i < 8; i++) souffle(.08, { vol: .06, filtre: 2500 + i * 200, debut: i * .07 }); },
  fusion(){ ton(140, 0, .95, { vol: .06, type: "sawtooth", glisse: 620 }); souffle(.9, { vol: .06, filtre: 1400 }); ton(90, .95, .9, { vol: .12, type: "square", glisse: 45 }); souffle(.7, { vol: .22, filtre: 700, debut: .95 }); [523, 659, 784, 1047].forEach((f, i) => ton(f, 1.05 + i * .06, .7, { vol: .05, type: "triangle" })); },
  mystere(){ ton(220, 0, 1.4, { vol: .05, type: "sine", glisse: 330 }); ton(277, .2, 1.2, { vol: .04 }); }
};

/* sons automatiques sur tout le site (liens, boutons, cartes, puces) */
const CIBLES = "a, button, .puce, .emplacement, .carte, summary, select, input[type=range], .tuile";
export function brancherSonsInterface(){
  /* nouvelle page dans le cadre : son ambiance par défaut, si elle n'en a pas demandé une */
  if(HAUT && !ambianceDemandee) HAUT.ambiance(AMBIANCE_PAGE());
  let dernier = null;
  document.addEventListener("pointerover", (e) => {
    const el = e.target.closest?.(CIBLES);
    if(el && el !== dernier && matchMedia("(hover: hover)").matches){ dernier = el; ui.survol(); }
    if(!el) dernier = null;
  }, { passive: true });
  document.addEventListener("click", (e) => {
    const el = e.target.closest?.(CIBLES);
    if(!el || el.dataset.muet !== undefined) return;
    if(el.classList.contains("puce")) ui.puce(); else ui.clic();
  }, true);
  /* la musique ne peut démarrer qu'après un premier geste du joueur (règle des navigateurs) */
  const lancer = () => { demarrerMusique(); removeEventListener("pointerdown", lancer); removeEventListener("keydown", lancer); };
  addEventListener("pointerdown", lancer); addEventListener("keydown", lancer);
}
