# Liquid attacks · v3.6

**Watch the first burst, then step sideways.** The pigs aim during the wind-up. The direction locks on release. Once the stream leaves the pig, it follows its own arc. Stas’s eye beams still sweep instantly.

| Attack | What to look for | Counterplay |
| --- | --- | --- |
| Spray and triple spray | Three uneven heaves of yellow-green liquid with gaps between them | Dodge across the stream. In Classic, watch where the spray lands and jump over the bubbling patches. |
| Rear blast | A narrow brown jet at full pressure for 0.4 seconds, then a short sputtering tail | Sidestep early. The last drops land near the pig, but the first burst can still hit you farther out. |
| Last Classic pig | Both outlets fire as the pig spins. Vomit fills the ground outside the 22 m ring. | Jump over the four passes and stay inside the ring during the apple barrage. |

## How it works

[The simulation](../src/farm/combat/spray.ts) emits mouth spray at up to 30 packets per second and rear spray at up to 60. Each packet stores its launch velocity, position, radius and source. Gravity bends its path. Every 60 Hz step checks the distance traveled against the player, barn and ground. The first contact wins. The maximum arc is below the barn eaves, so the closed walls block these attacks. Acid rain has its own higher trajectory and roof checks.

The rear jet starts at 44.3 horizontal units per second. Its pressure tapers smoothly from 0.4 to 0.97 seconds. The nozzle maintains its pitch as speed falls to 2.3 units per second. Emission becomes intermittent and the sound drops with pressure. Released particles keep their momentum.

[Combat](../src/farm/sim.ts) applies 10 damage for ordinary vomit or 15 for an ordinary rear hit, subject to the shared invulnerability timer. Killing the source stops new emission. Fluid already in the air continues until impact or the end of the fight. When picking an escape lane, the attack scheduler projects where existing liquid will be when the player reaches it.

As the [last pig](../src/farm/combat/finale.ts) starts spinning, a wave advances from the fences to the 22 m circle over both turns (3.8 seconds). The flood reaches both sides of the barn and causes escalating damage outside the ring through the apple barrage. During the spin each outlet emits one packet every tick. Each packet keeps its release direction and skims the ground after a short downward pour. A hit costs 6 HP. The barn still blocks direct jets. The duel clears streams and puddles immediately and stops flood damage. When the flood becomes harmless, its foam fades first. The ground shows through in scattered patches over 1.6 seconds. Each patch stays fixed on the ground as the camera moves.

In Classic, the first heave aims at the player. The next two keep the same direction with 65% and 30% of the horizontal speed, spreading the impacts back toward the pig. Each ground impact leaves a toxic patch with a 1.2 m radius. Nearby drops refresh the same patch for eight seconds. Stepping on a patch costs 4 HP, with at most one hit per second across all patches. Jumping or walking out stops further damage. Direct hits share the normal damage cooldown. Dilyara's acid takes priority where both overlap.

[Rendering](../src/farm/combat/liquid.ts) stretches short sections between nearby packets. They separate when the gaps widen. Instanced meshes draw the flow, foam, runoff and puddles with the same palette. Bubbles subside over the last 0.8 seconds. When the foamy edge vanishes, the remaining brown stain is safe. Lower resolutions reduce decorative droplets and bubbles without changing damage.

In Classic, droppings from ordinary rear blasts and the final spin linger on the ground for eight seconds. They shrink into dry stains over the last 0.9 seconds. Walking on them is safe. Overlapping toxic areas still deal damage. Winter keeps its short splashes.

During the spin, square brown splashes spread along the arc and merge into a continuous trail. The mouth jet leaves no marks on the ground during the spin, so the green edge only appears where the flood has reached.

## Visual checks

![Three streams seen from the side](../previews/spray-side.png)

| Full pressure | Falling pressure | Final runoff |
| --- | --- | --- |
| ![Jet](../previews/rear-pressure.png) | ![Tail](../previews/rear-tail.png) | ![Droplets](../previews/rear-runoff.png) |

See [testing](testing.md) for reproduction. Check the first and last frames of each heave for unexplained hits, straight connecting lines and splashes behind cover. Check phone frame pacing and audio balance on real hardware as well.
