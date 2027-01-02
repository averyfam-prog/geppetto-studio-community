const profiles=[
 [
  "alpine-pass",
  "alpine-dawn",
  9016710,
  14667702,
  "conifer cliff boulder barrier",
  "tower"
 ],
 [
  "moonlit-forest",
  "forest-clearing",
  2638390,
  8616046,
  "deciduous conifer shrub lantern",
  "well"
 ],
 [
  "flooded-wetlands",
  "forest-clearing",
  3306615,
  9988423,
  "grass rowboat deciduous reef",
  "dock"
 ],
 [
  "medieval-market",
  "tropical-noon",
  11109720,
  14402193,
  "stall cart house lantern",
  "well"
 ],
 [
  "coastal-harbor",
  "twilight-harbor",
  2586261,
  12092752,
  "dock rowboat buoy palm",
  "lighthouse"
 ],
 [
  "snowy-village",
  "alpine-dawn",
  15398911,
  10993363,
  "house conifer fence lantern",
  "windmill"
 ],
 [
  "desert-canyon",
  "tropical-noon",
  14195809,
  15648902,
  "cliff boulder shrub barrier",
  "fort"
 ],
 [
  "ancient-ruins",
  "forest-clearing",
  7761736,
  12823689,
  "ruin tower grass boulder",
  "gate"
 ],
 [
  "industrial-foundry",
  "rainy-city",
  4210502,
  10052932,
  "furnace crane gear barrier",
  "furnace"
 ],
 [
  "mechanical-workshop",
  "twilight-harbor",
  6049858,
  11048818,
  "gear workbench crane lantern",
  "gear"
 ]
];
export const settingsList=profiles.map(([id,climate,ground,road,props,landmark])=>
 ({id,climate,ground,road,props:props.split(' '),landmark}));
