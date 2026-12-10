/* Mise en scène d'une ouverture de booster :
   1. le booster flotte, on le déchire en glissant sur sa bande (ou en cliquant) ;
   2. les cartes sortent du paquet et forment une pile ;
   3. chaque clic retourne la carte du dessus, avec un effet selon sa rareté ;
   4. récapitulatif des 7 cartes. */
import { creerCarte } from "./carte.js";
import { explosion, etincellesLigne, rayons, flash, secousse, annonce, son } from "./fx.js";

const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const centre = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };

export function creerBooster(regles, { sousTitre = "BOOSTER" } = {}){
  const b = document.createElement("div");
  b.className = "pack-zone";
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
    let actif = false, debut = 0, fini = false;
    const terminer = () => {
      if(fini) return; fini = true;
      trace.style.width = "100%";
      resolve();
    };
    bande.addEventListener("pointerdown", (e) => { actif = true; debut = e.clientX; bande.setPointerCapture(e.pointerId); son.whoosh(); });
    bande.addEventListener("pointermove", (e) => {
      if(!actif) return;
      const r = bande.getBoundingClientRect();
      const prog = Math.min(1, Math.abs(e.clientX - debut) / (r.width * .7));
      trace.style.width = `${prog * 100}%`;
      if(Math.random() < .3) etincellesLigne(e.clientX - 4, e.clientX + 4, r.top + r.height / 2);
      if(prog >= 1) terminer();
    });
    bande.addEventListener("pointerup", () => { actif = false; if(!fini) trace.style.width = "0%"; });
    /* Un simple clic sur le paquet déchire aussi, pour ceux qui ne glissent pas. */
    zone.querySelector(".pack-corps").addEventListener("click", async () => {
      if(fini) return;
      trace.style.transition = "width .45s ease-in";
      trace.style.width = "100%";
      son.whoosh();
      await attendre(450);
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
  explosion(r.left + r.width / 2, r.top + r.height, { couleurs: ["#fff", "#ffd47a"], nombre: 40, force: 6, gravite: .05 });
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
  scene.append(pile, aide, barre);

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

  let index = 0, occupe = false;
  const resultat = [];

  async function retourner(s, rapide = false){
    const { t, c, rar, niveau } = s._info;
    s.classList.add("actif");
    const rareFin = ["or", "obsidienne", "arcenciel"].includes(t.finition);
    if(!rapide && (niveau >= 4 || rareFin)){
      /* suspense : le dos s'illumine de la couleur de la rareté et tremble */
      s.classList.add("suspense");
      if(niveau >= 6) document.body.classList.add("assombri");
      son.suspense();
      await attendre(niveau >= 8 ? 2600 : niveau >= 7 ? 2000 : niveau >= 6 ? 1500 : niveau >= 5 ? 1100 : 700);
      s.classList.remove("suspense");
    }
    s.classList.add("visible");
    son.retourne();
    await attendre(rapide ? 120 : 320);
    const [x, y] = centre(s);
    const couleurs = niveau >= 8 ? ["#ff3cf0", "#000", "#7a00ff", "#ff2d55", "#fff"]
      : niveau >= 7 ? ["#fff1b0", "#fff", "#ffd47a", "#bfe8ff"]
      : niveau >= 6 ? ["#ff2d55", "#ffb21f", "#b057ff", "#3f8cff", "#4fc27f", "#fff"] : [rar.couleur, "#fff"];
    const puissance = [20, 30, 50, 75, 110, 160, 240, 320, 400][niveau] || 200;
    son.rarete(niveau);
    explosion(x, y, { couleurs, nombre: rapide ? puissance / 3 : puissance, force: 5 + niveau * 2.2, etoiles: .2 + niveau * .1, taille: 2 + niveau * .6 });
    if(!rapide){
      if(niveau >= 2) rayons(s, rar.couleur, { duree: 1400 + niveau * 350, intensite: Math.min(1, niveau / 7) });
      if(niveau >= 4) flash(rar.couleur, 450);
      if(niveau >= 5){ secousse(Math.min(3, niveau - 4)); annonce(rar.nom.toUpperCase(), rar.couleur); }
      if(niveau >= 6) setTimeout(() => explosion(x, y, { couleurs, nombre: 160, force: 14, etoiles: .6, taille: 5 }), 350);
      if(niveau >= 7){ setTimeout(() => { flash(rar.couleur, 900); explosion(x, y, { couleurs, nombre: 250, force: 18, etoiles: .8, taille: 6 }); }, 800); }
      if(niveau >= 8){ document.body.classList.add("interdit"); setTimeout(() => document.body.classList.remove("interdit"), 2600); }
      const finNom = regles.FINITIONS.find(f => f.id === t.finition)?.nom || "";
      if(rareFin){ setTimeout(() => annonce(finNom.toUpperCase(), t.finition === "obsidienne" ? "#9d6bff" : t.finition === "arcenciel" ? "#5fe1ff" : "#ffd47a"), 1000); }
      if(t.finition === "or"){ setTimeout(() => { explosion(x, y - 40, { couleurs: ["#ffd47a", "#fff6c9", "#c9962e"], nombre: 120, force: 10, etoiles: .8 }); }, 500); }
      else if(t.finition !== "normale") setTimeout(() => explosion(x, y, { couleurs: ["#ff5fa2", "#5fe1ff", "#c6ff5f", "#ffd35f"], nombre: 70, force: 7, etoiles: .7 }), 250);
    }
    document.body.classList.remove("assombri");
    if(t.nouvelle) s.insertAdjacentHTML("beforeend", `<span class="badge-nouvelle">NOUVELLE</span>`);
  }

  async function ranger(s){
    s.classList.add("range");
    son.carte();
    const mini = document.createElement("div");
    mini.className = "mini";
    mini.style.setProperty("--rc", s._info.rar.couleur);
    mini.title = s._info.c.nom;
    mini.append(creerCarte(s._info.c, regles, { finition: s._info.t.finition, inclinaison: false }));
    barre.append(mini);
    resultat.push(s._info);
    await attendre(380);
    s.remove();
  }

  pile.addEventListener("click", async () => {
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
    if(s.classList.contains("visible") && index < slots.length) aide.textContent = "Clique encore pour passer à la suivante";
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
    pile.remove();
    barre.classList.add("cache");
    onFin?.(resultat);
  }

  return { toutReveler };
}

/* Récapitulatif final, cartes qui arrivent en éventail. */
export function recapitulatif(conteneur, resultat, regles){
  conteneur.innerHTML = "";
  resultat.forEach(({ t, c }, i) => {
    const w = document.createElement("div");
    w.className = "recap-carte";
    w.style.animationDelay = `${i * 90}ms`;
    w.append(creerCarte(c, regles, { finition: t.finition }));
    if(t.nouvelle) w.insertAdjacentHTML("beforeend", `<span class="badge-nouvelle">NOUVELLE</span>`);
    conteneur.append(w);
  });
}
