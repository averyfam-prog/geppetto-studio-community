// Underwater study: warm shafts, shoal crossing a stone arch opening,
// subdued bubbles, rippled sand beyond frame. Assets + three.js lights only.
Studio.start(({ scene, camera, seed }) => {
  const T = Studio.THREE;

  // Cool water fill + warm sun from above.
  scene.add(new T.HemisphereLight(0xbfe4f2, 0x22333d, 1.5));
  const sun = new T.DirectionalLight(0xffe2b8, 2.4);
  sun.position.set(2.5, 9, 3);
  scene.add(sun);
  scene.fog = new T.FogExp2(0x0b2836, 0.055);
  scene.background = new T.Color(0x0b2836); // water column instead of black void

  // Sand: widened within range so ripples run past every frame edge.
  const sand = Assets.make("sand-bed", seed, { width: 18 });
  sand.position.set(0, -0.3, -1);
  scene.add(sand);

  // Arch: base grounded in the sand, mid-frame landmark.
  const arch = Assets.make("tidal-arch", seed, {});
  arch.position.set(0.4, 0, -3);
  scene.add(arch);

  // Shoal: loops about the origin; lifted to cross the arch opening.
  const shoal = Assets.make("shoal", seed, { count: 24, plankton: 4 });
  shoal.position.set(-0.6, 1.7, -1.2);
  scene.add(shoal);

  // Bubbles: subdued column trailing beside the arch.
  const bubbles = Assets.make("bubbles", seed, { count: 40 });
  bubbles.position.set(2.3, 0.1, -1.6);
  scene.add(bubbles);

  // Shafts: warm tint, angled from above into the arch area.
  const shafts = Assets.make("light-shafts", seed, { shafts: 7, tint: "#ffdfa8" });
  shafts.position.set(0.8, 3.6, -2.6);
  shafts.scale.set(1.5, 1.35, 1); // spread across the upper frame
  scene.add(shafts);

  camera.position.set(0, 1.8, 6.5);
  camera.lookAt(0.2, 1.6, -3);

  return (dt, keys, tick) => {
    shoal.userData.update?.(tick);
    bubbles.userData.update?.(tick);
    shafts.userData.update?.(tick);
  };
});