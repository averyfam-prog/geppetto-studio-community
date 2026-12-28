// Alpine study - asset-discover-07 attempt 1.
// Only matched generators + lights + simple ground/sky. Chalet gap left open.
Studio.start(({scene, camera, seed}) => {
  const T = Studio.THREE;

  // Sky and depth haze
  scene.background = new T.Color(0xbdd7ee);
  scene.fog = new T.Fog(0xc4d9ec, 14, 42);

  // Lights
  scene.add(new T.HemisphereLight(0xffffff, 0x7e90a6, 2));
  const sun = new T.DirectionalLight(0xffedd5, 2.2);
  sun.position.set(-5, 7, 4);
  scene.add(sun);

  // Simple snowy ground
  const ground = new T.Mesh(
    new T.PlaneGeometry(80, 50),
    new T.MeshStandardMaterial({color: 0xe9eff6, roughness: 1})
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  // Far snowy ridge skyline
  const ridge = Assets.make("folded-ridge", seed, {width: 14, height: 4.2});
  ridge.position.set(0, 0, -9);
  scene.add(ridge);

  // Midground pine grove, left of centre
  const grove = Assets.make("spruce-grove", seed, {width: 9, height: 2.2});
  grove.position.set(-2.3, 0, -3.8);
  grove.scale.setScalar(1.2);
  scene.add(grove);

  // Wind gusts crossing the sky
  const gusts = Assets.make("current-lines", seed, {bands: 24, speed: 1.6, amplitude: 0.7, tint: "#cfe9f2"});
  gusts.position.set(0, 3.6, -1.5);
  scene.add(gusts);

  // Foreground bronze bell, right of centre, clearly visible
  const bell = Assets.make("harbor-bell", seed, {});
  bell.position.set(0.9, 1.3, 3.4);
  bell.rotation.y = -0.35;
  bell.scale.setScalar(0.85);
  scene.add(bell);

  // Strike on pointer input only (supported: userData.play). Silent otherwise.
  let actx = null;
  window.addEventListener("pointerdown", async () => {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    await actx.resume();
    const point = camera.worldToLocal(bell.getWorldPosition(new T.Vector3()));
    bell.userData.play(actx, point.toArray());
  });

  camera.position.set(0, 1.7, 7.6);
  camera.lookAt(0, 1.35, 0);

  return (dt, keys, tick) => gusts.userData.update?.(tick);
});
