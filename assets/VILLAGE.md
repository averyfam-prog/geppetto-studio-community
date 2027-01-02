# Village and countryside

Start with Wrenlow for an explorable village or Quest for a focused character interaction. Test the path from the street through a doorway and back. See [character controls](CHARACTERS.md).

Build an offline component study with `node assets/cli.js world assets/examples/village.js evidence/study`. Open index.html. Switch between street, cottage, hearth, hills and rooftop views. Try `?seed=126&season=autumn`. The five views also run under `python -B assets/village_probe.py evidence/study` using the Studio runtime. A first study on the RTX 3080 Laptop GPU took about 1.1 seconds to first picture at 1920x1080. Measure the actual game separately.

## Small village projects

Start with `init DIR quest` for a short third-person entry. Edit one
interaction, run `validate DIR`, then try the interaction before adding
the next one. Keep the preceding build for comparison. Reopen only
the relevant lines with `focus DIR --lines=1-12`. If output cuts off,
resume from the last complete edit. Never paste an incomplete function
over a working section.

Studio.quest(setup,options) creates the village, adventure hero, collision
camera, dialogue, prompts, controls and sword. Options include style,
village, character and sword (default true). Space interacts, F strikes,
G guards, R resets. The stick and on-screen buttons use the same inputs.

The setup callback receives town, hero, position, scene, camera, seed,
goal(text), say(text), site(label,point,interact,radius=2.25) and
inReach(point,range=2.6,cosine=.35). Sites track live x,z points. Pass
a resident's group.position for moving speakers. The closest site in
the current room wins. inReach checks facing, distance and village
obstacles. Return optional reset(), state() and step(dt,input) methods.
Use input.contact once per sword strike and input.guard to decide game
effects. The input also includes keys, tick and house. Dialogue pauses
story updates. Return plain data from state for gameState.story.
Keep the supplied driver. Write only story decisions, dialogue and props.

## A complete settlement

For a hamlet or small town, use the village generator. Choose a meeting place, orient doorways toward the paths and reserve a clear arrival route.

Studio.village({seed,rows:3,lane:12,spacing:14,residents:10,kinds,architecture,season:'summer',relief:1,trees:440}) is available in a world or drive pack. Use it instead of mounting a second world. Add v.group, set scene.fog=v.fog, use Studio.start with {shadows:true}. The village includes lights, sky, terrain, paths, seven open furnished buildings by default and moving people. Use the origin with Y up and yaw zero facing -Z. Keep the group untransformed. The sky needs camera.far >= 900.

~~~js
Studio.start(({scene,camera,seed})=>{
  const v=Studio.village({seed,rows:3,architecture:{inn:{roof:0x993820}}});
  scene.add(v.group);
  scene.fog=v.fog;
  const p=v.start;
  camera.position.set(p.x,p.y+1.65,p.z);
  camera.lookAt(p.x,1.8,p.z-10);
  return dt=>v.step(dt,p);
},{shadows:true});
~~~

For third-person village exploration use Studio.player({...v.playerOptions(),character:{meshMode:'adventure'}}).
This supplies ground, wall and furniture solids, trees and the outer radius
for player.step and player.follow. Set player.group.position from v.start at
spawn and after reset. Call player.reset() first, then player.group.position.copy(v.start). Let the controller handle movement. Never clamp the
player to the street or apply v.move a second time. Query v.locate(x,z) to
check which house the character entered.

v.move(p,dx,dz,r=.3) returns a NEW {x,y,z} feet position after sweeping walls, furniture, tree trunks and the outer boundary with sliding. Keep your heading separately. Start at {...v.start}. Use metres per tick, forward (sin(yaw),-cos(yaw)), right (cos(yaw),sin(yaw)), radius .1 to .55 m. v.height(x,z) is bare terrain. Place first-person eyes 1.6 m above feet. Walk directly through open doors. Only ground floors are accessible. Upper storeys are architectural details.

v.step(dt,p) once per tick animates residents, hides anyone too close to the viewpoint, eases the interior light and returns the current house or null. v.locate(x,z) queries the same bounds. v.houses contains {id,kind,group,inside:{x,z,w,d},door:{x,z},approach:{x,z},yaw}. The yaw faces inward from approach, two metres outside. v.people contains {name,trade,state:{x,z,yaw,speed,...},group,...}. Villagers are nonblocking. v.radius is the walkable radius. v.reset() resets people and the lamp. v.dispose() retires the settlement. Keep gameplay, discoveries, interaction and camera in the game entry.

Rows 1..5 place two houses per row and an end hall. Lane width 10..18 m, spacing 13..18 m, residents 0..30. Supply a nonempty kinds array to cycle particular styles. architecture maps a kind to overrides for plaster, trim, roof, door, pitch, storeys or furnished. For a custom flat world set landscape:false and supply ground, sky and lighting. Seeds are unsigned 32-bit integers. Invalid dimensions throw. For example, rows:0 is invalid.

## Independent generators

Studio.building({kind:'cottage',seed,width:8,depth:7,storeys,pitch:.78,door:1.95,roof,trim,plaster,furnished:true}) returns {group,blocks,entrance,width,depth,kind,door,dispose}. Choose cottage, inn, smithy, bookshop or hall. Width 7..16 m, depth 6..14 m, storeys 1 or 2, pitch .45..1.35 rise per metre and door width 1.6..2.5 m. The entrance is centered on the +Z facade. The open door is against the right jamb. For custom placement transform the local {x,z,w,d} collision rectangles with the group. Shelving, bed, barrels and anvil vary by trade.

Studio.villager({seed,trade,coat,skin,scale:1,speed:1.22,x:0,z:0,yaw:0,route}) returns {group,trade,state,step,reset,dispose}. Choose miller, gardener, merchant, baker, weaver or forester. Scale .65..1.4, speed .01..500 m/s. Add the group to the scene and call step(dt,height) with a height(x,z) function. The NPC walks a closed route of {x,z} points with articulated arms and legs. Omit route to stand still. Keep points and straight segments clear of walls. This is local steering without pathfinding or crowd collision.

Studio.countryside({seed,clearing:38,relief:1,trees:440,season:'summer'}) returns {group,height,trunks,radius,fog,dispose}. The flat central clearing has a radius of 20..90 m. Relief .25..1.65 scales foothills and ridges. Trees 0..1400 sets placement attempts. Season is summer or autumn. The walkable meadow extends 78 m past the clearing. Distant snowy peaks are scenery. The group owns its directional and hemisphere lights. Assign fog separately. Limit shadows to the village area for performance.

## Visual styles

Choose one optional look with `Studio.start(build,{style:'cinematic'})`. Use
`cinematic` for sunlight and contact shading, `dark-fantasy` for moonlight
and drifting mist, `cel` for ink and color bands, `sci-fi` for neon and
a ringed planet or `retro` for a striped sunset and arcade dithering.
Leave style and quality automatic for detailed rendering. A village gets
Storybook by default. Other scenes get cinematic lighting and effects.
Pass style:'classic' to Studio.start only to request direct rendering.

The look applies to the entire scene. Add village, world, water or driving
groups during setup so their lights and sky can be styled. Custom scenes
receive the screen effects and lighting adjustments. A custom sky stays
intact. Street decorations use landscaped villages, and track lights use
driving venues. Keep the same movement, update and camera code. The
separate village option `style:'classic'` still selects the older village
construction. Leave it out when choosing a look at startup.

Mobile skips glow, screen-space ambient occlusion and wet street reflections.
Automatic quality reduces resolution under sustained load, then trims grass
range and drifting sparks. Ultra uses extra smoothing except in retro.

## Storybook rendering

A landscaped village now includes golden sunlight, cooler shadow fill, a
layered sky, luminous windows, tone mapping, contact shading and bloom.
Add the village group during setup and assign scene.fog=v.fog. Pass
style:'classic' to retain the earlier daylight and direct rendering.

Timber, plaster, metal, roof tiles, masonry and terrain use generated
mipmapped detail. Cloth, grain and masonry use separate roughness and
color patterns with stable offsets per part. The palette stays procedural. Material instances are
cached per village and released by village.dispose().

Storybook adds shutter slats, ivy, moss, flower clusters and grass along
road edges. Distant grass clusters retire at 33 metres with hysteresis.
Decorative instances have no collision and use a separate seed stream.

The usual village.step(dt,focus) animates firelight, embers, chimney smoke, grass, clouds,
swifts, sunlight and pollen. Optional weather:'rain' or weather:'snow'
replaces pollen. Rain darkens exposed paths and roofs. Desktop high and
ultra also reflect the village on wet paving. Snow dusts roofs and gentle slopes.
Storybook uses a diffuse bounce approximation, soft foot shadows, animated
hearths and layered tree crowns. Desktop atmosphere integrates haze up to
the visible surface. Reset rewinds the environment with the residents.

## Automatic quality

Studio.start defaults to automatic resolution. Sustained expensive frames
lower pixel count, then decorative range and finally costly screen effects.
Recovery requires several good measurement windows. A touch screen starts
at a smaller resolution with the full effects available. A fallback adapter
starts in the mobile tier.
Explicit quality:'mobile', 'high' or 'ultra' locks the budget for comparison.
Mobile uses direct rendering with tone mapping, smaller shadows and closer
grass cutoffs. High uses half-resolution ambient occlusion and bloom. Ultra
uses full-resolution occlusion with more samples. Inspect, benchmark and
recorded replay do not change resolution during a run. window.report records
the selected tier and current internal resolution. The phone player preset fits
perspective views to the viewport. Simulation timing and speed stay fixed.

Quest supports say(firstPage,secondPage), note(text) for a deduplicated journal (J), and goal(text). Reset clears the journal before story.reset. Studio.sequence(['red','blue']) restarts on mistakes. Studio.lamps('00000',{wrap:true}) toggles neighbors including the last and first. Call press(value) or press(zeroBasedIndex), inspect done and call reset(). Lamps expose lights in input order and reject unsolvable patterns.

Inside setup, create const fight=api.duel(point,{hits:3}). Call fight.step(dt,input) in story.step with the supplied guard and contact, and fight.reset() in story.reset. The actor must be in reach and facing the foe. Guard through windup and strike once during recover. Read fight.state.phase (ready, windup, recover, won or lost), open, remaining, blocks, hp and health. For custom worlds use Studio.encounter(options) and supply near and facing yourself.

## Short stories

Use compose NEW_DIR FILE.json to create a new game from a single JSON object. The top level has template (story, race or skirmish) and title. Run init DIR story for a runnable JavaScript example. Edit the generated entry.js after creation. JSON uses the same options as the JavaScript call plus template.

Studio.story({title:'Frost',steps:[{kind:'talk',name:'Ask Lin',text:['Hello','Take this'],gives:'Gem'},{kind:'duel',name:'Guardian',needs:'Gem',hits:2}],ending:'Home again.'}) supplies the cast, sites, journal, inventory and finale. Choose 1 to 8 steps. For exploration use find, for melee use duel, for a switch puzzle use order with order:[2,1,3], or lights with pattern:'000' and optional wrap:true. Each step needs a name. Optional text is one line or multiple pages. Walk up to the desired lamp and tap Space. Guard through windup and strike in recovery. For custom layouts use Studio.quest.

Studio.hud({title,labels,hint}) returns update({values,message,warning,end,target,camera,locked}) and dispose(). Values are percentages, target is a world point. Keep labels short.

For story village options, winter selects green foliage with snow by default and spring uses the green summer palette. Autumn has its own palette. Explicit weather overrides seasonal defaults. Rainy and snowy normalize to rain and snow in JSON.

Custom terrain with landscape:false retains the default storybook building materials, contact shadows and animated fireplaces. Set style:'classic' explicitly for simplified architecture. Supply your own ground, sky and lighting. For a port see WATER.md.
