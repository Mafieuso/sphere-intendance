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

export const CARTES_DEPART = [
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
    3, 3, 4, "Formation", "Les Chevaliers Mages Novices gagnent +1 de défense.")
];
