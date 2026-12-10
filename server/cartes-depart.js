/* Première série, insérée seulement si le catalogue est vide. Les raretés,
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
    "Gagne +2 de défense tant que Shigi Akawa est en jeu.")
];
