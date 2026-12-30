# Three Piglets · game concept

[Play the encounter](https://triple-trouble-piglets.pages.dev/) · [Back to the README](../README.md)

## The brief

The starting reference was the Princess Blubbergut fight in [Blood and Bacon](https://store.steampowered.com/app/434570/Blood_and_Bacon/). The twist came from the Three Little Pigs. Put all three opponents in one farmyard and make the order of kills matter. The player has to get close enough to hurt one pig while keeping the other two in view.

The supplied concept showed three human faces on pig bodies, a first-person revolver, a muddy farm and three streams of vomit converging on the player. The game carries that composition into the opening spray. Three separate health bars make the choice of target visible. The names, attacks and timing below describe this game's implementation. Exact timing parity with the reference game has not been established.

## Cast and counterplay

| Boss | Early name | Visual direction | Signature attack | Player response |
| --- | --- | --- | --- | --- |
| Nastya | Bruno | Dark hair and a nose ring | A traveling ridge of earth, followed by a second wave when enraged | Jump as the soil reaches you. Cover does not stop it. |
| Stas | Specs | Bald head and round glasses | Laser eyes | Cross the beam path or put the barn between you and Stas. |
| Dilyara | Ginger | Long copper curls | Arcing acid rain and lingering pools | Leave the marked landing zones. High arcs can clear the roof. |

## Fight direction

- **One arena, one player.** A short, repeatable browser encounter comes first. Desktop and mobile both require manual fire. Use a phone in landscape. Repeated taps must leave page zoom unchanged.
- **Weight and movement.** Give the pigs a heavy, reactive turn with visible anticipation. Let them walk around the barn, jump vertically often and occasionally leap onto a marked location. A 0.56-second crouch precedes 2.38 seconds of airtime and a 14.5-unit rise. Dust and camera shake begin at touchdown. Reduced-motion mode suppresses landing shake.
- **Shared threats.** All three can spray, turn for a rear blast, jump, roll and pull. The opening sequence gives Stas the first jump and the trio a synchronized spray. Roll selection favors eligible pigs with fewer previous rolls. Suction reaches 26 units for 1.85 seconds. Run away or break the line of sight.
- **Close-range tradeoff.** Each boss starts with 160 HP. The six-shot revolver reaches 14 m from the center of the target. A Classic hit deals 12 damage. After a spin, mouth spray, suction blast or Corrida collision, the pig gasps and exposes a target in its throat for one second. The first shot to hit the target deals 30 damage. In Winter a hit deals 10 damage. Three hits strip a gold target's armor. Subsequent exposed hits deal double damage. Winter lightning doubles damage for ten seconds. Each survivor enrages after a kill. Classic ends with a mandatory duel when the last pig is one body shot from defeat. Winter keeps the red target for the last pig and Santa.
- **Farm layout.** Keep the 76 × 64 yard open with a closed barn as exterior cover. Avoid abstract obstacle blocks. Direct sprays, lasers, suction and slams respect cover. The dirt wave travels under it.
- **Look and sound.** Use grounded four-legged anatomy, pixelated materials, muted farmland, hard-edged lettering and readable attack cues. Close hits leave draining wounds. Defeated bosses break into 36 tumbling pieces each. The pieces collide with the yard and barn using approximate spherical bounds and remain cosmetic. Freeze the score when the last boss falls. Show the explosion for at least 2.8 seconds and let a paid spin or heal finish. Classic uses three Jungle DnB tracks with extra layers after kills. Winter Edition plays the pig-honk Christmas loop.

![Landing dust and the barn](../previews/landing.png)

<details>
<summary>Graphic gameplay references · explosion and aftermath</summary>

![Pieces leave the impact point](../previews/explosion.png)
![Pieces settle and blood remains on the ground](../previews/aftermath.png)

</details>

## Seasonal releases

The Christmas build adds fitted Santa hats, drifting snow and a rendition of Jingle Bells with the lead notes played on sampled pig honks. The [liquid update](liquid-spray.md) gives vomit a travel time and makes the rear jet lose pressure near the end. The attacks share gravity and cover rules while keeping distinct silhouettes and sounds.

## Comparison checklist

For a reference review, capture the same action from a stationary camera and a moving player. Note the wind-up, release, travel, recovery and available escape route. Record observed timings separately from this game's tuning.

- [ ] Compare the silhouette, gait and turn delay from the front and side.
- [ ] Check the rise, hang time, landing cue and distance falloff of the shake.
- [ ] Compare suction range and whether retreat and cover feel reliable.
- [ ] Check the range limit, the brief throat opening in Classic and the armor break in Winter.
- [ ] Listen for the revolver, pain reaction, scream and music at phone volume.
- [ ] Verify the three-boss additions independently, especially the last survivor in every kill order.

## Later work

The first release focuses on this single fight. The backlog includes fullscreen controls, additional weapons, consumables, smaller enemies, riding and interactive scenery. No original game code, assets or recordings are distributed here.
