import { contexte, sortieEffets, reglage, regler } from "./audio.js";
/* Effets visuels et sonores communs : braises en fond, explosions de
   particules, rayons de lumière, tremblement d'écran, sons de synthèse
   (aucun fichier audio à charger). */

/* ---------- sprites lumineux pré-rendus ----------
   Chaque particule est une petite image dessinée une seule fois par couleur
   (halo, étincelle à quatre branches, plume, pièce, éclat, fumée), puis
   posée en mode additif : les lumières s'additionnent comme de vraies lueurs. */
const SPRITES = new Map();
const T = 64;
function rgb(c){
  if(c.startsWith("#")){
    let h = c.slice(1);
    if(h.length === 3) h = [...h].map(x => x + x).join("");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  return [255, 255, 255];
}
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;
const sombre = (c) => { const [r, g, b] = rgb(c); return (r * .3 + g * .59 + b * .11) < 70; };
function sprite(type, couleur){
  const cle = type + couleur;
  let s = SPRITES.get(cle);
  if(s) return s;
  s = document.createElement("canvas");
  s.width = s.height = T;
  const c = s.getContext("2d"), k = rgb(couleur), m = T / 2;
  if(type === "lueur"){
    const g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.12, rgba(k, 1)); g.addColorStop(.35, rgba(k, .45)); g.addColorStop(1, rgba(k, 0));
    c.fillStyle = g; c.fillRect(0, 0, T, T);
  }else if(type === "etincelle"){
    const g = c.createRadialGradient(m, m, 0, m, m, m * .45);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.3, rgba(k, .8)); g.addColorStop(1, rgba(k, 0));
    c.fillStyle = g; c.fillRect(0, 0, T, T);
    for(const [l, e, a] of [[m, 2.2, 0], [m, 2.2, Math.PI / 2], [m * .55, 1.4, Math.PI / 4], [m * .55, 1.4, -Math.PI / 4]]){
      c.save(); c.translate(m, m); c.rotate(a);
      const lg = c.createLinearGradient(-l, 0, l, 0);
      lg.addColorStop(0, rgba(k, 0)); lg.addColorStop(.5, "rgba(255,255,255,1)"); lg.addColorStop(1, rgba(k, 0));
      c.fillStyle = lg; c.beginPath(); c.ellipse(0, 0, l, e, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  }else if(type === "plume"){
    c.translate(m, m);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, m * .9);
    g.addColorStop(0, rgba(k, .95)); g.addColorStop(.6, rgba(k, .5)); g.addColorStop(1, rgba(k, 0));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, m * .32, m * .92, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -m * .85); c.quadraticCurveTo(2, 0, 0, m * .85); c.stroke();
  }else if(type === "piece"){
    c.translate(m, m);
    const g = c.createRadialGradient(-m * .25, -m * .3, 2, 0, 0, m * .8);
    g.addColorStop(0, "#fffbe0"); g.addColorStop(.35, couleur); g.addColorStop(.85, rgba(k.map(x => x * .55), 1)); g.addColorStop(1, rgba(k.map(x => x * .35), 1));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, m * .78, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,248,210,.9)"; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, m * .55, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "rgba(255,255,255,.9)"; c.font = `700 ${m * .7}px Cinzel, serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("✦", 0, 2);
  }else if(type === "eclat"){
    c.translate(m, m);
    const g = c.createLinearGradient(0, -m, 0, m);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.5, rgba(k, 1)); g.addColorStop(1, rgba(k.map(x => x * .4), 1));
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -m * .9); c.lineTo(m * .3, m * .1); c.lineTo(0, m * .9); c.lineTo(-m * .22, -m * .05); c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 1; c.stroke();
  }else if(type === "fumee"){
    const g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, rgba(k, .55)); g.addColorStop(.5, rgba(k, .25)); g.addColorStop(1, rgba(k, 0));
    c.fillStyle = g; c.fillRect(0, 0, T, T);
  }
  SPRITES.set(cle, s);
  return s;
}

/* ---------- fond animé : braises qui montent ---------- */
export function fondAnime(){
  if(document.getElementById("braises")) return;
  const c = Object.assign(document.createElement("canvas"), { id: "braises" });
  document.body.prepend(c);
  const ctx = c.getContext("2d");
  let w, h;
  const taille = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
  taille(); addEventListener("resize", taille);
  const couleurs = ["#ffb21f", "#ff7a3c", "#d8b25a", "#b057ff"];
  const p = Array.from({ length: Math.min(60, Math.floor(innerWidth / 22)) }, () => nouvelle(true));
  function nouvelle(debut){
    return { x: Math.random() * w, y: debut ? Math.random() * h : h + 10, r: Math.random() * 5 + 3,
      v: Math.random() * .5 + .15, o: Math.random() * Math.PI * 2, c: couleurs[Math.floor(Math.random() * couleurs.length)], a: Math.random() * .5 + .25 };
  }
  let avant = 0;
  (function boucle(t){
    const dt = Math.min(3, (t - avant) / 16.67 || 1); avant = t;
    /* beaucoup de cartes à l'écran : on ne dessine plus rien (le canvas est masqué en fondu) */
    if(document.documentElement.classList.contains("beaucoup-cartes")){ if(!c._vide){ ctx.clearRect(0, 0, w, h); c._vide = true; } return requestAnimationFrame(boucle); }
    c._vide = false;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for(let i = 0; i < p.length; i++){
      const b = p[i];
      b.y -= b.v * dt; b.x += Math.sin(t / 1500 + b.o) * .3 * dt;
      if(b.y < -10) p[i] = nouvelle(false);
      ctx.globalAlpha = b.a * (.55 + .45 * Math.sin(t / 500 + b.o));
      ctx.drawImage(sprite("lueur", b.c), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    requestAnimationFrame(boucle);
  })(0);
}

/* ---------- calque d'effets plein écran ---------- */
let calque, cctx, particules = [], enMarche = false;
function assurerCalque(){
  if(calque) return;
  calque = Object.assign(document.createElement("canvas"), { id: "calque-fx" });
  document.body.append(calque);
  cctx = calque.getContext("2d");
  const taille = () => { calque.width = innerWidth * devicePixelRatio; calque.height = innerHeight * devicePixelRatio; cctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); };
  taille(); addEventListener("resize", taille);
}
const PLAFOND = 1400; /* au-delà, on remplace les plus anciennes : la fluidité d'abord */
function ajouter(p){
  /* « Animations réduites » : on garde à peine un tiers des particules */
  if(document.documentElement.classList.contains("reduit") && Math.random() < .65) return;
  if(particules.length >= PLAFOND) particules.shift();
  particules.push(p);
}
function animer(){
  if(enMarche) return;
  enMarche = true;
  let avant = performance.now();
  (function boucle(t){
    const dt = Math.min(3, (t - avant) / 16.67); avant = t;
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    let n = 0;
    for(const p of particules){
      p.vie -= dt;
      if(p.vie <= 0) continue;
      particules[n++] = p;
      const fr = Math.pow(p.frein, dt);
      p.vx *= fr; p.vy *= fr;
      p.vy += p.g * dt;
      p.x += (p.vx + (p.ondule ? Math.sin(p.vie / 12 + p.phase) * p.ondule : 0)) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const a = p.vie / p.vieMax;             /* 1 → 0 */
      const entree = Math.min(1, (1 - a) * 10); /* apparition très brève */
      let alpha = Math.min(1, a * 2.2) * entree;
      let r = p.r;
      const f = p.forme;
      if(f === "etoile") r *= .55 + .45 * Math.abs(Math.sin(p.vie * .18 + p.phase));
      else if(f === "flamme"){ r *= 1 + (1 - a) * 1.6; alpha *= .7; }
      else if(f === "fumee"){ r *= 1 + (1 - a) * 2.5; alpha *= .5; }
      else if(f === "eclair"){ r *= a; }
      else if(f === "rond") r *= .4 + a * .6;
      if(alpha <= .01) continue;
      cctx.globalAlpha = alpha;
      cctx.globalCompositeOperation = p.sombre || f === "piece" || f === "fumee" ? "source-over" : "lighter";
      if(f === "trainee"){
        /* étincelle étirée dans le sens de sa course */
        const v = Math.hypot(p.vx, p.vy), l = Math.max(r * 2, Math.min(70, v * 4.5)) * (.5 + a * .5);
        cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(Math.atan2(p.vy, p.vx));
        cctx.drawImage(sprite("lueur", p.c), -l, -r, l * 1.4, r * 2);
        cctx.restore();
      }else if(f === "piece"){
        cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.rot * .3);
        cctx.scale(Math.max(.08, Math.abs(Math.sin(p.vie / 7 + p.phase))), 1);
        cctx.drawImage(sprite("piece", p.c), -r, -r, r * 2, r * 2);
        cctx.restore();
      }else if(f === "plume" || f === "eclat"){
        cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.rot);
        cctx.drawImage(sprite(f, p.c), -r, -r, r * 2, r * 2);
        cctx.restore();
      }else{
        const type = f === "etoile" ? "etincelle" : f === "fumee" ? "fumee" : "lueur";
        const d = f === "etoile" ? r * 3.2 : r * 2;
        cctx.drawImage(sprite(type, p.c), p.x - d / 2, p.y - d / 2, d, d);
      }
    }
    particules.length = n;
    cctx.globalAlpha = 1; cctx.globalCompositeOperation = "source-over";
    if(particules.length) requestAnimationFrame(boucle);
    else{ cctx.clearRect(0, 0, innerWidth, innerHeight); enMarche = false; }
  })(avant);
}
function particule(o){
  const p = { vx: 0, vy: 0, g: 0, frein: .985, rot: Math.random() * 6, vr: (Math.random() - .5) * .2, forme: "rond", ondule: 0, phase: Math.random() * 6.28, ...o };
  p.vieMax = p.vie;
  if(p.forme === "rond") p.forme = "lueur";
  p.sombre = sombre(p.c) && p.forme !== "piece";
  if(p.sombre && p.forme === "lueur") p.forme = "fumee";
  return p;
}

/* Explosion de particules depuis un point (coordonnées écran) :
   un éclair central, des étincelles qui filent, des lueurs qui flottent
   et quelques étoiles qui scintillent plus longtemps. */
export function explosion(x, y, { couleurs = ["#ffd47a"], nombre = 60, force = 8, gravite = .12, etoiles = .3, taille = 3 } = {}){
  assurerCalque();
  ajouter(particule({ x, y, r: 40 + force * 9 + taille * 6, c: couleurs[0], vie: 16, forme: "lueur", frein: 1 }));
  ajouter(particule({ x, y, r: 18 + force * 3, c: "#ffffff", vie: 10, forme: "lueur", frein: 1 }));
  for(let i = 0; i < nombre; i++){
    const a = Math.random() * Math.PI * 2, c = couleurs[i % couleurs.length];
    const tirage = Math.random();
    if(tirage < etoiles * .45){
      const v = Math.random() * force * .7 + force * .45, vie = 50 + Math.random() * 50;
      ajouter(particule({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, g: gravite * .15, frein: .955, r: taille * (1.6 + Math.random() * 1.8), c, vie, forme: "etoile" }));
    }else if(tirage < .62){
      const v = Math.random() * force * 1.6 + force * .5, vie = 28 + Math.random() * 34;
      ajouter(particule({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravite * .6, frein: .93, r: taille * (.35 + Math.random() * .5) + .6, c: Math.random() < .25 ? "#ffffff" : c, vie, forme: "trainee" }));
    }else{
      const v = Math.random() * force * .8 + force * .4, vie = 34 + Math.random() * 40;
      ajouter(particule({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * .1, g: gravite * .25, frein: .96, r: taille * (1.2 + Math.random() * 2.2), c, vie, forme: "lueur" }));
    }
  }
  animer();
}

/* Pluie d'étincelles depuis une ligne (déchirure du booster). */
export function etincellesLigne(x1, x2, y, couleurs = ["#ffd47a", "#fff"]){
  assurerCalque();
  for(let i = 0; i < 60; i++){
    const vie = 24 + Math.random() * 30;
    ajouter(particule({ x: x1 + Math.random() * (x2 - x1), y, vx: (Math.random() - .5) * 5, vy: -Math.random() * 7 - 1.5, g: .28, frein: .97,
      r: Math.random() * 1.4 + .8, c: couleurs[i % couleurs.length], vie, forme: "trainee" }));
  }
  for(let i = 0; i < 10; i++) ajouter(particule({ x: x1 + Math.random() * (x2 - x1), y, vx: (Math.random() - .5) * 2, vy: -Math.random() * 2, g: .02, frein: .96, r: 4 + Math.random() * 4, c: couleurs[0], vie: 40, forme: "etoile" }));
  animer();
}

/* Rayons de lumière tournants derrière un élément. */
export function rayons(el, couleur, { duree = 2200, intensite = 1 } = {}){
  const r = document.createElement("div");
  r.className = "rayons";
  r.style.setProperty("--c", couleur);
  r.style.setProperty("--i", intensite);
  const b = el.getBoundingClientRect();
  Object.assign(r.style, { left: `${b.left + b.width / 2}px`, top: `${b.top + b.height / 2}px` });
  document.body.append(r);
  setTimeout(() => r.classList.add("fin"), duree - 600);
  setTimeout(() => r.remove(), duree);
}

export function flash(couleur = "#fff", duree = 500){
  const f = document.createElement("div");
  f.className = "flash";
  f.style.background = couleur;
  f.style.animationDuration = `${duree}ms`;
  document.body.append(f);
  setTimeout(() => f.remove(), duree);
}

export function secousse(force = 1){
  document.body.style.setProperty("--secousse", force);
  document.body.classList.remove("secoue");
  void document.body.offsetWidth;
  document.body.classList.add("secoue");
  setTimeout(() => document.body.classList.remove("secoue"), 600);
}

/* Grand texte qui s'écrase à l'écran (« MYTHIQUE ! »). */
export function annonce(texte, couleur){
  const a = document.createElement("div");
  a.className = "annonce";
  a.textContent = texte;
  a.style.setProperty("--c", couleur);
  document.body.append(a);
  setTimeout(() => a.remove(), 1900);
}

/* ---------- sons (Web Audio, synthétisés) ---------- */
/* passent par le bus « effets » d'audio.js : un seul réglage de volume pour tout le site */
export const sonActif = () => reglage("son") === "1";
export function basculerSon(){ regler("son", sonActif() ? "0" : "1"); return sonActif(); }
function ac(){ return sortieEffets() ? contexte() : null; }
function note(freq, debut, duree, { type = "sine", vol = .15, glisse = null } = {}){
  const a = ac(); if(!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime + debut);
  if(glisse) o.frequency.exponentialRampToValueAtTime(glisse, a.currentTime + debut + duree);
  g.gain.setValueAtTime(0, a.currentTime + debut);
  g.gain.linearRampToValueAtTime(vol, a.currentTime + debut + .02);
  g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + debut + duree);
  o.connect(g).connect(sortieEffets());
  o.start(a.currentTime + debut); o.stop(a.currentTime + debut + duree + .05);
}
function bruit(duree, { vol = .2, filtre = 2000, debut = 0 } = {}){
  const a = ac(); if(!a) return;
  const buf = a.createBuffer(1, a.sampleRate * duree, a.sampleRate);
  const d = buf.getChannelData(0);
  for(let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = "bandpass"; f.frequency.value = filtre; g.gain.value = vol;
  s.connect(f).connect(g).connect(sortieEffets());
  s.start(a.currentTime + debut);
}
export const son = {
  dechirure(){ bruit(.45, { vol: .35, filtre: 3200 }); bruit(.25, { vol: .2, filtre: 900, debut: .1 }); },
  whoosh(){ bruit(.35, { vol: .12, filtre: 1200 }); },
  carte(){ note(520, 0, .08, { type: "triangle", vol: .06 }); },
  retourne(){ bruit(.12, { vol: .1, filtre: 2500 }); },
  /* chaque carte retournée monte d'une note : l'ouverture devient une petite mélodie */
  gamme(i, niveau = 0){
    const G = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
    const f = G[Math.min(i, G.length - 1)];
    note(f, 0, .32, { type: "triangle", vol: .07 + niveau * .006 });
    note(f * 2, .02, .18, { type: "sine", vol: .025 });
  },
  dechirer(p){ note(300 + p * 900, 0, .05, { type: "sawtooth", vol: .025 }); bruit(.05, { vol: .05 + p * .07, filtre: 2500 + p * 3000 }); },
  envol(){ bruit(.28, { vol: .14, filtre: 1800 }); note(700, 0, .2, { type: "sine", vol: .04, glisse: 300 }); },
  presage(){ note(55, 0, 1.4, { type: "sine", vol: .3, glisse: 82 }); bruit(.9, { vol: .1, filtre: 400 }); },
  tic(h = 0){ note(620 + h * 1100, 0, .04, { type: "triangle", vol: .04 }); },
  verrou(fort = 1){ note(92, 0, .55, { type: "sine", vol: .26 * fort }); bruit(.2, { vol: .16 * fort, filtre: 650 }); note(740 + fort * 200, 0, .45, { type: "triangle", vol: .06 * fort }); },
  suspense(){ note(110, 0, 1.1, { type: "sawtooth", vol: .05, glisse: 330 }); },
  rarete(niveau){
    const gammes = [[523], [523, 659], [523, 659, 784], [523, 659, 784, 988], [523, 659, 784, 1047], [392, 523, 659, 784, 1047], [262, 392, 523, 659, 784, 1047, 1319], [262, 330, 392, 523, 659, 784, 1047, 1319, 1568], [131, 156, 196, 233, 311, 370, 466, 622]];
    const g = gammes[Math.min(niveau, gammes.length - 1)];
    g.forEach((f, i) => note(f, i * .07, .6 + niveau * .1, { type: niveau >= 8 ? "sawtooth" : niveau >= 5 ? "triangle" : "sine", vol: Math.min(.2, .07 + niveau * .014) }));
    if(niveau >= 5) note(65, 0, 1.4 + (niveau - 5) * .5, { type: "sine", vol: .25 });
    if(niveau >= 8) note(40, 0, 2.5, { type: "square", vol: .08, glisse: 30 });
  }
};

/* ======================================================================
   Primitives pour les mises en scène de révélation (revelations.js)
   ====================================================================== */

/* Particule libre : { x, y, vx, vy, g, r, c, vie, forme, ondule } */
export function emettre(liste){
  assurerCalque();
  for(const p of liste) ajouter(particule(p));
  animer();
}
const aleat = (a, b) => a + Math.random() * (b - a);
const choisir = (t) => t[Math.floor(Math.random() * t.length)];

/* Anneau qui s'élargit depuis un point. */
export function onde(x, y, couleur, { taille = 600, duree = 900, epaisseur = 6, delai = 0 } = {}){
  setTimeout(() => {
    const o = document.createElement("div");
    o.className = "onde";
    Object.assign(o.style, { left: `${x}px`, top: `${y}px`, "--c": couleur });
    o.style.setProperty("--c", couleur);
    o.style.setProperty("--t", `${taille}px`);
    o.style.setProperty("--e", `${epaisseur}px`);
    o.style.animationDuration = `${duree}ms`;
    document.body.append(o);
    setTimeout(() => o.remove(), duree);
  }, delai);
}

/* Éclairs en zigzag qui frappent un point depuis les bords de l'écran. */
export function eclairs(x, y, couleur, nombre = 4){
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "eclairs");
  svg.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
  for(let i = 0; i < nombre; i++){
    const angle = Math.random() * Math.PI * 2, dist = Math.max(innerWidth, innerHeight);
    let px = x + Math.cos(angle) * dist, py = y + Math.sin(angle) * dist;
    const pts = [[px, py]];
    for(let k = 1; k <= 10; k++){
      const f = k / 10;
      pts.push([px + (x - px) * f + aleat(-40, 40) * (1 - f), py + (y - py) * f + aleat(-40, 40) * (1 - f)]);
    }
    const l = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    l.setAttribute("points", pts.map(p => p.join(",")).join(" "));
    l.setAttribute("stroke", couleur);
    l.style.animationDelay = `${i * 60}ms`;
    svg.append(l);
  }
  document.body.append(svg);
  setTimeout(() => svg.remove(), 900);
}

/* Particules aspirées vers un point (tourbillon). */
export function vortex(x, y, couleurs, { nombre = 120, rayon = 320, duree = 60 } = {}){
  emettre(Array.from({ length: nombre }, () => {
    const a = Math.random() * Math.PI * 2, r = rayon * aleat(.6, 1.2);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    const vie = duree * aleat(.7, 1);
    /* vitesse vers le centre + composante tangentielle pour la spirale */
    return { x: px, y: py, vx: (x - px) / vie + Math.cos(a + Math.PI / 2) * 2.5, vy: (y - py) / vie + Math.sin(a + Math.PI / 2) * 2.5,
      frein: 1, r: aleat(1, 2.4), c: choisir(couleurs), vie, forme: Math.random() < .8 ? "trainee" : "etoile" };
  }));
}

/* Pluie depuis le haut de l'écran : plumes, pièces d'or, cendres. */
export function pluie(couleurs, { nombre = 80, forme = "rond", vitesse = 2, ondule = 1.5, duree = 220 } = {}){
  emettre(Array.from({ length: nombre }, () => ({
    x: aleat(0, innerWidth), y: aleat(-200, -10), vx: aleat(-.5, .5), vy: aleat(vitesse * .5, vitesse * 1.3),
    g: .01, frein: 1, r: forme === "plume" ? aleat(7, 12) : forme === "piece" ? aleat(7, 11) : aleat(2, 5),
    c: choisir(couleurs), vie: duree * aleat(.7, 1.2), forme, ondule, phase: Math.random() * 6
  })));
}

/* Flammes / fumée qui montent autour d'un rectangle. */
export function flammes(rect, couleurs, { nombre = 120, hauteur = 1, forme = "rond", taille = 4 } = {}){
  emettre(Array.from({ length: nombre }, () => {
    const cote = Math.random();
    const x = cote < .5 ? aleat(rect.left - 20, rect.right + 20) : (cote < .75 ? rect.left : rect.right) + aleat(-15, 15);
    const y = cote < .5 ? rect.bottom + aleat(-10, 10) : aleat(rect.top, rect.bottom);
    return { x, y, vx: aleat(-.6, .6), vy: -aleat(1.5, 4) * hauteur, g: -.02, frein: .99, r: aleat(taille * 1.2, taille * 2.6),
      c: choisir(couleurs), vie: aleat(40, 80), forme: forme === "rond" ? "flamme" : forme, ondule: .6, phase: Math.random() * 6 };
  }));
}

/* Colonne de lumière qui descend du ciel sur un élément. */
export function pilier(el, couleur, duree = 2200){
  const b = el.getBoundingClientRect();
  const p = document.createElement("div");
  p.className = "pilier";
  p.style.setProperty("--c", couleur);
  Object.assign(p.style, { left: `${b.left + b.width / 2}px`, top: "0px", height: `${b.top + b.height * .45}px`, width: `${b.width * 1.2}px` });
  document.body.append(p);
  setTimeout(() => p.classList.add("fin"), duree - 500);
  setTimeout(() => p.remove(), duree);
}

/* Auréole au-dessus d'un élément. */
export function aureole(el, couleur, duree = 3000){
  const b = el.getBoundingClientRect();
  const h = document.createElement("div");
  h.className = "aureole";
  h.style.setProperty("--c", couleur);
  Object.assign(h.style, { left: `${b.left + b.width / 2}px`, top: `${b.top - 10}px`, width: `${b.width * .8}px` });
  document.body.append(h);
  setTimeout(() => h.remove(), duree);
}

/* Fissures qui lézardent l'écran depuis un point. */
export function fissures(x, y, couleur = "#ff3cf0"){
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "fissures");
  svg.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
  for(let i = 0; i < 14; i++){
    let a = (i / 14) * Math.PI * 2 + aleat(-.2, .2), px = x, py = y;
    const pts = [[px, py]];
    const longueur = aleat(.4, 1) * Math.max(innerWidth, innerHeight) * .7;
    for(let d = 0; d < longueur; d += aleat(25, 60)){
      a += aleat(-.45, .45);
      px += Math.cos(a) * 40; py += Math.sin(a) * 40;
      pts.push([px, py]);
    }
    const l = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    l.setAttribute("points", pts.map(p => p.join(",")).join(" "));
    l.setAttribute("stroke", couleur);
    l.style.animationDelay = `${i * 25}ms`;
    svg.append(l);
  }
  document.body.append(svg);
  setTimeout(() => svg.remove(), 2600);
}

/* Trou noir qui grossit puis implose. */
export function trouNoir(x, y, duree = 1400){
  const t = document.createElement("div");
  t.className = "trou-noir";
  Object.assign(t.style, { left: `${x}px`, top: `${y}px` });
  t.style.animationDuration = `${duree}ms`;
  document.body.append(t);
  setTimeout(() => t.remove(), duree);
}

/* Voile plein écran d'une couleur (montée lente, contrairement au flash). */
export function voile(couleur, { montee = 800, tenue = 300, descente = 900 } = {}){
  const v = document.createElement("div");
  v.className = "voile-fx";
  v.style.background = couleur;
  document.body.append(v);
  v.animate([{ opacity: 0 }, { opacity: 1, offset: montee / (montee + tenue + descente) }, { opacity: 1, offset: (montee + tenue) / (montee + tenue + descente) }, { opacity: 0 }],
    { duration: montee + tenue + descente, easing: "ease-in-out" });
  setTimeout(() => v.remove(), montee + tenue + descente);
}

/* Grand titre, avec une variante de style par rareté. */
export function annonceStyle(texte, couleur, style = ""){
  const duree = ["a-interdite", "a-divine", "a-secret"].includes(style) ? 2800 : 2100;
  const b = document.createElement("div");
  b.className = `annonce-bandeau ${style}`;
  b.style.setProperty("--c", couleur);
  b.style.animationDuration = `${duree}ms`;
  b.innerHTML = "<i></i><i></i>";
  const a = document.createElement("div");
  a.className = `annonce ${style}`;
  a.textContent = texte;
  a.dataset.texte = texte;
  a.style.setProperty("--c", couleur);
  document.body.append(b, a);
  /* quelques étincelles qui filent le long du bandeau */
  const y = innerHeight * .22 + Math.min(innerWidth * .04, 48);
  emettre(Array.from({ length: 26 }, (_, i) => {
    const dir = i % 2 ? 1 : -1;
    return { x: innerWidth / 2 + aleat(-60, 60), y: y + aleat(-6, 6), vx: dir * aleat(6, 16), vy: aleat(-.6, .6), frein: .955,
      r: aleat(1, 2.2), c: i % 3 ? couleur : "#ffffff", vie: aleat(30, 55), forme: "trainee" };
  }));
  setTimeout(() => { a.remove(); b.remove(); }, duree);
}

/* Étincelles qui naissent tout autour du cadre d'une carte et s'en échappent. */
export function contour(el, couleurs, { nombre = 60, force = 1.4, etoiles = .35, taille = 2.4 } = {}){
  const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  emettre(Array.from({ length: nombre }, () => {
    const t = Math.random() * 2 * (b.width + b.height);
    let x, y;
    if(t < b.width){ x = b.left + t; y = b.top; }
    else if(t < b.width + b.height){ x = b.right; y = b.top + t - b.width; }
    else if(t < 2 * b.width + b.height){ x = b.right - (t - b.width - b.height); y = b.bottom; }
    else { x = b.left; y = b.bottom - (t - 2 * b.width - b.height); }
    const a = Math.atan2(y - cy, x - cx), v = aleat(.4, 1.6) * force;
    const etoile = Math.random() < etoiles;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .4, g: -.01, frein: .975, r: etoile ? aleat(taille * 1.3, taille * 2.4) : aleat(taille * .6, taille * 1.4),
      c: choisir(couleurs), vie: aleat(45, 95), forme: etoile ? "etoile" : "lueur" };
  }));
}

/* Sons supplémentaires */
export const sonFx = {
  poussiere(){ bruit(.18, { vol: .08, filtre: 600 }); },
  clochette(){ note(1319, 0, .4, { vol: .06 }); note(1760, .06, .5, { vol: .05 }); },
  onde(){ note(220, 0, .5, { type: "sine", vol: .15, glisse: 110 }); },
  zap(){ for(let i = 0; i < 4; i++) bruit(.06, { vol: .25, filtre: 5000, debut: i * .07 }); note(880, 0, .25, { type: "square", vol: .04, glisse: 220 }); },
  aspiration(){ note(80, 0, 1.2, { type: "sawtooth", vol: .06, glisse: 900 }); bruit(1.1, { vol: .08, filtre: 1500 }); },
  gong(){ note(98, 0, 3, { vol: .3 }); note(196, 0, 2.5, { vol: .12 }); note(294, .01, 2, { vol: .06 }); },
  coeur(){ [0, .25, .9, 1.15, 1.8, 2.05].forEach(t => note(55, t, .18, { vol: .4 })); },
  choeur(){ [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => { note(f, i * .12, 3, { vol: .05 }); note(f * 1.004, i * .12, 3, { vol: .04 }); }); },
  glitch(){ for(let i = 0; i < 10; i++) bruit(.05, { vol: .3, filtre: aleat(200, 6000), debut: i * aleat(.04, .12) }); note(45, 0, 2.5, { type: "square", vol: .1, glisse: 25 }); },
  explosion(){ bruit(1.2, { vol: .5, filtre: 300 }); note(50, 0, 1.2, { vol: .4, glisse: 30 }); },
  pieces(){ for(let i = 0; i < 12; i++) note(aleat(1800, 3200), i * .06, .12, { type: "triangle", vol: .04 }); }
};
