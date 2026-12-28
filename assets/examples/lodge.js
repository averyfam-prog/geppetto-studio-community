// asset-discover-08 attempt 1 — dusk mountain clearing, chalet focal point.
// Five assets: chalet, spruce-grove, folded-ridge, current-lines, harbor-bell.
Studio.start(({scene, camera, seed}) => {
  const T = Studio.THREE;

  // Dusk sky and fog.
  scene.background = new T.Color(0x252e48);
  scene.fog = new T.Fog(0x252e48, 18, 95);

  // Dusk lighting: cool sky fill, low warm directional sun, dim back fill.
  scene.add(new T.HemisphereLight(0x54628e, 0x9aa4bf, 0.9));
  const sun = new T.DirectionalLight(0xffa860, 2.6);
  sun.position.set(-7, 3.5, 9);
  scene.add(sun);
  const fill = new T.DirectionalLight(0x7688c0, 0.5);
  fill.position.set(6, 5, -4);
  scene.add(fill);

  // Simple snow ground at y=0.
  const ground = new T.Mesh(
    new T.PlaneGeometry(140, 140),
    new T.MeshStandardMaterial({color: 0xd8e0f0, roughness: 1})
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Focal point: large chalet, roof and width tuned up from defaults,
  // base y=0 so it sits grounded in the snow, front facing the camera.
  const chalet = Assets.make("chalet", seed, {width: 5.6, roof: 2.3});
  scene.add(chalet);

  // Pines framing both sides, slightly behind the lodge.
  const groveL = Assets.make("spruce-grove", seed, {width: 5, height: 2.6, density: 10});
  groveL.position.set(-8.5, 0, -2);
  scene.add(groveL);
  const groveR = Assets.make("spruce-grove", (seed + 1) >>> 0, {width: 5, height: 2.8, density: 10});
  groveR.position.set(8.5, 0, -2.5);
  scene.add(groveR);

  // Distant snowy peaks behind the lodge, close enough and tall enough to
  // clear the chalet silhouette on both sides from the framed camera.
  const ridge = Assets.make("folded-ridge", seed, {width: 14, height: 5, roughness: 0.7});
  ridge.position.set(0, 0, -12);
  scene.add(ridge);

  // Wind ribbons over the roof; animated via userData.update(tick).
  const wind = Assets.make("current-lines", seed, {bands: 22, speed: 1.6, amplitude: 0.5, tint: "#9fc2e8"});
  wind.position.set(0, 6.4, -1);
  scene.add(wind);

  // Small bronze bell on a simple wooden post, off to one side.
  const post = new T.Mesh(
    new T.CylinderGeometry(0.07, 0.09, 1.4, 8),
    new T.MeshStandardMaterial({color: 0x5a3d26, roughness: 0.9})
  );
  post.position.set(4.6, 0.7, 3.2);
  scene.add(post);
  const bell = Assets.make("harbor-bell", seed, {});
  bell.scale.setScalar(0.28);
  bell.position.set(4.6, 1.3, 3.2);
  scene.add(bell);

  // Frame the chalet, then dolly back to admit the framing pines and peaks.
  Assets.frame(camera, [chalet]);
  camera.position.z += 8;
  camera.position.y += 1.5; // raise eye line so the ridge crest clears the roof
  // Widen clipping so the distant ridge is not cut by the frame fit.
  camera.far = 200;
  camera.updateProjectionMatrix();

  return (dt, keys, tick) => {
    wind.userData.update?.(tick);
  };
});
