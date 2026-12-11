# Prompt Gemini — plateau de duel (3 lignes face à face)

Une seule image, vide : pas de carte, pas de personnage, pas de texte. Le site pose dessus les cartes, les portraits, les points de vie et le bouton « Fin du tour ». Les zones du prompt suivent exactement la mise en page du plateau.

## Comment faire

1. Colle le prompt ci-dessous dans Gemini.
2. Si l'image n'est pas en paysage 16:9, redemande : `same image, 16:9 landscape aspect ratio`.
3. Si les emplacements ne sont pas bien alignés, redemande : `same image, make the 6 card slots perfectly aligned in 2 rows of 3, same size, evenly spaced`.
4. Envoie-moi l'image : je la découpe et je la branche sous les emplacements du plateau.

## Prompt

```
Create an EMPTY top-down game board for a dark fantasy trading card game, seen perfectly from above, flat, no perspective, no tilt. Landscape format, aspect ratio 16:9. The board fills the whole image edge to edge.

LAYOUT (follow it exactly, positions in % of the image):
- Six EMPTY card slots, in 2 rows of 3, all the same size. Each slot is a vertical rectangle, portrait 3:4, about 12% of the image width and 30% of the image height, engraved into the table like a shallow stone socket with a thin glowing rune border. Inside each slot: plain, dark, smooth, nothing in it.
- Top row (the opponent): slot centers at 35%, 50% and 65% of the width, vertical center at 25% of the height.
- Bottom row (the player): slot centers at 35%, 50% and 65% of the width, vertical center at 75% of the height.
- Each top slot faces the bottom slot directly below it: three straight vertical lanes, each a faint engraved path linking the top slot to the bottom slot, so the board clearly reads as three duels face to face.
- Middle band, from 45% to 55% of the height, across the whole width: a thin glowing arcane dividing line, like a river of faint golden light with small runic ornaments, calm in the center.
- Left side, from 0 to 20% of the width: two large EMPTY round medallion sockets for player portraits, one at 25% of the height (opponent), one at 75% of the height (player), each with an empty curved plaque under it.
- Right side, from 80 to 100% of the width: one empty rectangular stone plinth at 50% of the height, for a button. The rest of the right side stays calm.
- The top half has cold crimson and violet tones (the enemy side), the bottom half has warm gold and emerald tones (the player side), both subtle and dark.

RENDERING: premium dark fantasy grimoire table, ancient dark stone and blackened wood with gold inlays, arcane circles and faint magical glow, cinematic soft lighting from the top center, slight vignette on the edges, crisp details, high resolution. All the decoration stays on the borders and between the slots; the slots, the medallions and the plinth stay plain and dark so cards placed on them are easy to read.

STRICTLY NO: text, letters, numbers, readable runes, logos, watermark, signature, cards, characters, creatures, hands, dice, coins, objects on the table, perspective view, 3D camera angle.
```
