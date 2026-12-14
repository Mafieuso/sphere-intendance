/* Une mise en scène différente pour chaque rareté, de plus en plus folle,
   plus un effet propre à chaque finition.
   avant()  : suspense, la carte est encore face cachée ;
   tour     : classe CSS qui donne sa façon de se retourner ;
   apres()  : l'explosion une fois la carte visible. */
import {
  explosion, rayons, flash, secousse, son, sonFx, emettre, onde, eclairs, vortex, pluie,
  flammes, pilier, aureole, fissures, trouNoir, voile, annonceStyle, contour
} from "./fx.js";

const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const centre = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };

export const SCENES = {
  commune: {
    tour: "tour-simple",
    apres(s, { x, y }){
      sonFx.poussiere();
      /* petit souffle de poussière argentée sous la carte */
      emettre(Array.from({ length: 14 }, () => ({ x: x + (Math.random() - .5) * 160, y: y + 150 + Math.random() * 20, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.2,
        frein: .97, r: 14 + Math.random() * 14, c: "#8a909a", vie: 50 + Math.random() * 30, forme: "fumee" })));
      contour(s, ["#d5dae2", "#a7aeb8"], { nombre: 14, force: .8, etoiles: .2, taille: 1.8 });
    }
  },

  peu_commune: {
    tour: "tour-rebond",
    apres(s, { x, y }){
      sonFx.clochette();
      /* petites feuilles vertes qui tournoient autour de la carte */
      emettre(Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * Math.PI * 2;
        return { x: x + Math.cos(a) * 140, y: y + Math.sin(a) * 180, vx: Math.cos(a + 1.6) * 3, vy: Math.sin(a + 1.6) * 3 - 1,
          g: .02, r: 7, c: i % 2 ? "#4fc27f" : "#b6f5cf", vie: 80, forme: "plume", vr: .08 };
      }));
      contour(s, ["#4fc27f", "#b6f5cf", "#fff"], { nombre: 24, force: 1, etoiles: .3 });
    }
  },

  rare: {
    tour: "tour-pop",
    apres(s, { x, y, c }){
      sonFx.onde();
      son.rarete(2);
      onde(x, y, c, { taille: 700, duree: 900, epaisseur: 5 });
      explosion(x, y, { couleurs: [c, "#bfe0ff", "#fff"], nombre: 50, force: 7, etoiles: .4 });
      contour(s, [c, "#bfe0ff", "#fff"], { nombre: 40, force: 1.3, etoiles: .4 });
    }
  },

  super_rare: {
    async avant(s, { x, y, c }){
      s.classList.add("suspense");
      sonFx.zap();
      eclairs(x, y, c, 3);
      await attendre(500);
      sonFx.zap();
      eclairs(x, y, "#fff", 3);
      await attendre(400);
      s.classList.remove("suspense");
    },
    tour: "tour-pop",
    apres(s, { x, y, c }){
      son.rarete(3);
      eclairs(x, y, c, 6);
      onde(x, y, c, { taille: 800, duree: 800 });
      onde(x, y, "#fff", { taille: 600, duree: 800, delai: 150, epaisseur: 3 });
      explosion(x, y, { couleurs: [c, "#fff", "#9ffcf3"], nombre: 80, force: 9, etoiles: .5 });
    }
  },

  epique: {
    async avant(s, { x, y, c }){
      s.classList.add("suspense");
      sonFx.aspiration();
      vortex(x, y, [c, "#e3c2ff", "#fff"], { nombre: 160, rayon: 380, duree: 55 });
      await attendre(950);
      s.classList.remove("suspense");
    },
    tour: "tour-epique",
    apres(s, { x, y, c, rar }){
      son.rarete(4);
      flash(c, 400);
      rayons(s, c, { duree: 2200, intensite: .6 });
      onde(x, y, c, { taille: 1000, duree: 1000, epaisseur: 10 });
      explosion(x, y, { couleurs: [c, "#e3c2ff", "#fff"], nombre: 110, force: 11, etoiles: .5, taille: 4 });
      annonceStyle(rar.nom.toUpperCase(), c, "a-epique");
    }
  },

  legendaire: {
    async avant(s, { c }){
      s.classList.add("suspense", "leve");
      sonFx.gong();
      pilier(s, c, 2100);
      await attendre(1300);
      s.classList.remove("suspense");
    },
    tour: "tour-legende",
    apres(s, { x, y, c, rar }){
      son.rarete(5);
      secousse(1);
      flash("#ffd47a", 500);
      rayons(s, c, { duree: 3000, intensite: .85 });
      onde(x, y, c, { taille: 1300, duree: 1200, epaisseur: 14 });
      explosion(x, y, { couleurs: ["#ffd47a", "#fff6c9", "#ffb21f", "#fff"], nombre: 150, force: 14, etoiles: .6, taille: 5 });
      setTimeout(() => { sonFx.pieces(); pluie(["#ffd47a", "#ffb21f", "#fff1c2"], { nombre: 55, forme: "piece", vitesse: 3.5 }); }, 300);
      annonceStyle(rar.nom.toUpperCase(), c, "a-legendaire");
      setTimeout(() => s.classList.remove("leve"), 800);
    }
  },

  mythique: {
    async avant(s, { c }){
      document.body.classList.add("assombri");
      s.classList.add("suspense", "fort");
      sonFx.coeur();
      const b = s.getBoundingClientRect();
      for(let i = 0; i < 4; i++){
        flammes(b, ["#ff2d55", "#ff8a3c", "#ffd47a", "#5a0010"], { nombre: 50 + i * 30, hauteur: 1 + i * .3 });
        secousse(.4 + i * .3);
        await attendre(500);
      }
      s.classList.remove("suspense", "fort");
    },
    tour: "tour-mythique",
    async apres(s, { x, y, c, rar }){
      son.rarete(6);
      sonFx.explosion();
      secousse(3);
      flash("#fff", 300);
      setTimeout(() => flash(c, 700), 150);
      rayons(s, c, { duree: 3800, intensite: 1 });
      const arc = ["#ff2d55", "#ff6a3c", "#ffb21f", "#ffd9c0", "#fff"];
      onde(x, y, "#ff2d55", { taille: 1600, duree: 1200, epaisseur: 18 });
      onde(x, y, "#ffb21f", { taille: 1300, duree: 1200, epaisseur: 10, delai: 150 });
      onde(x, y, "#ffd9c0", { taille: 1000, duree: 1200, epaisseur: 6, delai: 300 });
      explosion(x, y, { couleurs: arc, nombre: 150, force: 16, etoiles: .5, taille: 5 });
      setTimeout(() => explosion(x, y, { couleurs: arc, nombre: 90, force: 20, etoiles: .6, taille: 5 }), 400);
      flammes(s.getBoundingClientRect(), ["#ff2d55", "#ff8a3c", "#ffd47a"], { nombre: 180, hauteur: 2 });
      annonceStyle(rar.nom.toUpperCase(), c, "a-mythique");
      await attendre(300);
      document.body.classList.remove("assombri");
    }
  },

  divine: {
    async avant(s, { x, y }){
      sonFx.choeur();
      voile("#fffdf2", { montee: 1400, tenue: 500, descente: 1200 });
      s.classList.add("suspense", "leve", "lent");
      await attendre(700);
      pilier(s, "#fff1b0", 2300);
      pluie(["#ffffff", "#fff6d8", "#ffe9a8"], { nombre: 70, forme: "plume", vitesse: 1.4, ondule: 2.5, duree: 320 });
      await attendre(1300);
      s.classList.remove("suspense");
    },
    tour: "tour-divin",
    async apres(s, { x, y, c, rar }){
      son.rarete(7);
      aureole(s, "#fff1b0", 4200);
      rayons(s, "#fff1b0", { duree: 4500, intensite: 1 });
      onde(x, y, "#fff", { taille: 1800, duree: 1600, epaisseur: 20 });
      onde(x, y, "#ffe9a8", { taille: 1400, duree: 1600, epaisseur: 8, delai: 250 });
      explosion(x, y, { couleurs: ["#fff", "#fff1b0", "#bfe8ff", "#ffd47a"], nombre: 170, force: 13, gravite: .02, etoiles: .7, taille: 5 });
      pluie(["#ffffff", "#fff6d8"], { nombre: 120, forme: "plume", vitesse: 1.2, ondule: 3, duree: 400 });
      annonceStyle(rar.nom.toUpperCase(), c, "a-divine");
      await attendre(1200);
      s.classList.remove("leve", "lent");
    }
  },

  interdite: {
    async avant(s, { x, y }){
      /* fausse alerte : la carte fait mine d'être commune, puis tout déraille */
      s.classList.add("faux-calme");
      await attendre(700);
      s.classList.remove("faux-calme");
      sonFx.glitch();
      document.body.classList.add("interdit");
      s.classList.add("suspense", "fort", "glitch");
      fissures(x, y);
      await attendre(900);
      sonFx.aspiration();
      trouNoir(x, y, 1500);
      vortex(x, y, ["#ff3cf0", "#7a00ff", "#000", "#fff"], { nombre: 260, rayon: 600, duree: 70 });
      document.body.classList.add("assombri");
      await attendre(1400);
      s.classList.remove("suspense", "fort");
    },
    tour: "tour-interdit",
    async apres(s, { x, y, c, rar }){
      son.rarete(8);
      sonFx.explosion();
      secousse(4);
      flash("#000", 250);
      setTimeout(() => flash("#ff3cf0", 600), 200);
      setTimeout(() => flash("#5fe1ff", 400), 700);
      rayons(s, "#ff3cf0", { duree: 5000, intensite: 1 });
      const neon = ["#ff3cf0", "#7a00ff", "#5fe1ff", "#ffffff", "#ff2d55"];
      for(let i = 0; i < 4; i++) onde(x, y, neon[i], { taille: 2000 - i * 300, duree: 1400, epaisseur: 20 - i * 4, delai: i * 180 });
      explosion(x, y, { couleurs: neon, nombre: 190, force: 22, etoiles: .45, taille: 5 });
      setTimeout(() => explosion(x, y, { couleurs: neon, nombre: 110, force: 12, etoiles: 0, taille: 3 }), 500);
      setTimeout(() => emettre(Array.from({ length: 80 }, () => ({ x, y, vx: (Math.random() - .5) * 30, vy: (Math.random() - .5) * 30,
        r: 6, c: "#ff3cf0", vie: 60, forme: "eclat", vr: .3 }))), 300);
      eclairs(x, y, "#ff3cf0", 8);
      annonceStyle(rar.nom.toUpperCase(), c, "a-interdite");
      await attendre(1600);
      document.body.classList.remove("assombri", "interdit");
      s.classList.remove("glitch");
    }
  }
};

/* Rareté Secret : la carte est scellée. Le noir se fait, un cœur bat, un sceau de runes
   apparaît autour d'elle et se fissure… puis il vole en éclats dans une colonne de braise et d'or. */
SCENES.secret = {
  async avant(s, { x, y }){
    document.body.classList.add("assombri", "secret-noir");
    s.classList.add("suspense", "fort");
    const sceau = document.createElement("div");
    sceau.className = "sceau-secret";
    sceau.innerHTML = "<i></i><i></i><b>SECRET</b>";
    /* posé par-dessus la carte (pas dedans : elle est encore retournée) */
    const b = s.getBoundingClientRect();
    sceau.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px;width:${b.width * 1.45}px`;
    document.body.append(sceau);
    sonFx.coeur();
    for(const [t, f] of [[0, .4], [900, .7], [1800, 1]]){ setTimeout(() => { secousse(f); sceau.classList.add("bat"); setTimeout(() => sceau.classList.remove("bat"), 260); }, t); }
    await attendre(2100);
    sceau.classList.add("fissure");
    fissures(x, y, "#ff4a1c");
    sonFx.aspiration();
    vortex(x, y, ["#ff4a1c", "#d4af37", "#000", "#ffe7c2"], { nombre: 220, rayon: 520, duree: 70 });
    await attendre(1300);
    sceau.classList.add("brise");
    setTimeout(() => sceau.remove(), 700);
    s.classList.remove("suspense", "fort");
  },
  tour: "tour-secret",
  async apres(s, { x, y, rar }){
    son.rarete(9);
    sonFx.gong();
    setTimeout(() => sonFx.choeur(), 250);
    secousse(4);
    flash("#000", 200);
    setTimeout(() => flash("#ff4a1c", 500), 180);
    setTimeout(() => flash("#d4af37", 400), 650);
    pilier(s, "#ff4a1c", 4200);
    rayons(s, "#d4af37", { duree: 5200, intensite: 1 });
    ["#ff4a1c", "#d4af37", "#ffe7c2", "#7a1200"].forEach((c, i) => onde(x, y, c, { taille: 2100 - i * 300, duree: 1500, epaisseur: 22 - i * 4, delai: i * 170 }));
    explosion(x, y, { couleurs: ["#ff4a1c", "#d4af37", "#ffe7c2", "#ffffff"], nombre: 200, force: 20, etoiles: .5, taille: 5 });
    flammes(s.getBoundingClientRect(), ["#ff4a1c", "#ffb000", "#7a1200", "#d4af37"], { nombre: 200, hauteur: 1.4, taille: 7 });
    eclairs(x, y, "#d4af37", 7);
    pluie(["#d4af37", "#ff4a1c", "#ffe7c2"], { nombre: 90, forme: "eclat", vitesse: 2.5 });
    annonceStyle((rar?.nom || "Secret").toUpperCase(), "#ff4a1c", "a-secret");
    await attendre(1700);
    document.body.classList.remove("assombri", "secret-noir");
  }
};

/* Effet de la finition, joué après celui de la rareté. */
export const FINITIONS_FX = {
  holo(s, { x, y }){
    explosion(x, y, { couleurs: ["#ff5fa2", "#5fe1ff", "#c6ff5f", "#ffd35f"], nombre: 50, force: 7, etoiles: .8 });
    s.classList.add("balayage");
  },
  inversee(s, { x, y }){
    onde(x, y, "#5fe1ff", { taille: 600, duree: 700 });
    onde(x, y, "#ff5fa2", { taille: 600, duree: 700, delai: 120 });
    s.classList.add("balayage");
  },
  arcenciel(s, { x, y }){
    ["#ff5fa2", "#ffd35f", "#c6ff5f", "#5fe1ff", "#b057ff"].forEach((c, i) => onde(x, y, c, { taille: 1400 - i * 150, duree: 1200, epaisseur: 10, delai: i * 110 }));
    explosion(x, y, { couleurs: ["#ff5fa2", "#ffd35f", "#c6ff5f", "#5fe1ff", "#b057ff"], nombre: 100, force: 12, etoiles: .6, taille: 4 });
    annonceStyle("ARC-EN-CIEL", "#5fe1ff", "a-arcenciel");
  },
  or(s, { x, y }){
    sonFx.pieces();
    pluie(["#ffd47a", "#fff6c9", "#e0ad45"], { nombre: 70, forme: "piece", vitesse: 4 });
    explosion(x, y, { couleurs: ["#ffd47a", "#fff6c9", "#c9962e"], nombre: 80, force: 10, etoiles: .6 });
    annonceStyle("ÉCLAT D'OR", "#ffd47a", "a-legendaire");
  },
  obsidienne(s, { x, y }){
    sonFx.glitch();
    flammes(s.getBoundingClientRect(), ["#1a0d2e", "#3a2a55", "#9d6bff", "#000"], { nombre: 200, hauteur: 1.2, taille: 8 });
    emettre(Array.from({ length: 60 }, () => ({ x, y, vx: (Math.random() - .5) * 20, vy: (Math.random() - .5) * 20, g: .15,
      r: 5, c: Math.random() < .5 ? "#9d6bff" : "#120a1f", vie: 70, forme: "eclat", vr: .2 })));
    annonceStyle("OBSIDIENNE", "#9d6bff", "a-interdite");
  }
};

/* Joue la révélation complète d'un emplacement de la pile. */
export async function jouerRevelation(s, { rarete, finition, couleur, rar, rapide }){
  const scene = SCENES[rarete] || (rarete === "hacker" || rarete === "dev" ? SCENES.interdite : SCENES.commune);
  const ctx = () => { const [x, y] = centre(s); return { x, y, c: couleur, rar }; };
  if(!rapide && scene.avant) await scene.avant(s, ctx());
  s.classList.add(scene.tour, "visible");
  son.retourne();
  await attendre(rapide ? 120 : scene.tour === "tour-divin" || scene.tour === "tour-secret" ? 1300 : scene.tour === "tour-epique" || scene.tour === "tour-mythique" ? 800 : 380);
  if(rapide){
    const { x, y } = ctx();
    explosion(x, y, { couleurs: [couleur, "#fff"], nombre: 25, force: 6 });
    return;
  }
  await scene.apres(s, ctx());
  const halo = { super_rare: 50, epique: 80, legendaire: 110, mythique: 130, divine: 140, interdite: 150, secret: 170 }[rarete];
  if(halo){
    const cs = rarete === "secret" ? ["#ff4a1c", "#d4af37", "#fff"] : rarete === "divine" ? ["#fff", "#fff1b0", "#ffe9a8"] : rarete === "interdite" ? ["#ff3cf0", "#5fe1ff", "#fff"] : rarete === "mythique" ? ["#ff2d55", "#ffb21f", "#fff"] : [couleur, "#fff"];
    contour(s, cs, { nombre: halo, force: 1.8, etoiles: .45, taille: 2.8 });
    setTimeout(() => contour(s, cs, { nombre: Math.round(halo * .6), force: 1.2, etoiles: .5, taille: 2.4 }), 700);
  }
  if(finition !== "normale" && FINITIONS_FX[finition]) setTimeout(() => FINITIONS_FX[finition](s, ctx()), rarete === "commune" ? 100 : 900);
}
