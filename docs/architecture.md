# How Triple Trouble runs

[Main](../src/main.ts) owns the active screen, edition and game instance. It binds the UI once, creates a new game on a fresh play and resumes the same game after pause. The menu, play, pause, loss and results screens are separate from the simulation phases. Pausing mid-ride, for example, leaves the simulation in its ride phase.

## One farm frame

1. [Input](../src/ui/farm-input.ts) tracks held keys, touches, aim and a pending trigger press. Its host supplies the current game and screen so a retry never leaves handlers pointing at an old player. [Pointer lock](../src/ui/pointer-lock.ts) owns capture, release and retries after Escape.
2. Main samples held controls for the frame. It feeds an accumulator with at most 100 ms of elapsed time and advances the [reaction clock](../src/farm/reaction.ts) in 1/60 s steps. A press is consumed only after a step. Holding fire and pressing fire are distinct during a reload.
3. [Game.step](../src/farm/sim.ts) advances the current phase. During a death reaction the simulation can be frozen while rendering continues. The score clock also excludes sections of the duel. Use the owning phase's clock for animation and tests.
4. Events carry hits, splashes, reloads and transitions back to main. [Audio](../src/audio/audio.ts) manages context lifetime and music. [Effect scheduling](../src/audio/effect.ts) shares one time origin and pan across the layers of a sound. The farm, duel and weapon cue files define the layers.
5. The [HUD](../src/farm/hud.ts) and [farm view](../src/farm/view.ts) consume the resulting state. The view stages the scene, sets the camera, poses the pigs, updates effects and renders the world and foreground. The reaction close-up uses its own path.

## Finding a rule

| Change | Entry point | What else to check |
| --- | --- | --- |
| Boss positions, mouth and throat | [Actors](../src/farm/actors.ts) and [yard](../src/farm/yard.ts) | Aim preview and the actual shot share [shooting](../src/farm/combat/shooting.ts). Check range, obstruction and the current pose. |
| Timing and priorities | [Attack planner](../src/farm/combat/attack-plan.ts) | It reserves shared attacks before [individual turns](../src/farm/combat/attacks.ts) run in wait order. Check interruption on a kill and whether an escape path still exists. |
| Hazards and ground effects | [Spray](../src/farm/combat/spray.ts), [finale](../src/farm/combat/finale.ts) and the hazard step in Game | Check the actual impact point against [liquid rendering](../src/farm/combat/liquid.ts). A mark can outlive its damage window. |
| Reusable meshes and persistent effects | [Pool](../src/farm/combat/effect-pool.ts), [attack effects](../src/farm/combat/attack-effects.ts) and [impacts](../src/farm/combat/impact-view.ts) | The pool hides unclaimed meshes each frame. Wounds, stains and debris have their own reset on game replacement. |
| Edition-specific systems | [Winter](../src/farm/winter/night.ts) and [Classic HOG SPIN](../src/farm/hog-spin/slots.ts) | Start both editions in either order. Check old visuals, audio and collision bounds after switching. |
| Character and gun movement | [Player](../src/player/) | Follow [movement](movement.md) from sprint and foot placement to camera and weapon. Keep calculations shared between desktop and touch. |
| Layout | [Style entry](../src/style.css) | Import order controls the cascade. Feature styles live beside their owners. Hog Cup loads its own styles. |

## Other modes and builds

- [Hog Cup](../src/ride/race-main.ts) starts from the Classic results dialog. The race owns its clock, riders and circuit. Closing the dialog aborts that session. Shared rendering helpers live in [render](../src/render/).
- [Level 5](../src/level5/factory.ts) takes the frame while its room is active. Pie Shift uses a [chart](../src/level5/pie-chart.ts) timed against playback and a separate [scene](../src/level5/pie-view.ts). Cream Shift separates [orders and scoring](../src/level5/cream-shift.ts) from [the counter](../src/level5/cream-counter.ts).
- Vite builds the hosted files. [The offline packager](../package-game.mjs) builds a second self-contained HTML file. Keep runtime asset URLs relative to their owning modules and check both paths after moving a file.

## Verification

Start with the corresponding [unit specs](../tests/unit/) and the [browser group](testing.md#continuous-integration) for the feature. Run `npm run test:all` for changes that span systems. The [browser fixtures](../tests/) can arrange a late encounter without adding shortcuts to the shipped game. Keep imports used only for types explicit, especially when passing Game into a subsystem that Game constructs.
