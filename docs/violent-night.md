# New Year · The Feast of Gluttony

Choose **New Year** to start in the yard. You have a six-shot revolver. Hold fire to keep shooting. Reload with R or the reload button, or let the empty cylinder reload automatically. Aim for gold weak spots within 14 m of the boss center. Hit the final exposed red target to finish the last survivor.

A damaging shot within four metres of the hit restores two health, up to 100. Get close after a landing, fire and withdraw before the next charge. Blood on the ground and old wounds give no healing. Blood absorption replaces coins, gifts and the slot machine in this edition.

Every pig death changes the sky, snow and survivors. After the third death, listen for Santa in the blackout. The three heads share one health bar. Defeat Santa to open the barn and stop the combat clock.

Walk through the open doors to start the nine-second descent. Press Space or tap Skip to go to results. Play Again returns to the frozen yard.

## Implementation boundary

The existing winter edition key routes to [the encounter](../src/new-year/encounter.ts), [the art and mutations](../src/new-year/inferno.ts) and [the stairwell](../src/new-year/stairs.ts). The simulation owns the death count and recovery. The renderer reads the progression even when Santa reuses a dead pig's slot. The two yard profiles are independent. Cabinet cover, coins, smoking, the photo and motorcycle remain in Classic.

Use the New Year branch for review. The live Pages URL serves main. Merging this branch into main will trigger the production workflow.
