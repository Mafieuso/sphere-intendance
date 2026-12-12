# Refonte « TCG Black Clover » — prompts Gemini et Suno

Site : **Sphère Intendance**. Jeu : **TCG Black Clover**.

## Direction artistique (commune à tout)

- **Thème :** grimoires et royaumes magiques. Chaque mage a son grimoire, les quatre royaumes ont chacun leur couleur.
- **Couleurs du site :** noir d'encre `#0b0a0f`, or ancien `#d8b25a`, émeraude `#1f8a5b`, et un rouge cramoisi `#b3122e` pour l'action.
- **Les 4 royaumes :**
  - Clover : émeraude et or, châteaux clairs, trèfle ;
  - Spade : noir et cramoisi, gothique, pique ;
  - Diamond : bleu saphir et violet, cristaux, carreau ;
  - Heart : rose et blanc, nature et eau, cœur.
- **Style des images :** illustration anime dark fantasy peinte, contrastée, lumière de cinéma. Aucun texte dans les images : le site écrit lui-même les titres.

Les prompts ne citent jamais le nom officiel ni les personnages de l'anime : Gemini refuse les œuvres protégées, et le site reste une création originale pour le serveur.

## Gemini — 8 images en tout

Ordre conseillé : du plus important au moins important. Si une image ne sort pas au bon format, réponds `same image, <format> aspect ratio`.

### 1. Fond du site (paysage 16:9)

```
Wide cinematic dark fantasy background, 16:9 landscape, anime painted style.
An immense ancient library-tower of magic at night, seen from inside: endless shelves of glowing grimoires spiraling upward, floating open books with pages turning by themselves, faint four-leaf clover sigils drawn in light on the stone, drifting golden dust and a few emerald sparks.
Palette: ink black and deep warm shadows, antique gold light, small emerald accents.
Very dark overall and low contrast in the center so text stays readable on top of it; the details live on the left and right edges.
No characters, no text, no letters, no logo, no watermark.
```

### 2. Image d'accueil (paysage 16:9)

```
Epic key art for a fantasy trading card game, 16:9 landscape, dark fantasy anime painted style, cinematic lighting.
In the center, a huge ancient grimoire with a black leather cover and a golden four-leaf clover on it, floating open above a cliff at dusk, magical light and trading cards bursting out of its pages like a storm of glowing cards spinning in the air.
Below, a vast magical kingdom: a white and gold castle with emerald banners on the left, a black gothic fortress with crimson lights on the right, crystal spires glowing blue in the far distance, a pink and white forest city by a lake.
Dramatic sky, golden rays, embers and emerald sparks.
Keep the left third of the image darker and calmer so a title can be written over it.
No text, no letters, no logo, no watermark, no recognizable existing character.
```

### 3. Les 4 royaumes (une planche 2 × 2, format 4:3)

```
Create ONE image that is a 2 x 2 grid of 4 separate illustrations (a sprite sheet), overall aspect ratio 4:3.
Each panel 4:3 landscape, exactly equal, separated by thin straight gutters of flat pure black, nothing crossing between panels. Read order: left to right, top to bottom.
STYLE FOR EVERY PANEL: dark fantasy anime painted landscape, epic and atmospheric, cinematic lighting, no characters in close-up, no text.
1. Kingdom of Clover: a bright white and gold royal castle on a hill, emerald banners with a four-leaf clover shape, green magic floating in the sky, golden sunset.
2. Kingdom of Spade: a black gothic fortress on jagged rocks under a blood-red moon, crimson banners with a spade shape, dark storm clouds, red runes glowing.
3. Kingdom of Diamond: crystal palaces and spires made of blue and violet gemstone, a giant floating diamond-shaped crystal above, cold blue light, snowy mountains.
4. Kingdom of Heart: a serene city of white stone and pink blossoms built around a calm lake and waterfalls, heart-shaped pink magic lights, misty morning.
STRICTLY NO: text, letters, numbers, logos, watermark, panel numbers.
```

### 4. Le booster classique (portrait 2:3, fond transparent ou blanc uni)

```
Product packaging art for a sealed trading card booster pack, portrait 2:3, front view, the pack filling the whole frame, isolated on a plain white background.
Dark fantasy style, painted, highly detailed, premium collector look.
A black and deep emerald foil wrapper with ornate antique gold filigree borders and crimped top and bottom edges.
In the center, an ancient black grimoire with a golden four-leaf clover on its cover, bursting open with golden light and glowing cards flying out.
Around it, four floating glowing sigils: a spade in crimson, a clover in emerald, a diamond in sapphire blue and a heart in rose pink.
Golden dust and emerald sparks. Leave the central area slightly darker.
No text, no letters, no logo, no watermark, no hands, no table.
```

### 5. Le dos des cartes (portrait 63:88)

```
The back side of a fantasy trading card, portrait ratio 63:88, perfectly symmetrical, flat front view, filling the whole frame.
Deep black background with a subtle dark emerald texture, an ornate antique gold border with corner ornaments.
In the center, a large circular golden magic seal shaped like an open grimoire with a four-leaf clover in its middle, and four small emblems around the circle: a spade, a clover, a diamond and a heart.
Faint golden arcane lines and stars. Elegant, premium, mysterious.
No text, no letters, no logo, no watermark, no shadow, no background around the card.
```

### 6. Les 9 cadres de rareté (une planche 3 × 3, format 3:4)

Joins le cadre actuel `public/assets/img/cadres/commune.webp` pour garder la mise en page.

```
Create ONE image that is a 3 x 3 grid of 9 separate EMPTY trading card frame templates (a sprite sheet), overall aspect ratio 3:4.
Exactly equal vertical panels, separated by thin straight gutters of flat pure black, nothing crossing between panels. Read order: left to right, top to bottom.
EVERY FRAME uses EXACTLY the same layout as the attached card frame: same proportions and same position and size of every zone (name banner at the top, large black illustration window, thin plaque, dark text box, three small plaques at the bottom). The illustration window is flat pure black and empty. Panels stay plain and dark so text stays readable. Flat front view, perfectly symmetrical. Grimoire magic theme: subtle leather, page edges and gold-embossed four-leaf clover motifs on the border.
THE 9 FRAMES (richer from 1 to 9):
1. Common: worn dark leather and grey iron, very sober.
2. Uncommon: dark green leather and bronze, small engraved leaves.
3. Rare: deep sapphire leather and silver, engraved filigree, blue gems in the corners.
4. Super rare: white silver and turquoise crystal, glowing teal lines.
5. Epic: dark amethyst and obsidian with silver, arcane circles, glowing violet.
6. Legendary: polished gold baroque filigree, golden wings at the top corners, radiant sun crest.
7. Mythic: blackened gold and crimson, horns and scales, cracks of molten light, embers.
8. Divine: white marble and pale gold, feathered wings on both sides, a halo above, pearls.
9. Forbidden: corrupted black metal, chains and broken seals, cracks leaking magenta and cyan void energy, a slit eye at the top.
STRICTLY NO: text, letters, numbers, logos, watermark, character, anything inside the black windows, background around the cards.
```

### 7. Le plateau de duel (paysage 4:3)

Joins le plateau actuel `public/assets/img/plateau.webp` : le site a calé ses cases dessus.

```
Same game board as the attached image: keep EXACTLY the same layout, the same number, size and position of every card slot and zone, same perspective (flat top-down view), aspect ratio 4:3.
Only change the materials and decoration: an ancient magic duel table made of dark polished wood and black leather like the cover of a giant grimoire, antique gold engraved borders, a large faint golden four-leaf clover magic circle in the very center, the player's half with subtle emerald glow and the opponent's half with subtle crimson glow.
Card slots are slightly recessed dark panels with thin gold edges, empty.
No text, no letters, no numbers, no cards, no characters, no watermark.
```

### 8. Les icônes du site (une planche 4 × 4, format carré 1:1)

```
Create ONE image that is a 4 x 4 grid of 16 separate game UI icons (a sprite sheet), overall aspect ratio 1:1.
Exactly equal square panels separated by thin straight gutters of flat pure black. Each icon centered in its panel on a flat pure black background, with generous empty margin around it. Read order: left to right, top to bottom.
STYLE: premium fantasy game icons, painted, antique gold metal with emerald and crimson gem accents, soft glow, crisp silhouette readable at small size, same lighting and style for all 16.
1. An ancient black grimoire with a golden four-leaf clover on the cover (the logo emblem).
2. A thick gold coin with a clover engraved (currency).
3. A small pile of glowing violet arcane dust in a glass vial (crafting dust).
4. A blue faceted mana crystal.
5. A sealed card booster pack.
6. An open card binder with cards (collection).
7. An open book with a magnifying glass (codex).
8. Two crossed swords with a magic spark (duel).
9. A golden trophy cup (ranking).
10. A calendar page with a star (daily rewards).
11. An anvil with a glowing hammer (workshop).
12. Two cards swapping with circular arrows (trading).
13. A noble shield crest with a blank center (profile).
14. A ribbon medal badge (achievement).
15. A glowing violet magic seal with a crystal ball (destiny seal).
16. A golden gear with a small clover in the middle (settings).
STRICTLY NO: text, letters, numbers, watermark, panel numbers.
```

Les illustrations des personnages restent celles d'aujourd'hui : ce sont tes personnages du serveur, déjà générés. On pourra les refaire plus tard par planches si tu veux.

## Suno — les musiques

Pour chaque morceau, colle le **style** dans « Style of Music » et coche **Instrumental**. Garde la version qui boucle le mieux.

| Morceau | Où il joue | Style à coller |
|---|---|---|
| 1. Thème principal | Accueil, menus, collection | `epic orchestral fantasy anime main theme, heroic brass, soaring strings, choir, taiko drums, hopeful and adventurous, magic kingdom, instrumental, loopable` |
| 2. Ouverture de booster | Page d'ouverture | `mysterious magical anticipation, celesta, harp arpeggios, soft strings, shimmering bells, building tension, fantasy anime, instrumental, loopable, 90 bpm` |
| 3. Duel | Pendant les parties | `intense anime battle music, fast orchestral, electric guitar riffs, driving drums, staccato strings, epic choir hits, magic duel, instrumental, loopable, 150 bpm` |
| 4. Boss Xelor | Duel contre Xelor, phase 2 | `glitchy dark electronic orchestral boss theme, distorted synths, industrial drums, corrupted choir, chaotic and menacing, hacker villain, instrumental, loopable` |
| 5. Victoire | Fin de partie gagnée | `short triumphant orchestral fanfare, heroic brass, cymbal crash, choir, anime victory jingle, instrumental, 15 seconds` |
| 6. Défaite | Fin de partie perdue | `short melancholic orchestral sting, solo cello and piano, somber, anime defeat jingle, instrumental, 12 seconds` |
| 7. Noël | Booster de Noël, décembre | `magical winter fantasy theme, sleigh bells, celesta, warm strings, soft choir, cozy and festive but mysterious, anime, instrumental, loopable` |

Envoie-moi les fichiers mp3 (dépose-les dans un dossier et donne-moi le chemin) : je les branche sur les bonnes pages, avec un fondu entre deux morceaux.
