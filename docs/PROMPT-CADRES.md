# Prompts Gemini — devant des cartes (un cadre par rareté)

Le cadre est une image vide : pas de personnage, pas de texte. Le site pose dessus le nom, l'illustration, le texte et les statistiques. Les zones du prompt suivent exactement la mise en page actuelle des cartes.

## Comment faire

1. Commence par **Commune** avec le prompt complet ci-dessous, en remplaçant `[STYLE]`.
2. Pour les 8 autres, **joins l'image Commune** dans Gemini et colle le prompt « suite », pour que toutes les cartes gardent les mêmes zones au même endroit.
3. Si Gemini ne fait pas du 5:7, demande `same image, 3:4 portrait aspect ratio` (le site rattrape la petite différence).
4. Garde la fenêtre d'illustration **noire et vide** : le site la rendra transparente automatiquement pour y mettre l'illustration du personnage.

## Prompt complet (première image)

```
Create an EMPTY trading card frame template, front side, with no character and no text.
Vertical portrait format, aspect ratio 5:7. The card fills the whole image edge to edge, flat front view, perfectly symmetrical left and right, no perspective, no tilt, nothing around the card.

LAYOUT, from top to bottom (follow it exactly):
- Top 12% of the height: a slim ornate name banner across the width, with a round socket on the far left and a small round socket on the far right. The banner itself is plain and dark.
- From 12% to 63% of the height: a large EMPTY window, landscape 5:4, about 88% of the card width, centered. Fill this window with flat pure black, nothing inside it.
- From 63% to 68%: a thin horizontal plaque, plain and dark.
- From 68% to 88%: a large text box, a smooth very dark panel with almost no detail, so small white text stays readable.
- Bottom 12%: a small oval plaque on the left, a small oval plaque on the right, and a small centered plaque between them.
- All the ornaments are on the outer border and around the panels. The panels themselves stay calm and dark.

RARITY STYLE: [STYLE]

RENDERING: premium dark fantasy trading card frame, crafted materials, crisp sharp details, clean symmetry, grimoire and arcane magic theme, abstract arcane symbols used only as ornaments, consistent lighting from the top, high resolution.

STRICTLY NO: text, letters, numbers, readable runes, logos, watermark, signature, character, creature, anything inside the black window, card back, hands, table, background around the card.
```

## Prompt « suite » (les 8 autres, avec l'image Commune jointe)

```
Same card frame template as the attached image: keep EXACTLY the same layout, the same proportions and the same position and size of every zone (name banner, black illustration window, thin plaque, dark text box, the three plaques at the bottom). Keep the black window completely empty and the panels plain and dark. No text, no letters, no numbers, no character.
Only change the materials, ornaments and colors to this rarity style: [STYLE]
Vertical portrait format, aspect ratio 5:7.
```

## Les 9 styles à mettre à la place de `[STYLE]`

Ils montent en puissance d'une rareté à l'autre et reprennent les couleurs du site.

| Rareté | À coller |
|---|---|
| Commune (gris) | `worn grey iron and weathered dark wood, simple riveted border, very few ornaments, matte and slightly scratched, no glow, humble and sober` |
| Peu commune (vert) | `polished bronze and dark green leather, small engraved vines and leaves in the corners, one small emerald set at the top center, soft subtle green sheen` |
| Rare (bleu) | `brushed silver and deep sapphire blue enamel, elegant engraved filigree, faceted sapphires in the four corners, cool crisp highlights, faint blue glow along the edges` |
| Super Rare (turquoise) | `white silver and turquoise crystal, sharp crystal facets growing from the corners, inlaid glowing teal energy lines running along the border, light frosty sparkle` |
| Épique (violet) | `dark amethyst and black obsidian with silver trim, arcane magic circles engraved in the border, floating violet crystals at the top corners, glowing purple lines, mystical purple light` |
| Légendaire (or) | `ornate polished gold with intricate baroque filigree, carved wings rising from the top corners, a radiant sun crest at the top center, large amber and topaz gems, warm golden glow, royal and majestic` |
| Mythique (rouge) | `blackened gold and crimson, dragon scales and horns curling around the frame, a dragon eye crest at the top center, cracks glowing with molten lava from inside, drifting embers, fiery red and orange light` |
| Divine (blanc et or pâle) | `white marble and pale gold, feathered angel wings embracing both sides, a glowing halo ring above the top center, pearls and diamonds, soft heavenly white-gold light, ethereal and pure` |
| Interdite (magenta, néant) | `corrupted black metal, chains and broken seals wrapped around the frame, cracks leaking magenta and cyan neon energy, void sigils and a single slit eye at the top center, slightly distorted, forbidden and dangerous, violet-black void` |

## Après

Envoie-moi les 9 images (dépose-les dans un dossier et donne-moi le chemin). Je les découpe, je rends la fenêtre noire transparente et je les branche sur les cartes, rareté par rareté.

## Version Noël 2026 (cartes de l'édition limitée seulement)

7 cadres : une par rareté présente dans le booster de Noël (Commune → Mythique).
Pour chaque rareté, **joins le cadre actuel de cette rareté** (public/assets/img/cadres/<rareté>.webp) et colle le prompt ci-dessous en remplaçant `[NOËL]`.
Partir du cadre existant garde exactement les mêmes zones : le site n'a rien à recaler.

```
Same card frame template as the attached image: keep EXACTLY the same layout, proportions, colors and the position and size of every zone (name banner, black illustration window, thin plaque, dark text box, the three plaques at the bottom). Keep the black window completely empty and flat pure black, and keep the panels plain and dark so text stays readable.
Turn it into a limited WINTER HOLIDAY EDITION of the same rarity by adding decorations ONLY on the outer border and the corners: [NOËL]
Add a thin layer of fresh snow on the top edge of the frame and on the top of the name banner, and a few small icicles hanging from the bottom of the name banner. Frost crystals in the corners. Festive but elegant and premium, dark fantasy, not cartoonish, no Santa Claus.
STRICTLY NO: text, letters, numbers, logos, watermark, character, anything inside the black window, background around the card.
Vertical portrait format, aspect ratio 5:7.
```

| Rareté | À coller à la place de `[NOËL]` |
|---|---|
| Commune | `a simple sprig of holly with red berries in the top left corner, a few pine needles, frosted iron` |
| Peu commune | `holly sprigs and small pine branches in the four corners, a tiny red velvet bow at the top center, frosted bronze` |
| Rare | `pine garlands along the sides with small silver and sapphire baubles, frosted silver filigree, a small glowing snowflake at the top center` |
| Super Rare | `ice crystal garlands with turquoise baubles, snowflake ornaments in the corners, sparkling frost, a glowing crystal star at the top center` |
| Épique | `pine garlands with violet and silver baubles, small glowing candles in the top corners, a purple velvet ribbon wrapped around the frame, magic snowflakes` |
| Légendaire | `a thick golden pine garland with red ribbons and golden bells, glowing golden fairy lights along the border, a radiant golden Christmas star at the top center` |
| Mythique | `holly and pine garlands with crimson baubles and gold bells, glowing warm fairy lights, a big crimson velvet bow at the top center, snow falling around the crest, embers mixed with snowflakes` |

Envoie-moi les 7 cadres : je rends la fenêtre transparente et je les mets uniquement sur les cartes de Noël.
