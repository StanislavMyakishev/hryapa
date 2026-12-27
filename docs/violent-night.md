# New Year · The Feast of Gluttony

Choose **New Year** to start in the yard. You have a six-shot revolver. Hold fire to keep shooting. Reload with R or the reload button, or let the empty cylinder reload automatically. Aim for gold weak spots within 14 m of the boss center. Hit the final exposed red target to finish the last survivor.

A damaging shot within four metres of the hit restores two health, up to 100. Get close after a landing, fire and withdraw before the next charge. Blood on the ground and old wounds give no healing. Blood absorption replaces coins, gifts and the slot machine in this edition.

Every pig death changes the sky, snow and survivors. After the third death, listen for Santa in the blackout. The three heads share one health bar. Defeat Santa to open the barn and stop the combat clock.

Walk through the open doors to start the nine-second descent. Press Space or tap Skip to go to results. Play Again returns to the frozen yard.

## Reading the yard

Look to the left of the tree and above the barn doors. The opening yard has a carrot-nosed snowman and a peppermint gable. The first kill lights the snowman’s eyes and starts red streaks in the icing. The second grows a bleeding snout, ears and tusks and puts out the windows. The third pulls the cookie facade into the ground, leaving the crowned jaws around the working doors.

The [decoration meshes](../src/new-year/confections.ts) follow the same continuous death count as the surviving pigs. The snowman stands outside the fence. The cookie facade sits on the existing barn and clears before the doors open. Neither changes navigation or damage. Reduced motion disables idle head movement.

## Art direction

The [artist discussion of ULTRAKILL’s shaders](https://polycount.com/discussion/222462/ultrakill-art-and-shaders) describes adjustable affine distortion and vertex wobble. The [revamp notes](https://store.steampowered.com/news/posts/?appids=1229490&enddate=1740420559&feed=steam_community_announcements) describe baked lighting. Here the original yard uses stepped texture samples, warm pools of light on cold snow, a skyline with lit slits and a nine-pose-per-second idle twitch. The camera, sights and gameplay keep their usual timing. The surfaces use procedural shading and the existing dynamic lights.

## Implementation boundary

The existing winter edition key routes to [the encounter](../src/new-year/encounter.ts), [the art and mutations](../src/new-year/inferno.ts) and [the stairwell](../src/new-year/stairs.ts). The simulation owns the death count and recovery. The renderer reads the progression even when Santa reuses a dead pig's slot. The two yard profiles are independent. Cabinet cover, coins, smoking, the photo and motorcycle remain in Classic.

Use the New Year branch for review. The live Pages URL serves main. Merging this branch into main will trigger the production workflow.
