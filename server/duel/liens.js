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

/* Chaque lien a son passif (bonus ⚔/🛡 et/ou « kit » : percee, volVie, epines) et son attaque fusion.
   fusion.repliques : ce que chaque membre dit à l'autre pendant l'animation ; fusion.effet : le décor visuel. */
export const LIENS = [
  { id: "akawa", nom: "Clan Akawa", faction: "clover", couleur: "#ff7a3c", membres: ["shigi", "shinta"],
    texte: "Liens du sang : Shigi gagne +2 ⚔ à côté de son frère et ses dégâts en trop passent au joueur adverse (percée).",
    bonus: {}, kit: { shigi: { percee: true } },
    fusion: { nom: "Lame jumelle Akawa", recharge: 3, effet: "lame",
      texte: "Les deux frères frappent ensemble (attaques additionnées), puis gagnent chacun +1 ⚔ et +1 🛡 pour toute la partie. Se recharge en 3 tours.",
      repliques: { shigi: "Shinta, reste derrière moi… et frappe quand je frappe.", shinta: "Comme toujours, mon frère. Ensemble !" } } },
  { id: "zogratis", nom: "Les époux Zogratis", faction: "spade", couleur: "#ff3cf0", membres: ["voxaris", "merydvia"],
    texte: "Mariés en secret : Voxaris et Merydvia gagnent chacun +2 🛡.",
    bonus: { voxaris: { def: 2 }, merydvia: { def: 2 } },
    fusion: { nom: "Brasier impérial", recharge: null, effet: "feu",
      texte: "Ils frappent ensemble (attaques additionnées), puis le brasier inflige 3 dégâts à chaque autre carte adverse et 3 au joueur adverse. Une fois par partie.",
      repliques: { voxaris: "Merydvia… montre-leur ce que brûle une impératrice.", merydvia: "Pour toi, je réduirai leur monde en cendres." } } },
  { id: "pacte", nom: "Pacte démoniaque", faction: "spade", couleur: "#ff2d55", membres: ["voxaris", "malzahareth"],
    texte: "Liés l'un à l'autre : Mal'Zahareth gagne +3 ⚔ tant que Voxaris est en jeu.",
    bonus: {},
    fusion: { nom: "Avatar de la Triade", recharge: null, effet: "ombre",
      texte: "Le démon et son hôte ne font plus qu'un : tout le front adverse subit leurs attaques additionnées. Une fois par partie.",
      repliques: { voxaris: "Mal'Zahareth. Prends ce qui t'est dû.", malzahareth: "La Dette grandit, mon hôte… mais ce soir, ce sont eux qui paient." } } },
  { id: "cour", nom: "La Cour de Sa Majesté", faction: "spade", couleur: "#b48cff", membres: ["voxaris", "xonnoth"],
    texte: "Le Fossoyeur sert son roi : Xonnoth gagne +1 ⚔ et le vol de vie (ses dégâts soignent votre joueur).",
    bonus: { xonnoth: { atk: 1 } }, kit: { xonnoth: { volVie: true } },
    fusion: { nom: "Fosse du Fossoyeur", recharge: null, effet: "tombe",
      texte: "Ils frappent ensemble (attaques additionnées) ; si la carte frappée survit avec 4 🛡 ou moins, Xonnoth l'enterre : elle est bannie. Une fois par partie.",
      repliques: { voxaris: "Xonnoth, creuse une tombe de plus.", xonnoth: "Elle est déjà prête, Majesté." } } },
  { id: "couronne", nom: "La Couronne de Clover", faction: "clover", couleur: "#fff1b0", membres: ["charles", "rosalie"],
    texte: "Le roi et son intendante gèrent ensemble le royaume et ses dépenses : Charles gagne +1 ⚔ et +1 🛡, Rosalie +1 🛡.",
    bonus: { charles: { atk: 1, def: 1 }, rosalie: { def: 1 } },
    fusion: { nom: "Décret du Trésor", recharge: null, effet: "lumiere",
      texte: "Le roi décrète, l'intendante finance : ils frappent ensemble (attaques additionnées, les dégâts en trop passent au joueur adverse), puis le trésor remet sur pied toutes vos cartes Clover, qui retrouvent leur défense. Une fois par partie.",
      repliques: { charles: "Rosalie, ouvre les caisses. Cette guerre, le royaume la paiera jusqu'au dernier sou.", rosalie: "Les comptes sont prêts, Majesté. Chaque pièce dépensée frappera juste." } } },
  { id: "conseil", nom: "Le Conseil de l'Empereur", faction: "clover", couleur: "#9fd8ff", membres: ["rowan", "illyasviel"],
    texte: "Les deux conseillers : Rowan gagne +2 ⚔ et Illyasviel gagne épines 2 (2 dégâts à qui la frappe).",
    bonus: { rowan: { atk: 2 } }, kit: { illyasviel: { epines: 2 } },
    fusion: { nom: "Tempête du Conseil", recharge: null, effet: "foudre",
      texte: "La foudre et la stratégie : 3 dégâts à chaque carte adverse, puis vous piochez 2 cartes. Une fois par partie.",
      repliques: { rowan: "Je trace le plan, Illyasviel. À toi l'orage.", illyasviel: "Alors que la foudre suive ta stratégie." } } },
  { id: "ordre", nom: "L'Ordre des Chevaliers Mages", faction: "clover", couleur: "#4fc27f", membres: ["novice", "chevalierMage", "jester"],
    texte: "Le Novice, le Chevalier Mage et le Grand Chevalier Mage ensemble : chacun gagne +1 ⚔ et +1 🛡.",
    bonus: { novice: { atk: 1, def: 1 }, chevalierMage: { atk: 1, def: 1 }, jester: { atk: 1, def: 1 } },
    fusion: { nom: "Serment de l'Ordre", recharge: null, effet: "mana",
      texte: "Ils frappent ensemble (attaques additionnées), puis toutes vos cartes Clover gagnent +1 ⚔ pour toute la partie. Une fois par partie.",
      repliques: { novice: "Je suis prêt ! Enfin… je crois !", chevalierMage: "Tiens ta position. On frappe ensemble.", jester: "Chevaliers Mages ! En formation !" } } },
  { id: "intendance", nom: "L'Intendance du royaume", faction: "clover", couleur: "#e9c46a", membres: ["rosalie", "jester"],
    texte: "L'intendante et le Grand Chevalier Mage se détestent, mais servent le même royaume : Jester gagne +1 🛡 et Rosalie +1 ⚔.",
    bonus: { rosalie: { atk: 1 }, jester: { def: 1 } },
    fusion: { nom: "Trésor du royaume", recharge: 4, effet: "or",
      texte: "Ils frappent ensemble (attaques additionnées), puis votre joueur récupère 5 PV et vous piochez 1 carte. Se recharge en 4 tours.",
      repliques: { rosalie: "Tu coûtes plus cher au royaume que tu ne lui rapportes, Jester. Frappe, pour une fois que tu sers à quelque chose.", jester: "Garde tes leçons pour tes registres, Rosalie. Et ne te mets plus jamais dans mes pattes." } } },
  { id: "renegats", nom: "Les Renégats", faction: "spade", couleur: "#c0392b", membres: ["asdrael", "dechu"],
    texte: "Deux traîtres à Clover : Asdrael et le Chevalier déchu gagnent chacun +2 ⚔.",
    bonus: { asdrael: { atk: 2 }, dechu: { atk: 2 } },
    fusion: { nom: "Trahison jumelle", recharge: 4, effet: "sang",
      texte: "Ils frappent ensemble (attaques additionnées) ; si la cible est une carte Clover, elle subit 2 dégâts de plus. Se recharge en 4 tours.",
      repliques: { asdrael: "Clover nous a rejetés…", dechu: "…alors Clover tombera la première." } } },
  { id: "culte", nom: "Le Culte de Spade", faction: "spade", couleur: "#8b5cf6", membres: ["servant", "fidele3", "fidele2"],
    texte: "Servant, Fidèle de troisième et de deuxième classe ensemble : chacun gagne +1 ⚔.",
    bonus: { servant: { atk: 1 }, fidele3: { atk: 1 }, fidele2: { atk: 1 } },
    fusion: { nom: "Credo Spadien", recharge: 3, effet: "rituel",
      texte: "Ils frappent ensemble (attaques additionnées), puis le joueur adverse subit 1 dégât par carte Spade sur votre plateau. Se recharge en 3 tours.",
      repliques: { servant: "Devant qui reconnaissons-nous notre faiblesse ?", fidele3: "Devant les Démons !", fidele2: "Parole du démon !" } } },
  { id: "dette", nom: "La Dette révélée", faction: "spade", couleur: "#d4a72c", membres: ["voxaris", "ozmarvhel"],
    texte: "Ozmar'Vhel connaît le montant de la Dette : il gagne +2 🛡, et Voxaris gagne le vol de vie (ses dégâts soignent votre joueur).",
    bonus: { ozmarvhel: { def: 2 } }, kit: { voxaris: { volVie: true } },
    fusion: { nom: "Jugement de la Dette", recharge: null, effet: "chaine",
      texte: "La dette se paie : la moitié de leurs attaques additionnées frappe la carte d'en face, l'autre moitié frappe directement le joueur adverse. Une fois par partie.",
      repliques: { voxaris: "Ozmar'Vhel. Tu connais le prix.", ozmarvhel: "Je le connais. Aujourd'hui, ce n'est pas toi qui le paies." } } },
  { id: "superieurs", nom: "Les Démons Supérieurs", faction: "spade", couleur: "#9fb36b", membres: ["nhyrkassel", "ozmarvhel"],
    texte: "La Reine des Sept Fléaux et le Juge des Pactes Brisés : chacun gagne épines 1 de plus (qui les frappe se blesse).",
    bonus: {}, kit: { nhyrkassel: { epines: 1 }, ozmarvhel: { epines: 1 } },
    fusion: { nom: "Sentence des Fléaux", recharge: null, effet: "fleau",
      texte: "Ils frappent ensemble (attaques additionnées), puis toutes les cartes adverses sont empoisonnées. Une fois par partie.",
      repliques: { nhyrkassel: "Reste hors de mon chemin, Juge. Tes balances rouilleront comme le reste.", ozmarvhel: "Ta couronne d'os est déjà inscrite à mon registre, Reine. Frappe, et tais-toi." } } },
  { id: "intermediaires", nom: "Les Démons Intermédiaires", faction: "spade", couleur: "#c86bff", membres: ["karthuun", "sylvareth", "dorgathul"],
    texte: "La Lame, l'Ensorceleuse et le Gardien ensemble : Karthuun gagne +2 ⚔, Dorgathul +2 🛡 et Sylvareth +1 ⚔ +1 🛡.",
    bonus: { karthuun: { atk: 2 }, dorgathul: { def: 2 }, sylvareth: { atk: 1, def: 1 } },
    fusion: { nom: "Assaut des Démons", recharge: null, effet: "acier",
      texte: "Ils frappent ensemble (attaques additionnées) chaque carte de la colonne d'en face, à l'avant comme à l'arrière. Une fois par partie.",
      repliques: { karthuun: "Je me bats à côté de vous, pas avec vous. Une trahison, et je vous abats en face.", sylvareth: "Me trahir, moi ? Tu ne saurais même pas lequel de mes reflets t'a poignardé.", dorgathul: "… Entretuez-vous plus tard. Aujourd'hui, ils passent par ma porte." } } },
  { id: "miroirs", nom: "Le Brasier des Miroirs", faction: "spade", couleur: "#e0529c", membres: ["merydvia", "sylvareth"],
    texte: "Merydvia et Sylvareth sont liées : Merydvia gagne +2 ⚔ et Sylvareth +2 🛡.",
    bonus: { merydvia: { atk: 2 }, sylvareth: { def: 2 } },
    fusion: { nom: "Brasier des Miroirs", recharge: 4, effet: "miroir",
      texte: "Elles frappent ensemble (attaques additionnées), puis les reflets du brasier infligent 2 dégâts à chaque autre carte adverse et gèlent la carte frappée. Se recharge en 4 tours.",
      repliques: { merydvia: "Sylvareth, prête-moi tes miroirs.", sylvareth: "Et toi ton feu. Qu'il brûle dans chaque reflet !" } } },
  { id: "gouffres", nom: "La Porte des Gouffres", faction: "spade", couleur: "#ff7a1a", membres: ["malzahareth", "dorgathul"],
    texte: "Dorgathul a laissé passer Mal'Zahareth en silence et garde désormais sa porte : il gagne +3 🛡.",
    bonus: { dorgathul: { def: 3 } },
    fusion: { nom: "Les Gouffres s'ouvrent", recharge: null, effet: "lave",
      texte: "Ils frappent ensemble (attaques additionnées, les dégâts en trop passent au joueur adverse), puis toutes les autres cartes adverses sont gelées. Une fois par partie.",
      repliques: { malzahareth: "Gardien. Ouvre.", dorgathul: "… Oui, Maître. Cette porte n'a jamais été qu'à vous." } } }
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

/* Passif de lien d'une carte (percee, volVie, epines) : rafraîchi par le moteur dans c.kitLien. */
export function kitLien(J, c){
  const f = famille(c.id);
  if(!f) return null;
  const k = {};
  for(const { lien } of liensActifs(J)){
    const x = lien.kit?.[f];
    if(!x) continue;
    for(const [cle, v] of Object.entries(x)) k[cle] = typeof v === "number" ? (k[cle] || 0) + v : v;
  }
  return Object.keys(k).length ? k : null;
}

/* Fusion possible pour la carte à l'avant d'une colonne : le lien et le partenaire derrière elle. */
export function fusionDe(J, c, tour){
  if(!c || c.rang !== 0 || c.glitch) return null;
  const f = famille(c.id);
  if(!f) return null;
  /* une carte peut appartenir à plusieurs liens (Rosalie : Couronne et Intendance) : on préfère une fusion prête */
  const possibles = [];
  for(const L of LIENS){
    if(!L.fusion || !L.membres.includes(f)) continue;
    const partenaire = J.terrain.find(x => x !== c && !x.glitch && x.ligne === c.ligne && x.rang > 0 && L.membres.includes(famille(x.id)) && famille(x.id) !== f);
    if(!partenaire) continue;
    const dernier = J.fusions?.[L.id];
    const prete = dernier == null || (L.fusion.recharge != null && tour - dernier >= L.fusion.recharge * 2);
    possibles.push({ lien: L, partenaire, prete, utilisee: !prete && L.fusion.recharge == null,
      dans: prete || L.fusion.recharge == null ? 0 : Math.ceil((L.fusion.recharge * 2 - (tour - dernier)) / 2) });
  }
  return possibles.find(p => p.prete) || possibles.find(p => !p.utilisee) || possibles[0] || null;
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
    fusion: L.fusion ? { nom: L.fusion.nom, texte: L.fusion.texte, effet: L.fusion.effet,
      /* pour l'aperçu de l'animation : la carte et la réplique de chaque membre */
      repliques: L.membres.map(m => ({ ids: FAMILLES[m], nom: nom(m), t: L.fusion.repliques?.[m] || "" })) } : null }));
};
