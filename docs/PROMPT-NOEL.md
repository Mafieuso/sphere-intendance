# Prompts Gemini — Booster de Noël 2026

3 générations en tout :
1. l'image du booster (le prompt est dans PROMPT-GEMINI.md, section « Booster limité Noël 2026 ») ;
2. une planche de 9 cases pour les 9 petites cartes de Noël ;
3. une planche de 4 cases pour les 4 grandes cartes (Lancelot, Merydvia, Voxaris, Charles).

Chaque case est en 4:3, le format de la fenêtre des cadres. Envoie-moi chaque planche : je la découpe et je pose chaque illustration sur sa carte.
Si Gemini ne respecte pas le format, redemande : `same image, 4:3 aspect ratio`.

## Planche 1 — 9 cases (3 colonnes × 3 lignes)

```
Create ONE image that is a 3 x 3 grid of 9 separate trading card illustrations (a sprite sheet), overall aspect ratio 4:3.

GRID RULES (very important):
- 3 columns and 3 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, trading card game art. Same art style and same quality in all panels.
WINTER THEME IN EVERY PANEL: snowy night, falling snow, frost, warm golden lights against cold blue shadows, festive but still dark fantasy, never cartoonish, no Santa Claus.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges.
Spade = black and crimson palette, gothic dark stone, red runes. Clover = emerald green and gold palette, bright castle, green mana. Neutral = natural wild colors.

PANELS:
1. Little elf of Clover: a small cheerful elf in green and gold winter clothes with a pointed hood, holding out a glowing wrapped gift box, snowy castle garden with lanterns.
2. Servant of the feasts (Spade): a lean pale servant in a black and crimson knitted winter sweater over a butler outfit, carrying a silver tray with a steaming cup, gothic hall decorated with dark red garlands.
3. Cursed snowman: a creepy snowman with glowing red coal eyes, a jagged carved grin and twig arms like claws, standing alone in a dark snowy forest at night.
4. Mist reindeer: a majestic white reindeer with glowing ice-blue antlers galloping through the night sky over the clouds, a trail of sparkling frost behind it.
5. Enchanted fir tree: a huge living fir tree with a wise face in its bark, golden garlands wrapped around it like glowing shields, magic baubles floating, snowy clearing.
6. Choir of Clover: three singers in green and gold robes holding candles and songbooks, golden musical light floating around them, snowy cathedral square.
7. Krampus of Spade: a horned demon in black and crimson fur with a long red tongue, chains and a big sack on his back, holding a bundle of birch rods, gothic village street at night, red runes glowing.
8. Guardian of the solstice (Clover): a female knight in white, green and gold armor holding a tall lantern with a warm golden flame, the longest winter night behind her with the first glow of dawn.
9. Ice golem: a massive golem made of jagged blue ice blocks with frozen runes, frosty breath, standing in a howling blizzard, icicles growing around its fists.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```

## Planche 2 — 4 cases (2 × 2), les grandes cartes

Joins à ton message les illustrations actuelles de Lancelot, Merydvia, Voxaris et Charles, dans cet ordre (clic droit sur la carte dans le Codex → enregistrer l'image). Gemini gardera ainsi leurs visages et leurs tenues.

```
Create ONE image that is a 2 x 2 grid of 4 separate trading card illustrations (a sprite sheet), overall aspect ratio 4:3.
The 4 attached images show the 4 characters, in the same order as the panels below: keep each character's face, hair, eye color and main outfit recognizable, but dress them for winter as described.

GRID RULES (very important):
- 2 columns and 2 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, highly detailed painterly rendering, sharp clean lineart, epic cinematic lighting, strong rim light, high contrast, legendary trading card game art. Dynamic heroic pose, visible magic swirling around the character, detailed background.
WINTER THEME IN EVERY PANEL: snowy night, falling snow, frost and ice, festive but powerful and dark fantasy, never cartoonish, no Santa Claus.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges.

PANELS:
1. Lancelot, knight of the solstice (Clover): the knight from reference image 1 in white, green and gold winter armor with a fur-lined cape, charging forward with his sword raised, the snow parting around him in a spray of light, snowy castle bridge at dawn.
2. Merydvia, blaze under the snow (Spade): the woman from reference image 2 in a black and crimson winter gown with a fur collar, walking calmly while the snow melts into steam around her feet, a wave of crimson fire rising behind her, frozen gothic city at night.
3. Voxaris, king of the eternal winter (Spade): the man from reference image 3 on a throne of black ice, wearing a dark crimson royal coat with white fur and a crown of icicles, one hand raised summoning a violent blizzard with red demonic runes inside, a frozen army kneeling in the distance.
4. Charles, royal Christmas (Clover): the king from reference image 4 in green and gold royal robes with white fur, raising a golden goblet at the head of a huge feast table under a giant glowing Christmas tree, warm golden light and green mana sparkles, grand castle hall.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```

## Ordre des cases → cartes

| Case | Planche 1 | Planche 2 |
|---|---|---|
| 1 | noel-lutin-de-clover | noel-lancelot-solstice |
| 2 | noel-servant-des-fetes | noel-merydvia-brasier-hiver |
| 3 | noel-bonhomme-de-neige-maudit | noel-voxaris-roi-hiver |
| 4 | noel-renne-des-brumes | noel-charles-noel-royal |
| 5 | noel-sapin-ensorcele | |
| 6 | noel-chorale-de-clover | |
| 7 | noel-krampus-de-spade | |
| 8 | noel-gardienne-du-solstice | |
| 9 | noel-golem-de-glace | |
