# Prompt Gemini : plateau de duel (3 colonnes × 3 rangs par joueur)

Une seule image, à déposer ensuite dans `public/assets/img/plateau.webp` (je l'intègre).

## Prompt à coller dans Gemini

> Génère une illustration de **plateau de jeu de cartes vu de dessus**, format **paysage 4:3**, style dark fantasy peint à la main, ambiance de grimoire ancien, éclairage à la bougie.
>
> La table est une grande dalle de pierre sombre gravée de runes, coupée en deux par une **rivière de lumière dorée horizontale** au centre.
> - **Moitié haute** : pierre froide teintée de **rouge sang et de violet**, motifs de piques et de cornes démoniaques (camp ennemi).
> - **Moitié basse** : pierre teintée de **vert émeraude et d'or**, motifs de trèfles et de feuillages royaux (ton camp).
>
> De chaque côté, il y a **9 emplacements de cartes** disposés en **3 colonnes et 3 rangées** :
> - la rangée **la plus proche de la rivière centrale** a **3 grands emplacements** (le front), cerclés d'or, en forme de carte verticale ;
> - derrière, **2 rangées de 3 emplacements plus petits**, qui rétrécissent en s'éloignant du centre, cerclés de bronze, gravés plus discrètement.
> Les 3 colonnes sont **centrées horizontalement** et alignées d'un camp à l'autre, chaque colonne du haut fait face à une colonne du bas. Une fine ligne de lumière relie chaque grand emplacement du haut à celui du bas, à travers la rivière.
>
> **À gauche** de la table, en haut et en bas, un **médaillon rond vide** pour le portrait de chaque joueur. **À droite**, une zone de pierre lisse et vide (pour les boutons).
>
> Les emplacements sont **vides** : pas de cartes, pas de texte, pas de lettres, pas de chiffres, pas d'interface, pas de personnages. Vue parfaitement de dessus, sans perspective, symétrique haut/bas, haute résolution.

## Positions attendues (pour que l'image colle au jeu)

Mesurées en pourcentage de la largeur et de la hauteur de l'image (centre de chaque case) :

| Rangée | Hauteur (y) | Taille d'une case |
|---|---|---|
| Ennemi, rang du fond | 8 % | 7,5 % × 10 % |
| Ennemi, rang du milieu | 19,5 % | 9 % × 12 % |
| Ennemi, front | 36,5 % | 11 % × 20 % |
| Rivière centrale | 50 % | — |
| Toi, front | 63,5 % | 11 % × 20 % |
| Toi, rang du milieu | 80,5 % | 9 % × 12 % |
| Toi, rang du fond | 92,5 % | 7,5 % × 10 % |

Colonnes : centres à **33 %, 50 % et 67 %** de la largeur.

Si Gemini ne respecte pas exactement les positions, ce n'est pas grave : envoie-moi l'image, j'ajuste les cases du jeu sur le dessin.
