# المصادر والتراخيص (CREDITS)

كل الموديلات والأصوات والخطوط يجب أن تكون برخصة CC0 أو رخصة مجانية تسمح بالاستخدام. نكتب هنا مصدر كل ملف عند إضافته.

| الملف | الاستخدام | المصدر (رابط) | المؤلف | الرخصة |
|-------|-----------|----------------|--------|--------|
| three (مكتبة) | العرض ثلاثي الأبعاد | https://github.com/mrdoob/three.js | mrdoob وفريقه | MIT |
| cannon-es (مكتبة) | الفيزياء | https://github.com/pmndrs/cannon-es | pmndrs | MIT |
| Vite (أداة بناء) | تشغيل المشروع ونشره | https://github.com/vitejs/vite | فريق Vite | MIT |
| خط Cairo | نصوص الواجهة | https://fonts.google.com/specimen/Cairo | Mohamed Gaber وآخرون | SIL OFL 1.1 |
| خط Lalezar | عناوين الواجهة | https://fonts.google.com/specimen/Lalezar | Borna Izadpanah | SIL OFL 1.1 |

ملاحظة: كل الأشكال في الخطوة 1 (الملعب، المرمى، الكرة، الجمهور، الأشجار) مبنية بالكود ولا تستخدم موديلات أو صوتًا خارجيًا بعد.

## ملاحظات
- لا شعارات ولا أسماء أندية أو لاعبين حقيقيين. كل الفرق والأسماء خيالية.
- لا تُرفع أي صورة حقيقية للطفل. الريبو وGitHub Pages عامّان.
- الخطوط المقترحة (مجانية): Cairo، Tajawal، Baloo Bhaijaan 2، Lalezar (رخصة SIL OFL).

## Step 2 (goalkeeper, wall, cones, targets)
- No new external assets. The funny keeper, the wall players, the cones and the target rings are all built in code from simple shapes (Three.js geometry), with the colors from colors.js.
- Physics: cannon-es (MIT), already listed above.

## Graphics round 1
- No new external assets. Grass, sky, clouds, shadows, dust, sparkles, confetti and the sun glow are all made in code (Three.js) and generated textures.

## Players round (realistic players)
| Asset | Used for | Source | Author | License |
|---|---|---|---|---|
| Universal Base Characters (Standard) | player bodies, hair, skin | https://quaternius.itch.io/universal-base-characters | Quaternius | CC0 1.0 |
| Universal Animation Library (Standard) | idle and jog animations | https://quaternius.itch.io/universal-animation-library | Quaternius | CC0 1.0 |

- Models were shrunk (smaller textures, compressed) for phones. Files: public/models/*.glb and skin_light.jpg.
- The kits (shirt, shorts, socks, boots, gloves) are built in code. No logos, no numbers, no real names. The cartoon fallback players are made in code too.

## Step 4 and portrait card
| Asset | Used for | Source | Author | License |
|---|---|---|---|---|
| Cartoon illustration of Captain Jawad (face crop, 192 px) | portrait card on the map and level-end screens (src/portrait.js) | provided by Ali (the project owner) | Ali / illustration he supplied | user-provided, used with his approval |

- It is a cartoon illustration, not a photo of a real person. First name only. The portrait is embedded as a small image inside src/portrait.js.
- Step 4 (levels, map, world looks, special levels) adds no other external assets: everything is code and colours.

## Step 5 (coins, shop, skills, cups)
- No new external assets. Coin icon, trophies, medals, shop icons and ball trails are made in code. The icons use standard emoji characters from the phone's own font.

## Step 6 (Arabic UI)
- Fonts: Cairo (Mohamed Gaber) and Lalezar (Borna Izadpanah), SIL Open Font License 1.1, from the @fontsource npm packages, embedded in src/fonts.css. Nothing else new; the start screen, coach and settings are code.

## Step 7 (sounds, effects, celebrations)
- No new external assets. All sounds are synthesized in code with the Web Audio API; the cup, stars, paper pieces and fireworks are code shapes. Nothing to licence.

## Step 8 (performance, PWA)
- No new external assets. The app icons are made from Ali's own cartoon illustration of Captain Jawad (already listed above). The developer credit line "المطور: أبو جواد" (Abu Jawad, kunya only, no surname) was requested by Ali and is shown on the start screen and in the settings screen.

## Round 15 (graphics upgrade)
- No new external assets. The crowd characters, stand roofs, bunting, big screen, LED boards, floodlights, clouds, birds, stars, fireworks, rain, puddles, ribbons, rings, glows and UI sheen are all made in code (Three.js geometry and generated canvas textures). Nothing to licence.

## Round 16 (attack mode)
- No new external assets. Teammates and defenders reuse the already-credited Quaternius player models and animations (cloned in code); names are Ali's friends list, first name + surname initial only, teammates only. The V lines, best-mate circle, golden star and coach messages are code.

## Round 55 (filming and reactions)
- No new external assets. The replay, camera moves, crowd wave and gasp, player reactions, knee-slide celebration, star pop and coin flight are all code on top of the already-credited Quaternius player models and the generated Round 15 crowd. The "آآآه", groan and star tick sounds are synthesized with the Web Audio API like all other sounds. Nothing to licence.

## Round 18 (the free attack, batch A)
- No new external assets. The shoot-from-anywhere aiming, the chase camera, the midfield starts and the keeper reading the real shooting point are all code on top of the already-credited Three.js scene and Quaternius player models. Nothing to licence.

## Round 18 fix round
- No new external assets. All fixes are code on the already-credited Three.js scene and Quaternius player models. Nothing to licence.

## Round 19 fix round
- No new external assets. All fixes are code on the already-credited Three.js scene and Quaternius player models. Nothing to licence.

## Round 18 (batches B+C)
- No new external assets. The drag-decides play, space passes, patrols, waves, defender pressure and the keeper's line work are all code on the already-credited Three.js scene and Quaternius player models. Nothing to licence.

## Verification fix round
- No new external assets. Both fixes are code on the already-credited Three.js scene. Nothing to licence.

## Round 20 (pass arrow)
- No new external assets. The arrow is code plus a tiny generated canvas gradient on the already-credited Three.js scene. Nothing to licence.

## Round 21 (shot arrow)
- No new external assets. The curved arrow strip and the star glow ring are code plus the same tiny generated canvas gradient on the already-credited Three.js scene. Nothing to licence.

## Round 22 (aiming fix)
- No new external assets. Code only: the attack shot takes the arrow head's goal-line target. Nothing to licence.
