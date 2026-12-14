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
  /* attaques fusion : l'arrivée des cartes, la charge, puis un impact propre à chaque fusion */
  fusionEntree(){ souffle(.6, { vol: .09, filtre: 900, q: .6 }); ton(110, 0, .7, { vol: .05, type: "sawtooth", glisse: 220 }); },
  fusionCharge(effet){ const b = { ombre: 55, tombe: 70, fleau: 80, lave: 60, rituel: 65 }[effet] || 140;
    ton(b, 0, .7, { vol: .07, type: "sawtooth", glisse: b * 5 }); ton(b * 1.5, 0, .7, { vol: .04, type: "square", glisse: b * 7 }); souffle(.7, { vol: .1, filtre: 2200, q: .5 }); },
  fusionImpact(effet){
    const boum = (f = 90, v = .14) => { ton(f, 0, .9, { vol: v, type: "square", glisse: f / 2 }); souffle(.6, { vol: .22, filtre: 600 }); };
    const alea = (n, f0, f1, d, o = {}) => { for(let i = 0; i < n; i++) ton(f0 + Math.random() * (f1 - f0), Math.random() * d, .12 + Math.random() * .2, { vol: .03, type: "triangle", ...o }); };
    const S = {
      lame(){ [0, .16].forEach(t => { souffle(.18, { vol: .3, filtre: 5200, q: 4, debut: t }); ton(2600, t, .35, { vol: .05, type: "triangle", glisse: 900 }); }); boum(110, .08); },
      feu(){ souffle(1.8, { vol: .32, filtre: 380, q: .6 }); ton(110, 0, 1.4, { vol: .1, type: "sawtooth", glisse: 50 }); for(let i = 0; i < 14; i++) souffle(.04, { vol: .12, filtre: 3000 + Math.random() * 3000, q: 2, debut: .1 + Math.random() * 1.3 }); },
      ombre(){ ton(60, 0, 2.2, { vol: .26, glisse: 22 }); ton(233, 0, 1.6, { vol: .04, type: "sawtooth", glisse: 116 }); ton(330, 0, 1.6, { vol: .04, type: "sawtooth", glisse: 165 }); souffle(1.6, { vol: .12, filtre: 200, q: .5 }); },
      tombe(){ boum(70, .18); [0, .9].forEach(t => { ton(196, .2 + t, 2.2, { vol: .07 }); ton(392.5, .2 + t, 1.6, { vol: .025 }); ton(588, .2 + t, 1, { vol: .015 }); }); },
      lumiere(){ [392, 494, 587, 784].forEach((f, i) => ton(f, i * .05, 1.3, { vol: .045, type: "sawtooth", attaque: .04 })); ton(1568, .25, 1.2, { vol: .03, type: "triangle" }); souffle(1.2, { vol: .1, filtre: 6500, q: .4, debut: .05 }); boum(98, .08); },
      foudre(){ souffle(.12, { vol: .45, filtre: 3200, q: .4 }); souffle(2.2, { vol: .22, filtre: 160, q: .5, debut: .1 }); [0, .12, .3].forEach(t => ton(1900, t, .14, { vol: .05, type: "square", glisse: 180 })); },
      mana(){ [[523, 659, 784], [587, 740, 880], [659, 831, 1047]].forEach((acc, i) => acc.forEach(f => ton(f, i * .22, 1.2, { vol: .035, attaque: .06 }))); alea(10, 2000, 3500, 1.2, { type: "sine" }); },
      or(){ alea(26, 2500, 4800, 1.1); [523, 659, 784, 1047].forEach((f, i) => ton(f, .05 + i * .08, .8, { vol: .05, type: "triangle" })); boum(120, .06); },
      sang(){ ton(1800, 0, .5, { vol: .07, type: "square", glisse: 1700 }); ton(2350, 0, .45, { vol: .05, type: "square" }); souffle(.1, { vol: .3, filtre: 4500, q: 3 }); [.35, .62].forEach(t => ton(62, t, .22, { vol: .22, glisse: 40 })); },
      rituel(){ ton(98, 0, 2.6, { vol: .12, glisse: 92 }); ton(110, .1, 2.2, { vol: .04, type: "sawtooth" }); ton(165, .1, 2.2, { vol: .03, type: "sawtooth" }); ton(147, .4, 2, { vol: .025, type: "sawtooth" }); souffle(1.4, { vol: .08, filtre: 500, q: 2 }); },
      chaine(){ for(let i = 0; i < 18; i++) souffle(.05, { vol: .16, filtre: 3800 + Math.random() * 2500, q: 9, debut: i * .045 + Math.random() * .02 }); ton(120, .85, .5, { vol: .2, type: "square", glisse: 55 }); souffle(.2, { vol: .3, filtre: 500, debut: .85 }); },
      fleau(){ ton(180, 0, 2, { vol: .05, type: "sawtooth" }); ton(187, 0, 2, { vol: .05, type: "sawtooth" }); ton(193, .2, 1.8, { vol: .04, type: "sawtooth" }); ton(620, .1, 1.6, { vol: .04, glisse: 190 }); souffle(1.8, { vol: .07, filtre: 1100, q: 6 }); },
      acier(){ [0, .14, .28].forEach((t, i) => { ton(1500 + i * 300, t, .45, { vol: .06, type: "square", glisse: 1300 + i * 280 }); souffle(.08, { vol: .28, filtre: 5000, q: 3, debut: t }); }); [.45, .62, .79].forEach(t => ton(75, t, .25, { vol: .2, glisse: 45 })); },
      miroir(){ alea(34, 3000, 7000, .7, { type: "triangle" }); souffle(.5, { vol: .2, filtre: 7500, q: 1 }); ton(1320, 0, 1.2, { vol: .03, glisse: 1250 }); },
      lave(){ souffle(2.4, { vol: .35, filtre: 140, q: .5 }); ton(90, 0, 1.8, { vol: .07, type: "sawtooth", glisse: 55 }); for(let i = 0; i < 12; i++) ton(80 + Math.random() * 90, .2 + Math.random() * 1.6, .18, { vol: .09, glisse: 200 }); }
    };
    (S[effet] || S.lumiere)();
  },
  /* carte Secret posée : un cœur qui bat, le sceau qui se brise, puis un chœur grave */
  /* les jeux de Xelor : bips de terminal, pièce, barillet, détonation */
  xelorJeu(quoi){
    if(quoi === "ouvre"){ for(let i = 0; i < 6; i++) ton(900 + Math.random() * 1600, i * .045, .04, { type: "square", vol: .03 }); souffle(.35, { vol: .06, filtre: 4200, q: 3 }); ton(55, 0, .6, { type: "sawtooth", vol: .06, glisse: 38 }); }
    if(quoi === "scan"){ for(let i = 0; i < 10; i++) ton(1200 + i * 90, i * .13, .06, { type: "square", vol: .025 }); }
    if(quoi === "lance"){ ton(2800, 0, .12, { type: "triangle", vol: .08 }); for(let i = 0; i < 18; i++) ton(3200 + (i % 2) * 400, .08 + i * .1, .025, { type: "sine", vol: .03 }); ton(1800, 2.05, .3, { type: "triangle", vol: .09, glisse: 1500 }); ton(1600, 2.18, .2, { type: "triangle", vol: .05 }); }
    if(quoi === "gagne"){ [523, 659, 784].forEach((f, i) => ton(f, i * .09, .35, { type: "triangle", vol: .07 })); }
    if(quoi === "perdu"){ [392, 311, 233, 155].forEach((f, i) => ton(f, i * .14, .5, { type: "sawtooth", vol: .06 })); souffle(.6, { vol: .05, filtre: 300, debut: .4 }); }
    if(quoi === "miroir"){ ton(220, 0, 1.4, { type: "sine", vol: .06, glisse: 880 }); ton(225, 0, 1.4, { type: "sine", vol: .05, glisse: 870 }); souffle(.2, { vol: .1, filtre: 5000, debut: .65 }); ton(1320, .66, .5, { type: "triangle", vol: .06 }); }
    if(quoi === "cadeau"){ [784, 988, 1175, 1568].forEach((f, i) => ton(f, i * .12, .3, { type: "triangle", vol: .05 })); ton(1568, .6, .6, { type: "sine", vol: .04, glisse: 1480 }); souffle(.3, { vol: .08, filtre: 2500, debut: 1.5 }); }
    if(quoi === "barillet"){ for(let i = 0; i < 14; i++) ton(2200, i * (.03 + i * .006), .02, { type: "square", vol: .05 }); ton(160, 1.1, .12, { type: "square", vol: .08 }); }
    if(quoi === "clic"){ ton(2600, 0, .03, { type: "square", vol: .09 }); ton(900, .02, .05, { type: "square", vol: .05 }); }
    if(quoi === "frappe"){ souffle(.25, { vol: .35, filtre: 500, q: .6 }); ton(70, 0, .35, { type: "sine", vol: .25, glisse: 40 }); ton(1900, .02, .12, { type: "square", vol: .04, glisse: 900 }); }
    if(quoi === "bris"){ souffle(1.2, { vol: .4, filtre: 6000, q: .4 }); souffle(.6, { vol: .3, filtre: 2500, debut: .05 }); for(let i = 0; i < 12; i++) ton(2400 + Math.random() * 3000, .05 + i * .05, .15, { type: "triangle", vol: .04 }); ton(55, 0, 1, { type: "sine", vol: .3, glisse: 28 }); }
    if(quoi === "phase3"){ [110, 104, 98, 82].forEach((f, i) => ton(f, i * .28, .9, { type: "sawtooth", vol: .08 })); souffle(1.6, { vol: .12, filtre: 220, q: .5 }); ton(41, 1.1, 1.6, { type: "sine", vol: .3 }); }
    if(quoi === "bang"){ souffle(.9, { vol: .45, filtre: 900, q: .5 }); souffle(.15, { vol: .4, filtre: 4000 }); ton(90, 0, .8, { type: "sine", vol: .3, glisse: 30 }); }
  },
  /* Hanma Hord : biwa, portes du château, lune de sang, cœur, soleil, fouets */
  hanma(quoi, n = 0){
    const biwa = (f, t = 0) => { ton(f, t, 1.6, { type: "sawtooth", vol: .07, glisse: f * .985, attaque: .002 }); ton(f * 2, t, 1, { type: "triangle", vol: .04, attaque: .002 }); ton(f * 3.01, t, .6, { type: "triangle", vol: .02, attaque: .002 }); souffle(.05, { vol: .12, filtre: 3000, q: 2, debut: t }); };
    if(quoi === "biwa"){ const f = [147, 110, 165][n % 3]; biwa(f); biwa(f * 1.5, .18); }
    if(quoi === "portes"){ souffle(.9, { vol: .22, filtre: 380, q: .7 }); ton(60, .8, .4, { vol: .2, glisse: 40 }); souffle(.15, { vol: .25, filtre: 900, debut: .8 }); }
    if(quoi === "lune"){ ton(55, 0, 2.4, { vol: .22, glisse: 49 }); ton(82, .1, 2.2, { vol: .06, type: "sawtooth" }); ton(110, .2, 2, { vol: .04, type: "sawtooth", glisse: 104 }); souffle(1.6, { vol: .1, filtre: 260, q: .5 }); }
    if(quoi === "apparition"){ souffle(1.4, { vol: .2, filtre: 700, q: .4 }); [220, 262, 311, 370].forEach((f, i) => ton(f, i * .12, 1.6, { vol: .035, type: "sawtooth", attaque: .2 })); ton(41, .2, 1.8, { vol: .3 }); }
    if(quoi === "sceau"){ ton(70, 0, .8, { vol: .3, type: "square", glisse: 35 }); souffle(.4, { vol: .3, filtre: 600 }); biwa(196, .25); }
    if(quoi === "sang"){ [0, .18, .3].forEach(t => ton(900, t, .12, { vol: .05, glisse: 300 })); ton(58, .45, .4, { vol: .2, glisse: 40 }); }
    if(quoi === "fouet"){ [0, .06, .12].forEach(t => { souffle(.14, { vol: .3, filtre: 4800, q: 3, debut: t }); ton(2200, t, .1, { vol: .04, type: "square", glisse: 600 }); }); ton(80, .2, .3, { vol: .2, glisse: 45 }); }
    if(quoi === "coeur"){ [0, .45, .9].forEach(t => { ton(62, t, .2, { vol: .3, glisse: 40 }); ton(50, t + .14, .2, { vol: .22, glisse: 34 }); }); }
    if(quoi === "soleil"){ [523, 659, 784, 1047].forEach((f, i) => ton(f, i * .04, 1, { vol: .04, type: "triangle" })); for(let i = 0; i < 10; i++) souffle(.06, { vol: .12, filtre: 5000 + Math.random() * 2000, q: 3, debut: .1 + Math.random() * .8 }); }
    if(quoi === "parle"){ biwa(220); }
  },
  secret(id){
    const base = { pandemonium: 49, "voxaris-forme-finale": 55, "charles-roi-dechu": 62, "xonnoth-en-crise": 58 }[id] || 55;
    /* trois battements, la montée, l'explosion du sceau (≈ 3 s), puis le chœur */
    [.6, 1.12, 1.64].forEach((t, i) => { ton(60, t, .22, { vol: .26 + i * .05, glisse: 38 }); ton(48, t + .12, .2, { vol: .18, glisse: 32 }); });
    ton(base * 2, 2.05, 1, { vol: .08, type: "sawtooth", glisse: base * 9 }); souffle(1, { vol: .14, filtre: 2600, q: .5, debut: 2.05 });
    ton(base, 3, 3, { vol: .32, glisse: base * .55 }); souffle(1.7, { vol: .36, filtre: 420, debut: 3 });
    for(let i = 0; i < 18; i++) ton(2400 + Math.random() * 3600, 3 + Math.random() * .5, .3, { vol: .025, type: "triangle" });
    [1, 1.5, 2, 2.4, 3].forEach((m, i) => ton(base * 4 * m, 3.3 + i * .08, 2.6, { vol: .03, type: i % 2 ? "triangle" : "sawtooth", attaque: .25 }));
    if(id === "xonnoth-en-crise") for(let i = 0; i < 8; i++) ton(700 + i * 90, 4 + i * .3, .25, { vol: .03, type: "square", glisse: 300 });
    if(id === "charles-roi-dechu"){ ton(1047, 4.1, 2, { vol: .05, glisse: 520 }); for(let i = 0; i < 8; i++) ton(3000 + Math.random() * 2500, 4.15 + Math.random() * .2, .4, { vol: .03, type: "triangle" }); }
    if(id === "voxaris-forme-finale") [3.5, 4.3, 5.1].forEach(t => souffle(.5, { vol: .22, filtre: 5000, q: .3, debut: t }));
    if(id === "pandemonium") for(let i = 0; i < 7; i++) ton(base * (1 + i * .12), 3.1 + i * .09, .5, { vol: .06, type: "sawtooth", glisse: base * .7 });
  },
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
