/* Cartes de départ : celles qui manquent au catalogue sont ajoutées au démarrage
   (une carte déjà présente n'est jamais écrasée). Les raretés,
   statistiques et capacités sont des propositions : tout se modifie ensuite
   depuis l'espace Admin, sans toucher au code. */
const SERIE = "Série 1 — L'Éveil";

const c = (numero, id, nom, titre, faction, rarete, magie, cout, attaque, defense, capacite, texte, citation = "") => ({
  _id: id, numero, nom, titre, faction, rarete, magie,
  cout, attaque, defense,
  capacite: { nom: capacite, texte },
  citation, serie: SERIE, image: null, actif: true,
  creeLe: Date.now()
});

/* Carte Magie : un élément, pas de statistiques. */
const NOMS_ELEMENTS = { terre: "Terre", vent: "Vent", eau: "Eau", feu: "Feu", lumiere: "Lumière", tenebres: "Ténèbres", temps: "Temps", piege: "Piège" };
const TITRES_MAGIE = { terre: "Magie de Terre", vent: "Magie du Vent", eau: "Magie de l'Eau", feu: "Magie du Feu", lumiere: "Magie de Lumière", tenebres: "Magie des Ténèbres", temps: "Magie du Temps", piege: "Magie de Piège" };
const m = (numero, element, capacite, texte, citation) => ({
  ...c(numero, `magie-${element}`, TITRES_MAGIE[element], "Magie élémentaire", "neutre", "commune", NOMS_ELEMENTS[element],
    element === "piege" ? 0 : 1, 0, 0, capacite, texte, citation),
  type: "magie", element
});
/* Carte Lieu : un endroit du serveur, pas de statistiques. */
const l = (numero, id, nom, titre, faction, rarete, capacite, texte, citation = "") => ({
  ...c(numero, id, nom, titre, faction, rarete, "—", 2, 0, 0, capacite, texte, citation),
  type: "lieu"
});

import { TEXTES_V2 } from "./textes-cartes.js";

/* Cartes telles qu'elles ont été créées la première fois (textes d'origine) :
   sert à savoir si une carte a encore ses textes d'origine. */
export const CARTES_ORIGINE = [
  c(1, "voxaris-zogratis", "Voxaris Zogratis", "Triade Suprême", "spade", "mythique", "Pacte démoniaque",
    10, 10, 8, "Couronne des Zogratis",
    "En entrant en jeu, toutes vos cartes Spade gagnent +2 d'attaque.",
    "Diamond m'a brisé. Spade m'a couronné."),
  c(2, "mal-zahareth", "Mal'Zahareth", "Démon de la Triade Suprême", "spade", "mythique", "Démoniaque",
    9, 11, 6, "Lié au Trône",
    "Gagne +3 d'attaque tant que Voxaris Zogratis est en jeu."),
  c(3, "merydvia-zogratis", "Merydvia Zogratis", "Disciple de Sa Majesté", "spade", "legendaire", "Brasier",
    7, 8, 5, "Brasier secret",
    "En entrant en jeu, inflige 2 dégâts à chaque carte adverse.",
    "Certains secrets brûlent mieux que d'autres."),
  c(4, "xonnoth", "Xonnoth", "Disciple de Sa Majesté — Le Fossoyeur", "spade", "epique", "Funéraire",
    6, 6, 7, "Dernière pelletée",
    "Chaque fois qu'une carte est détruite, Xonnoth gagne +1 d'attaque et +1 de défense."),
  c(5, "asdrael", "Asdrael", "Le Traître de Clover", "spade", "rare", "—",
    5, 6, 4, "Double allégeance",
    "Peut rejoindre un deck Spade ou un deck Clover."),
  c(6, "charles-kira-clover", "Charles Kira Clover", "Roi de Clover", "clover", "mythique", "—",
    10, 8, 10, "Décret royal",
    "Toutes vos cartes Clover gagnent +2 de défense."),
  c(7, "rowan-vengeance", "Rowan Vengeance", "Conseiller de l'Empereur-Mage", "clover", "legendaire", "—",
    8, 7, 7, "Conseil de guerre",
    "En entrant en jeu, piochez 2 cartes."),
  c(8, "lancelot", "Lancelot", "Chevalier de Clover", "clover", "epique", "—",
    6, 7, 5, "Charge héroïque",
    "Peut attaquer dès le tour où il entre en jeu."),
  c(9, "suo-agatsume", "Sûo Agatsume", "Mage de Clover", "clover", "rare", "—",
    5, 5, 5, "Vigilance",
    "La première attaque subie chaque tour inflige 2 dégâts de moins."),
  c(10, "shigi-akawa", "Shigi Akawa", "Clan Akawa", "clover", "peu_commune", "—",
    3, 4, 3, "Lien du sang",
    "Gagne +2 d'attaque tant que Shinta Akawa est en jeu."),
  c(11, "shinta-akawa", "Shinta Akawa", "Clan Akawa", "clover", "peu_commune", "—",
    3, 3, 4, "Lien du sang",
    "Gagne +2 de défense tant que Shigi Akawa est en jeu."),

  /* ---------- Série 1 : le menu fretin ---------- */
  c(12, "sanglier-corrompu", "Sanglier corrompu", "Bête des terres souillées", "neutre", "commune", "Corruption",
    2, 3, 2, "Charge aveugle", "Attaque la carte adverse la plus faible."),
  c(13, "champignon", "Champignon", "Mob des sous-bois", "neutre", "commune", "Spores",
    1, 1, 2, "Nuage de spores", "Quand il est détruit, la carte qui l'a détruit perd 1 d'attaque."),
  c(14, "escargot", "Escargot", "Mob des marais", "neutre", "commune", "—",
    1, 1, 3, "Carapace", "Ne peut pas attaquer le tour où il entre en jeu."),
  c(15, "serpent", "Serpent", "Mob des ruines", "neutre", "commune", "Venin",
    2, 2, 1, "Morsure venimeuse", "La carte qu'il blesse perd 1 de défense."),
  c(16, "golem", "Golem", "Gardien de pierre", "neutre", "peu_commune", "Terre",
    4, 3, 6, "Inébranlable", "Ne peut pas être déplacé ni renvoyé."),
  c(17, "requin-des-mers", "Requin des mers", "Prédateur des abysses", "neutre", "peu_commune", "Eau",
    4, 5, 2, "Frénésie", "Gagne +2 d'attaque contre une carte déjà blessée."),
  c(18, "servant-sombre", "Servant Sombre", "Serviteur de Spade", "spade", "commune", "—",
    1, 2, 1, "Sacrifice", "Peut être détruit pour donner +1 d'attaque à une carte Spade."),
  c(19, "fidele-sombre-3", "Fidèle Sombre", "Troisième classe", "spade", "commune", "Ombre",
    2, 2, 2, "Ferveur", "Gagne +1 d'attaque si vous contrôlez une autre carte Spade."),
  c(20, "fidele-sombre-2", "Fidèle Sombre", "Deuxième classe", "spade", "peu_commune", "Ombre",
    3, 4, 3, "Ferveur ardente", "Les autres Fidèles Sombres gagnent +1 d'attaque."),
  c(21, "habitant-de-clover", "Habitant de Clover", "Citoyen du royaume", "clover", "commune", "—",
    1, 1, 2, "Solidarité", "Gagne +1 de défense pour chaque autre Habitant de Clover."),
  c(22, "chevalier-mage-novice-3", "Chevalier Mage Novice", "Troisième classe", "clover", "commune", "Mana",
    2, 2, 3, "Premier serment", "Gagne +1 d'attaque si vous contrôlez une carte Clover Rare ou mieux."),
  c(23, "chevalier-mage-2", "Chevalier Mage", "Deuxième classe", "clover", "peu_commune", "Mana",
    3, 3, 4, "Formation", "Les Chevaliers Mages Novices gagnent +1 de défense."),

  /* ---------- Série 1 : Magies (une par élément) ---------- */
  m(24, "terre", "Rempart de roche", "Une de vos cartes gagne +2 de défense jusqu'à votre prochain tour.", "La montagne ne recule devant personne."),
  m(25, "vent", "Bourrasque", "Renvoie une carte adverse de coût 2 ou moins dans la main de son propriétaire.", "On ne retient pas le vent."),
  m(26, "eau", "Marée apaisante", "Une de vos cartes récupère toute sa défense.", "L'eau patiente use la pierre."),
  m(27, "feu", "Brasier", "Inflige 2 dégâts à une carte adverse.", "Tout finit en cendres."),
  m(28, "lumiere", "Éclat sacré", "Une de vos cartes gagne +1 d'attaque et +1 de défense ce tour-ci.", "La lumière ne demande pas la permission."),
  m(29, "tenebres", "Voile d'ombre", "Une carte adverse perd 2 d'attaque jusqu'à votre prochain tour.", "Dans le noir, tout le monde tremble."),
  m(30, "temps", "Sablier inversé", "Une de vos cartes peut attaquer une seconde fois ce tour-ci.", "Une seconde suffit à tout changer."),
  m(31, "piege", "Piège dissimulé", "Joué face cachée : la première carte adverse qui attaque perd 3 de défense.", "Regarde où tu mets les pieds."),

  /* ---------- Série 1 : Lieux ---------- */
  l(32, "royaume-de-clover", "Royaume de Clover", "Terre des Chevaliers Mages", "clover", "peu_commune",
    "Bannières du royaume", "Tant que ce lieu est en jeu, vos cartes Clover gagnent +1 de défense."),
  l(33, "royaume-de-spade", "Royaume de Spade", "Domaine de la Triade Suprême", "spade", "peu_commune",
    "Terre maudite", "Tant que ce lieu est en jeu, vos cartes Spade gagnent +1 d'attaque.")
];

/* ---------- Série 1 : les intermédiaires (Rare à Épique), effets gérés par le moteur via « kit » ---------- */
const k = (carte, kit) => ({ ...carte, kit });
CARTES_ORIGINE.push(
  /* Spade */
  k(c(34, "inquisiteur-de-spade", "Inquisiteur de Spade", "Chasseur d'hérétiques", "spade", "rare", "Ombre",
    4, 4, 4, "Sentence", "Entrée en jeu : inflige 2 dégâts à la carte au front d'en face.", "Ta foi ne te protégera pas de moi."), { entree: { degatsFront: 2 } }),
  k(c(35, "bourreau-de-la-triade", "Bourreau de la Triade", "Lame de la Triade Suprême", "spade", "super_rare", "Démoniaque",
    5, 5, 4, "Exécution", "Percée : les dégâts en trop sur une carte passent jusqu'au joueur adverse.", "Personne n'échappe à la hache."), { percee: true }),
  k(c(36, "sorciere-du-brasier", "Sorcière du Brasier", "Servante des flammes", "spade", "rare", "Brasier",
    3, 3, 3, "Pluie de cendres", "Entrée en jeu : inflige 1 dégât à chaque carte adverse.", "Respire. Ça ne brûle qu'au début."), { entree: { degatsTous: 1 } }),
  k(c(37, "heraut-de-spade", "Héraut de Spade", "Voix du Trône", "spade", "super_rare", "Ombre",
    4, 3, 5, "Cri de ralliement", "Passif : vos autres cartes Spade gagnent +1 d'attaque.", "Le Trône a parlé. Marchez."), { aura: { faction: "spade", atk: 1 } }),
  k(c(38, "vampire-des-cryptes", "Vampire des cryptes", "Noble de la nuit", "spade", "rare", "Sang",
    4, 4, 4, "Soif", "Vol de vie : chaque dégât qu'il inflige soigne votre joueur d'autant.", "Une goutte pour moi, une goutte pour le Trône."), { volVie: true }),
  k(c(39, "chevalier-dechu", "Chevalier déchu", "Ancien Chevalier Mage", "spade", "epique", "Démoniaque",
    6, 7, 6, "Serment brisé", "Frappe dès le tour où il est posé. Dernier souffle : inflige 3 dégâts au joueur adverse.", "J'ai juré fidélité une fois. C'était une erreur."), { charge: true, dernierSouffle: { heros: 3 } }),
  /* Clover */
  k(c(40, "archere-de-clover", "Archère de Clover", "Œil du royaume", "clover", "rare", "Vent",
    3, 3, 3, "Flèche lointaine", "Entrée en jeu : inflige 2 dégâts au joueur adverse.", "Je n'ai pas besoin de te voir pour te toucher."), { entree: { heros: 2 } }),
  k(c(41, "paladin-de-clover", "Paladin de Clover", "Bouclier de la Couronne", "clover", "super_rare", "Lumière",
    5, 4, 7, "Épines sacrées", "Épines : chaque carte qui le frappe subit 2 dégâts.", "Frappe-moi. Tu le regretteras."), { epines: 2 }),
  k(c(42, "pretresse-de-clover", "Prêtresse de Clover", "Gardienne des sources", "clover", "rare", "Eau",
    4, 2, 5, "Source de vie", "Entrée en jeu : vos cartes récupèrent 3 de défense. À chacun de vos tours, votre joueur récupère 1 PV.", "Repose-toi. L'eau se souvient de toi."), { entree: { soinAllies: 3 }, chaqueTour: { soinHeros: 1 } }),
  k(c(43, "porte-etendard-de-clover", "Porte-étendard de Clover", "Fierté du royaume", "clover", "super_rare", "Mana",
    4, 3, 5, "Bannière levée", "Passif : vos autres cartes Clover gagnent +1 de défense.", "Tant que la bannière flotte, nul ne recule."), { aura: { faction: "clover", def: 1 } }),
  k(c(44, "mage-lancier-de-clover", "Mage-lancier de Clover", "Deuxième ligne", "clover", "rare", "Mana",
    4, 5, 3, "Lance de mana", "En renfort : la carte au front de sa colonne gagne +2 d'attaque.", "Avance. Je frappe par-dessus ton épaule."), { soutien: { atk: 2 } }),
  k(c(45, "gardien-du-sceau", "Gardien du Sceau", "Veilleur des archives royales", "clover", "epique", "Terre",
    6, 5, 9, "Sceau ancien", "Entrée en jeu : piochez 1 carte. Passif : vos autres cartes Clover gagnent +1 de défense. Épines : 1 dégât à qui le frappe.", "Ce qui est scellé le reste."), { entree: { pioche: 1 }, aura: { faction: "clover", def: 1 }, epines: 1 }),
  /* Neutre */
  k(c(46, "loup-des-brumes", "Loup des brumes", "Chasseur des vallées", "neutre", "rare", "—",
    3, 4, 2, "Bond", "Frappe dès le tour où il est posé.", "On ne l'entend jamais arriver."), { charge: true }),
  k(c(47, "ours-des-cavernes", "Ours des cavernes", "Colosse endormi", "neutre", "rare", "Terre",
    5, 5, 6, "Fourrure épaisse", "Épines : chaque carte qui le frappe subit 1 dégât.", "Ne réveille pas ce qui dort."), { epines: 1 }),
  k(c(48, "mercenaire-errant", "Mercenaire errant", "Lame à louer", "neutre", "rare", "—",
    4, 4, 4, "Contrat", "Entrée en jeu : piochez 1 carte.", "Spade, Clover… L'or a la même couleur partout."), { entree: { pioche: 1 } }),
  k(c(49, "alchimiste-itinerant", "Alchimiste itinérant", "Marchand de fioles", "neutre", "super_rare", "Eau",
    3, 2, 4, "Élixir", "En renfort : la carte au front de sa colonne gagne +1 d'attaque et +1 de défense.", "Bois ça. Ne demande pas ce que c'est."), { soutien: { atk: 1, def: 1 } }),
  k(c(50, "wyverne-des-pics", "Wyverne des pics", "Terreur des sommets", "neutre", "epique", "Vent",
    6, 6, 5, "Piqué", "Frappe dès le tour où elle est posée. Percée : les dégâts en trop passent jusqu'au joueur adverse.", "Lève les yeux. Trop tard."), { charge: true, percee: true }),
  k(c(51, "spectre-des-ruines", "Spectre des ruines", "Âme sans repos", "neutre", "super_rare", "Ténèbres",
    4, 3, 3, "Hantise", "Dernier souffle : inflige 3 dégâts à la carte au front d'en face.", "Tu m'as tué. Je reste."), { dernierSouffle: { degatsFront: 3 } }),
  k(c(52, "golem-de-cristal", "Golem de cristal", "Cœur de la montagne", "neutre", "epique", "Terre",
    7, 5, 10, "Éclats", "À chacun de vos tours : inflige 1 dégât à chaque carte adverse.", "Chaque pas fait trembler la roche."), { chaqueTour: { degatsTous: 1 } }),
  k(c(53, "eclaireuse-de-la-frontiere", "Éclaireuse de la frontière", "Sentinelle des marches", "neutre", "rare", "—",
    2, 3, 1, "Premier sang", "Frappe dès le tour où elle est posée.", "J'étais là avant vous tous.") , { charge: true }),
  /* Mythique de Clover : la conseillère de l'Empereur-Mage */
  k(c(54, "conseillere-empereur-mage", "La Conseillère", "Conseillère de l'Empereur-Mage", "clover", "mythique", "Foudre",
    9, 7, 8, "Jugement de l'orage",
    "Entrée en jeu : la foudre inflige 2 dégâts à chaque carte adverse et vous piochez 1 carte. Au début de chacun de vos tours : son corbeau foudroie la carte d'en face (2 dégâts).",
    "L'Empereur décide. Moi, je choisis où tombe la foudre."), { entree: { degatsTous: 2, pioche: 1 }, chaqueTour: { degatsFront: 2 } })
);

/* Édition limitée Noël 2026 : ces cartes ne sortent que du Booster de Noël 2026 (champ « edition »). */
const noel = (numero, id, nom, titre, faction, rarete, magie, cout, attaque, defense, capacite, texte, citation, kit) =>
  ({ ...c(numero, id, nom, titre, faction, rarete, magie, cout, attaque, defense, capacite, texte, citation), serie: "Édition limitée — Noël 2026", edition: "noel-2026", kit });
CARTES_ORIGINE.push(
  noel(201, "noel-lutin-de-clover", "Lutin de Clover", "Petite main de l'hiver", "clover", "commune", "Lumière",
    1, 1, 2, "Petit cadeau", "Entrée en jeu : votre joueur récupère 2 PV.", "J'ai emballé ça moi-même !", { entree: { soinHeros: 2 } }),
  noel(202, "noel-servant-des-fetes", "Servant des fêtes", "En pull de Noël", "spade", "commune", "Ténèbres",
    1, 2, 1, "Dernier service", "Dernier souffle : piochez 1 carte.", "Même à Noël, je sers le Trône.", { dernierSouffle: { pioche: 1 } }),
  noel(203, "noel-bonhomme-de-neige-maudit", "Bonhomme de neige maudit", "Il ne fond jamais", "neutre", "commune", "Glace",
    2, 2, 3, "Regard glacé", "Froid : la carte d'en face perd 1 d'attaque.", "Il était là hier. Il a bougé.", { froid: 1 }),
  noel(204, "noel-renne-des-brumes", "Renne des brumes", "Messager du solstice", "neutre", "peu_commune", "Vent",
    3, 3, 2, "Galop céleste", "Frappe dès le tour où il est posé. Dernier souffle : il laisse un cadeau, piochez 1 carte.", "On l'entend avant de le voir.", { charge: true, dernierSouffle: { pioche: 1 } }),
  noel(205, "noel-sapin-ensorcele", "Sapin ensorcelé", "Gardien de la veillée", "neutre", "peu_commune", "Terre",
    3, 1, 6, "Guirlandes protectrices", "En renfort : l'avant de sa colonne gagne +2 de défense.", "Ses guirlandes ne sont pas là pour décorer.", { soutien: { def: 2 } }),
  noel(206, "noel-chorale-de-clover", "Chorale de Clover", "Chants de la veillée", "clover", "peu_commune", "Lumière",
    3, 2, 3, "Cantique", "Au début de chacun de vos tours : vos cartes récupèrent 1 de défense.", "Une voix seule tremble. Mille voix tiennent bon.", { chaqueTour: { soinAllies: 1 } }),
  noel(207, "noel-krampus-de-spade", "Krampus de Spade", "Le punisseur de l'hiver", "spade", "rare", "Démoniaque",
    4, 4, 4, "Sac de punition", "Entrée en jeu : enferme la carte d'en face dans son sac : 1 dégât et elle est gelée (elle saute sa prochaine attaque).", "Tu as été sage ? Dommage.", { entree: { degatsFront: 1, geler: true } }),
  noel(208, "noel-gardienne-du-solstice", "Gardienne du solstice", "Veilleuse de la plus longue nuit", "clover", "rare", "Lumière",
    4, 3, 5, "Flamme du solstice", "Passif : sa lanterne donne +1 d'attaque à vos autres cartes Clover.", "La nuit la plus longue finit toujours par l'aube.", { aura: { faction: "clover", atk: 1 } }),
  noel(209, "noel-golem-de-glace", "Golem de glace", "Né de la tempête", "neutre", "super_rare", "Glace",
    5, 4, 6, "Givre éternel", "Au début de chacun de vos tours : gèle la carte d'en face (elle saute sa prochaine attaque).", "Le froid ne pardonne pas.", { chaqueTour: { geler: true } }),
  noel(210, "noel-lancelot-solstice", "Lancelot", "Chevalier du solstice", "clover", "epique", "Lumière",
    6, 6, 6, "Charge enneigée", "Percée : les dégâts en trop passent au joueur adverse. Dernier souffle : votre joueur récupère 3 PV.", "Même la neige s'écarte devant moi.", { percee: true, dernierSouffle: { soinHeros: 3 } }),
  noel(211, "noel-merydvia-brasier-hiver", "Merydvia Zogratis", "Brasier sous la neige", "spade", "legendaire", "Brasier",
    7, 7, 6, "Feu de l'hiver", "Entrée en jeu : inflige 3 dégâts à la carte d'en face. Au début de chacun de vos tours : son feu réchauffe vos cartes (1 de défense) et brûle le joueur adverse (1 dégât).", "La neige fond toujours là où je marche.", { entree: { degatsFront: 3 }, chaqueTour: { soinAllies: 1, heros: 1 } }),
  noel(212, "noel-voxaris-roi-hiver", "Voxaris Zogratis", "Roi de l'Hiver éternel", "spade", "mythique", "Pacte démoniaque",
    10, 9, 9, "Hiver éternel", "Entrée en jeu : le blizzard inflige 1 dégât à chaque carte adverse et les gèle toutes. Froid : la carte d'en face perd 2 d'attaque.", "Cette année, l'hiver ne finira pas.", { entree: { degatsTous: 1, gelerTous: true }, froid: 2 }),
  noel(213, "noel-charles-noel-royal", "Charles Kira Clover", "Noël royal", "clover", "mythique", "Lumière",
    10, 8, 10, "Festin royal", "Entrée en jeu : votre joueur récupère 5 PV et vous piochez 2 cartes. Au début de chacun de vos tours : le festin rend 2 de défense à vos cartes.", "Ce soir, tout le royaume mange à ma table.", { entree: { soinHeros: 5, pioche: 2 }, chaqueTour: { soinAllies: 2 } }),
  /* les créatures des bois fêtent Noël (décembre 2026) */
  noel(216, "noel-champignon-festif", "Champignon festif", "Étoile des sous-bois", "neutre", "commune", "Spores",
    1, 1, 2, "Spores de fête", "En renfort : l'avant de sa colonne gagne +1 d'attaque et +1 de défense.", "J'ai un cadeau pour toi ! C'est… moi.", { soutien: { atk: 1, def: 1 } }),
  noel(217, "noel-escargot-illumine", "Escargot illuminé", "Guirlande vivante", "neutre", "commune", "—",
    2, 1, 5, "Guirlande électrique", "Épines : la carte qui le frappe se blesse sur ses guirlandes (1 dégât).", "Lent, mais il brille jusqu'au bout.", { epines: 1 }),
  noel(218, "noel-serpent-aile", "Serpent ailé", "Livreur des toits enneigés", "neutre", "peu_commune", "Vent",
    3, 3, 2, "Souffle de givre", "Frappe dès le tour où il est posé. Froid : la carte d'en face perd 1 d'attaque.", "Les cheminées, c'est pour les amateurs.", { charge: true, froid: 1 }),
  noel(219, "noel-requin-des-neiges", "Requin des neiges", "La hotte des abysses", "neutre", "rare", "Eau",
    5, 5, 4, "Hotte des abysses", "Entrée en jeu : il sort un cadeau de sa hotte, piochez 1 carte. Percée : les dégâts en trop passent au joueur adverse.", "Ho ho ho… et j'ai des dents.", { entree: { pioche: 1 }, percee: true }),
  noel(220, "noel-golem-des-fetes", "Golem des fêtes", "Gardien de l'Avent", "neutre", "super_rare", "Terre",
    6, 5, 8, "Couronne de l'Avent", "Épines : la carte qui le frappe perd 2 de défense. Au début de chacun de vos tours : ses guirlandes réchauffent vos cartes (1 de défense).", "Il a promis de garder les cadeaux. Personne n'a osé vérifier.", { epines: 2, chaqueTour: { soinAllies: 1 } })
);

/* Les Démons du Royaume (décembre 2026) : rareté Interdite, booster classique.
   Lore : docs du Royaume de Spade (Mal'Zahareth a déjà sa carte, n° 2). */
const demon = (numero, id, nom, titre, cout, attaque, defense, capacite, texte, citation, kit, rarete = "interdite") =>
  ({ ...c(numero, id, nom, titre, "spade", rarete, "Démoniaque", cout, attaque, defense, capacite, texte, citation), serie: "Les Démons du Royaume", kit });
CARTES_ORIGINE.push(
  demon(301, "nhyr-kassel", "Nhyr'Kassel", "La Reine des Sept Fléaux", 9, 7, 9, "Les Sept Fléaux",
    "Entrée en jeu : les fléaux empoisonnent toutes les cartes adverses (elles perdent 1 🛡 à chaque tour). Au début de chacun de vos tours : la ruine inflige 1 dégât à chaque carte adverse.",
    "Je n'ai pas détruit les royaumes. J'ai seulement laissé le temps faire ce qu'il fait de mieux.", { entree: { empoisonnerTous: true }, chaqueTour: { degatsTous: 1 } }),
  demon(302, "ozmar-vhel", "Ozmar'Vhel", "Le Juge des Pactes Brisés", 8, 6, 9, "La Sentence",
    "Entrée en jeu : rend sa sentence, la carte d'en face est bannie pour de bon. Épines : la carte qui le frappe paie sa dette (2 dégâts).",
    "Tout serment a un prix. Moi, je me contente de le faire payer.", { entree: { bannir: true }, epines: 2 }),
  demon(303, "karthuun", "Karthuun", "La Lame sans Fourreau", 8, 7, 6, "Duel Absolu",
    "Frappe dès le tour où il est posé. Percée : les dégâts en trop passent au joueur adverse. Épines : ses lames qui repoussent blessent qui le frappe (1 dégât).",
    "Une lame qu'on ne range jamais finit par devenir son propre maître.", { charge: true, percee: true, epines: 1 }, "divine"),
  demon(304, "sylvareth", "Sylvareth", "L'Ensorceleuse des Miroirs", 7, 5, 5, "Miroir Brisé",
    "Esquive : une attaque sur trois ne frappe qu'un reflet. Entrée en jeu : gèle la carte d'en face dans un labyrinthe de glace et vous piochez 1 carte.",
    "Tu crois me voir ? Alors tu regardes déjà le mauvais reflet.", { esquive: .33, entree: { geler: true, pioche: 1 } }, "divine"),
  demon(305, "dorgathul", "Dorgathul", "Le Gardien des Gouffres", 8, 5, 11, "Garde Éternelle",
    "Entrée en jeu : séisme infernal, 1 dégât à chaque carte adverse. Passif : vos autres cartes Spade gagnent +1 🛡. Épines : 2 dégâts à qui frappe sa peau de roche.",
    "Les portes que je garde ne s'ouvrent qu'à ceux qui n'en reviendront pas.", { entree: { degatsTous: 1 }, aura: { faction: "spade", def: 1 }, epines: 2 }, "divine"),
  demon(306, "grizzak", "Grizzak", "Le Rongeur d'Ossements", 3, 2, 2, "Marché des Secrets",
    "Esquive : une attaque sur trois le rate (fuite rapide). Entrée en jeu : il vend un secret, piochez 1 carte. Dernier souffle : piochez 1 carte.",
    "Moi ? Je n'ai rien vu, rien entendu. Mais si tu as un os à me donner…", { esquive: .33, entree: { pioche: 1 }, dernierSouffle: { pioche: 1 } }, "mythique")
);

/* Catalogue de départ avec les textes à jour. */
/* La carte du tricheur : rareté Hacker, introuvable (ou presque) en booster. */
CARTES_ORIGINE.push(c(0, "xelor-mordriss", "Xelor Mordriss", "Le Code derrière le jeu", "neutre", "hacker", "Code source",
  1, 7, 20, "Carte du tricheur",
  "Glitch 2 tours, intouchable. Puis prend le contrôle : vous à 1 PV, l'adversaire à 50, et il joue avec toutes les cartes du jeu. Le battre une fois ne suffit pas.",
  "Vous jouez aux cartes. Moi, j'ai écrit le jeu."));

/* La carte Dev : rareté Dev, une chance sur 10 millions par booster. Ses pouvoirs sont dans le moteur de duel. */
CARTES_ORIGINE.push(c(0, "hanma-hord", "Hanma Hord", "Le Démon originel", "neutre", "dev", "Sang originel",
  7, 6, 22, "Roi des démons",
  "Entrée : Château de l'Infini, le plateau adverse est retourné et gelé 1 tour. Fouets de chair : frappe tout le front adverse. Chaque tour : régénère 4 🛡 et fait d'un allié une Lune (+2/+2). Sept cœurs : survit une fois à la mort. Le soleil (Lumière adverse) le brûle. Xelor l'efface.",
  "Mille ans à chercher la perfection. Elle tient dans une seule carte."));

/* Les Secrets du Royaume (décembre 2026) : rareté Secret, une chance sur 2 000 par booster classique.
   Très fortes, mais chacune fait payer un prix à celui qui la joue ; une seule carte Secret par partie,
   et elle ne revient jamais (ni cimetière, ni retour en main). Leurs pouvoirs sont dans le moteur de duel. */
const secret = (numero, id, nom, titre, faction, magie, cout, attaque, defense, capacite, texte, citation, kit = null) =>
  ({ ...c(numero, id, nom, titre, faction, "secret", magie, cout, attaque, defense, capacite, texte, citation), serie: "Les Secrets du Royaume", kit });
CARTES_ORIGINE.push(
  secret(401, "pandemonium", "Pandémonium", "Les Démons de Spade ne font qu'un", "spade", "Démoniaque", 10, 11, 13, "Sept voix, une faim",
    "Secret : une seule par partie, elle ne revient jamais. Entrée en jeu : dévore toutes vos autres cartes, puis 3 dégâts et le poison à chaque carte adverse. Épines : 2 dégâts. Au début de chacun de vos tours : 1 dégât à chaque carte adverse, et la Dette coûte 2 PV à votre joueur.",
    "Sept voix. Une seule faim.", { epines: 2, chaqueTour: { degatsTous: 1 } }),
  secret(402, "voxaris-forme-finale", "Voxaris Zogratis", "Forme Finale", "spade", "Pacte démoniaque", 10, 13, 9, "Éclipse finale",
    "Secret : une seule par partie, elle ne revient jamais. Entrée en jeu : la carte d'en face est anéantie et 3 dégâts frappent chaque autre carte adverse. Frappe dès qu'il est posé. Percée. Vol de vie. Prix : votre joueur perd la moitié de ses PV, et la forme se consume au début de votre 3e tour suivant.",
    "Regarde bien. C'est la dernière chose que tu verras.", { charge: true, percee: true, volVie: true }),
  secret(403, "charles-roi-dechu", "Charles Kira Clover", "Le Roi Déchu", "clover", "—", 8, 8, 9, "La couronne jetée",
    "Secret : une seule par partie, elle ne revient jamais. Entrée en jeu : défaussez toute votre main, chaque carte jetée inflige 2 dégâts au joueur adverse. Froid : les cartes d'en face perdent 2 d'attaque. Au début de chacun de vos tours : Cruauté, il brise votre carte la plus faible et gagne +2 d'attaque et +2 de défense ; s'il est seul, votre joueur subit 2 dégâts.",
    "Ils m'ont tout pris. Je vais le leur rendre au centuple.", { froid: 2 }),
  secret(404, "xonnoth-en-crise", "Xonnoth", "En crise", "spade", "Funéraire", 7, 9, 7, "La ville rayée",
    "Secret : une seule par partie, elle ne revient jamais. Entrée en jeu : 4 dégâts à toutes les autres cartes du plateau, les vôtres comprises. Passif : +2 d'attaque à chaque carte détruite. Au début de chacun de vos tours : incontrôlable, il blesse votre joueur (2 dégâts).",
    "Ha… haha… Il n'en reste plus un seul. Pourquoi ça ne s'arrête pas ?")
);

export const CARTES_DEPART = CARTES_ORIGINE.map(c => {
  const t = TEXTES_V2[c._id];
  return t ? { ...c, capacite: { nom: t[0], texte: t[1] }, citation: t[2] } : c;
});
