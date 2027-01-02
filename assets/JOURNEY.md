# Journey authoring

Choose Journey for a sequence of objectives described in JSON. Choose [Campaigns](../portable/CAMPAIGNS.md) when each area needs custom JavaScript.

Use Studio init DIR journey for an ordered campaign with generated environments, keyboard controls and touch controls. Author only journey.json. No JavaScript or imports required. The renderer and test runner use the same fixed tick rules.

## Journey schema

Return one JSON object with title (string), cloak ("#rrggbb"), start (first zone id), zones (array). Each zone has id (lowercase slug), title, seed (unsigned integer), mode ("walk", "glide" or "sail"), biome ("grove", "alpine", "coast", "dusk" or "harbor" (wooden pier and sea)), goals (ordered array), hazards (optional array of {x,d}), next (following zone id, null at victory). Optional top-level hero selects an animated character. Use unique IDs. All zones must form one chain.

Every goal has kind, label (brief player instruction), x (lateral -8 to 8), d (forward distance 1 to 2000). Include h (height 2 to 14) only for glide, on every gliding goal. Optional color "#rrggbb", gives (item slug), needs (required earlier item slug). Kinds are "touch" for a waypoint, "use" for Space interaction, "beacon" for a lightable signal tower, "strike" for a patrolling enemy with optional hits (1 to 8), "ring" or "gate" for crossing a target. Only walk supports use, beacon and strike. Each already includes the approach. Do not duplicate it with a touch goal. Walk goals must be at least 2.5 apart. Label the actions clearly. A sequence puzzle is an ordered series of different colored targets. Give rewards when the corresponding objective completes.

## Interactive objectives

Journey supports blossom orchards and luminous cavern scenery using biome "blossom" or "cavern". Choose a hero with the optional top-level hero field set to explorer, robot, fox or cat. The original marker character remains the default. The following objectives require walk mode.

Each switch in a lanterns puzzle flips its lamp and immediate neighbors. Use kind "lanterns" with lights as a four-digit binary string, left to right, such as "0101". One means lit. Stand on the circle and tap number keys 1 through 4 to light all lamps. A held key flips once. Test a wrong press, release and undo before solving. Inspect state.lights as a bit mask from 0 to 15.

Use kind "duel" with hits from 1 to 8. Approach within 2.6 units, hold Shift during windup and release it to strike with Space while stunned. A missed guard fails. Check state.phase, state.hits and state.failed. Use kind "house" with building "mill", "inn" or "observatory" for an interactive doorway. Approach and press Space. Use needs and gives for keyed entry or rewards. These are exterior interactions without interiors or wall collisions.

## Timed objectives and deliveries

Set seconds (integer 1 to 300) on a goal to limit time from the first movement or Space press on that leg. Moving courses keep counting while moving. R restores the previous checkpoint and the full time allowance. Allow at least twice the direct travel time plus a few seconds for steering. To hand in a carried item set needs to its slug and consume to true on the same goal. Successful completion removes the item before awarding any different gives item. A failed delivery preserves the item. The inventory is a set, so use distinct names for separate parcels.

## Reachability and checkpoints

Start x=0 d=0 h=6. Walk at 4.8 units/second with arrows. Glide advances at 7.8 and sail at 6.6 units/second after Up. Left and Right steer, Up and Down adjust flight height. On moving courses use increasing d with gaps at least 20, including from spawn. Allow time for the player to steer. Keep hazards spaced out, at least 3 from goals and away from spawn. Hazards are solid columns at any altitude. R retries the saved checkpoint. Enter advances a completed chapter or replays after victory.

Run journey check DIR before journey test DIR. The latter executes trusted project code in a browser. It writes inputs, screenshots and a player archive in a fresh build directory. Verify restored objectives, item prerequisites, failure and replay. A steering search failure is a diagnostic, not proof a route is impossible. Keep prior browser saves separate when changing objective order.

## Focused repairs

Use journey zone DIR ID to read one zone and the current revision. Use journey replace DIR REVISION FILE with a corrected zone JSON object, then repeat the checks. Use journey restore DIR REVISION to recover the most recent passing journey.json in this project. Version history covers the journey document only. Review custom entry.js changes separately.

Touch devices use a full-height perspective view with a movement stick. Push up to start a moving course. Horizontal movement steers and vertical movement changes altitude when gliding. Tap Use, Strike or the numbered lamps when shown. Hold Guard during an attack, then release and tap Strike. Retry restores the last checkpoint. Continue advances or replays a completed journey. Desktop arrow inputs and existing traces remain supported.
