// Reusable night bedroom: textured shell, window with night city, curtains, cloth-sim bed, CC0 furniture, cinematic lights
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const TL = new THREE.TextureLoader();
function tex(path, rep, srgb = false) {
  const t = TL.load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function pbr(name, rep, extra = {}) {
  const p = `assets/${name}/textures/${name}`;
  const arm = tex(`${p}_arm_1k.jpg`, rep);
  return new THREE.MeshStandardMaterial({
    map: tex(`${p}_diff_1k.jpg`, rep, true),
    normalMap: tex(`${p}_nor_gl_1k.jpg`, rep),
    roughnessMap: arm,
    aoMap: arm,
    metalness: 0,
    ...extra,
  });
}
function nightSky() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 768;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 768);
  gr.addColorStop(0, "#0b1030");
  gr.addColorStop(0.55, "#1f2152");
  gr.addColorStop(1, "#3a2a55");
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 768);
  // moon glow
  const mg = g.createRadialGradient(760, 170, 10, 760, 170, 220);
  mg.addColorStop(0, "rgba(220,228,255,0.9)");
  mg.addColorStop(0.08, "rgba(200,210,255,0.5)");
  mg.addColorStop(1, "rgba(120,130,220,0)");
  g.fillStyle = mg;
  g.fillRect(0, 0, 1024, 768);
  // distant skyline silhouettes with soft warm windows (deterministic)
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let layer = 0; layer < 2; layer++) {
    let x = -20;
    while (x < 1050) {
      const w = 40 + r() * 70;
      const h = (layer ? 170 : 120) + r() * (layer ? 220 : 160);
      g.fillStyle = layer ? "#0d0e22" : "#1a1a38";
      g.fillRect(x, 768 - h, w, h);
      for (let wy = 768 - h + 12; wy < 760; wy += 16)
        for (let wx = x + 7; wx < x + w - 8; wx += 13)
          if (r() < (layer ? 0.18 : 0.1)) {
            g.fillStyle =
              r() < 0.7
                ? `rgba(255,${190 + r() * 40},${120 + r() * 50},${0.55 + r() * 0.35})`
                : "rgba(170,190,255,0.6)";
            g.fillRect(wx, wy, 6, 8);
          }
      x += w + 4;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function curtainGeo(w, h, folds, seed) {
  const g = new THREE.PlaneGeometry(w, h, 120, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    const t = (x / w + 0.5) * folds * Math.PI * 2;
    const flare = 1 + 0.35 * (0.5 - y / h);
    p.setZ(i, (Math.sin(t + seed) * 0.035 + Math.sin(t * 2.3 + seed * 2) * 0.008) * flare);
  }
  g.computeVertexNormals();
  return g;
}

async function loadGLTF(path) {
  const g = await new GLTFLoader().loadAsync(path);
  g.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g.scene;
}
function placeOnFloor(o, x, z, rotY = 0, y = 0) {
  o.rotation.y = rotY;
  o.position.set(0, 0, 0);
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o);
  o.position.set(x - (b.min.x + b.max.x) / 2, y - b.min.y, z - (b.min.z + b.max.z) / 2);
  return new THREE.Box3().setFromObject(o);
}

export async function buildBedroom(scene) {
  const RW = 4.4,
    RD = 4.2,
    RH = 2.65; // x: -2.2..2.2, z: -2.1..2.1
  const Z0 = -RD / 2;
  const R = { lights: {}, colliders: [] };
  const floorM = pbr("wood_floor", [3, 3]);
  const wallM = pbr("painted_plaster_wall", [2, 1.4], { color: new THREE.Color(0x5b6190) });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), floorM);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(RW, RD),
    new THREE.MeshStandardMaterial({ color: 0x2c2e44, roughness: 0.95 }),
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = RH;
  scene.add(ceil);
  // back wall with a real window opening (so moonlight casts a window-shaped pool)
  const WX = 0.75,
    WW = 1.25,
    WS = 0.85,
    WT = 2.25;
  const wallPiece = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), wallM);
    m.position.set(x, y, Z0 - 0.06);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  wallPiece(WX - WW / 2 + RW / 2, RH, (-RW / 2 + WX - WW / 2) / 2, RH / 2);
  wallPiece(RW / 2 - (WX + WW / 2), RH, (RW / 2 + WX + WW / 2) / 2, RH / 2);
  wallPiece(WW, WS, WX, WS / 2);
  wallPiece(WW, RH - WT, WX, (RH + WT) / 2);
  for (const [w, x, ry] of [
    [RD, -RW / 2, Math.PI / 2],
    [RD, RW / 2, -Math.PI / 2],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), wallM);
    m.position.set(x, RH / 2, 0);
    m.rotation.y = ry;
    m.receiveShadow = true;
    scene.add(m);
  }
  // skirting boards
  const skM = new THREE.MeshStandardMaterial({ color: 0xd9d6e3, roughness: 0.6 });
  for (const [w, x, z, ry] of [
    [RW, 0, Z0 + 0.01, 0],
    [RD, -RW / 2 + 0.01, 0, Math.PI / 2],
    [RD, RW / 2 - 0.01, 0, Math.PI / 2],
  ]) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.09, 0.018, 2, 0.006), skM);
    m.position.set(x, 0.045, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    scene.add(m);
  }
  // window: frame, mullion, glass, outside night
  const frameM = new THREE.MeshStandardMaterial({ color: 0xe9e6ef, roughness: 0.45 });
  const fr = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.008), frameM);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  const FZ = Z0 - 0.06;
  fr(WW + 0.1, 0.06, 0.14, WX, WS, FZ + 0.02);
  fr(WW + 0.1, 0.05, 0.12, WX, WT, FZ);
  fr(0.05, WT - WS, 0.12, WX - WW / 2, (WS + WT) / 2, FZ);
  fr(0.05, WT - WS, 0.12, WX + WW / 2, (WS + WT) / 2, FZ);
  fr(0.035, WT - WS, 0.08, WX, (WS + WT) / 2, FZ);
  fr(WW, 0.03, 0.08, WX, WS + (WT - WS) * 0.62, FZ);
  fr(WW + 0.22, 0.03, 0.22, WX, WS - 0.03, FZ + 0.08); // sill
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(WW, WT - WS),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
    }),
  );
  glass.position.set(WX, (WS + WT) / 2, FZ);
  scene.add(glass);
  const out = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 3.4),
    new THREE.MeshBasicMaterial({
      map: nightSky(),
      toneMapped: false,
      color: new THREE.Color(0.55, 0.55, 0.62),
    }),
  );
  out.position.set(WX + 0.3, 1.5, Z0 - 1.6);
  scene.add(out);
  // curtains (linen) on a rod
  const linen = pbr("rough_linen", [3, 4], {
    color: new THREE.Color(0x8d8aa0),
    side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(curtainGeo(0.55, 2.35, 5, s * 1.7), linen);
    c.position.set(WX + s * (WW / 2 + 0.2), 1.23, Z0 + 0.1);
    c.castShadow = c.receiveShadow = true;
    scene.add(c);
  }
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, WW + 1.0, 16),
    new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.7, roughness: 0.35 }),
  );
  rod.rotation.z = Math.PI / 2;
  rod.position.set(WX, 2.42, Z0 + 0.1);
  scene.add(rod);

  // bed (headboard against the back wall, left of the window)
  const bed = await loadGLTF("assets/bed.glb");
  const linenTex = tex("assets/rough_linen/textures/rough_linen_nor_gl_1k.jpg", [2, 2]);
  const BM = {
    Wood: new THREE.MeshStandardMaterial({
      map: tex("assets/wood_floor/textures/wood_floor_diff_1k.jpg", [1, 1], true),
      color: 0xb08a68,
      roughness: 0.55,
      normalMap: tex("assets/wood_floor/textures/wood_floor_nor_gl_1k.jpg", [1, 1]),
    }),
    Upholstery: new THREE.MeshPhysicalMaterial({
      color: 0x2f3150,
      roughness: 0.9,
      sheen: 1,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x6a6c98),
      normalMap: linenTex,
    }),
    Sheet: new THREE.MeshPhysicalMaterial({
      color: 0xd8d6df,
      roughness: 0.92,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xffffff),
      normalMap: linenTex,
    }),
    Pillow: new THREE.MeshPhysicalMaterial({
      color: 0xe6e3ea,
      roughness: 0.9,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xffffff),
      normalMap: linenTex,
    }),
    Duvet: new THREE.MeshPhysicalMaterial({
      color: 0x4d5a8c,
      roughness: 0.88,
      sheen: 0.9,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x9aa6d8),
      normalMap: linenTex,
      normalScale: new THREE.Vector2(0.6, 0.6),
    }),
  };
  bed.traverse((o) => {
    if (o.isMesh) {
      const n = (o.material.name || "").replace(/\.\d+$/, "");
      if (BM[n]) o.material = BM[n];
    }
  });
  scene.add(bed);
  R.bedBox = placeOnFloor(bed, -1.05, Z0 + 1.12);
  R.bed = bed;
  R.colliders.push(R.bedBox);

  // nightstand + bedside lamp (left of the bed)
  const ns = await loadGLTF("assets/painted_wooden_nightstand/painted_wooden_nightstand_1k.gltf");
  scene.add(ns);
  const nsb = placeOnFloor(ns, -2.0, Z0 + 0.3);
  R.colliders.push(nsb);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 0.17, 40, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xf3e2c8,
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0xffb46a),
      emissiveIntensity: 0.9,
    }),
  );
  shade.position.set(-2.0, nsb.max.y + 0.32, Z0 + 0.3);
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.05, 0.24, 24),
    new THREE.MeshStandardMaterial({ color: 0xc9b089, metalness: 0.6, roughness: 0.35 }),
  );
  lampBase.position.set(-2.0, nsb.max.y + 0.12, Z0 + 0.3);
  lampBase.castShadow = true;
  scene.add(shade, lampBase);
  const lamp = new THREE.PointLight(0xffa860, 5.5, 7, 1.7);
  lamp.position.set(-2.0, nsb.max.y + 0.3, Z0 + 0.3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 6;
  lamp.shadow.bias = -0.002;
  scene.add(lamp);
  R.lights.lamp = lamp;
  const clock = await loadGLTF("assets/alarm_clock_01/alarm_clock_01_1k.gltf");
  scene.add(clock);
  placeOnFloor(clock, -1.86, Z0 + 0.2, 0.5, nsb.max.y);
  const frame = await loadGLTF(
    "assets/standing_picture_frame_01/standing_picture_frame_01_1k.gltf",
  );
  scene.add(frame);
  placeOnFloor(frame, -2.1, Z0 + 0.42, 0.9, nsb.max.y);

  // desk corner on the right: table, arm chair, desk lamp, books, shelves, plant
  const desk = await loadGLTF("assets/small_wooden_table_01/small_wooden_table_01_1k.gltf");
  scene.add(desk);
  const db = placeOnFloor(desk, 1.85, 0.35, Math.PI / 2);
  R.colliders.push(db);
  const chair = await loadGLTF("assets/modern_arm_chair_01/modern_arm_chair_01_1k.gltf");
  scene.add(chair);
  R.colliders.push(placeOnFloor(chair, 1.25, 0.55, -Math.PI / 2 + 0.35));
  const dl = await loadGLTF("assets/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf");
  scene.add(dl);
  placeOnFloor(dl, 1.95, 0.05, -2.2, db.max.y);
  const deskLight = new THREE.SpotLight(0xffc27a, 7, 3.5, 0.75, 0.7, 1.5);
  deskLight.position.set(1.85, db.max.y + 0.42, 0.18);
  deskLight.target.position.set(1.75, db.max.y, 0.45);
  deskLight.castShadow = true;
  deskLight.shadow.mapSize.set(1024, 1024);
  deskLight.shadow.radius = 5;
  scene.add(deskLight, deskLight.target);
  R.lights.desk = deskLight;
  const bookC = [0x7b3b3b, 0x2f4a6b, 0xc9a24b, 0x3f5d4a, 0x5b4a7a];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(
      new RoundedBoxGeometry(0.17, 0.028 + (i % 2) * 0.006, 0.24, 2, 0.004),
      new THREE.MeshStandardMaterial({ color: bookC[i], roughness: 0.7 }),
    );
    b.position.set(1.78 + (i % 2) * 0.01, db.max.y + 0.016 + i * 0.033, 0.62);
    b.rotation.y = ((i * 0.37) % 0.3) - 0.15;
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
  }
  const shelves = await loadGLTF("assets/painted_wooden_shelves/painted_wooden_shelves_1k.gltf");
  scene.add(shelves);
  R.colliders.push(placeOnFloor(shelves, 2.0, -1.25, -Math.PI / 2));
  const plant = await loadGLTF("assets/potted_plant_01/potted_plant_01_1k.gltf");
  scene.add(plant);
  R.colliders.push(placeOnFloor(plant, 1.75, Z0 + 0.3, 0.4));

  // rug in front of the bed
  const rugM = pbr("rough_linen", [4, 3], { color: new THREE.Color(0x6e6a86) });
  const rug = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.012, 1.4, 2, 0.006), rugM);
  rug.position.set(-0.3, 0.006, 0.55);
  rug.receiveShadow = true;
  scene.add(rug);

  // moonlight through the window + soft fills
  const moon = new THREE.DirectionalLight(0x9db0ff, 2.6);
  moon.position.set(WX + 1.6, 4.2, Z0 - 3.2);
  moon.target.position.set(-0.2, 0, 0.6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.radius = 8;
  moon.shadow.bias = -0.0005;
  Object.assign(moon.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  scene.add(moon, moon.target);
  R.lights.moon = moon;
  const hemi = new THREE.HemisphereLight(0x6a76c4, 0x2a2030, 0.35);
  scene.add(hemi);
  R.lights.hemi = hemi;
  return R;
}
