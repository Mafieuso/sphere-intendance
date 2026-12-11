# Prompt Gemini — planche de 8 illustrations en une seule image

Pour économiser les générations : une seule image contient 8 illustrations rangées en grille de 3 × 3 (la 9e case reste noire). Ensuite je découpe la planche et je mets chaque illustration sur sa carte.

Les cases sont en 4:3, le format exact de la fenêtre des nouveaux cadres.

## Comment faire

1. Dans Gemini, joins les captures **dans cet ordre** : 1 Sanglier corrompu, 2 Champignon, 3 Escargot, 4 Serpent, 5 Servant Sombre, 6 Fidèle Sombre, 7 Habitant de Clover, 8 Chevalier Mage Novice. S'il en manque une, la description de la case suffit.
2. Colle le prompt ci-dessous.
3. Si l'image n'est pas en 4:3, redemande `same image, 4:3 aspect ratio`.
4. Envoie-moi la planche.

## Le prompt (cartes Commune)

```
Create ONE image that is a 3 x 3 grid of 9 separate trading card illustrations (a sprite sheet), overall aspect ratio 4:3.

GRID RULES (very important):
- 3 columns and 3 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom. Panel N uses attached image N as the reference for the character.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, trading card game art. Same art style and same quality in all panels. Redraw the subject from each screenshot as a polished illustration (not a game screenshot, no blocky 3D look), keeping its colors, outfit and silhouette.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges. These are common cards: calm stance, simple background, subtle magic.

PANELS:
1. Corrupted boar, beast of the defiled lands: a hulking wild boar with dark purple veins of corruption, sickly violet glow in its eyes, about to charge, blighted dead forest.
2. Mushroom creature of the undergrowth: a living mushroom with a big cap, releasing a soft cloud of glowing spores, mossy forest floor.
3. Swamp snail: a large snail with a heavy spiral shell, slow and sturdy, misty marsh with reeds.
4. Snake of the ruins: a coiled serpent with fangs dripping green venom, cracked ancient stone ruins.
5. Dark Servant of Spade: a hooded servant in black and crimson robes, bowing with loyalty, gothic black stone hall, cold moonlight, faint red runes.
6. Dark Devotee of Spade, third class: a fervent cultist praying, shadows coiling around the hands, black and crimson palette, dark mist.
7. Citizen of the Clover kingdom: a humble friendly villager, warm village street with green Clover banners, golden light.
8. Novice Magic Knight of Clover, third class: a young knight in a simple uniform holding a small glowing grimoire, faint green mana around the hand, taking an oath, castle courtyard.
9. Leave this panel completely flat pure black, empty.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```

## Pour les autres raretés

Même prompt, en changeant la phrase « These are common cards… » par la ligne de puissance de la rareté (voir PROMPT-GEMINI.md) et la liste des cases. Avec moins de 8 personnages, mets `Leave this panel completely flat pure black, empty.` dans les cases en trop.

## Planche de 4 (2 × 2) : Golem, Requin des mers, versions deuxième classe

Joindre dans l'ordre : 1 capture du Golem, 2 capture du Requin, 3 l'illustration du Fidèle Sombre (troisième classe) ou sa capture, 4 l'illustration du Chevalier Mage Novice (troisième classe) ou sa capture.

```
Create ONE image that is a 2 x 2 grid of 4 separate trading card illustrations (a sprite sheet), overall aspect ratio 4:3.

GRID RULES (very important):
- 2 columns and 2 rows of exactly equal panels, each panel 4:3 landscape.
- Panels separated by thin straight gutters of flat pure black. No overlap: nothing crosses from one panel into another.
- Each panel is a complete standalone illustration with its own background filling the whole panel.
- Read order: left to right, top to bottom. Panel N uses attached image N as the reference.

STYLE FOR EVERY PANEL: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, trading card game art. Same art style and quality in all panels. Redraw each reference as a polished illustration (not a game screenshot, no blocky 3D look), keeping its colors and silhouette.
COMPOSITION IN EVERY PANEL: subject centered, head in the upper third, nothing important near the panel edges. Uncommon cards: confident stance, simple background, subtle magic slightly stronger than a common card.

PANELS:
1. Golem, stone guardian, earth magic: a massive stone golem covered in moss, glowing amber cracks and rune-like grooves (no letters), standing guard, immovable, rocky canyon with floating pebbles.
2. Sea Shark, predator of the abyss, water magic: a bipedal humanoid shark warrior standing on two legs, muscular, rows of sharp teeth, fins on arms and back, water swirling around it, sunken ruins in shallow dark sea.
3. Dark Devotee of Spade, second class: the SAME character as attached image 3 but more experienced and powerful, darker and richer black robes with crimson embroidery, standing upright and confident, shadow tendrils coiling strongly around both arms, gothic hall, red runic glow, dark mist.
4. Novice Magic Knight of Clover, second class: the SAME young knight as attached image 4 but more confident and slightly older, upgraded uniform with light armor pieces on shoulders and forearms, green cape, open grimoire with brighter green mana swirling, castle training grounds.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI, captions, panel numbers.
```
