// Alpine wind study by Geppetto (discover-01). Seed offsets wrap at uint32.
Studio.start(({scene, camera, seed}) => {
  const T = Studio.THREE;
  scene.background = new T.Color(0x1a2433);
  scene.add(new T.HemisphereLight(0xbdd4ff, 0x2a3242, 2.1));
  const sun = new T.DirectionalLight(0xffedd5, 3.2);
  sun.position.set(-7, 9, 1);
  scene.add(sun);

  const ground = new T.Mesh(
    new T.PlaneGeometry(140, 140),
    new T.MeshStandardMaterial({color: 0x243044, roughness: 1}));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  const ridge = Assets.make("folded-ridge", seed, {height: 4.8, width: 13, roughness: 0.7, resolution: 80});
  ridge.scale.set(1.6, 1.6, 1.6);
  ridge.position.set(0, 0, -15);
  scene.add(ridge);

  const grove = Assets.make("spruce-grove", (seed + 1) >>> 0, {density: 28, patches: 6, height: 2.2, width: 12});
  grove.position.set(0, 0, -3);
  scene.add(grove);

  const wind = Assets.make("current-lines", (seed + 2) >>> 0, {bands: 24, speed: 2.6, amplitude: 0.4, length: 2.4});
  wind.position.set(0, 5.2, -8);
  scene.add(wind);

  camera.position.set(0, 1.9, 3.8);
  camera.lookAt(0, 2.7, -12);

  return (dt, keys, tick) => wind.userData.update?.(tick);
});
