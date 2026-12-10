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
