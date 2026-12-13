/* Textes des cartes, version 2 : capacités plus riches et une citation sur
   chaque carte. Mots-clés reconnus et mis en forme par le site :
   « Entrée en jeu : », « Passif : », « Dernier souffle : », « Une fois par tour : »,
   « Une fois par partie : ». Les nombres d'attaque, de défense et de dégâts sont colorés.
   Au démarrage, une carte reçoit ces textes seulement si elle a encore ses textes
   d'origine : ce qui a été modifié dans l'Admin n'est jamais écrasé. */
export const TEXTES_V2 = {
  "voxaris-zogratis": ["Couronne des Zogratis",
    "Entrée en jeu : détruit la carte au front d'en face. Passif : vos autres cartes Spade gagnent +2 d'attaque, les cartes Clover adverses perdent 1 de défense.",
    "Diamond m'a brisé. Spade m'a couronné. Le monde suivra."],
  "mal-zahareth": ["Faim du Trône",
    "Frappe tout le front adverse à la fois. Passif : +3 d'attaque tant que Voxaris est en jeu. Dernier souffle : 3 dégâts à qui l'a détruit.",
    "Je suis la faim qui dort sous le trône."],
  "merydvia-zogratis": ["Brasier secret",
    "Entrée en jeu : inflige 2 dégâts à chaque carte adverse et à son joueur. Passif : vos Magies du Feu donnent +1 d'attaque de plus.",
    "Certains secrets brûlent mieux que d'autres."],
  "xonnoth": ["Dernière pelletée",
    "Passif : chaque fois qu'une carte est détruite, gagne +1 d'attaque et +1 de défense. Une fois par partie : ramène une carte Spade détruite dans votre main.",
    "Tout le monde finit par venir me voir."],
  "asdrael": ["Double allégeance",
    "Peut rejoindre un deck Spade ou un deck Clover. Entrée en jeu : regardez la main de votre adversaire.",
    "La loyauté n'est qu'un prix qu'on n'a pas encore proposé."],
  "charles-kira-clover": ["Décret royal",
    "Entrée en jeu : vos cartes récupèrent toute leur défense. Passif : vos cartes Clover gagnent +2 de défense et +1 d'attaque.",
    "Un roi se mesure à ceux qui protègent sa couronne."],
  "rowan-vengeance": ["Conseil de guerre",
    "Entrée en jeu : piochez 2 cartes. Passif : vos cartes Magie ne coûtent plus rien.",
    "Une bataille se gagne bien avant la première lame tirée."],
  "lancelot": ["Charge héroïque",
    "Frappe dès le tour où il est posé. Passif : gagne +2 d'attaque contre une carte plus forte que lui.",
    "Pour Clover, et pour ceux qui ne peuvent pas se battre."],
  "suo-agatsume": ["Vigilance",
    "Passif : la première attaque qu'il subit chaque tour inflige 2 dégâts de moins. Une fois par tour : protège une autre carte Clover de la même façon.",
    "Tant que je tiens, personne ne passe."],
  "shigi-akawa": ["Lien du sang",
    "Passif : gagne +2 d'attaque tant que Shinta Akawa est en jeu. Inflige 1 dégât de plus aux cartes Spade.",
    "Mon frère couvre mes arrières. Moi, je fonce."],
  "shinta-akawa": ["Lien du sang",
    "Passif : gagne +2 de défense tant que Shigi Akawa est en jeu. Encaisse les coups destinés à Shigi.",
    "Fonce, Shigi. Je serai là."],
  "sanglier-corrompu": ["Charge aveugle",
    "Frappe toujours la carte la plus faible du front adverse, quelle que soit sa colonne. Gagne +1 d'attaque si elle est déjà blessée.",
    "Ses yeux violets ne voient plus que la proie."],
  "champignon": ["Nuage de spores",
    "Dernier souffle : la carte qui l'a détruit perd 1 d'attaque jusqu'à la fin de la partie.",
    "Ne respire pas trop près des sous-bois."],
  "escargot": ["Carapace",
    "Passif : subit 1 dégât de moins de chaque attaque.",
    "Lent, oui. Mais toujours là à la fin."],
  "serpent": ["Morsure venimeuse",
    "La carte qu'il blesse perd 1 de défense au début de chacun de vos tours.",
    "Les ruines ont des crocs."],
  "golem": ["Inébranlable",
    "Passif : vos autres personnages subissent 1 dégât de moins. Idéal en renfort derrière un allié fragile.",
    "Il gardait ce passage avant les royaumes. Il le gardera après."],
  "requin-des-mers": ["Frénésie",
    "Gagne +2 d'attaque contre une carte déjà blessée. Quand il la détruit, il fonce aussitôt sur le joueur adverse.",
    "Une goutte de sang suffit à le réveiller."],
  "servant-sombre": ["Sacrifice",
    "Détruisez-le : une carte Spade gagne +1 d'attaque et +1 de défense.",
    "Ma vie appartient à Sa Majesté."],
  "fidele-sombre-3": ["Ferveur",
    "Passif : gagne +1 d'attaque si vous contrôlez une autre carte Spade.",
    "Chaque prière me rapproche de la Triade."],
  "fidele-sombre-2": ["Ferveur ardente",
    "Passif : les autres Fidèles Sombres gagnent +1 d'attaque. Entrée en jeu : sacrifiez un Servant Sombre pour gagner +2 de défense.",
    "Les ombres répondent enfin à mes appels."],
  "habitant-de-clover": ["Solidarité",
    "Passif : gagne +1 de défense pour chaque autre Habitant de Clover en jeu.",
    "Seul, je ne suis rien. Ensemble, nous sommes Clover."],
  "chevalier-mage-novice-3": ["Premier serment",
    "Passif : gagne +1 d'attaque si vous contrôlez une carte Clover Rare ou mieux.",
    "J'ai juré de protéger le royaume. Je tiendrai parole."],
  "chevalier-mage-2": ["Formation",
    "Passif : les Chevaliers Mages Novices gagnent +1 de défense, et lui +1 d'attaque pour chaque Novice en jeu.",
    "Hier, je prêtais serment. Aujourd'hui, j'enseigne le leur."],
  "magie-terre": ["Rempart de roche",
    "Se pose derrière une colonne. Tant qu'elle reste en jeu, votre carte au front de cette colonne gagne +2 de défense (+3 si elle maîtrise la Terre).",
    "La montagne ne recule devant personne."],
  "magie-vent": ["Bourrasque",
    "Se pose derrière une colonne. Tant qu'elle reste en jeu, la carte au front d'en face perd 1 d'attaque et 1 de défense.",
    "On ne retient pas le vent."],
  "magie-eau": ["Marée apaisante",
    "Se pose derrière une colonne. Au début de chacun de vos tours, votre carte au front de cette colonne récupère 2 de défense.",
    "L'eau patiente use la pierre."],
  "magie-feu": ["Brasier",
    "Se pose derrière une colonne. Tant qu'elle reste en jeu, votre carte au front de cette colonne gagne +2 d'attaque.",
    "Tout finit en cendres."],
  "magie-lumiere": ["Éclat sacré",
    "Se pose derrière une colonne. Tant qu'elle reste en jeu, votre carte au front de cette colonne gagne +1 d'attaque et +1 de défense.",
    "La lumière ne demande pas la permission."],
  "magie-tenebres": ["Voile d'ombre",
    "Se pose derrière une colonne. Tant qu'elle reste en jeu, la carte au front d'en face perd 2 d'attaque.",
    "Dans le noir, tout le monde tremble."],
  "magie-temps": ["Sablier inversé",
    "Se pose derrière une colonne. À la fin de votre tour, votre carte au front de cette colonne frappe deux fois, puis le sablier se brise.",
    "Une seconde suffit à tout changer."],
  "magie-piege": ["Piège dissimulé",
    "Se pose face cachée derrière une colonne. La première carte d'en face qui frappe dans cette colonne perd 3 de défense et s'arrête net.",
    "Regarde où tu mets les pieds."],
  "royaume-de-clover": ["Bannières du royaume",
    "Se pose derrière vos lignes. Passif : vos cartes Clover gagnent +1 de défense et vos Habitants de Clover coûtent 1 de moins.",
    "Sous ces bannières, personne ne se bat seul."],
  "royaume-de-spade": ["Terre maudite",
    "Se pose derrière vos lignes. Passif : vos cartes Spade gagnent +1 d'attaque, les cartes adverses qui arrivent perdent 1 de défense.",
    "Ici, même le ciel saigne."]
};

/* Anciennes versions des textes : une carte qui a encore l'une d'elles
   reçoit les textes à jour au démarrage (les textes retouchés dans l'Admin ne bougent pas). */
export const TEXTES_PRECEDENTS = {
  "voxaris-zogratis": [
    "Entrée en jeu : vos cartes Spade gagnent +2 d'attaque. Passif : les cartes Clover adverses perdent 1 de défense.",
    "Entrée en jeu : détruit la carte en face de lui. Passif : vos cartes Spade gagnent +2 d'attaque, les cartes Clover adverses perdent 1 de défense."
  ],
  "mal-zahareth": [
    "Passif : gagne +3 d'attaque tant que Voxaris Zogratis est en jeu. Dernier souffle : inflige 3 dégâts à la carte qui l'a détruit.",
    "Frappe toutes les cartes adverses à la fois. Passif : +3 d'attaque tant que Voxaris est en jeu. Dernier souffle : 3 dégâts à qui l'a détruit."
  ],
  "merydvia-zogratis": [
    "Entrée en jeu : inflige 2 dégâts à chaque carte adverse. Passif : vos Magies du Feu infligent 1 dégât de plus.",
    "Entrée en jeu : inflige 2 dégâts à chaque carte adverse et à son joueur. Passif : vos Magies du Feu infligent 1 dégât de plus."
  ],
  "charles-kira-clover": [
    "Passif : vos cartes Clover gagnent +2 de défense. Entrée en jeu : vos Habitants de Clover gagnent +1 d'attaque."
  ],
  "rowan-vengeance": [
    "Entrée en jeu : piochez 2 cartes. Passif : vos cartes Magie coûtent 1 de moins."
  ],
  "lancelot": [
    "Peut attaquer dès son entrée en jeu. Passif : gagne +2 d'attaque quand il attaque une carte plus forte que lui."
  ],
  "shigi-akawa": [
    "Passif : gagne +2 d'attaque tant que Shinta Akawa est en jeu. Frappe toujours en premier contre une carte Spade."
  ],
  "shinta-akawa": [
    "Passif : gagne +2 de défense tant que Shigi Akawa est en jeu. Peut encaisser une attaque à la place de Shigi."
  ],
  "sanglier-corrompu": [
    "Attaque toujours la carte adverse la plus faible. Gagne +1 d'attaque si elle est déjà blessée.",
    "Frappe toujours la carte adverse la plus faible, quelle que soit sa ligne. Gagne +1 d'attaque si elle est déjà blessée."
  ],
  "escargot": [
    "Ne peut pas attaquer le tour de son entrée en jeu. Passif : subit 1 dégât de moins de chaque attaque."
  ],
  "requin-des-mers": [
    "Gagne +2 d'attaque contre une carte déjà blessée. Quand il détruit une carte, il peut attaquer une nouvelle fois."
  ],
  "magie-temps": [
    "Une de vos cartes peut attaquer une seconde fois ce tour-ci, mais pas au tour suivant.",
    "Une de vos cartes frappe deux fois à la fin de ce tour, mais pas au tour suivant."
  ],
  "golem": [
    "Ne peut être ni déplacé ni renvoyé. Passif : vos autres cartes subissent 1 dégât de moins."
  ],
  "magie-terre": [
    "Une de vos cartes gagne +2 de défense jusqu'à votre prochain tour, ou +3 si elle maîtrise la Terre."
  ],
  "magie-feu": [
    "Inflige 2 dégâts à une carte adverse. Si elle est détruite, inflige 1 dégât à une autre carte adverse."
  ],
  "magie-lumiere": [
    "Une de vos cartes gagne +1 d'attaque et +1 de défense ce tour-ci, et perd les effets adverses qui la touchent."
  ],
  "magie-eau": [
    "Une de vos cartes récupère toute sa défense et ne peut pas être ciblée par une Magie ce tour-ci."
  ],
  "magie-vent": [
    "Renvoie une carte adverse de coût 2 ou moins dans la main de son propriétaire, puis piochez une carte."
  ],
  "magie-tenebres": [
    "Une carte adverse perd 2 d'attaque jusqu'à votre prochain tour. Vos cartes Spade gagnent +1 d'attaque ce tour-ci."
  ],
  "magie-piege": [
    "Se joue face cachée. La première carte adverse qui attaque perd 3 de défense et s'arrête net."
  ],
  "royaume-de-clover": [
    "Passif : vos cartes Clover gagnent +1 de défense et vos Habitants de Clover coûtent 1 de moins."
  ],
  "royaume-de-spade": [
    "Passif : vos cartes Spade gagnent +1 d'attaque. Les cartes adverses qui entrent en jeu perdent 1 de défense."
  ]
};

/* Passifs, version 3 : chaque personnage dont tous les effets étaient ponctuels (entrée en jeu,
   dernier souffle) reçoit en plus un effet permanent. Appliqué une seule fois au démarrage :
   le passif est ajouté au « kit » (géré par le moteur) et sa phrase à la fin du texte. */
export const PASSIFS_V3 = {
  "asdrael":              [{ soutien: { atk: 1 } }, "En renfort : l'avant de sa colonne gagne +1 d'attaque."],
  "champignon":           [{ epines: 1 },           "Épines : chaque carte qui le frappe subit 1 dégât."],
  "servant-sombre":       [{ soutien: { atk: 1 } }, "En renfort : l'avant de sa colonne gagne +1 d'attaque."],
  "inquisiteur-de-spade": [{ froid: 1 },            "Froid : la carte d'en face perd 1 d'attaque."],
  "sorciere-du-brasier":  [{ soutien: { atk: 1 } }, "En renfort : l'avant de sa colonne gagne +1 d'attaque."],
  "chevalier-dechu":      [{ volVie: true },        "Vol de vie : chaque dégât qu'il inflige soigne votre joueur d'autant."],
  "archere-de-clover":    [{ soutien: { atk: 1 } }, "En renfort : l'avant de sa colonne gagne +1 d'attaque."],
  "loup-des-brumes":      [{ percee: true },        "Percée : les dégâts en trop passent jusqu'au joueur adverse."],
  "mercenaire-errant":    [{ epines: 1 },           "Épines : chaque carte qui le frappe subit 1 dégât."],
  "spectre-des-ruines":   [{ froid: 1 },            "Froid : la carte d'en face perd 1 d'attaque."],
  "eclaireuse-de-la-frontiere": [{ soutien: { def: 1 } }, "En renfort : l'avant de sa colonne gagne +1 de défense."],
  "noel-lutin-de-clover": [{ soutien: { def: 1 } }, "En renfort : l'avant de sa colonne gagne +1 de défense."],
  "noel-servant-des-fetes": [{ soutien: { atk: 1 } }, "En renfort : l'avant de sa colonne gagne +1 d'attaque."],
  "noel-krampus-de-spade": [{ epines: 1 },          "Épines : chaque carte qui le frappe subit 1 dégât."],
  "noel-renne-des-brumes": [{ percee: true },       "Percée : les dégâts en trop passent jusqu'au joueur adverse."]
};

/* Cartes ajoutées dans l'Admin par des joueurs (12/12/2026) : stats et pouvoirs refaits pour le moteur de duel. */
export const CARTES_JOUEURS_1 = {
  "jester-grixford": { cout: 4, attaque: 4, defense: 5, kit: { esquive: 0.3 }, citation: "La lumière ne se laisse pas toucher.",
    capacite: { nom: "Protection", texte: "Esquive : 30 % de chances d'éviter chaque coup qu'une carte lui porte." } },
  "rosalie-silva": { cout: 3, attaque: 1, defense: 5, kit: { manaTour: 1 }, citation: "Chaque pièce a sa place. Chaque mana aussi.",
    capacite: { nom: "Intendance", texte: "Au début de chacun de vos tours, vous gagnez 1 mana en plus tant qu'elle est sur le plateau." } },
  "rosalie-silva-2": { cout: 4, attaque: 2, defense: 6, kit: { manaTour: 1, gelChance: 0.4 }, citation: "Même l'hiver obéit à l'intendance.",
    capacite: { nom: "Conseil de guerre", texte: "Au début de chacun de vos tours : vous gagnez 1 mana en plus, et 40 % de chances de geler la carte d'en face." } }
};

/* Xonnoth de Noël, créée dans l'Admin sans pouvoir ni édition : on la complète une fois. */
export const XONNOTH_NOEL = {
  numero: 214, edition: "noel-2026", serie: "Édition limitée — Noël 2026",
  nom: "Xonnoth", titre: "Fossoyeur de l'hiver", magie: "Funéraire", cout: 8, attaque: 7, defense: 8,
  capacite: { nom: "Linceul de neige",
    texte: "Entrée en jeu : la neige recouvre le champ de bataille : 2 dégâts à chaque carte adverse et la carte d'en face est gelée. Froid : la carte d'en face perd 1 d'attaque. Dernier souffle : piochez 2 cartes." },
  citation: "Sous la neige, toutes les tombes se ressemblent.",
  kit: { entree: { degatsTous: 2, geler: true }, froid: 1, dernierSouffle: { pioche: 2 } }
};
