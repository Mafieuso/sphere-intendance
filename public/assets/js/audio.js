/* Audio du site : une musique originale composée et jouée en direct par le
   navigateur (Web Audio, aucun fichier), les sons d'interaction et les
   réglages du joueur. Deux bus : musique et effets, chacun avec son volume. */

const REG = {
  musique: ["grimoiresMusique", "1"], volMusique: ["grimoiresVolMusique", "0.45"],
  son: ["grimoiresSon", "1"], volSon: ["grimoiresVolSon", "0.8"],
  rapide: ["grimoiresRapide", "0"], reduit: ["grimoiresReduit", "0"]
};
export const reglage = (k) => localStorage.getItem(REG[k][0]) ?? REG[k][1];
export function regler(k, v){
  localStorage.setItem(REG[k][0], String(v));
  appliquerVolumes();
  if(k === "musique") v === "1" || v === true ? demarrerMusique() : arreterMusique();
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
    reverbe.buffer = reponseSalle(3.2);
    const retour = ctx.createGain(); retour.gain.value = .55;
    reverbe.connect(retour).connect(busMusique);
    appliquerVolumes();
  }
  if(ctx.state === "suspended") ctx.resume();
  return ctx;
}
/* réverbération de grande bibliothèque : bruit qui s'éteint lentement */
function reponseSalle(duree){
  const n = ctx.sampleRate * duree, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for(let c = 0; c < 2; c++){
    const d = b.getChannelData(c);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6);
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
  if(!ctx || reglage("musique") !== "1") return;
  const t = ctx.currentTime, v = Number(reglage("volMusique")) * .5;
  busMusique.gain.cancelScheduledValues(t);
  busMusique.gain.setTargetAtTime(v * .2, t, .15);
  busMusique.gain.setTargetAtTime(v, t + duree, .8);
}

/* ======================================================================
   « Les Pages de Yügen » — thème principal (ré mineur, 72 bpm, 32 mesures)
   Sections : A (calme, harpe + nappes), B (la mélodie entre), A' (cloches)
   ====================================================================== */
const BPM = 72, TEMPS = 60 / BPM, MESURE = TEMPS * 4;
const N = (nom) => { /* "D4" → fréquence */
  const m = /^([A-G])(#|b)?(\d)$/.exec(nom);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * Math.pow(2, (base + (Number(m[3]) + 1) * 12 - 69) / 12);
};
const ACCORDS = {
  Dm: ["D3", "F3", "A3", "D4"], Bb: ["Bb2", "F3", "Bb3", "D4"], F: ["F2", "C3", "F3", "A3"], C: ["C3", "G3", "C4", "E4"],
  Gm: ["G2", "D3", "G3", "Bb3"], A: ["A2", "E3", "A3", "C#4"], Am: ["A2", "E3", "A3", "C4"], Eb: ["Eb3", "G3", "Bb3", "Eb4"]
};
const GRILLE = ["Dm", "Bb", "F", "C", "Dm", "Gm", "Bb", "A", "Dm", "Bb", "F", "C", "Gm", "Eb", "A", "A",
                "Bb", "F", "Gm", "Dm", "Bb", "F", "Eb", "A", "Dm", "Bb", "F", "C", "Gm", "A", "Dm", "Dm"];
/* mélodie : [mesure, temps de départ, note, durée en temps] — entre à la mesure 9 */
const MELODIE = [
  [8, 0, "A4", 1.5], [8, 1.5, "D5", .5], [8, 2, "E5", 1], [8, 3, "F5", 1],
  [9, 0, "E5", 1.5], [9, 1.5, "D5", .5], [9, 2, "D5", 2],
  [10, 0, "C5", 1], [10, 1, "A4", 1], [10, 2, "F5", 1.5], [10, 3.5, "E5", .5],
  [11, 0, "E5", 3], [11, 3, "G4", 1],
  [12, 0, "Bb4", 1.5], [12, 1.5, "A4", .5], [12, 2, "G4", 1], [12, 3, "D5", 1],
  [13, 0, "Eb5", 2], [13, 2, "D5", 1], [13, 3, "Bb4", 1],
  [14, 0, "C#5", 2], [14, 2, "E5", 2],
  [15, 0, "A4", 4],
  [16, 0, "D5", 1], [16, 1, "F5", 1], [16, 2, "Bb5", 2],
  [17, 0, "A5", 1.5], [17, 1.5, "G5", .5], [17, 2, "F5", 2],
  [18, 0, "G5", 1], [18, 1, "F5", 1], [18, 2, "D5", 1], [18, 3, "Bb4", 1],
  [19, 0, "A4", 3], [19, 3, "A4", 1],
  [20, 0, "D5", 1], [20, 1, "F5", 1], [20, 2, "Bb5", 1.5], [20, 3.5, "C6", .5],
  [21, 0, "A5", 2], [21, 2, "F5", 2],
  [22, 0, "G5", 1.5], [22, 1.5, "F5", .5], [22, 2, "Eb5", 2],
  [23, 0, "E5", 2], [23, 2, "C#5", 2],
  [24, 0, "D5", 4]
];
const ARPEGE = [0, 1, 2, 3, 2, 1, 3, 2]; /* croches sur les notes de l'accord, une octave plus haut */

let enCours = false, prochaine = 0, mesure = 0, minuteur = null, sortieMusique = null;

function voix(freq, debut, duree, { type = "sine", vol = .1, attaque = .01, filtre = null, detune = 0, sortie, reverb = .3 }){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.gain.setValueAtTime(0, debut);
  g.gain.linearRampToValueAtTime(vol, debut + attaque);
  g.gain.exponentialRampToValueAtTime(.0001, debut + duree);
  let noeud = o;
  if(filtre){ const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filtre; o.connect(f); noeud = f; }
  noeud.connect(g);
  g.connect(sortie);
  if(reverb){ const r = ctx.createGain(); r.gain.value = reverb; g.connect(r).connect(reverbe); }
  o.start(debut); o.stop(debut + duree + .1);
}

function jouerMesure(m, t){
  const nom = GRILLE[m % GRILLE.length];
  const acc = ACCORDS[nom].map(N);
  const section = m % 32;
  const out = sortieMusique;
  /* nappe : cordes douces, deux voix désaccordées */
  for(const f of acc){
    voix(f, t, MESURE + 1.2, { type: "sawtooth", vol: .018, attaque: 1.2, filtre: 700, detune: -7, sortie: out, reverb: .6 });
    voix(f, t, MESURE + 1.2, { type: "sawtooth", vol: .018, attaque: 1.2, filtre: 700, detune: 7, sortie: out, reverb: .6 });
  }
  /* basse */
  voix(acc[0] / 2, t, MESURE * .95, { type: "sine", vol: .16, attaque: .05, sortie: out, reverb: .1 });
  if(section >= 8) voix(acc[0] / 2, t + TEMPS * 2.5, TEMPS * 1.4, { type: "sine", vol: .1, attaque: .03, sortie: out, reverb: .1 });
  /* harpe : arpège en croches */
  ARPEGE.forEach((k, i) => {
    if(section >= 24 && i % 2) return; /* la fin respire */
    voix(acc[k] * 2, t + i * TEMPS / 2, 1.6, { type: "triangle", vol: .05, attaque: .005, sortie: out, reverb: .5 });
  });
  /* mélodie (flûte douce : sinus + un peu d'harmonique) */
  for(const [mm, temps, note, d] of MELODIE){
    if(mm !== section) continue;
    const f = N(note), debut = t + temps * TEMPS, duree = d * TEMPS + .25;
    voix(f, debut, duree, { type: "sine", vol: .075, attaque: .08, sortie: out, reverb: .55 });
    voix(f * 2, debut, duree * .8, { type: "sine", vol: .012, attaque: .1, sortie: out, reverb: .5 });
  }
  /* cloches célestes, de temps en temps */
  if(section >= 24 || Math.random() < .3){
    const f = acc[1 + Math.floor(Math.random() * 3)] * 4;
    voix(f, t + TEMPS * (Math.random() < .5 ? 1 : 3), 2.6, { type: "sine", vol: .025, attaque: .002, sortie: out, reverb: .9 });
  }
  /* timbale grave au début de chaque phrase */
  if(section % 8 === 0) voix(N("D2"), t, 2.4, { type: "sine", vol: .14, attaque: .01, sortie: out, reverb: .4 });
}

function planifier(){
  while(prochaine < ctx.currentTime + .6){
    jouerMesure(mesure, prochaine);
    sessionStorage.setItem("grimoiresMesure", String(mesure));
    mesure++;
    prochaine += MESURE;
  }
}

export function demarrerMusique(){
  if(enCours || reglage("musique") !== "1") return;
  contexte();
  enCours = true;
  sortieMusique = ctx.createGain();
  sortieMusique.gain.setValueAtTime(0, ctx.currentTime);
  sortieMusique.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
  sortieMusique.connect(busMusique);
  /* reprend là où la page précédente s'était arrêtée */
  mesure = (Number(sessionStorage.getItem("grimoiresMesure")) || 0) + 1;
  prochaine = ctx.currentTime + .1;
  planifier();
  minuteur = setInterval(planifier, 150);
}
export function arreterMusique(){
  if(!enCours) return;
  enCours = false;
  clearInterval(minuteur);
  const s = sortieMusique;
  s.gain.setTargetAtTime(0, ctx.currentTime, .4);
  setTimeout(() => s.disconnect(), 2500);
}
export const musiqueEnCours = () => enCours;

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
  mystere(){ ton(220, 0, 1.4, { vol: .05, type: "sine", glisse: 330 }); ton(277, .2, 1.2, { vol: .04 }); }
};

/* sons automatiques sur tout le site (liens, boutons, cartes, puces) */
const CIBLES = "a, button, .puce, .emplacement, .carte, summary, select, input[type=range], .tuile";
export function brancherSonsInterface(){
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
