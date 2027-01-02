# Campaigns

Start with two zones. Cross the boundary in both directions, then reload and verify what the player kept. For data-driven objectives, see [Journey](../assets/JOURNEY.md).

In a desktop kit use ./studio or .\studio.cmd on Windows in place of node portable/studio.mjs. In a source checkout run these commands from the repository root.

```sh
node portable/studio.mjs init Journey campaign
node portable/studio.mjs validate Journey
node portable/studio.mjs preview Journey
node portable/studio.mjs export Journey Journey.zip
```

Extract the complete ZIP. Open index.html in a WebGPU browser. Enter or tap the banner to cycle through the three loading studies. Check the visit counter and compass on return. Use a stable local library address for durable play. Browser storage belongs to the origin and browser profile. File URL storage can vary by browser and moving the folder can lose access to a save.

## Author one zone

Keep shared helpers in entry.js. The campaign.json manifest lists each globally unique zone id, chapter and unsigned 32-bit seed. Group multiple zones by repeating a chapter name. IDs start with a lowercase letter and use lowercase letters, digits and hyphens up to 48 characters. Keep the generated campaign id stable across builds. Give forks a fresh id to separate saves.

Add a manifest row such as `{"id":"harbor","chapter":"river","seed":45}` and create zone-harbor.js. Register exactly one synchronous builder. Its second argument takes ordinary Studio.start options. Each zone can have its own camera and controls.

```js
Studio.zone(({scene, random, campaign:c}) => {
  const marker = landscape(scene, random, 'river');
  marker.rotation.z = c.player.compass ? 0.5 : 0;
  return (dt, keys) => {
    marker.rotation.y += dt;
    if (keys.has('KeyE') && !c.local.open) {
      c.local.open = true;
      c.story.harborOpen = true;
      c.checkpoint();
    }
    if (c.local.open && keys.has('Enter')) c.travel('forest', 'dock');
  };
});
```

Open index.html?zone=harbor for an isolated start with an empty player. Preview travel carries state between zones but manual reload starts the preview over. Wire a travel call into the regular route when ready. The manifest describes membership. Game code decides exits, requirements, entrances and how to recreate the character. Use c.id, c.chapter and c.entrance for arrival. Keep c.player and c.story for shared progress and c.local for zone changes. Mutate fields on these objects. Use small JSON values with stable object IDs. Avoid meshes, functions, cycles and full world snapshots.

## Lifecycle and limits

Studio loads one zone script per document. Travel saves the departure snapshot, stages the destination in session storage and reloads the document. The destination commits after Studio.start completes its first render. If destination startup fails, reload once to recover the departure checkpoint. Call c.checkpoint() at meaningful events during play. c.restart() stages a fresh campaign. Both travel and restart are available after the first render. The simulation tick and input trace restart in each zone. The engine seed query override still applies.

This first version uses one localStorage slot per campaign and origin. Use one playing tab. Keep saves small and preserve zone IDs and state formats across revisions. Browser storage must be enabled. There is no save migration, cloud sync, streaming or automatic snapshot of physics. Shared helpers and assets load in every zone. The local server and ZIP builder currently read all player files into memory. The browser requests only the active zone script. Use a trusted project and avoid secrets in saves.

Run `node portable/verify_campaign.mjs Journey` with an unmodified study to exercise keyboard and button travel, tab reopening, repeated transitions, missing-script recovery, isolated starts and local file playback. Heap samples cover JavaScript after explicit collection, excluding GPU allocations.
