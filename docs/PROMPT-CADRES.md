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
