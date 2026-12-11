import { contexte, sortieEffets, reglage, regler } from "./audio.js";
/* Effets visuels et sonores communs : braises en fond, explosions de
   particules, rayons de lumière, tremblement d'écran, sons de synthèse
   (aucun fichier audio à charger). */

/* ---------- fond animé : braises qui montent ---------- */
export function fondAnime(){
  if(document.getElementById("braises")) return;
  const c = Object.assign(document.createElement("canvas"), { id: "braises" });
  document.body.prepend(c);
  const ctx = c.getContext("2d");
  let w, h;
  const taille = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
  taille(); addEventListener("resize", taille);
  const couleurs = ["#ffb21f", "#ff5a3c", "#d8b25a", "#b057ff"];
  const p = Array.from({ length: Math.min(70, Math.floor(innerWidth / 18)) }, () => nouvelle(true));
  function nouvelle(debut){
    return { x: Math.random() * w, y: debut ? Math.random() * h : h + 10, r: Math.random() * 2 + .4,
      v: Math.random() * .6 + .2, o: Math.random() * Math.PI * 2, c: couleurs[Math.floor(Math.random() * couleurs.length)], a: Math.random() * .6 + .2 };
  }
  (function boucle(t){
    ctx.clearRect(0, 0, w, h);
    for(let i = 0; i < p.length; i++){
      const b = p[i];
      b.y -= b.v; b.x += Math.sin(t / 1500 + b.o) * .3;
      if(b.y < -10) p[i] = nouvelle(false);
      ctx.globalAlpha = b.a * (.6 + .4 * Math.sin(t / 400 + b.o));
      ctx.fillStyle = b.c; ctx.shadowColor = b.c; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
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
function animer(){
  if(enMarche) return;
  enMarche = true;
  (function boucle(){
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    particules = particules.filter(p => p.vie > 0);
    for(const p of particules){
      p.vie -= 1; p.x += p.vx + (p.ondule ? Math.sin(p.vie / 12 + (p.phase || 0)) * p.ondule : 0); p.y += p.vy; p.vy += p.g;
      const fr = p.frein ?? .985; p.vx *= fr; p.vy *= fr; p.rot += p.vr;
      const a = Math.max(0, p.vie / p.vieMax);
      cctx.globalAlpha = a; cctx.fillStyle = p.c; cctx.shadowColor = p.c; cctx.shadowBlur = 12;
      cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.rot);
      if(p.forme === "etoile"){ etoile(cctx, p.r * (0.6 + a * .4)); }
      else if(p.forme === "plume"){ cctx.beginPath(); cctx.ellipse(0, 0, p.r * .35, p.r, 0, 0, Math.PI * 2); cctx.fill(); }
      else if(p.forme === "piece"){ cctx.scale(Math.abs(Math.sin(p.vie / 6)) + .1, 1); cctx.beginPath(); cctx.arc(0, 0, p.r, 0, Math.PI * 2); cctx.fill(); }
      else if(p.forme === "eclat"){ cctx.beginPath(); cctx.moveTo(0, -p.r * 1.6); cctx.lineTo(p.r * .5, 0); cctx.lineTo(0, p.r * 1.6); cctx.lineTo(-p.r * .5, 0); cctx.closePath(); cctx.fill(); }
      else{ cctx.beginPath(); cctx.arc(0, 0, p.r * a + .3, 0, Math.PI * 2); cctx.fill(); }
      cctx.restore();
    }
    if(particules.length) requestAnimationFrame(boucle);
    else{ cctx.clearRect(0, 0, innerWidth, innerHeight); enMarche = false; }
  })();
}
function etoile(c, r){
  c.beginPath();
  for(let i = 0; i < 8; i++){ const rr = i % 2 ? r * .35 : r; const a = i * Math.PI / 4; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

/* Explosion de particules depuis un point (coordonnées écran). */
export function explosion(x, y, { couleurs = ["#ffd47a"], nombre = 60, force = 8, gravite = .12, etoiles = .3, taille = 3 } = {}){
  assurerCalque();
  for(let i = 0; i < nombre; i++){
    const a = Math.random() * Math.PI * 2, v = Math.random() * force + force * .2;
    const vie = 40 + Math.random() * 50;
    particules.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * .2, g: gravite,
      r: Math.random() * taille + 1, c: couleurs[i % couleurs.length], vie, vieMax: vie,
      forme: Math.random() < etoiles ? "etoile" : "rond", rot: Math.random() * 6, vr: (Math.random() - .5) * .3 });
  }
  animer();
}

/* Pluie d'étincelles depuis une ligne (déchirure du booster). */
export function etincellesLigne(x1, x2, y, couleurs = ["#ffd47a", "#fff"]){
  assurerCalque();
  for(let i = 0; i < 70; i++){
    const vie = 30 + Math.random() * 30;
    particules.push({ x: x1 + Math.random() * (x2 - x1), y, vx: (Math.random() - .5) * 4, vy: -Math.random() * 7 - 1, g: .25,
      r: Math.random() * 2 + .5, c: couleurs[i % couleurs.length], vie, vieMax: vie, forme: "rond", rot: 0, vr: 0 });
  }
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
  for(const p of liste){
    p.vieMax = p.vie; p.rot ??= Math.random() * 6; p.vr ??= (Math.random() - .5) * .2;
    p.g ??= 0; p.forme ??= "rond"; p.frein ??= .985;
    particules.push(p);
  }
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
      frein: 1, r: aleat(1, 3), c: choisir(couleurs), vie };
  }));
}

/* Pluie depuis le haut de l'écran : plumes, pièces d'or, cendres. */
export function pluie(couleurs, { nombre = 80, forme = "rond", vitesse = 2, ondule = 1.5, duree = 220 } = {}){
  emettre(Array.from({ length: nombre }, () => ({
    x: aleat(0, innerWidth), y: aleat(-200, -10), vx: aleat(-.5, .5), vy: aleat(vitesse * .5, vitesse * 1.3),
    g: .01, frein: 1, r: forme === "plume" ? aleat(5, 9) : forme === "piece" ? aleat(4, 7) : aleat(1, 3),
    c: choisir(couleurs), vie: duree * aleat(.7, 1.2), forme, ondule, phase: Math.random() * 6
  })));
}

/* Flammes / fumée qui montent autour d'un rectangle. */
export function flammes(rect, couleurs, { nombre = 120, hauteur = 1, forme = "rond", taille = 4 } = {}){
  emettre(Array.from({ length: nombre }, () => {
    const cote = Math.random();
    const x = cote < .5 ? aleat(rect.left - 20, rect.right + 20) : (cote < .75 ? rect.left : rect.right) + aleat(-15, 15);
    const y = cote < .5 ? rect.bottom + aleat(-10, 10) : aleat(rect.top, rect.bottom);
    return { x, y, vx: aleat(-.6, .6), vy: -aleat(1.5, 4) * hauteur, g: -.02, frein: .99, r: aleat(taille * .5, taille * 1.5),
      c: choisir(couleurs), vie: aleat(40, 90), forme, ondule: .6, phase: Math.random() * 6 };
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
  const a = document.createElement("div");
  a.className = `annonce ${style}`;
  a.textContent = texte;
  a.dataset.texte = texte;
  a.style.setProperty("--c", couleur);
  document.body.append(a);
  setTimeout(() => a.remove(), style === "a-interdite" || style === "a-divine" ? 2800 : 1900);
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
