# Village and countryside

Build an offline component study with `node assets/cli.js world assets/examples/village.js evidence/study`. Open index.html. Switch between street, cottage, hearth, hills and rooftop views. Try `?seed=126&season=autumn`. The five views also run under `python -B assets/village_probe.py evidence/study` using the Studio runtime. A first study on the RTX 3080 Laptop GPU took about 1.1 seconds to first picture at 1920x1080. Measure the actual game separately.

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
lower pixel count. Recovery requires several good measurement windows.
Explicit quality:'mobile', 'high' or 'ultra' locks the budget for comparison.
Mobile uses direct rendering with tone mapping, smaller shadows and closer
grass cutoffs. High uses half-resolution ambient occlusion and bloom. Ultra
uses full-resolution occlusion with more samples. Inspect, benchmark and
recorded replay do not change resolution during a run. window.report records
the selected tier and current internal resolution. The phone player preset fits
perspective views to the viewport. Simulation timing and speed stay fixed.
