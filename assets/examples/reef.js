// Underwater reference study — asset-discover-05, attempt 1.
// Five subjects: shoal (moving fish), tidal-arch (natural stone arch),
// bubbles (rising air), reed-bed (reeds), sun-pool (caustic sunlight behind the opening).
// Defaults from `card`, seed supplied by Studio. No Math.random/Date.

Studio.start(({ scene, camera, seed }) => {
  const T = Studio.THREE;

  // Water body: deep teal fog and matching background.
  const water = 0x0b3346;
  scene.background = new T.Color(water);
  scene.fog = new T.Fog(water, 7, 26);

  // Light: cool hemisphere fill, warm sun shaft from behind the arch (silhouettes),
  // soft camera-side fill.
  scene.add(new T.HemisphereLight(0x9fd9e8, 0x0c2d3a, 1.6));
  const sun = new T.DirectionalLight(0xffe8bf, 2.2);
  sun.position.set(0, 5, -10);
  scene.add(sun);
  const fill = new T.DirectionalLight(0x7fc4d8, 0.8);
  fill.position.set(2, 3, 8);
  scene.add(fill);

  // Seabed: wide dark disc, no rectangular edges, receives the groups at y=0.
  const bed = new T.Mesh(
    new T.CircleGeometry(40, 48),
    new T.MeshLambertMaterial({ color: 0x16323c })
  );
  bed.rotation.x = -Math.PI / 2;
  scene.add(bed);

  // Natural stone arch, centered, scaled to anchor the composition.
  const arch = Assets.make("tidal-arch", seed, { opening: 1.4, rise: 2.3 });
  arch.position.set(0, 0, -3.5);
  arch.scale.setScalar(1.5);
  scene.add(arch);

  // Caustic sunlight behind the opening: soft oval, animated, seen through the arch.
  const pool = Assets.make("sun-pool", seed, { feather: 0.3, focus: 40 });
  pool.position.set(0, 2.2, -6.5);
  pool.scale.set(1.8, 1.8, 1);
  scene.add(pool);

  // Moving school of fish drifting between camera and the arch.
  const shoal = Assets.make("shoal", seed, { count: 18, spread: 1.7 });
  shoal.position.set(0, 2.0, -0.5);
  shoal.scale.setScalar(1.2);
  scene.add(shoal);

  // Reeds grounded on the seabed, right foreground for asymmetry.
  const reeds = Assets.make("reed-bed", seed, {});
  reeds.position.set(3.2, 0, 0.8);
  reeds.scale.setScalar(1.2);
  scene.add(reeds);

  // Rising bubbles beside the reeds, column bottom near the seabed.
  const bubbles = Assets.make("bubbles", seed, { height: 3.2, count: 90 });
  bubbles.position.set(2.9, 1.7, 0.4);
  bubbles.scale.setScalar(1.2);
  scene.add(bubbles);

  Assets.frame(camera, [arch, shoal, reeds, bubbles]);
  // Tighten: move the fitted camera 28% closer so subjects fill the frame.
  camera.position.multiplyScalar(0.72);
  camera.lookAt(0, 1.6, -1);

  return (dt, keys, tick) => {
    shoal.userData.update?.(tick);
    bubbles.userData.update?.(tick);
    pool.userData.update?.(tick);
  };
});