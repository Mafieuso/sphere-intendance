/* Mise en scène d'une ouverture de booster :
   1. le booster flotte, on le déchire en glissant sur sa bande (ou en cliquant) ;
   2. les cartes sortent du paquet et forment une pile ;
   3. chaque clic retourne la carte du dessus, avec un effet selon sa rareté ;
   4. récapitulatif des 7 cartes. */
import { creerCarte } from "./carte.js";
import { explosion, etincellesLigne, flash, son, secousse, onde } from "./fx.js";
import { incliner } from "./carte.js";
import { jouerRevelation } from "./revelations.js";
import { etoufferMusique } from "./audio.js";
import { meriteChance, etapesChance, compteurChance } from "./chance.js";

const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const centre = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };

export function creerBooster(regles, { sousTitre = "BOOSTER", variante = "" } = {}){
  const b = document.createElement("div");
  b.className = "pack-zone" + (variante ? " pack-" + variante : "");
  b.innerHTML = `
    <div class="pack3d">
      <div class="pack-cartes">${Array.from({ length: 7 }, () => `<div class="mini-dos"></div>`).join("")}</div>
      <div class="pack-corps">
        <div class="pack-art"></div>
        <div class="pack-reflet"></div>
        <div class="pack-texte">
          <span class="ss">${sousTitre}</span>
          <span class="em">♠ ♣ ♦ ♥</span>
          <span class="nm">${regles.JEU.nom.toUpperCase()}</span>
          <span class="ss">${regles.BOOSTER.taille} CARTES</span>
        </div>
      </div>
      <div class="pack-bande"><div class="pack-bande-trace"></div><span>✂</span></div>
      ${variante === "noel" ? `<div class="pack-neige">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${3 + (i % 5)}s;--r:${(i * 0.7) % 4}s"></i>`).join("")}</div>` : ""}
      ${sousTitre !== "BOOSTER" ? `<div class="pack-etiquette">${sousTitre}</div>` : ""}
    </div>
    <p class="consigne">Glisse le long de la bande dorée pour déchirer</p>`;

  const p3d = b.querySelector(".pack3d");
  b.addEventListener("pointermove", (e) => {
    if(b.classList.contains("ouvert")) return;
    const r = p3d.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    p3d.style.setProperty("--ry", `${x * 22}deg`);
    p3d.style.setProperty("--rx", `${-y * 16}deg`);
    p3d.style.setProperty("--mx", `${(x + .5) * 100}%`);
  });
  b.addEventListener("pointerleave", () => { p3d.style.setProperty("--ry", "0deg"); p3d.style.setProperty("--rx", "0deg"); });
  return b;
}

/* Attend que le joueur déchire la bande. Renvoie une promesse. */
export function attendreDechirure(zone){
  return new Promise((resolve) => {
    const bande = zone.querySelector(".pack-bande");
    const trace = zone.querySelector(".pack-bande-trace");
    let actif = false, debut = 0, fini = false, palier = 0;
    /* plus on tire, plus le paquet tremble et laisse filtrer la lumière */
    const progres = (p) => {
      zone.style.setProperty("--prog", p.toFixed(3));
      zone.classList.toggle("tire", p > .02);
      const n = Math.floor(p * 10);
      if(n > palier){ palier = n; son.dechirer(p); }
    };
    const terminer = () => {
      if(fini) return; fini = true;
      trace.style.width = "100%";
      progres(1);
      resolve();
    };
    bande.addEventListener("pointerdown", (e) => { actif = true; debut = e.clientX; bande.setPointerCapture(e.pointerId); son.whoosh(); });
    bande.addEventListener("pointermove", (e) => {
      if(!actif) return;
      const r = bande.getBoundingClientRect();
      const prog = Math.min(1, Math.abs(e.clientX - debut) / (r.width * .7));
      trace.style.width = `${prog * 100}%`;
      progres(prog);
      if(Math.random() < .3) etincellesLigne(e.clientX - 4, e.clientX + 4, r.top + r.height / 2);
      if(prog >= 1) terminer();
    });
    bande.addEventListener("pointerup", () => { actif = false; if(!fini){ trace.style.width = "0%"; palier = 0; progres(0); } });
    /* Un simple clic sur le paquet déchire aussi, pour ceux qui ne glissent pas. */
    zone.querySelector(".pack-corps").addEventListener("click", async () => {
      if(fini) return;
      trace.style.transition = "width .45s ease-in";
      trace.style.width = "100%";
      son.whoosh();
      for(let i = 1; i <= 9; i++){ await attendre(50); progres(i / 10); }
      terminer();
    });
  });
}

/* Déchirure, sortie des cartes. Renvoie quand la pile est prête. */
export async function ouvrirPaquet(zone){
  const p3d = zone.querySelector(".pack3d");
  const bande = zone.querySelector(".pack-bande");
  const r = bande.getBoundingClientRect();
  son.dechirure();
  etincellesLigne(r.left, r.right, r.top + r.height / 2, ["#ffd47a", "#fff", "#ff8a3c"]);
  flash("#ffd47a", 350);
  zone.classList.add("ouvert");
  bande.classList.add("arrachee");
  await attendre(250);
  zone.classList.add("lumiere");
  /* pressentiment : la lumière qui sort du paquet a la couleur de la meilleure carte */
  const lueur = zone.style.getPropertyValue("--lueur") || "#ffd47a";
  const niveau = Number(zone.dataset.niveau || 0);
  explosion(r.left + r.width / 2, r.top + r.height, { couleurs: ["#fff", lueur], nombre: 40 + niveau * 8, force: 6, gravite: .05 });
  if(niveau >= 5){
    /* grande carte dans le paquet : il tremble et rugit avant de s'ouvrir */
    zone.classList.add("presage");
    son.presage();
    secousse(.4 + (niveau - 5) * .25);
    onde(r.left + r.width / 2, r.top + r.height, lueur, { taille: 500 + niveau * 60, duree: 900, epaisseur: 4 });
    await attendre(500 + (niveau - 5) * 150);
  }
  await attendre(500);
  zone.classList.add("sortie");
  son.whoosh();
  await attendre(900);
  zone.classList.add("tombe");
  await attendre(500);
  p3d.remove();
  zone.querySelector(".consigne")?.remove();
}

/* Pile de cartes à retourner une par une. */
export function revelation({ scene, tirage, catalogue, regles, onFin }){
  const rarIndex = Object.fromEntries(regles.RARETES.map((r, i) => [r.id, i]));
  const pile = document.createElement("div");
  pile.className = "pile";
  const barre = document.createElement("div");
  barre.className = "barre-tirage";
  const aide = document.createElement("p");
  aide.className = "consigne";
  aide.textContent = "Clique sur la carte pour la retourner";
  /* une pastille par carte : on voit où on en est, et la couleur de ce qu'on a eu */
  const pastilles = document.createElement("div");
  pastilles.className = "pastilles-tirage";
  pastilles.innerHTML = tirage.map(() => "<i></i>").join("");
  scene.append(pastilles, pile, aide, barre);
  const pas = [...pastilles.children];
  const majPastilles = () => pas.forEach((p, i) => p.classList.toggle("ici", i === index));

  const slots = tirage.map((t, i) => {
    const c = catalogue[t.carteId];
    const rar = regles.RARETES[rarIndex[c.rarete]];
    const s = document.createElement("div");
    s.className = "slot";
    s.style.zIndex = 100 - i;
    s.style.setProperty("--rc", rar.couleur);
    s.style.setProperty("--d", `${i * 70}ms`);
    s.style.setProperty("--rot", `${(Math.random() - .5) * 6}deg`);
    s.innerHTML = `<div class="dos"><span>${regles.JEU.nom[0]}</span></div>`;
    s.prepend(creerCarte(c, regles, { finition: t.finition, inclinaison: false }));
    s._info = { t, c, rar, niveau: rarIndex[c.rarete] };
    pile.append(s);
    return s;
  });

  let index = 0, occupe = false, glisse = false;
  const resultat = [];
  /* le dos de la carte du dessus laisse deviner sa rareté (à partir de Rare) */
  const presager = () => {
    const s = slots[index];
    if(s && s._info.niveau >= 2) s.classList.add("presage", "presage-" + Math.min(4, s._info.niveau - 1));
  };
  setTimeout(presager, 700);
  majPastilles();

  async function retourner(s, rapide = false){
    const { t, c, rar } = s._info;
    s.classList.add("actif");
    if(s._info.niveau >= 5) etoufferMusique(3 + s._info.niveau - 5);
    /* très bonne carte : on montre d'abord sa chance de tirage, qui s'effondre étape par étape */
    let fermer = null;
    if(meriteChance(c, t, regles)) fermer = await compteurChance(s, etapesChance({ c, t, regles, catalogue }), { rapide });
    s.classList.remove("presage");
    son.gamme(index, s._info.niveau);
    await jouerRevelation(s, { rarete: c.rarete, finition: t.finition, couleur: rar.couleur, rar, rapide });
    fermer?.();
    /* éclat qui balaie la carte, puis elle suit la souris */
    const carteEl = s.querySelector(".carte");
    carteEl.classList.add("balayee");
    if(!rapide) incliner(carteEl);
    const p = pas[index];
    if(p){ p.style.setProperty("--pc", rar.couleur); p.classList.add("vue", "niv-" + Math.min(8, s._info.niveau)); }
    if(t.nouvelle) s.insertAdjacentHTML("beforeend", `<span class="badge-nouvelle">NOUVELLE</span>`);
  }

  async function ranger(s, envole = false){
    if(!envole){ s.classList.add("range"); son.carte(); }
    const mini = document.createElement("div");
    mini.className = "mini";
    mini.style.setProperty("--rc", s._info.rar.couleur);
    mini.title = s._info.c.nom;
    mini.append(creerCarte(s._info.c, regles, { finition: s._info.t.finition, inclinaison: false }));
    barre.append(mini);
    resultat.push(s._info);
    await attendre(envole ? 120 : 380);
    s.remove();
    /* après l'incrément fait par l'appelant */
    setTimeout(() => { presager(); majPastilles(); }, 0);
  }

  /* glisser la carte retournée sur le côté pour passer à la suivante */
  let x0 = 0, y0 = 0, t0 = 0, enGlisse = null;
  pile.addEventListener("pointerdown", (e) => {
    const s = slots[index];
    if(occupe || !s || !s.classList.contains("visible")) return;
    enGlisse = s; x0 = e.clientX; y0 = e.clientY; t0 = performance.now();
    s.style.transition = "none";
    pile.setPointerCapture(e.pointerId);
  });
  pile.addEventListener("pointermove", (e) => {
    if(!enGlisse) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    enGlisse.style.translate = `${dx}px ${dy * .4}px`;
    enGlisse.style.rotate = `${dx / 14}deg`;
  });
  pile.addEventListener("pointerup", async (e) => {
    if(!enGlisse) return;
    const s = enGlisse; enGlisse = null;
    const dx = e.clientX - x0, dy = e.clientY - y0, v = dx / Math.max(1, performance.now() - t0);
    if(Math.abs(dx) > 90 || Math.abs(v) > .6){
      glisse = true; occupe = true;
      const sens = Math.sign(dx || v);
      son.envol();
      s.style.transition = "translate .38s cubic-bezier(.4,0,1,1), rotate .38s, opacity .38s";
      s.style.translate = `${sens * innerWidth * .9}px ${dy * .4 - 60}px`;
      s.style.rotate = `${sens * 40}deg`;
      s.style.opacity = "0";
      await attendre(260);
      await ranger(s, true);
      index++;
      if(index >= slots.length){ aide.remove(); await fin(); }
      else aide.textContent = `Carte ${index + 1} sur ${slots.length}`;
      occupe = false;
    }else{
      if(Math.abs(dx) > 6) glisse = true;
      s.style.transition = "translate .35s cubic-bezier(.2,1.6,.4,1), rotate .35s";
      s.style.translate = "0 0"; s.style.rotate = "0deg";
    }
  });
  /* clavier : espace, entrée ou flèche droite */
  const touche = (e) => {
    if(!document.body.contains(pile)) return document.removeEventListener("keydown", touche);
    if([" ", "Enter", "ArrowRight"].includes(e.key) && !e.target.closest("input, textarea, select")){ e.preventDefault(); pile.click(); }
  };
  document.addEventListener("keydown", touche);

  pile.addEventListener("click", async () => {
    if(glisse){ glisse = false; return; }
    if(occupe || index >= slots.length) return;
    occupe = true;
    const s = slots[index];
    if(!s.classList.contains("visible")) await retourner(s);
    else{
      await ranger(s);
      index++;
      if(index >= slots.length){ aide.remove(); await fin(); }
      else aide.textContent = `Carte ${index + 1} sur ${slots.length}`;
    }
    if(s.classList.contains("visible") && index < slots.length) aide.textContent = "Glisse la carte sur le côté (ou clique) pour la suivante";
    occupe = false;
  });

  async function toutReveler(){
    if(occupe) return;
    occupe = true;
    while(index < slots.length){
      const s = slots[index];
      if(!s.classList.contains("visible")) await retourner(s, true);
      await attendre(140);
      await ranger(s);
      index++;
    }
    aide.remove();
    await fin();
  }

  async function fin(){
    document.removeEventListener("keydown", touche);
    pastilles.remove();
    pile.remove();
    barre.classList.add("cache");
    onFin?.(resultat);
  }

  return { toutReveler };
}

/* Récapitulatif final, cartes qui arrivent en éventail. */
export function recapitulatif(conteneur, resultat, regles, { pas = 90, marquerMeilleure = true } = {}){
  conteneur.innerHTML = "";
  const rang = Object.fromEntries(regles.RARETES.map(r => [r.id, r.ordre]));
  const FIN = { holo: 1, inversee: 2, arcenciel: 3, or: 4, obsidienne: 5 };
  const valeur = ({ t, c }) => rang[c.rarete] * 10 + (FIN[t.finition] || 0);
  const meilleure = resultat.reduce((m, x) => (valeur(x) > valeur(m) ? x : m), resultat[0]);
  resultat.forEach(({ t, c }, i) => {
    const w = document.createElement("div");
    w.className = "recap-carte" + (marquerMeilleure && resultat[i] === meilleure && resultat.length > 1 && rang[c.rarete] >= 3 ? " meilleure" : "");
    w.style.animationDelay = `${i * pas}ms`;
    w.append(creerCarte(c, regles, { finition: t.finition }));
    if(t.nouvelle) w.insertAdjacentHTML("beforeend", `<span class="badge-nouvelle">NOUVELLE</span>`);
    if(w.classList.contains("meilleure")) w.style.setProperty("--rc", regles.RARETES.find(r => r.id === c.rarete).couleur);
    if(w.classList.contains("meilleure")) w.insertAdjacentHTML("afterbegin", `<span class="badge-meilleure">★ Meilleure carte</span>`);
    conteneur.append(w);
  });
}
