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
      p.vie -= 1; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .985; p.vy *= .985; p.rot += p.vr;
      const a = Math.max(0, p.vie / p.vieMax);
      cctx.globalAlpha = a; cctx.fillStyle = p.c; cctx.shadowColor = p.c; cctx.shadowBlur = 12;
      cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.rot);
      if(p.forme === "etoile"){ etoile(cctx, p.r * (0.6 + a * .4)); }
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
let audio = null;
export const sonActif = () => localStorage.getItem("grimoiresSon") !== "0";
export function basculerSon(){ localStorage.setItem("grimoiresSon", sonActif() ? "0" : "1"); return sonActif(); }
function ac(){
  if(!sonActif()) return null;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  if(audio.state === "suspended") audio.resume();
  return audio;
}
function note(freq, debut, duree, { type = "sine", vol = .15, glisse = null } = {}){
  const a = ac(); if(!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime + debut);
  if(glisse) o.frequency.exponentialRampToValueAtTime(glisse, a.currentTime + debut + duree);
  g.gain.setValueAtTime(0, a.currentTime + debut);
  g.gain.linearRampToValueAtTime(vol, a.currentTime + debut + .02);
  g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + debut + duree);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + debut); o.stop(a.currentTime + debut + duree + .05);
}
function bruit(duree, { vol = .2, filtre = 2000, debut = 0 } = {}){
  const a = ac(); if(!a) return;
  const buf = a.createBuffer(1, a.sampleRate * duree, a.sampleRate);
  const d = buf.getChannelData(0);
  for(let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = "bandpass"; f.frequency.value = filtre; g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination);
  s.start(a.currentTime + debut);
}
export const son = {
  dechirure(){ bruit(.45, { vol: .35, filtre: 3200 }); bruit(.25, { vol: .2, filtre: 900, debut: .1 }); },
  whoosh(){ bruit(.35, { vol: .12, filtre: 1200 }); },
  carte(){ note(520, 0, .08, { type: "triangle", vol: .06 }); },
  retourne(){ bruit(.12, { vol: .1, filtre: 2500 }); },
  suspense(){ note(110, 0, 1.1, { type: "sawtooth", vol: .05, glisse: 330 }); },
  rarete(niveau){
    const gammes = [[523], [523, 659], [523, 659, 784], [523, 659, 784, 988], [523, 659, 784, 1047], [392, 523, 659, 784, 1047], [262, 392, 523, 659, 784, 1047, 1319], [262, 330, 392, 523, 659, 784, 1047, 1319, 1568], [131, 156, 196, 233, 311, 370, 466, 622]];
    const g = gammes[Math.min(niveau, gammes.length - 1)];
    g.forEach((f, i) => note(f, i * .07, .6 + niveau * .1, { type: niveau >= 8 ? "sawtooth" : niveau >= 5 ? "triangle" : "sine", vol: Math.min(.2, .07 + niveau * .014) }));
    if(niveau >= 5) note(65, 0, 1.4 + (niveau - 5) * .5, { type: "sine", vol: .25 });
    if(niveau >= 8) note(40, 0, 2.5, { type: "square", vol: .08, glisse: 30 });
  }
};
