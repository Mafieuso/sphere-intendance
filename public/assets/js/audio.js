/* Audio du site : trois morceaux originaux composés et joués en direct par le
   navigateur (Web Audio, aucun fichier), les sons d'interaction et les
   réglages du joueur. Deux bus : musique et effets, chacun avec son volume. */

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
  if(!ctx || reglage("musique") !== "1") return;
  const t = ctx.currentTime, v = Number(reglage("volMusique")) * .5;
  busMusique.gain.cancelScheduledValues(t);
  busMusique.gain.setTargetAtTime(v * .2, t, .15);
  busMusique.gain.setTargetAtTime(v, t + duree, .8);
}

/* ======================================================================
   Musique : trois morceaux originaux joués en direct par le navigateur.
   Les instruments sont fabriqués une fois en mémoire : piano feutré
   (synthèse additive à cordes doubles), harpe et luth (corde pincée
   physique Karplus-Strong), célesta ; cordes, chœur, flûte et violon
   sont joués en direct, avec vibrato. Une grande réverbération sombre
   fait la salle.
   ====================================================================== */
const SR = 32000; /* les instruments sont doux : 32 kHz suffisent et économisent la mémoire */
const midi = (nom) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(nom);
  return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
};
const NOTE = (x) => typeof x === "number" ? x : midi(x);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const hasard = (a, b) => a + Math.random() * (b - a);

let enCours = false, prochaine = 0, mesure = 0, minuteur = null, sortieMusique = null, envoiReverbe = null, actuel = null;

/* ---------- instruments rendus en mémoire ---------- */
const tampons = new Map();
function tampon(inst, m){
  const k = inst + "|" + m;
  let b = tampons.get(k);
  if(!b){ b = RENDUS[inst](m); tampons.set(k, b); }
  return b;
}
function finir(d, n, gain, sr = SR){
  let pic = 0;
  for(let i = 0; i < n; i++) pic = Math.max(pic, Math.abs(d[i]));
  const k = gain / (pic || 1), fondu = Math.floor(sr * .08);
  for(let i = 0; i < n; i++) d[i] *= k * (i > n - fondu ? (n - i) / fondu : 1);
}
function corde(m, { duree, brillance, amorti, gain = .9 }){
  const f = hz(m), n = Math.floor(SR * duree), b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0);
  /* boucle : N échantillons + ½ (moyenne) + fraction (passe-tout) = période exacte */
  const P = SR / f - .5, N = Math.max(2, Math.floor(P)), fr = P - N, C = (1 - fr) / (1 + fr);
  const ligne = new Float32Array(N);
  let lp = 0, moy = 0;
  for(let i = 0; i < N; i++){ lp += brillance * ((Math.random() * 2 - 1) - lp); ligne[i] = lp; moy += lp; }
  moy /= N;
  for(let i = 0; i < N; i++) ligne[i] -= moy;
  let idx = 0, prec = 0, x1 = 0, y1 = 0;
  for(let i = 0; i < n; i++){
    const a = ligne[idx];
    const moyen = .5 * (a + prec) * amorti;
    prec = a;
    const y = C * moyen + x1 - C * y1; x1 = moyen; y1 = y;
    ligne[idx] = y;
    d[i] = a;
    if(++idx === N) idx = 0;
  }
  finir(d, n, gain);
  return b;
}
const RENDUS = {
  /* piano feutré : deux cordes légèrement désaccordées, partiels inharmoniques,
     décroissance en deux temps et petit bruit de marteau */
  piano(m){
    const f0 = hz(m), duree = m < 50 ? 4.6 : 3.6;
    /* une note grave n'a pas d'aigus : on la calcule avec moins d'échantillons */
    const sr = Math.min(SR, Math.max(12000, Math.ceil(Math.min(11000, 16 * f0) * 2.3)));
    const n = Math.floor(sr * duree), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for(const desaccord of [-1.3, 1.2]){
      const r = 2 ** (desaccord / 1200);
      for(let k = 1; k <= 16; k++){
        const fk = f0 * k * Math.sqrt(1 + .0004 * k * k) * r;
        if(fk > Math.min(11000, sr * .45)) break;
        const amp = Math.pow(k, -1.45) * Math.exp(-(k - 1) * f0 / 2400) * (k === 2 ? .75 : 1);
        const dec = .6 + k * .42 + f0 / 520;
        const e1 = Math.exp(-dec * 2.8 / sr), e2 = Math.exp(-dec * .42 / sr);
        let a1 = amp * .5, a2 = amp * .5;
        const w = 2 * Math.PI * fk / sr, c = 2 * Math.cos(w), ph = Math.random() * 6.283;
        let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w);
        for(let i = 0; i < n; i++){
          const y = c * s1 - s2; s2 = s1; s1 = y;
          d[i] += y * (a1 + a2);
          a1 *= e1; a2 *= e2;
          if((i & 2047) === 0 && a1 + a2 < 2e-5) break;
        }
      }
    }
    const att = Math.floor(sr * .004), marteau = Math.floor(sr * .014);
    let lp = 0;
    for(let i = 0; i < marteau; i++){ lp += .25 * ((Math.random() * 2 - 1) - lp); d[i] += lp * .5 * (1 - i / marteau) ** 2; }
    for(let i = 0; i < att; i++) d[i] *= i / att;
    finir(d, n, .9, sr);
    return b;
  },
  harpe: (m) => corde(m, { duree: 5, brillance: .32, amorti: .9988 }),
  luth: (m) => corde(m, { duree: 2.6, brillance: .62, amorti: .9955, gain: .8 }),
  /* célesta / boîte à musique */
  celesta(m){
    const f = hz(m), n = Math.floor(SR * 3), b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0);
    for(const [r, a, dec] of [[1, 1, 1.3], [2, .16, 2.6], [3, .09, 4], [4.16, .06, 6.5], [5.43, .03, 9]]){
      if(f * r > 14000) continue;
      const w = 2 * Math.PI * f * r / SR, e = Math.exp(-dec / SR), c = 2 * Math.cos(w);
      let amp = a, s1 = Math.sin(-w), s2 = Math.sin(-2 * w);
      for(let i = 0; i < n; i++){
        const y = c * s1 - s2; s2 = s1; s1 = y;
        d[i] += y * amp; amp *= e;
        if((i & 2047) === 0 && amp < 2e-5) break;
      }
    }
    const att = Math.floor(SR * .003);
    for(let i = 0; i < att; i++) d[i] *= i / att;
    finir(d, n, .8);
    return b;
  }
};
/* rend à l'avance, par petits morceaux, les notes d'un morceau pour ne jamais bloquer la page */
function prechauffer(morceau){
  const file = [...morceau.notes()];
  const pas = () => {
    const debut = performance.now();
    while(file.length && performance.now() - debut < 10){ const [inst, m] = file.shift(); tampon(inst, m); }
    if(file.length) setTimeout(pas, 30);
  };
  pas();
}

/* ---------- sorties ---------- */
function vers(noeud, pan, reverb){
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  noeud.connect(p).connect(sortieMusique);
  if(reverb){ const r = ctx.createGain(); r.gain.value = reverb; noeud.connect(r).connect(envoiReverbe); }
}
function jouer(inst, note, t, { vol = .5, pan = 0, reverb = .35, filtre = null, duree = null } = {}){
  t = Math.max(t, ctx.currentTime + .005);
  const s = ctx.createBufferSource();
  s.buffer = tampon(inst, NOTE(note));
  const g = ctx.createGain();
  g.gain.value = vol;
  let x = s;
  if(filtre){ const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filtre; f.Q.value = .5; s.connect(f); x = f; }
  x.connect(g);
  if(duree){ g.gain.setValueAtTime(vol, t + duree); g.gain.setTargetAtTime(0, t + duree, .18); }
  vers(g, pan, reverb);
  s.start(t);
}
let bruitBlanc = null;
function bruit(){
  if(!bruitBlanc){
    bruitBlanc = ctx.createBuffer(1, SR, SR);
    const d = bruitBlanc.getChannelData(0);
    for(let i = 0; i < SR; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(); s.buffer = bruitBlanc; s.loop = true;
  return s;
}
function vibrato(t, { vitesse = 5, cents = 6, retard = .3 } = {}){
  const l = ctx.createOscillator(), g = ctx.createGain();
  l.frequency.value = vitesse * hasard(.94, 1.06);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(cents, t + retard + .4);
  l.connect(g); l.start(t);
  return { g, stop: (fin) => l.stop(fin) };
}
const FORMANTS = [[650, 6, 1], [1080, 8, .5], [2650, 12, .18]]; /* voyelle « ah » assombrie */
function formants(source, sortie){
  for(const [f, q, a] of FORMANTS){
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = a * 3;
    source.connect(bp).connect(g).connect(sortie);
  }
}
/* nappe tenue : cordes ou chœur, une voix par note, étalées dans l'espace */
function nappe(notes, t, duree, { vol = .03, timbre = "cordes", reverb = .6 } = {}){
  t = Math.max(t, ctx.currentTime + .005);
  const montee = Math.min(1.6, duree * .45), fin = t + duree + 2;
  const vib = vibrato(t, { vitesse: 4.6, cents: timbre === "choeur" ? 7 : 5, retard: .6 });
  notes.map(NOTE).forEach((m, j) => {
    const f = hz(m), g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + montee);
    g.gain.setValueAtTime(vol, t + duree);
    g.gain.linearRampToValueAtTime(0, t + duree + 1.8);
    const filtre = ctx.createBiquadFilter();
    filtre.type = "lowpass"; filtre.frequency.value = Math.min(timbre === "choeur" ? 3200 : 2000, f * 4.5); filtre.Q.value = .3;
    for(const det of [-7, 6]){
      const o = ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det + hasard(-2, 2);
      vib.g.connect(o.detune);
      o.connect(filtre);
      o.start(t); o.stop(fin);
    }
    if(timbre === "choeur") formants(filtre, g); else filtre.connect(g);
    vers(g, notes.length > 1 ? (j / (notes.length - 1) - .5) * .7 : 0, reverb);
  });
  vib.stop(fin);
}
/* voix solistes */
function solo(timbre, note, t, duree, { vol = .08, pan = .1, reverb = .45 } = {}){
  t = Math.max(t, ctx.currentTime + .005);
  const f = hz(NOTE(note)), g = ctx.createGain(), fin = t + duree + .8;
  const attaque = { flute: .06, violon: .16, choeur: .28 }[timbre], relache = { flute: .15, violon: .35, choeur: .5 }[timbre];
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attaque);
  g.gain.setValueAtTime(vol, t + Math.max(attaque, duree - relache * .3));
  g.gain.setTargetAtTime(0, t + duree, relache / 3);
  const vib = vibrato(t, { vitesse: timbre === "violon" ? 5.6 : 5.1, cents: timbre === "flute" ? 8 : 10, retard: .28 });
  if(timbre === "flute"){
    const o = ctx.createOscillator(); o.frequency.value = f; vib.g.connect(o.detune);
    const o2 = ctx.createOscillator(); o2.frequency.value = f * 2; vib.g.connect(o2.detune);
    const g2 = ctx.createGain(); g2.gain.value = .12;
    o.connect(g); o2.connect(g2).connect(g);
    const souffle = bruit(), bp = ctx.createBiquadFilter(), gs = ctx.createGain();
    bp.type = "bandpass"; bp.frequency.value = f * 2; bp.Q.value = 2.5; gs.gain.value = .22;
    souffle.connect(bp).connect(gs).connect(g);
    for(const x of [o, o2, souffle]){ x.start(t); x.stop(fin); }
  }else{
    const filtre = ctx.createBiquadFilter();
    filtre.type = "lowpass"; filtre.frequency.value = timbre === "violon" ? 2800 : 3000; filtre.Q.value = .7;
    for(const det of timbre === "violon" ? [-4, 4] : [-6, 0, 6]){
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det;
      vib.g.connect(o.detune); o.connect(filtre); o.start(t); o.stop(fin);
    }
    if(timbre === "choeur"){ const tmp = ctx.createGain(); tmp.gain.value = .6; formants(filtre, tmp); tmp.connect(g); }
    else filtre.connect(g);
  }
  vib.stop(fin);
  vers(g, pan, reverb);
}
/* percussions */
function tambour(t, vol){
  t = Math.max(t, ctx.currentTime + .005);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(52, t + .2);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .45);
  o.connect(g); o.start(t); o.stop(t + .5);
  const n = bruit(), lp = ctx.createBiquadFilter(), gn = ctx.createGain();
  lp.type = "lowpass"; lp.frequency.value = 900;
  gn.gain.setValueAtTime(vol * .5, t); gn.gain.exponentialRampToValueAtTime(.001, t + .07);
  n.connect(lp).connect(gn); n.start(t); n.stop(t + .1);
  vers(g, 0, .15); vers(gn, 0, .15);
}
function hochet(t, vol, pan = .35){
  t = Math.max(t, ctx.currentTime + .005);
  const n = bruit(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  hp.type = "highpass"; hp.frequency.value = 6000;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .07);
  n.connect(hp).connect(g); n.start(t); n.stop(t + .1);
  vers(g, pan, .2);
}
function timbale(note, t, vol){
  t = Math.max(t, ctx.currentTime + .005);
  const f = hz(NOTE(note)), o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(f * 1.04, t); o.frequency.exponentialRampToValueAtTime(f, t + .15);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 3.5);
  o.connect(g); o.start(t); o.stop(t + 3.6);
  vers(g, 0, .5);
}

/* ---------- les morceaux ---------- */
const A = (b, v, v2) => ({ b, v, v2 });
const humain = () => hasard(-.012, .012);
const force = (x) => x * hasard(.85, 1.12);

const MORCEAUX = {
  /* I. Bibliothèque endormie — piano feutré et cordes, ré mineur */
  bibliotheque: {
    nom: "Bibliothèque endormie", bpm: 66,
    grille: [
      A("D2", ["F3", "A3", "C4", "E4"]), A("Bb1", ["F3", "A3", "D4"]), A("G1", ["F3", "Bb3", "D4"]), A("A1", ["E3", "A3", "D4"], ["E3", "A3", "C#4"]),
      A("D2", ["F3", "A3", "C4", "E4"]), A("Bb1", ["F3", "A3", "D4"]), A("G1", ["F3", "Bb3", "D4"]), A("A1", ["E3", "A3", "D4"], ["E3", "G3", "C#4"]),
      A("Bb1", ["F3", "A3", "D4"]), A("A1", ["F3", "A3", "C4"]), A("G1", ["F3", "Bb3", "D4"]), A("F2", ["A3", "D4", "F4"]),
      A("Eb2", ["G3", "Bb3", "D4"]), A("D2", ["F3", "Bb3", "D4"]), A("A1", ["E3", "A3", "D4"]), A("A1", ["E3", "G3", "C#4"])
    ],
    melodie: [
      [0, 1, "A4", 1], [0, 2, "E5", 1], [0, 3, "F5", 1],
      [1, 0, "D5", 3], [1, 3, "A4", 1],
      [2, 0, "Bb4", 1.5], [2, 1.5, "C5", .5], [2, 2, "D5", 2],
      [3, 0, "E5", 2], [3, 2, "C#5", 2],
      [4, 1, "A4", 1], [4, 2, "E5", 1], [4, 3, "F5", 1],
      [5, 0, "A5", 2], [5, 2, "G5", 1], [5, 3, "F5", 1],
      [6, 0, "F5", 1], [6, 1, "E5", 1], [6, 2, "D5", 1], [6, 3, "C5", 1],
      [7, 0, "E5", 3],
      [8, 0, "F5", 1.5], [8, 1.5, "D5", .5], [8, 2, "C5", 2],
      [9, 0, "A4", 1], [9, 1, "C5", 1], [9, 2, "F5", 2],
      [10, 0, "G5", 1.5], [10, 1.5, "F5", .5], [10, 2, "D5", 1], [10, 3, "Bb4", 1],
      [11, 0, "A4", 4],
      [12, 0, "G5", 1], [12, 1, "Bb5", 1], [12, 2, "G5", 1], [12, 3, "D5", 1],
      [13, 0, "F5", 2], [13, 2, "D5", 2],
      [14, 0, "D5", 1], [14, 1, "E5", 3],
      [15, 0, "C#5", 2], [15, 2, "E5", 1], [15, 3, "A4", 1]
    ],
    jouer({ t, T, a, boucle, section }){
      const voix = (temps) => (a.v2 && temps >= 2 ? a.v2 : a.v);
      const fin = (temps) => (4 - temps) * T + .5;
      jouer("piano", a.b, t + humain(), { vol: force(.42), filtre: 1300, pan: -.25, reverb: .3, duree: fin(0) });
      if(boucle > 0 || section >= 4) jouer("piano", NOTE(a.b) + 12, t + .025 + humain(), { vol: force(.2), filtre: 1500, pan: -.2, duree: fin(0) });
      const motif = [[1, 0], [2, 1], [3, 2]];
      if(boucle === 3) motif.push([3.5, 1]);
      for(const [temps, k] of motif){
        const v = voix(temps);
        jouer("piano", v[k % v.length], t + temps * T + humain(), { vol: force(.24), filtre: 1700, pan: .05 + k * .08, duree: fin(temps) });
      }
      if(boucle > 0 || section >= 8){
        if(a.v2){ nappe(a.v, t, 2 * T, { vol: .02 }); nappe(a.v2, t + 2 * T, 2 * T, { vol: .02 }); }
        else nappe(a.v, t, 4 * T, { vol: .02 });
      }
      if(boucle === 2) nappe([NOTE(a.b) + 12], t, 4 * T, { vol: .03 });
      if(boucle === 3 && Math.random() < .45){
        const v = voix(2);
        jouer("celesta", NOTE(v[Math.floor(Math.random() * v.length)]) + 24, t + 2.5 * T, { vol: .1, reverb: .8, pan: hasard(-.5, .5) });
      }
    },
    voixMelodie(boucle){
      if(boucle === 0) return null;
      if(boucle === 2) return (m, t, d) => solo("violon", m, t, d, { vol: .055, pan: .15 });
      return (m, t, d) => {
        jouer("piano", m, t + humain(), { vol: force(.5), filtre: 3200, pan: .15, reverb: .42, duree: d + .7 });
        if(boucle === 3) jouer("celesta", NOTE(m) + 12, t, { vol: .09, reverb: .7, pan: .3 });
      };
    }
  },

  /* II. Les Sceaux — harpe, chœur et violoncelle, la mineur, mystérieux */
  sceaux: {
    nom: "Les Sceaux", bpm: 58,
    grille: [0, 1].flatMap(() => [
      A("A1", ["E3", "B3", "C4"]), A("F1", ["A3", "C4", "E4"]), A("G1", ["B3", "D4", "E4"]), A("E2", ["G3", "B3", "D4"]),
      A("A1", ["E3", "A3", "C4"]), A("D2", ["F3", "A3", "E4"]), A("F1", ["A3", "C4", "E4"]), A("E2", ["A3", "B3", "D4"], ["G#3", "B3", "D4"])
    ]),
    melodie: [
      [8, 0, "E5", 4],
      [9, 0, "F5", 2], [9, 2, "E5", 2],
      [10, 0, "D5", 3], [10, 3, "B4", 1],
      [11, 0, "B4", 4],
      [12, 0, "C5", 2], [12, 2, "E5", 2],
      [13, 0, "F5", 2], [13, 2, "A5", 2],
      [14, 0, "G5", 2], [14, 2, "E5", 2],
      [15, 0, "E5", 2], [15, 2, "D5", 1], [15, 3, "B4", 1]
    ],
    jouer({ t, T, a, boucle, section }){
      nappe([NOTE(a.b) + 12], t, 4 * T, { vol: .034 });
      const montant = section % 2 === 0;
      for(let i = 0; i < 8; i++){
        const v = (a.v2 && i >= 4 ? a.v2 : a.v).map(NOTE);
        const serie = [NOTE(a.b) + 12, ...v, v[0] + 12, v[1] + 12, v[2] + 12];
        const n = montant ? serie[i % serie.length] : serie[serie.length - 1 - (i % serie.length)];
        jouer("harpe", n, t + i * T / 2 + humain(), { vol: force(i === 0 ? .34 : .26), pan: -.35 + i * .09, reverb: .55, filtre: 3800 });
      }
      if(section >= 8 || boucle % 2 === 1){
        if(a.v2){ nappe(a.v, t, 2 * T, { vol: .016, timbre: "choeur" }); nappe(a.v2, t + 2 * T, 2 * T, { vol: .016, timbre: "choeur" }); }
        else nappe(a.v, t, 4 * T, { vol: .016, timbre: "choeur" });
      }
      if(Math.random() < .35){
        jouer("celesta", NOTE(a.v[1 + Math.floor(Math.random() * 2)]) + 24, t + T * (1 + 2 * Math.floor(Math.random() * 2)), { vol: .09, reverb: .85, pan: hasard(-.6, .6) });
      }
      if(section % 8 === 0) timbale(NOTE(a.b) + 12, t, .3);
    },
    voixMelodie(boucle){
      if(boucle % 2 === 0) return (m, t, d) => solo("choeur", m, t, d, { vol: .075, pan: 0, reverb: .6 });
      return (m, t, d) => {
        jouer("harpe", NOTE(m) + 12, t + humain(), { vol: force(.38), pan: .2, reverb: .55 });
        solo("violon", NOTE(m) - 12, t, d, { vol: .04, pan: -.2, reverb: .5 });
      };
    }
  },

  /* III. Taverne de Yügen — luth, flûte et tambour, sol majeur, entraînant */
  taverne: {
    nom: "Taverne de Yügen", bpm: 104,
    grille: [
      A("G2", ["G2", "D3", "G3", "B3", "D4"]), A("C3", ["C3", "E3", "G3", "C4", "E4"]), A("D3", ["D3", "A3", "D4", "F#4"]), A("G2", ["G2", "D3", "G3", "B3", "D4"]),
      A("E2", ["E2", "B2", "E3", "G3", "B3"]), A("C3", ["C3", "E3", "G3", "C4", "E4"]), A("D3", ["D3", "A3", "D4", "F#4"]), A("D3", ["D3", "A3", "D4", "F#4"]),
      A("G2", ["G2", "D3", "G3", "B3", "D4"]), A("C3", ["C3", "E3", "G3", "C4", "E4"]), A("B2", ["B2", "D3", "G3", "B3", "D4"]), A("A2", ["A2", "E3", "A3", "C4", "E4"]),
      A("C3", ["C3", "E3", "G3", "C4", "E4"]), A("D3", ["D3", "A3", "D4", "F#4"]), A("G2", ["G2", "D3", "G3", "B3", "D4"]), A("G2", ["G2", "D3", "G3", "B3", "D4"])
    ],
    melodie: [
      [0, 0, "G4", .5], [0, .5, "B4", .5], [0, 1, "D5", 1], [0, 2, "B4", .5], [0, 2.5, "D5", .5], [0, 3, "G5", 1],
      [1, 0, "E5", 1], [1, 1, "G5", .5], [1, 1.5, "E5", .5], [1, 2, "C5", 2],
      [2, 0, "D5", .5], [2, .5, "E5", .5], [2, 1, "F#5", 1], [2, 2, "A5", 1], [2, 3, "F#5", 1],
      [3, 0, "G5", 3],
      [4, 0, "B4", .5], [4, .5, "E5", .5], [4, 1, "G5", 1], [4, 2, "F#5", .5], [4, 2.5, "E5", .5], [4, 3, "D5", 1],
      [5, 0, "E5", 1], [5, 1, "C5", 1], [5, 2, "G4", 2],
      [6, 0, "A4", .5], [6, .5, "B4", .5], [6, 1, "C5", .5], [6, 1.5, "D5", .5], [6, 2, "E5", 1], [6, 3, "F#5", 1],
      [7, 0, "A5", 2], [7, 2, "F#5", 1], [7, 3, "D5", 1],
      [8, 0, "G5", 1], [8, 1, "B5", 1], [8, 2, "A5", .5], [8, 2.5, "G5", .5], [8, 3, "F#5", 1],
      [9, 0, "E5", 1.5], [9, 1.5, "G5", .5], [9, 2, "E5", 1], [9, 3, "C5", 1],
      [10, 0, "D5", 1], [10, 1, "B4", 1], [10, 2, "G4", 1], [10, 3, "B4", 1],
      [11, 0, "C5", 1], [11, 1, "E5", 1], [11, 2, "A5", 1], [11, 3, "G5", 1],
      [12, 0, "E5", 1], [12, 1, "G5", 1], [12, 2, "E5", .5], [12, 2.5, "D5", .5], [12, 3, "C5", 1],
      [13, 0, "D5", 1], [13, 1, "F#5", 1], [13, 2, "A5", 1], [13, 3, "F#5", 1],
      [14, 0, "G5", 2], [14, 2, "D5", 1], [14, 3, "B4", 1],
      [15, 0, "G4", 2]
    ],
    jouer({ t, T, a, boucle, section }){
      const accord = a.v.map(NOTE);
      const gratter = (temps, sens, vol, combien = accord.length) => {
        const ns = sens > 0 ? accord.slice(0, combien) : accord.slice(-combien).reverse();
        ns.forEach((m, i) => jouer("luth", m, t + temps * T + i * .013 + humain() * .5, { vol: force(vol), pan: -.3 + i * .1, reverb: .2, duree: T * 1.1 }));
      };
      gratter(0, 1, .26); gratter(1, 1, .17); gratter(1.5, -1, .13, 3); gratter(2, 1, .22); gratter(3, 1, .17); gratter(3.5, -1, .13, 3);
      jouer("luth", NOTE(a.b) - 12, t, { vol: .5, filtre: 1000, pan: -.1, reverb: .15, duree: 2 * T });
      jouer("luth", NOTE(a.b) - 5, t + 2 * T, { vol: .38, filtre: 1000, pan: -.1, reverb: .15, duree: 2 * T });
      if(boucle > 0 || section >= 4){ tambour(t, .55); tambour(t + 2 * T, .34); tambour(t + 3.5 * T, .18); }
      if(boucle > 0) for(let i = 0; i < 8; i++) hochet(t + i * T / 2 + humain(), i % 2 ? .035 : .06);
    },
    voixMelodie(boucle){
      if(boucle === 0) return null;
      if(boucle === 2) return (m, t, d) => jouer("luth", m, t + humain(), { vol: force(.5), pan: .2, reverb: .3, duree: d + .1 });
      return (m, t, d) => {
        solo("flute", m, t, d * .95, { vol: .07, pan: .15, reverb: .35 });
        if(boucle === 3) jouer("luth", NOTE(m) - 12, t, { vol: .22, pan: -.2, reverb: .25, duree: d });
      };
    }
  }
};
const ORDRE = ["bibliotheque", "sceaux", "taverne"];
export const MORCEAUX_LISTE = ORDRE.map(id => ({ id, nom: MORCEAUX[id].nom }));
/* toutes les notes rendues d'un morceau, pour les préparer à l'avance */
for(const id of ORDRE){
  const mo = MORCEAUX[id];
  mo.notes = function*(){
    const vues = new Set();
    const ajouter = function*(inst, n){ const k = inst + NOTE(n); if(!vues.has(k)){ vues.add(k); yield [inst, NOTE(n)]; } };
    for(const a of mo.grille){
      const insts = id === "taverne" ? ["luth"] : id === "sceaux" ? ["harpe"] : ["piano"];
      for(const inst of insts){
        yield* ajouter(inst, a.b);
        for(const n of [...a.v, ...(a.v2 || [])]){ yield* ajouter(inst, n); if(id === "sceaux") yield* ajouter(inst, NOTE(n) + 12); }
        if(id === "bibliotheque") yield* ajouter(inst, NOTE(a.b) + 12);
        if(id === "sceaux") yield* ajouter(inst, NOTE(a.b) + 12);
        if(id === "taverne"){ yield* ajouter(inst, NOTE(a.b) - 12); yield* ajouter(inst, NOTE(a.b) - 5); }
      }
    }
    for(const [, , n] of mo.melodie){
      if(id === "bibliotheque") yield* ajouter("piano", n);
      if(id === "sceaux") yield* ajouter("harpe", NOTE(n) + 12);
      if(id === "taverne"){ yield* ajouter("luth", n); yield* ajouter("luth", NOTE(n) - 12); }
    }
  };
}

function morceauVoulu(){
  const r = reglage("morceau");
  return MORCEAUX[r] ? r : null; /* null = enchaîner */
}
function jouerMesure(m, t){
  const mo = MORCEAUX[actuel], L = mo.grille.length, T = 60 / mo.bpm;
  const section = m % L, boucle = Math.floor(m / L) % 4;
  mo.jouer({ t, T, a: mo.grille[section], boucle, section });
  const voix = mo.voixMelodie(boucle);
  if(voix) for(const [mm, temps, note, d] of mo.melodie) if(mm === section) voix(note, t + temps * T, d * T);
}
function planifier(){
  while(prochaine < ctx.currentTime + .8){
    const mo = MORCEAUX[actuel], L = mo.grille.length;
    /* en mode « enchaîner », on passe au morceau suivant après 4 tours */
    if(!morceauVoulu() && mesure >= L * 4){
      actuel = ORDRE[(ORDRE.indexOf(actuel) + 1) % ORDRE.length];
      mesure = 0;
      prochaine += 2.5; /* un souffle entre deux morceaux */
      prechauffer(MORCEAUX[actuel]);
      continue;
    }
    jouerMesure(mesure, prochaine);
    sessionStorage.setItem("grimoiresMorceau", JSON.stringify({ actuel, mesure }));
    mesure++;
    prochaine += 4 * 60 / mo.bpm;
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
  envoiReverbe = ctx.createGain();
  envoiReverbe.connect(reverbe);
  /* reprend là où la page précédente s'était arrêtée */
  let repris = null;
  try{ repris = JSON.parse(sessionStorage.getItem("grimoiresMorceau")); }catch{}
  const voulu = morceauVoulu();
  if(repris && MORCEAUX[repris.actuel] && (!voulu || voulu === repris.actuel)){ actuel = repris.actuel; mesure = repris.mesure + 1; }
  else { actuel = voulu || ORDRE[0]; mesure = 0; }
  prechauffer(MORCEAUX[actuel]);
  prochaine = ctx.currentTime + .35;
  planifier();
  minuteur = setInterval(planifier, 150);
}
export function arreterMusique(){
  if(!enCours) return;
  enCours = false;
  clearInterval(minuteur);
  const s = sortieMusique, r = envoiReverbe;
  s.gain.cancelScheduledValues(ctx.currentTime);
  s.gain.setTargetAtTime(0, ctx.currentTime, .4);
  r.gain.setTargetAtTime(0, ctx.currentTime, .4);
  setTimeout(() => { s.disconnect(); r.disconnect(); }, 2500);
}
export function changerMorceau(){
  sessionStorage.removeItem("grimoiresMorceau");
  if(!enCours) return;
  arreterMusique();
  setTimeout(demarrerMusique, 900);
}
export const musiqueEnCours = () => enCours;
export const morceauEnCours = () => actuel && MORCEAUX[actuel].nom;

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
