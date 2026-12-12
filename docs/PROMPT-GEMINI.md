# Prompt Gemini — illustrations des cartes

Gemini ne fait **que l'illustration**. Le cadre, le nom, les statistiques, la rareté et la faction sont dessinés par le site. Ça garde toutes les cartes identiques, ça évite les fautes dans le texte généré par l'IA, et une statistique se change sans refaire l'image.

## Comment faire

1. Dans Gemini, joins la capture d'écran du personnage en jeu.
2. Colle le prompt ci-dessous en remplaçant les `[CROCHETS]`.
3. Si le format proposé n'est pas 5:4 (paysage, un peu plus large que haut), redemande « same image, 5:4 aspect ratio ».
4. Dans le site : **Admin → Cartes → clique la carte → Illustration**, choisis l'image, enregistre.

## Le prompt

```
Create a trading card illustration based on the character in the attached screenshot.

KEEP FROM THE SCREENSHOT: the character's outfit, colors, hairstyle, mask or accessories, weapons and silhouette. Make it the same person, redrawn as a polished illustration (not a game screenshot, no blocky 3D game look).

CHARACTER: [NOM], [TITRE]. Magic: [MAGIE].
POSE AND SCENE: [POSE ET SCÈNE]
FACTION ATMOSPHERE: [AMBIANCE DE FACTION]
POWER LEVEL: [NIVEAU DE PUISSANCE]

STYLE: dark fantasy anime illustration, detailed painterly rendering, sharp clean lineart, dramatic cinematic lighting, strong rim light, rich deep shadows, high contrast, epic trading card game key art.

COMPOSITION: 5:4 landscape format. Character from the waist or knees up, face in the upper third, centered, nothing important near the edges (the image will be slightly cropped). Background fills the whole image.

STRICTLY NO: text, letters, numbers, logos, watermark, signature, card frame, border, UI elements, speech bubbles.
```

## Ce qu'on met dans les crochets

**[AMBIANCE DE FACTION]**

| Faction | À coller |
|---|---|
| Spade | `crimson and black palette, gothic ruins and black stone, cold moonlight, dark mist, glowing red demonic runes` |
| Clover | `emerald green and gold palette, royal castle and banners, warm golden light, floating four-leaf clover motifs, glowing grimoire pages` |
| Diamond | `icy blue and silver palette, crystal formations, cold sharp light, military banners` |
| Heart | `rose and white palette, blooming flowers, soft magical light, elegant palace gardens` |

**[NIVEAU DE PUISSANCE]** (selon la rareté choisie pour la carte)

| Rareté | À coller |
|---|---|
| Commune, Peu commune | `calm confident stance, simple background, subtle magic` |
| Rare, Épique | `dynamic action pose, visible magic swirling around the character, detailed background` |
| Légendaire, Mythique | `overwhelming presence, intense aura and magic effects filling the scene, glowing eyes, cinematic god-tier key art, debris and energy in the air` |

## Les premières cartes

| Carte | [TITRE] | [MAGIE] | [POSE ET SCÈNE] |
|---|---|---|---|
| Voxaris Zogratis | Supreme Triad of Spade | demonic pact | `seated on a black throne, one hand raised with dark red demonic energy, a huge demon shadow looming behind him` |
| Mal'Zahareth | demon of the Supreme Triad | demonic | `a colossal terrifying demon emerging from red smoke and cracked ground, horns, burning eyes, claws reaching toward the viewer` |
| Merydvia Zogratis | Disciple of His Majesty | blazing fire (Brasier) | `calm and secretive, embers and red-orange flames circling her open palm, a ritual circle glowing on the ground` |
| Xonnoth | Disciple of His Majesty, the Gravedigger | funeral magic | `standing in a misty graveyard holding a shovel or scythe, open graves and pale ghostly lights around him` |
| Asdrael | the Traitor of Clover | — | `half his figure lit by green Clover light, half by red Spade light, a torn Clover banner at his feet` |
| Charles Kira Clover | King of Clover | — | `standing before his throne in royal regalia, crown, golden light from high windows, banners of Clover behind him` |
| Rowan Vengeance | advisor to the Wizard King | — | `strategist pose over a war table with maps, an open grimoire glowing beside him` |
| Lancelot | knight of Clover | — | `knight charging forward with his blade raised, cape flowing, battlefield behind him` |
| Sûo Agatsume | mage of Clover | — | `defensive guard stance, a protective magic barrier shimmering in front of him` |
| Shigi Akawa | Akawa clan | — | `three-quarter view turned toward the right edge, confident smirk, ready to fight` |
| Shinta Akawa | Akawa clan | — | `three-quarter view turned toward the left edge, calm guarded stance` |

Les deux Akawa sont pensés en miroir : posés côte à côte dans une collection, ils se regardent. Les lignes « — » de magie sont à compléter dès que tu me dis quelle magie ils ont.

---

## Images de décor du site

À envoyer dans **Admin → Décor** (l'image est enregistrée dès qu'elle est choisie).
Sans image, le site garde son décor dessiné.

### 1. Le booster (portrait 2:3)

```
Product packaging art for a sealed trading card booster pack, portrait 2:3, front view, filling the whole frame.
Dark fantasy style, painted, highly detailed. A heavy black-and-crimson foil wrapper with ornate gold filigree borders,
an ancient leather grimoire in the center bursting open with magical light, four floating glowing sigils around it:
a spade, a clover, a diamond and a heart. Smoke, embers and arcane runes in the background.
Leave the central area slightly darker so text can be placed over it.
No text, no letters, no logo, no watermark, no hands, no table, no mockup background: only the pack front itself.
```

### 2. Le dos des cartes (63:88, portrait)

```
The back side of a fantasy trading card, portrait ratio 63:88, perfectly symmetrical, flat front view, filling the whole frame.
Deep midnight-purple background with an ornate gold border and corner ornaments, a large circular arcane seal in the center
made of gold lines, with four small emblems around it (spade, clover, diamond, heart), subtle starry texture and faint runes.
Elegant, premium, mysterious. No text, no letters, no logo, no watermark, no card shadow, no background around the card.
```

### 3. Le fond du site (paysage 16:9)

```
Wide cinematic dark fantasy background, 16:9 landscape. A vast ancient magical library at night, endless shelves of grimoires,
floating glowing pages and drifting embers, soft crimson and gold light, deep shadows, mist.
Very dark overall and low contrast so text stays readable on top of it. No characters, no text, no watermark.
```

### 4. Cartes communes (mobs et bas gradés)

Même modèle que les personnages (en haut de ce fichier), avec ces poses :

| Carte | [POSE ET SCÈNE] |
|---|---|
| Sanglier corrompu | a huge wild boar with blackened, cracked skin oozing purple corruption, glowing red eyes, charging through a rotten forest |
| Champignon | a small mushroom creature with a big spotted cap and tiny legs, releasing a cloud of glowing spores in a damp undergrowth |
| Escargot | a giant snail with a crystal-veined shell slowly crossing a misty swamp, slime glistening |
| Serpent | a long serpent with emerald scales coiled on broken ruins, fangs dripping venom, ready to strike |
| Golem | a massive stone golem covered in moss and glowing runes, standing guard in front of an ancient gate |
| Requin des mers | a monstrous shark leaping out of a dark stormy sea, rows of teeth, lightning in the sky |
| Servant Sombre | a hooded servant in ragged black robes, head bowed, holding a candle in a dark Spade hall |
| Fidèle Sombre (3e classe) | a young cultist in simple black and crimson robes kneeling in prayer before a spade sigil |
| Fidèle Sombre (2e classe) | a confident cultist in finer black and crimson robes, shadow magic swirling around one hand |
| Habitant de Clover | a cheerful villager of Clover in simple clothes carrying a basket in a sunny green market street |
| Chevalier Mage Novice (3e classe) | a young knight-mage in light green-and-silver armor, nervously holding a wand and a training sword |
| Chevalier Mage (2e classe) | a knight-mage in green-and-silver armor casting a small green spell, standing in formation |

Si tu as une capture du mob ou du PNJ en jeu, joins-la à Gemini : il gardera la bonne apparence.

### Booster limité « Noël 2026 » (portrait 2:3)

Même cadrage que le booster normal, pour que les deux paquets aillent bien côte à côte dans la boutique.

```
Product packaging art for a sealed limited-edition winter holiday trading card booster pack, portrait 2:3, front view, filling the whole frame.
Dark fantasy style, painted, highly detailed, same premium look as a luxury collector pack.
A deep midnight-blue and crimson foil wrapper with ornate silver and gold filigree borders, frosted at the edges with ice crystals and a thin layer of snow on the top crimp.
In the center, an ancient leather grimoire bound with a red velvet ribbon tied in a bow, bursting open with warm golden light and swirling snowflakes.
Around it, four floating glowing sigils made of ice and gold: a spade, a clover, a diamond and a heart, with small sprigs of holly and red berries.
Background: a snowy night sky with a glowing full moon, falling snow, faint aurora in emerald and violet, tiny golden sparkles like fairy lights.
Festive but still mysterious and magical, not cartoonish, no Santa, no reindeer.
Leave the central area slightly darker so text can be placed over it.
No text, no letters, no numbers, no logo, no watermark, no hands, no table, no mockup background: only the pack front itself.
```
