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

/* Catalogue de départ avec les textes à jour. */
/* La carte du tricheur : rareté Hacker, introuvable (ou presque) en booster. */
CARTES_ORIGINE.push(c(0, "xelor-mordriss", "Xelor Mordriss", "Le Code derrière le jeu", "neutre", "hacker", "Code source",
  1, 9, 30, "Carte du tricheur",
  "Glitch 2 tours, intouchable. Puis efface vos autres cartes et joue à votre place : déploie votre pioche, vole les cartes adverses.",
  "Vous jouez aux cartes. Moi, j'ai écrit le jeu."));

export const CARTES_DEPART = CARTES_ORIGINE.map(c => {
  const t = TEXTES_V2[c._id];
  return t ? { ...c, capacite: { nom: t[0], texte: t[1] }, citation: t[2] } : c;
});
