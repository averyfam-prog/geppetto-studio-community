# Designing a game for play

Write down what the player tries, what can go wrong and how the player can tell. Build that short loop before expanding the world. See [playtesting](TESTING.md).

## Core loop and motivation
Write one sentence that names the action, the player's reason to repeat it and the visible change that follows. Start close to an achievable goal. In a harbour rescue the sequence might be spot smoke, aim water, watch the roof cool, then use the safe doorway. Give the first action feedback within a frame even when the physical result takes longer.

## Difficulty and discovery
Teach a single rule safely, combine it with another, then change one constraint. Signal why a failed attempt failed. Offer a hint in layers, first pointing to the relevant object, then naming the tool. Use a checkpoint before irreversible destruction. Never require a missing object after retry.

## Level composition and environmental storytelling
Block out a foreground landmark, an unobstructed route and a distant goal with distinct silhouettes. Tell a story with a trail of dropped cargo or scorched doors. Check spawn, approach and a reverse camera view before adding detail. Reuse props and cull distant decoration.

## Camera and motion
Keep the next decision visible above the character. Follow after movement and avoid snapping after respawn. Animate anticipation, contact and recovery. Release a prop on the frame the hands open. Test walls, narrow corners, high speed turns and low frame rates.

## Feedback, audio and readability
Distinguish actions by shape and sound as well as colour. Show a short flash and a lasting chip for a hit. Tie sound to events, cap simultaneous voices and provide mute. Respect reduced motion. A silent run must remain understandable.

## Mobile and performance
Separate movement and fire zones. Leave room for fingers and screen cutouts. Provide large touch targets and release held input on cancellation. Test portrait and landscape. Drop decorative particles, shadow cost and distant detail first. Preserve collision geometry and objectives. Test on slower hardware before claiming device performance.

## Review and variety
Replay from a clean start with no hints. Try a wrong solution, exhaust a resource, retry, win and replay. Compare matched screenshots and input traces. Record what the player learned and cut repeated tasks that add no new decision. Pair a traversal challenge with a quiet exploration beat.

## Compare a visual brief

Start from a written brief or an image the author can use. Record the intended subject, camera height and direction, screen position, silhouette, warm and cool areas, light source, haze, surface scale, motion and prop density. Identify one gameplay target that must remain visible. Use context and capabilities to locate matching materials, scenery, weather and actions. Keep reference files outside the export.

Capture the starting point and candidate at the same seed, tick, camera, viewport and backend. Change a single setting first. Check a near surface, a mid-distance interaction and a wide skyline. Look for scale changes at UV seams, fog hiding landmarks, a bright sky flattening the subject, or motion competing with input. Photograph the same approach during movement. Record the player's verdict alongside any measurements. Do not equate pixel similarity with playability.

The harbor lab exposes the relevant controls. Apply restarts the scene and puts the parameters into the URL. Save the URL with the screenshots. The light finish reduces texture resolution, render resolution and postprocessing together. Use a single slider at a fixed finish to attribute a change. Raising exposure affects the whole scene. Bloom adds a bright-pass halo on supported settings. Lower fog density increases visibility. Excessive scattering weakens the distinction between the horizon and the sky. Age, salt and damage affect material generation only when maps are enabled.
