/* Liens et attaques fusion entre cartes Spade et Clover.

   - Un LIEN s'active quand toutes ses cartes sont en même temps sur le plateau d'un joueur :
     chaque membre reçoit le bonus indiqué (bonus[membre] = { atk, def }).
   - Une ATTAQUE FUSION se déclenche quand deux membres d'un lien qui en possède une sont dans la MÊME colonne :
     l'un à l'avant, l'autre derrière lui. Au moment de frapper, l'avant lance la fusion à la place de son coup normal.
     « recharge » : nombre de tours entre deux fusions (null = une seule fois par partie).

   Les membres sont désignés par « famille » : une famille regroupe toutes les versions d'un personnage
   (par exemple Voxaris et Voxaris, Roi de l'Hiver éternel). */

export const FAMILLES = {
  voxaris: ["voxaris-zogratis", "noel-voxaris-roi-hiver"],
  merydvia: ["merydvia-zogratis", "noel-merydvia-brasier-hiver"],
  malzahareth: ["mal-zahareth"],
  xonnoth: ["xonnoth", "xonnoth-de-noel"],
  shigi: ["shigi-akawa"],
  shinta: ["shinta-akawa"],
  charles: ["charles-kira-clover", "noel-charles-noel-royal"],
  lancelot: ["lancelot", "noel-lancelot-solstice"],
  rowan: ["rowan-vengeance"],
  illyasviel: ["conseillere-empereur-mage"],
  novice: ["chevalier-mage-novice-3"],
  chevalierMage: ["chevalier-mage-2"],
  jester: ["jester-grixford"],
  asdrael: ["asdrael"],
  dechu: ["chevalier-dechu"],
  servant: ["servant-sombre", "noel-servant-des-fetes"],
  fidele3: ["fidele-sombre-3"],
  fidele2: ["fidele-sombre-2"],
  rosalie: ["rosalie-silva", "rosalie-silva-2"],
  nhyrkassel: ["nhyr-kassel"],
  ozmarvhel: ["ozmar-vhel"],
  karthuun: ["karthuun"],
  sylvareth: ["sylvareth"],
  dorgathul: ["dorgathul"]
};

export const LIENS = [
  {
    id: "akawa", nom: "Clan Akawa", faction: "clover", couleur: "#ff7a3c", membres: ["shigi", "shinta"],
    texte: "Liens du sang : Shigi frappe plus fort et Shinta protège son frère.",
    bonus: {},
    fusion: { nom: "Lame jumelle Akawa", recharge: 3,
      texte: "Les deux frères frappent ensemble (attaques additionnées), puis gagnent chacun +1 ⚔ et +1 🛡 pour toute la partie. Se recharge en 3 tours." }
  },
  {
    id: "zogratis", nom: "Les époux Zogratis", faction: "spade", couleur: "#ff3cf0", membres: ["voxaris", "merydvia"],
    texte: "Mariés en secret : Voxaris et Merydvia gagnent chacun +2 🛡.",
    bonus: { voxaris: { def: 2 }, merydvia: { def: 2 } },
    fusion: { nom: "Brasier impérial", recharge: null,
      texte: "Ils frappent ensemble (attaques additionnées), puis le brasier inflige 3 dégâts à chaque autre carte adverse et 3 au joueur adverse. Une fois par partie." }
  },
  {
    id: "pacte", nom: "Pacte démoniaque", faction: "spade", couleur: "#ff2d55", membres: ["voxaris", "malzahareth"],
    texte: "Liés l'un à l'autre : Mal'Zahareth gagne +3 ⚔ tant que Voxaris est en jeu.",
    bonus: {},
    fusion: { nom: "Avatar de la Triade", recharge: null,
      texte: "Le démon et son hôte ne font plus qu'un : tout le front adverse subit leurs attaques additionnées. Une fois par partie." }
  },
  {
    id: "cour", nom: "La Cour de Sa Majesté", faction: "spade", couleur: "#b48cff", membres: ["voxaris", "xonnoth"],
    texte: "Le Fossoyeur sert son roi : Xonnoth gagne +2 ⚔ et +2 🛡.",
    bonus: { xonnoth: { atk: 2, def: 2 } }
  },
  {
    id: "couronne", nom: "La Couronne de Clover", faction: "clover", couleur: "#fff1b0", membres: ["charles", "lancelot"],
    texte: "Le roi et son chevalier : Lancelot gagne +2 ⚔.",
    bonus: { lancelot: { atk: 2 } },
    fusion: { nom: "Charge royale", recharge: null,
      texte: "Le roi charge avec son chevalier (attaques additionnées, les dégâts en trop passent au joueur adverse), puis toutes vos cartes Clover retrouvent leur défense. Une fois par partie." }
  },
  {
    id: "conseil", nom: "Le Conseil de l'Empereur", faction: "clover", couleur: "#9fd8ff", membres: ["rowan", "illyasviel"],
    texte: "Les deux conseillers : Rowan et Illyasviel gagnent chacun +1 ⚔ et +1 🛡.",
    bonus: { rowan: { atk: 1, def: 1 }, illyasviel: { atk: 1, def: 1 } },
    fusion: { nom: "Tempête du Conseil", recharge: null,
      texte: "La foudre et la stratégie : 3 dégâts à chaque carte adverse, puis vous piochez 2 cartes. Une fois par partie." }
  },
  {
    id: "ordre", nom: "L'Ordre des Chevaliers Mages", faction: "clover", couleur: "#4fc27f", membres: ["novice", "chevalierMage", "jester"],
    texte: "Le Novice, le Chevalier Mage et le Grand Chevalier Mage ensemble : chacun gagne +1 ⚔ et +1 🛡.",
    bonus: { novice: { atk: 1, def: 1 }, chevalierMage: { atk: 1, def: 1 }, jester: { atk: 1, def: 1 } }
  },
  {
    id: "intendance", nom: "L'Intendance du royaume", faction: "clover", couleur: "#e9c46a", membres: ["rosalie", "jester"],
    texte: "L'intendante et le Grand Chevalier Mage : Jester gagne +1 🛡 et Rosalie +1 ⚔.",
    bonus: { rosalie: { atk: 1 }, jester: { def: 1 } }
  },
  {
    id: "renegats", nom: "Les Renégats", faction: "spade", couleur: "#c0392b", membres: ["asdrael", "dechu"],
    texte: "Deux traîtres à Clover : Asdrael et le Chevalier déchu gagnent chacun +2 ⚔.",
    bonus: { asdrael: { atk: 2 }, dechu: { atk: 2 } },
    fusion: { nom: "Trahison jumelle", recharge: 4,
      texte: "Ils frappent ensemble (attaques additionnées) ; si la cible est une carte Clover, elle subit 2 dégâts de plus. Se recharge en 4 tours." }
  },
  {
    id: "culte", nom: "Le Culte de Spade", faction: "spade", couleur: "#8b5cf6", membres: ["servant", "fidele3", "fidele2"],
    texte: "Servant, Fidèle de troisième et de deuxième classe ensemble : chacun gagne +1 ⚔.",
    bonus: { servant: { atk: 1 }, fidele3: { atk: 1 }, fidele2: { atk: 1 } }
  },
  /* Les Démons du Royaume */
  {
    id: "dette", nom: "La Dette révélée", faction: "spade", couleur: "#d4a72c", membres: ["voxaris", "ozmarvhel"],
    texte: "Ozmar'Vhel est le seul à connaître le montant de la Dette de Voxaris : il gagne +2 ⚔ et +2 🛡.",
    bonus: { ozmarvhel: { atk: 2, def: 2 } }
  },
  {
    id: "superieurs", nom: "Les Démons Supérieurs", faction: "spade", couleur: "#9fb36b", membres: ["nhyrkassel", "ozmarvhel"],
    texte: "La Reine des Sept Fléaux et le Juge des Pactes Brisés : chacun gagne +1 ⚔ et +1 🛡.",
    bonus: { nhyrkassel: { atk: 1, def: 1 }, ozmarvhel: { atk: 1, def: 1 } },
    fusion: { nom: "Sentence des Fléaux", recharge: null,
      texte: "Ils frappent ensemble (attaques additionnées), puis toutes les cartes adverses sont empoisonnées. Une fois par partie." }
  },
  {
    id: "intermediaires", nom: "Les Démons Intermédiaires", faction: "spade", couleur: "#c86bff", membres: ["karthuun", "sylvareth", "dorgathul"],
    texte: "La Lame, l'Ensorceleuse et le Gardien ensemble : chacun gagne +1 ⚔ et +1 🛡.",
    bonus: { karthuun: { atk: 1, def: 1 }, sylvareth: { atk: 1, def: 1 }, dorgathul: { atk: 1, def: 1 } }
  },
  {
    id: "miroirs", nom: "Le Brasier des Miroirs", faction: "spade", couleur: "#e0529c", membres: ["merydvia", "sylvareth"],
    texte: "Merydvia et Sylvareth sont liées : Merydvia gagne +2 ⚔ et Sylvareth +2 🛡.",
    bonus: { merydvia: { atk: 2 }, sylvareth: { def: 2 } },
    fusion: { nom: "Brasier des Miroirs", recharge: 4,
      texte: "Elles frappent ensemble (attaques additionnées), puis les reflets du brasier infligent 2 dégâts à chaque autre carte adverse et gèlent la carte frappée. Se recharge en 4 tours." }
  },
  {
    id: "gouffres", nom: "La Porte des Gouffres", faction: "spade", couleur: "#ff7a1a", membres: ["malzahareth", "dorgathul"],
    texte: "Dorgathul a laissé passer Mal'Zahareth en silence et garde désormais sa porte : il gagne +3 🛡.",
    bonus: { dorgathul: { def: 3 } }
  }
];

const familleDe = {};
for(const [f, ids] of Object.entries(FAMILLES)) for(const id of ids) familleDe[id] = f;
export const famille = (id) => familleDe[id] || null;

/* Liens actifs d'un camp : pour chacun, les cartes (uid) qui le portent. */
export function liensActifs(J){
  const actifs = [];
  for(const L of LIENS){
    const parMembre = L.membres.map(m => J.terrain.filter(x => !x.glitch && famille(x.id) === m));
    if(parMembre.every(t => t.length)) actifs.push({ lien: L, cartes: parMembre.flat() });
  }
  return actifs;
}

/* Bonus de lien d'une carte ({ atk, def }). */
export function bonusLien(J, c){
  const f = famille(c.id);
  const b = { atk: 0, def: 0 };
  if(!f) return b;
  for(const { lien } of liensActifs(J)){
    const x = lien.bonus[f];
    if(x){ b.atk += x.atk || 0; b.def += x.def || 0; }
  }
  return b;
}

/* Fusion possible pour la carte à l'avant d'une colonne : le lien et le partenaire derrière elle. */
export function fusionDe(J, c, tour){
  if(!c || c.rang !== 0 || c.glitch) return null;
  const f = famille(c.id);
  if(!f) return null;
  for(const L of LIENS){
    if(!L.fusion || !L.membres.includes(f)) continue;
    const partenaire = J.terrain.find(x => x !== c && !x.glitch && x.ligne === c.ligne && x.rang > 0 && L.membres.includes(famille(x.id)) && famille(x.id) !== f);
    if(!partenaire) continue;
    const dernier = J.fusions?.[L.id];
    const prete = dernier == null || (L.fusion.recharge != null && tour - dernier >= L.fusion.recharge * 2);
    return { lien: L, partenaire, prete, utilisee: !prete && L.fusion.recharge == null,
      dans: prete || L.fusion.recharge == null ? 0 : Math.ceil((L.fusion.recharge * 2 - (tour - dernier)) / 2) };
  }
  return null;
}

/* Liste publique, pour le salon de duel et la page deck. */
const NOMS = { voxaris: "Voxaris Zogratis", merydvia: "Merydvia Zogratis", malzahareth: "Mal'Zahareth", xonnoth: "Xonnoth", shigi: "Shigi Akawa", shinta: "Shinta Akawa",
  charles: "Charles Kira Clover", lancelot: "Lancelot", rowan: "Rowan Vengeance", illyasviel: "Illyasviel", novice: "Chevalier Mage Novice", chevalierMage: "Chevalier Mage",
  jester: "Jester Grixford", asdrael: "Asdrael", dechu: "Chevalier déchu", servant: "Servant Sombre", fidele3: "Fidèle Sombre (3ᵉ classe)", fidele2: "Fidèle Sombre (2ᵉ classe)", rosalie: "Rosalie Silva",
  nhyrkassel: "Nhyr'Kassel", ozmarvhel: "Ozmar'Vhel", karthuun: "Karthuun", sylvareth: "Sylvareth", dorgathul: "Dorgathul" };
export const liensPublics = (catalogue) => {
  const nom = (f) => NOMS[f] || catalogue.find(c => (c._id || c.id) === FAMILLES[f][0])?.nom || f;
  return LIENS.map(L => ({ id: L.id, nom: L.nom, faction: L.faction, couleur: L.couleur, texte: L.texte,
    membres: L.membres.map(m => ({ famille: m, nom: nom(m), ids: FAMILLES[m] })),
    fusion: L.fusion ? { nom: L.fusion.nom, texte: L.fusion.texte } : null }));
};
