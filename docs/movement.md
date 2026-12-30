# Farm movement and weapon handling

Classic and Winter share a fixed 60 Hz simulation. The sprint budget stays off the HUD. The sounds of breathing, the position of the weapon and the pace of the steps tell the player how hard the farmer is working.

## Controls and timing

- Walk with WASD or the left pad. Hold either Shift key to sprint. Touch starts a sprint beyond 15.8% of the viewport height from the initial contact and returns to a walk below 13.3%. The difference prevents toggling near the edge.
- Full forward speed rises from 8.8 to 13.024 game units per second over 0.18 seconds. Sideways and backward sprints get a smaller boost. Reversing costs momentum. Walking keeps its original speed and immediate sidestep.
- A full sprint lasts 2.5 seconds. The first hard breath comes about half a second in. A player pushing straight against a wall spends no stamina. Ice, knockback, cold and the slower barn interior retain their own movement rules.
- In Classic, sprint out of a vortex early. The pull builds for 3.7 seconds. It progressively cancels the outward sprint bonus within the blast radius and holds that pressure through the 0.4 second fuse. The effect tapers off at the edge of the pull. Cover blocks it. Sidesteps, inward movement and ordinary walking keep their usual speed.
- Recover after a 0.7 second delay. An empty reserve takes another 4.2 seconds to refill. After exhaustion, sprinting becomes available at 52% capacity, about 2.9 seconds after slowing down. Keeping Shift held resumes the sprint at that point.
- Aim with the right mouse button or tap **Aim**. Aiming, reloading or firing interrupts sprinting. A short click during the raise is kept for one shot. Pause, a weapon change, a blocked muzzle or the start of a reload clears that click. A walk shot has no added delay.

| Weapon | Full sprint to firing grip | Hip to sights or ready pose |
| --- | ---: | ---: |
| Revolver | 0.10 s | 0.18 s |
| Nutcracker | 0.134 s | 0.22 s |
| Meat launcher | 0.15 s | 0.25 s |
| Minigun | 0.167 s | 0.27 s |
| Crowbar, grenade or turkey | 0.083 s | 0.16 s |

These are animation targets rounded up to simulation ticks. Raising the sights and returning from a run happen together. During a revolver sprint, the left arm swings opposite the left leg. It returns to the grip before the shot. Long guns and the minigun retain their two-handed grip. The original fire rates, cylinder timing, damage and range still apply.

## Where to tune it

1. [Runner](../src/player/runner.ts) computes the requested speed, then checks how much movement survived collision resolution. It drives exertion and calls the breath samples in [audio.ts](../src/audio/audio.ts).
2. [Gait](../src/player/gait.ts) uses actual displacement to advance one stride clock. A planted foot holds a world position. A large turn releases the ankle. A jump releases both feet. Foot contacts cue boots or snow and drive pelvis motion. [The body rig](../src/player/first-person-body.ts) solves knees and elbows against the soles and grips.
3. [Mount](../src/player/camera/mount.ts) and [body motion](../src/player/body-motion.ts) transfer the step through the torso and shoulder. The upper body takes 22% of the step signal while walking. Arm bracing, sight alignment and reduced motion damp it further. [Handling](../src/player/weapon/handling.ts) sets raise time, recoil and the change of grip.
4. [Optics](../src/player/camera/optics.ts) moves the image circle and distortion together. [Lens projection](../src/player/camera/lens.ts) maps the hit back onto that image. Fisheye off restores the original 72° view. Reduced motion keeps the lens centred and suppresses shake. Neither option changes stamina.

## Reference observations

The [indoor run](https://www.youtube.com/watch?v=zpmYTxQXRDM&t=7s) shows the gun dropping below the frame. The [trench sequence](https://www.youtube.com/watch?v=zTpPLwc2LrM&t=28s) shows a quieter walking grip. In the [Rome sequence](https://www.youtube.com/watch?v=0ZRxnJN0eAU&t=10s), the sights rise rapidly as the player comes around the corner. These clips informed the contrast between paces. All timing and amplitude choices above are tuned for this farm.

The torso and shoulder response also draws on [Pontzer et al. on arm swing](https://pubmed.ncbi.nlm.nih.gov/19181900/) and [the relationship between pelvic and shoulder rotation](https://pubmed.ncbi.nlm.nih.gov/8336064/). The animation is procedural and uses the game's own rig.
