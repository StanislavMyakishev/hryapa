# Liquid attacks · v3.6

**Watch the first burst, then step sideways.** The pigs aim during the wind-up. The direction locks on release. Once the stream leaves the pig, it follows its own arc. Stas’s eye beams still sweep instantly.

| Attack | What to look for | Counterplay |
| --- | --- | --- |
| Spray and triple spray | Three uneven heaves of yellow-green liquid with gaps between them | Dodge across the stream. A low glob can pass underneath a jump. |
| Rear blast | A narrow brown jet at full pressure for 0.4 seconds, then a short sputtering tail | Sidestep early. The last drops land near the pig, but the first burst can still hit you farther out. |
| Last Classic pig | Both outlets fire as the pig spins. The streams trail the turn and skim the ground. | Jump over the four passes or retreat beyond 14 m. |

## How it works

[The simulation](../src/spray.ts) emits mouth spray at up to 30 packets per second and rear spray at up to 60. Each packet stores its launch velocity, position, radius and source. Gravity bends its path. Every 60 Hz step checks the distance traveled against the player, barn and ground. The first contact wins. The maximum arc is below the barn eaves, so the closed walls block these attacks. Acid rain has its own higher trajectory and roof checks.

The rear jet starts at 44.3 horizontal units per second. Its pressure tapers smoothly from 0.4 to 0.97 seconds. The nozzle maintains its pitch as speed falls to 2.3 units per second. Emission becomes intermittent and the sound drops with pressure. Released particles keep their momentum.

[Combat](../src/sim.ts) applies 10 damage for ordinary vomit or 15 for an ordinary rear hit, subject to the shared invulnerability timer. Killing the source stops new emission. Fluid already in the air continues until impact or the end of the fight. When picking an escape lane, the attack scheduler projects where existing liquid will be when the player reaches it.

The [last pig](../src/finale.ts) emits one packet from each outlet every tick. Each packet keeps its own release direction. After a short downward pour, it skims the ground and can deal 6 damage. The finishing target clears both streams immediately.

[Rendering](../src/liquid.ts) stretches short sections between nearby packets. They separate when the gaps widen. An instanced mesh draws the flow and cosmetic foam, droplets, runoff and spreading splashes. A lower resolution reduces decorative droplets without changing damage. Stains remain harmless. Only Dilyara’s acid pools cause lingering damage.

## Visual checks

![Three streams seen from the side](../previews/spray-side.png)

| Full pressure | Falling pressure | Final runoff |
| --- | --- | --- |
| ![Jet](../previews/rear-pressure.png) | ![Tail](../previews/rear-tail.png) | ![Droplets](../previews/rear-runoff.png) |

See [testing](testing.md) for reproduction. Check the first and last frames of each heave for unexplained hits, straight connecting lines and splashes behind cover. Check phone frame pacing and audio balance on real hardware as well.
