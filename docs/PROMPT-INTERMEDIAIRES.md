# Prompts Gemini — les 20 cartes intermédiaires en 2 images

Deux planches seulement : une grille de 12 cases (16:9) et une grille de 8 cases (4:3).
Chaque case est en 4:3, le format de la fenêtre des cadres. Pas de capture à joindre : ces personnages n'existent que sur les cartes.
Envoie-moi chaque planche : je la découpe et je pose chaque illustration sur sa carte.

Si Gemini ne respecte pas le format, redemande : `same image, 16:9 aspect ratio` (planche 1) ou `same image, 4:3 aspect ratio` (planche 2).

## Planche 1 — 12 cases (4 colonnes × 3 lignes)

```
Create ONE image that is a 4 x 3 grid of 12 separate trading card illustrations (a sprite sheet), overall aspect ratio 16:9.

GRID RULES (very important):
- 4 columns and 3 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, trading card game art. Same art style and same quality in all panels.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges. Rare cards: dynamic action pose, visible magic swirling around the character, detailed background.
Spade = black and crimson palette, gothic dark stone, cold moonlight, red runes. Clover = emerald green and gold palette, bright castle and forest, green mana. Neutral = natural wild colors.

PANELS:
1. Inquisitor of Spade: a stern hooded witch hunter in black and crimson armor, pointing a blade of red shadow forward, gothic cathedral ruins.
2. Witch of the Blaze (Spade): a sorceress in a dark crimson dress raising both hands, a rain of burning ashes and embers falling around her, black castle at night.
3. Vampire of the crypts (Spade): an elegant pale vampire noble with red eyes and a high collar cape, a thin ribbon of blood floating from his hand, candlelit crypt.
4. Archer of Clover: a young female archer in green and gold, drawing a glowing green mana arrow, castle rampart at sunset.
5. Priestess of Clover: a gentle healer in white and green robes, holding glowing water that swirls around her, sacred spring in a forest.
6. Mage-lancer of Clover: a knight holding a long spear made of green mana, striking forward from behind a shield wall, castle courtyard.
7. Mist wolf: a large grey wolf leaping out of thick fog, eyes glowing pale blue, misty valley at dawn.
8. Cave bear: a colossal brown bear standing on its hind legs and roaring, thick fur like armor, dark rocky cave with crystals.
9. Wandering mercenary: a scarred sellsword with a hooded cloak and a big sword on the shoulder, flipping a gold coin, dusty crossroads.
10. Frontier scout: an agile female scout with a short bow and a dagger, crouching on a cliff edge, wild borderland at dawn.
11. Executioner of the Triad (Spade): a huge masked executioner in black and crimson, raising a giant axe glowing with red demonic energy, blood-red sky.
12. Herald of Spade: an armored herald blowing a black war horn, a tattered black and crimson banner behind him, dark army in the distance.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```

## Planche 2 — 8 cases (3 × 3, la 9e reste noire)

```
Create ONE image that is a 3 x 3 grid of 9 separate trading card illustrations (a sprite sheet), overall aspect ratio 4:3.

GRID RULES (very important):
- 3 columns and 3 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, epic trading card game key art. Same art style and same quality in all panels.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges. Powerful cards: dynamic action pose, strong visible magic and aura, detailed dramatic background. Panels 5 to 8 are the most powerful: even more intense effects, glowing eyes, energy and debris in the air.
Spade = black and crimson palette, gothic dark stone, red runes. Clover = emerald green and gold palette, green mana. Neutral = natural wild colors.

PANELS:
1. Paladin of Clover: a knight in heavy white and gold armor with a large shield covered in glowing thorns of light, standing firm, castle gate.
2. Banner-bearer of Clover: a proud soldier lifting a huge green and gold Clover banner high, soldiers rallying behind, golden light.
3. Wandering alchemist: a quirky traveller with a big backpack full of glowing potion bottles, holding up a bubbling flask, forest path.
4. Spectre of the ruins: a translucent ghostly figure in torn robes with hollow glowing eyes, reaching out with cold blue mist, crumbling ruins at night.
5. Fallen knight (Spade): a former Clover knight in cracked armor corrupted by black and crimson demonic energy, broken sword glowing red, burning battlefield.
6. Guardian of the Seal (Clover): a giant armored guardian made of stone and gold holding an enormous glowing seal of green runes, ancient royal archive.
7. Peak wyvern: a fierce wyvern diving from the sky with open jaws, wings spread wide, storm clouds and snowy mountain peaks.
8. Crystal golem: a towering golem made of glowing translucent crystals, shards flying off its body, heart of a mountain cavern.
9. Leave this panel completely flat pure black, empty.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```

## Correspondance case → carte

| Planche 1 | Carte | Planche 2 | Carte |
|---|---|---|---|
| 1 | inquisiteur-de-spade | 1 | paladin-de-clover |
| 2 | sorciere-du-brasier | 2 | porte-etendard-de-clover |
| 3 | vampire-des-cryptes | 3 | alchimiste-itinerant |
| 4 | archere-de-clover | 4 | spectre-des-ruines |
| 5 | pretresse-de-clover | 5 | chevalier-dechu |
| 6 | mage-lancier-de-clover | 6 | gardien-du-sceau |
| 7 | loup-des-brumes | 7 | wyverne-des-pics |
| 8 | ours-des-cavernes | 8 | golem-de-cristal |
| 9 | mercenaire-errant | | |
| 10 | eclaireuse-de-la-frontiere | | |
| 11 | bourreau-de-la-triade | | |
| 12 | heraut-de-spade | | |
