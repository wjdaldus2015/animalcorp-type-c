/* 한국 동물보육원 연합회 메인 */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* [ 3D 재료 : 건물, 동물, 빛 (첫 화면 마을과 골목길이 함께 쓴다) ] */
const createKit = (canvas) => {
  if (!window.THREE) return null;

  const T = window.THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: false});
  } catch (e) {
    return null;
  }
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 1, 200);
  const flat = new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 0.92});
  const soft = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.85});

  /* 도형을 색과 함께 하나로 합쳐 그리기 횟수를 줄인다 */
  const part = (geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => ({geo, color, pos, rot, scale});
  const merge = (parts, material = flat) => {
    const position = [];
    const normal = [];
    const color = [];
    const m = new T.Matrix4();
    parts.forEach((p) => {
      const geo = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      m.compose(new T.Vector3(...p.pos), new T.Quaternion().setFromEuler(new T.Euler(...p.rot)), new T.Vector3(...p.scale));
      geo.applyMatrix4(m);
      const c = new T.Color(p.color);
      const pa = geo.attributes.position.array;
      const na = geo.attributes.normal.array;
      for (let i = 0; i < pa.length; i += 3) {
        position.push(pa[i], pa[i + 1], pa[i + 2]);
        normal.push(na[i], na[i + 1], na[i + 2]);
        color.push(c.r, c.g, c.b);
      }
    });
    const out = new T.BufferGeometry();
    out.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    out.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    out.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    const mesh = new T.Mesh(out, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const box3 = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (a, b, h, s = 12) => new T.CylinderGeometry(a, b, h, s);
  const ball = (r, w = 14, h = 10) => new T.SphereGeometry(r, w, h);
  const ico = (r, d = 1) => new T.IcosahedronGeometry(r, d);
  const gable = (w, h, d) => {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(0, h);
    s.lineTo(w / 2, 0);
    s.lineTo(-w / 2, 0);
    const g = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1});
    g.translate(0, 0, -d / 2);
    return g;
  };
  const heart = (size) => {
    const s = new T.Shape();
    s.moveTo(0, -0.9);
    s.bezierCurveTo(-1.5, 0.1, -0.9, 1.1, 0, 0.45);
    s.bezierCurveTo(0.9, 1.1, 1.5, 0.1, 0, -0.9);
    const g = new T.ExtrudeGeometry(s, {depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 8});
    g.scale(size, size, size);
    return g;
  };

  const C = {
    key: 0x005da2, sky: 0x4c97c9, cream: 0xfff3dc, white: 0xfffaf0, wood: 0xa8703f, dark: 0x6b4526,
    coral: 0xe9946a, honey: 0xf0b04a, sage: 0x8fae6b, grass: 0xa9bf72, path: 0xf0d9ae, stone: 0xcbbfa8, red: 0xe0362b,
  };

  /* 섬 */
  const island = new T.Group();
  scene.add(island);
  /* 건물 : 창문은 따로 묶어 불빛을 조절 */
  const spots = [];
  const addHouse = (key, x, z, height, body, glow, extra) => {
    const group = new T.Group();
    group.add(merge(body));
    const light = new T.MeshStandardMaterial({color: 0xffd98a, emissive: 0xffb23e, emissiveIntensity: 0.9, roughness: 0.6});
    const glowMesh = merge(glow, light);
    glowMesh.castShadow = false;
    group.add(glowMesh);
    if (extra) group.add(extra);
    island.add(group);
    const hit = new T.Mesh(box3(3.6, height + 0.6, 3.4), new T.MeshBasicMaterial({visible: false}));
    hit.userData.key = key;
    island.add(hit);
    spots.push({key, group, hit, light, door: new T.Vector3(), baseX: x, baseZ: z, x, z, height, hover: 0});
    return group;
  };
  const win = (x, y, z, w = 0.42, h = 0.52, ry = 0) => part(box3(w, h, 0.06), 0xffffff, [x, y, z], [0, ry, 0]);
  const frame = (x, y, z, w = 0.42, h = 0.52, color = C.white) => part(box3(w + 0.16, h + 0.16, 0.05), color, [x, y, z - 0.02]);
  const windows = (list, frameColor) => ({
    body: list.map((v) => frame(v[0], v[1], v[2], v[3], v[4], frameColor)),
    glow: list.map((v) => win(v[0], v[1], v[2] + 0.02, v[3], v[4])),
  });
  const cottage = (o) => {
    const w = windows(o.win, o.trim || C.white);
    return {
      body: [
        part(box3(o.w + 0.24, 0.2, o.d + 0.24), C.stone, [0, 0.1, 0]),
        part(box3(o.w, o.h, o.d), o.wall, [0, o.h / 2 + 0.2, 0]),
        part(gable(o.w + 0.02, o.r - 0.1, o.d - 0.14), o.wall, [0, o.h + 0.2, 0]),
        part(box3(0.16, Math.hypot(o.w / 2 + 0.35, o.r + 0.2), o.d + 0.6), o.roof, [-o.w / 4 - 0.1, o.h + 0.22 + o.r / 2, 0], [0, 0, -Math.atan2(o.w / 2 + 0.35, o.r + 0.2)]),
        part(box3(0.16, Math.hypot(o.w / 2 + 0.35, o.r + 0.2), o.d + 0.6), o.roof, [o.w / 4 + 0.1, o.h + 0.22 + o.r / 2, 0], [0, 0, Math.atan2(o.w / 2 + 0.35, o.r + 0.2)]),
        part(box3(0.66, 1.05, 0.1), o.door || C.key, [o.dx || 0, 0.72, o.d / 2 + 0.03]),
        part(ball(0.05, 8, 6), C.honey, [(o.dx || 0) + 0.2, 0.7, o.d / 2 + 0.1]),
        part(box3(1, 0.14, 0.5), C.stone, [o.dx || 0, 0.07, o.d / 2 + 0.3]),
        ...w.body,
      ],
      glow: w.glow,
    };
  };

  /* 입양의 집 */
  let h = cottage({w: 3, h: 1.7, d: 2.4, r: 1.5, wall: C.cream, roof: C.honey, win: [[-0.98, 1.15, 1.22], [0.98, 1.15, 1.22], [0, 2.35, 1.22, 0.36, 0.36]]});
  h.body.push(
    part(box3(0.42, 1.1, 0.42), C.coral, [0.95, 3.05, -0.5]),
    part(heart(0.34), C.coral, [0, 3.62, 1.02]),
    part(box3(0.7, 0.16, 0.24), C.wood, [-0.98, 0.76, 1.32]), part(box3(0.7, 0.16, 0.24), C.wood, [0.98, 0.76, 1.32]),
    ...[-1.18, -0.98, -0.78, 0.78, 0.98, 1.18].map((x, i) => part(ico(0.11, 0), i % 2 ? C.coral : C.white, [x, 0.9, 1.34]))
  );
  addHouse("adopt", 0, -7.4, 4.2, h.body, h.glow);

  /* 입소 안내 */
  h = cottage({w: 2.6, h: 1.4, d: 2.1, r: 1.15, wall: C.white, roof: C.key, door: C.coral, dx: -0.55, win: [[0.6, 1.08, 1.07, 0.66, 0.56], [0, 2.05, 1.07, 0.3, 0.3]]});
  h.body.push(
    part(box3(1.1, 0.08, 0.62), C.sky, [0.6, 1.6, 1.3], [0.35, 0, 0]),
    part(cyl(0.05, 0.05, 0.7, 6), C.dark, [1.65, 0.35, 1.3]), part(box3(0.34, 0.26, 0.44), C.key, [1.65, 0.78, 1.3]),
    part(box3(1, 0.1, 0.34), C.wood, [0.65, 0.42, 1.5]), part(box3(0.1, 0.4, 0.3), C.dark, [0.25, 0.2, 1.5]), part(box3(0.1, 0.4, 0.3), C.dark, [1.05, 0.2, 1.5])
  );
  addHouse("intake", -4.7, 6.1, 2.9, h.body, h.glow);

  /* 구조 출동소 */
  h = cottage({w: 2.9, h: 1.5, d: 2.2, r: 0.9, wall: 0xf3e3c6, roof: 0x3f5a73, door: 0x3f5a73, dx: -0.95, win: [[0.45, 0.95, 1.12, 1.35, 1.1], [0, 1.98, 1.12, 0.5, 0.24]]});
  h.body.push(
    part(cyl(0.22, 0.26, 0.2, 12), C.white, [0, 2.75, 0]),
    part(box3(1.5, 0.62, 0.8), C.white, [0.6, 0.6, 2.25]), part(box3(1.0, 0.5, 0.74), C.white, [0.35, 1.1, 2.25]),
    part(box3(1.52, 0.14, 0.82), C.key, [0.6, 0.62, 2.25]), part(box3(0.72, 0.3, 0.78), 0x9fc6dd, [0.42, 1.14, 2.25]),
    ...[[0.1, 2.68], [1.1, 2.68], [0.1, 1.84], [1.1, 1.84]].map((v) => part(cyl(0.2, 0.2, 0.12, 12), 0x3a3a3a, [v[0], 0.26, v[1]], [Math.PI / 2, 0, 0]))
  );
  const sosMat = new T.MeshStandardMaterial({color: C.red, emissive: C.red, emissiveIntensity: 1});
  const sos = new T.Mesh(ball(0.2, 12, 8), sosMat);
  sos.position.set(0, 2.94, 0);
  addHouse("rescue", 8.2, 1.3, 3, h.body, h.glow, sos);

  /* 탐정 전망대 */
  const lampHead = new T.Group();
  lampHead.position.y = 4.15;
  const beamMat = new T.MeshBasicMaterial({color: 0xffe2a0, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide});
  const beam = new T.Mesh(new T.ConeGeometry(0.9, 5, 20, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.z = 2.6;
  lampHead.add(beam);
  const tw = windows([[0, 1.9, 0.94, 0.34, 0.5], [0, 2.9, 0.8, 0.3, 0.42]], C.white);
  addHouse("detective", 6.5, -4.9, 4.8, [
    part(cyl(1.25, 1.35, 0.24, 16), C.stone, [0, 0.12, 0]),
    part(cyl(0.92, 1.14, 1.3, 16), C.white, [0, 0.85, 0]), part(cyl(0.84, 0.92, 1, 16), C.sky, [0, 2, 0]), part(cyl(0.74, 0.84, 1.1, 16), C.white, [0, 3.05, 0]),
    part(cyl(1.02, 1.02, 0.14, 16), C.dark, [0, 3.66, 0]), part(new T.ConeGeometry(0.92, 0.85, 16), C.key, [0, 4.95, 0]), part(ball(0.1, 8, 6), C.honey, [0, 5.42, 0]),
    ...[0, 1, 2, 3, 4, 5].map((i) => part(cyl(0.035, 0.035, 0.8, 5), C.dark, [Math.cos(i * 1.047) * 0.62, 4.15, Math.sin(i * 1.047) * 0.62])),
    part(box3(0.6, 0.95, 0.12), C.wood, [0, 0.7, 1.08]),
    part(new T.TorusGeometry(0.26, 0.06, 8, 20), C.wood, [1.35, 1.15, 0.7]), part(cyl(0.05, 0.05, 0.9, 6), C.wood, [1.35, 0.45, 0.7]),
    ...tw.body,
  ], [part(cyl(0.4, 0.4, 0.6, 12), 0xffffff, [0, 4.1, 0]), ...tw.glow], lampHead);

  /* 호텔 */
  const rows = [];
  [1.02, 2.05, 3.05].forEach((y, r) => [-0.82, 0, 0.82].forEach((x) => (r || x) && rows.push([x, y, 1.02, 0.44, 0.5])));
  const hw = windows(rows, C.white);
  addHouse("hotel", -8.2, 1.3, 4.2, [
    part(box3(2.9, 0.2, 2.2), C.stone, [0, 0.1, 0]), part(box3(2.6, 3.5, 2), 0xf1b896, [0, 1.95, 0]),
    part(box3(2.9, 0.2, 2.3), C.white, [0, 3.78, 0]), part(box3(2.2, 0.34, 1.6), C.coral, [0, 4.02, 0]),
    part(box3(2.7, 0.1, 2.08), C.white, [0, 1.52, 0]), part(box3(2.7, 0.1, 2.08), C.white, [0, 2.55, 0]),
    part(box3(0.72, 1.05, 0.1), C.dark, [0, 0.72, 1.03]), part(box3(1.2, 0.1, 0.7), C.key, [0, 1.42, 1.3]),
    part(cyl(0.04, 0.04, 1.3, 6), C.dark, [-0.52, 0.72, 1.58]), part(cyl(0.04, 0.04, 1.3, 6), C.dark, [0.52, 0.72, 1.58]),
    ...hw.body,
  ], hw.glow);

  /* 지부 회관 */
  h = cottage({w: 2.9, h: 1.5, d: 2.1, r: 1, wall: 0xe8d4b0, roof: C.coral, win: [[-0.95, 1.05, 1.07], [0.95, 1.05, 1.07]]});
  h.body.push(
    part(box3(1, 3.1, 1), C.cream, [0, 1.75, -0.2]), part(new T.ConeGeometry(0.88, 1.1, 4), C.key, [0, 3.85, -0.2], [0, Math.PI / 4, 0]),
    part(cyl(0.34, 0.34, 0.08, 20), C.white, [0, 2.86, 0.32], [Math.PI / 2, 0, 0]), part(box3(0.04, 0.24, 0.04), C.dark, [0, 2.95, 0.38]), part(box3(0.18, 0.04, 0.04), C.dark, [0.08, 2.86, 0.38]),
    part(cyl(0.03, 0.03, 0.9, 5), C.dark, [0, 4.7, -0.2]), part(box3(0.6, 0.34, 0.03), C.honey, [0.32, 4.94, -0.2])
  );
  addHouse("branch", -6.5, -4.9, 4.6, h.body, h.glow);

  /* 교육 · 훈련소 */
  h = cottage({w: 2.7, h: 1.25, d: 1.7, r: 0.85, wall: 0xf6e7c8, roof: C.sage, door: C.wood, dx: 0.7, win: [[-0.5, 0.98, 0.87, 0.9, 0.5]]});
  h.body = h.body.map((p) => ({...p, pos: [p.pos[0], p.pos[1], p.pos[2] - 0.6]}));
  h.glow = h.glow.map((p) => ({...p, pos: [p.pos[0], p.pos[1], p.pos[2] - 0.6]}));
  h.body.push(
    ...[-0.95, 0.35].flatMap((x) => [part(cyl(0.05, 0.05, 0.62, 6), C.white, [x - 0.4, 0.31, 1.35]), part(cyl(0.05, 0.05, 0.62, 6), C.white, [x + 0.4, 0.31, 1.35]), part(cyl(0.05, 0.05, 0.84, 6), C.coral, [x, 0.42, 1.35], [0, 0, Math.PI / 2])]),
    part(new T.TorusGeometry(0.4, 0.07, 8, 22), C.key, [1.45, 0.72, 1.2], [0, 0.5, 0]), part(cyl(0.05, 0.05, 0.36, 6), C.dark, [1.45, 0.18, 1.2])
  );
  addHouse("school", 4.7, 6.1, 2.6, h.body, h.glow);

  /* 동물 */
  const animal = (o) => {
    const root = new T.Group();
    const body = merge([
      part(ball(0.42, 18, 14), o.fur, [0, 0.52, 0], [0, 0, 0], [0.86, 0.82, 1.2]),
      part(ball(0.3, 16, 12), o.belly, [0, 0.46, 0.2], [0, 0, 0], [0.86, 0.82, 1]),
      ...(o.patch ? [part(ball(0.26, 14, 10), o.patch, [0.14, 0.66, -0.2], [0, 0, 0], [0.9, 0.7, 1.1])] : []),
      ...(o.scarf ? [part(new T.TorusGeometry(0.27, 0.075, 10, 20), o.scarf, [0, 0.72, 0.32], [1.15, 0, 0])] : []),
    ], soft);
    root.add(body);
    const head = new T.Group();
    head.position.set(0, 0.92, 0.42);
    const face = [
      part(ball(0.4, 20, 16), o.fur, [0, 0.08, 0], [0, 0, 0], [1.04, 0.94, 0.94]),
      part(ball(0.2, 14, 10), o.belly, [0, -0.04, 0.3], [0, 0, 0], [1.05, 0.75, o.snout]),
      part(ball(0.055, 10, 8), 0x3b2a22, [0, 0.03, 0.3 + 0.19 * o.snout], [0, 0, 0], [1.25, 0.9, 0.8]),
      part(ball(0.05, 10, 8), 0x33251f, [-0.16, 0.13, 0.34]), part(ball(0.05, 10, 8), 0x33251f, [0.16, 0.13, 0.34]),
      part(ball(0.016, 6, 5), 0xffffff, [-0.145, 0.15, 0.385]), part(ball(0.016, 6, 5), 0xffffff, [0.175, 0.15, 0.385]),
    ];
    if (o.ear === "flop") face.push(part(ball(0.18, 12, 10), o.patch || o.fur, [-0.37, 0.06, -0.02], [0, 0, -0.25], [0.45, 1.35, 0.8]), part(ball(0.18, 12, 10), o.patch || o.fur, [0.37, 0.06, -0.02], [0, 0, 0.25], [0.45, 1.35, 0.8]));
    if (o.ear === "point") [-1, 1].forEach((s) => face.push(part(new T.ConeGeometry(0.14, 0.26, 10), o.patch || o.fur, [0.22 * s, 0.46, 0], [0, 0, -0.22 * s]), part(new T.ConeGeometry(0.08, 0.16, 8), 0xf0b2a0, [0.215 * s, 0.44, 0.07], [0, 0, -0.22 * s])));
    if (o.ear === "long") [-1, 1].forEach((s) => face.push(part(ball(0.12, 12, 10), o.fur, [0.15 * s, 0.6, -0.04], [-0.15, 0, -0.12 * s], [0.75, 2.6, 0.55]), part(ball(0.08, 10, 8), 0xf0b9ab, [0.15 * s, 0.6, 0.015], [-0.15, 0, -0.12 * s], [0.6, 2.7, 0.4])));
    head.add(merge(face, soft));
    root.add(head);
    const legs = [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.3], [0.2, -0.3]].map(([x, z]) => {
      const leg = new T.Group();
      leg.position.set(x, 0.36, z);
      leg.add(merge([part(cyl(0.1, 0.09, 0.32, 10), o.fur, [0, -0.15, 0]), part(ball(0.11, 10, 8), o.belly, [0, -0.28, 0.03], [0, 0, 0], [1, 0.65, 1.15])], soft));
      root.add(leg);
      return leg;
    });
    const tail = new T.Group();
    tail.position.set(0, 0.66, -0.46);
    const t = o.tail;
    tail.add(merge(t === "puff" ? [part(ball(0.15, 10, 8), o.belly)] : [0, 1, 2, 3, 4].map((i) => part(ball(t === "cat" ? 0.075 : 0.11 - i * 0.01, 10, 8), i > 2 ? o.belly : o.fur, [0, i * (t === "cat" ? 0.15 : 0.09), -Math.sin(i * (t === "cat" ? 0.55 : 0.7)) * 0.17])), soft));
    root.add(tail);
    root.scale.setScalar(o.size);
    island.add(root);
    return {root, head, legs, tail, step: 0, walk: 0};
  };
  const dog = animal({fur: 0xe8b679, belly: 0xfff1da, patch: 0xc4864c, scarf: C.key, ear: "flop", snout: 1.15, size: 1.08});
  const cat = animal({fur: 0x8c8f96, belly: 0xf7f1e6, patch: 0x6e727a, ear: "point", snout: 0.7, tail: "cat", size: 0.8});
  const rabbit = animal({fur: 0xf4e6d2, belly: 0xffffff, ear: "long", snout: 0.7, tail: "puff", size: 0.6});

  /* 구름 */
  const clouds = [[-9, 7.6, -6, 1], [8.5, 8.4, -7, 0.8], [1.5, 9.2, -10, 0.65]].map(([x, y, z, s]) => {
    const c = merge([part(ico(1, 2), 0xffffff), part(ico(0.75, 2), 0xffffff, [1, -0.15, 0.1]), part(ico(0.7, 2), 0xffffff, [-1, -0.2, 0])], soft);
    c.receiveShadow = false;
    c.castShadow = false;
    c.position.set(x, y, z);
    c.scale.set(s * 1.2, s * 0.72, s);
    scene.add(c);
    c.userData.x = x;
    return c;
  });

  /* 빛 */
  const hemi = new T.HemisphereLight(0xfff0d8, 0xc79a6a, 0.78);
  const sun = new T.DirectionalLight(0xffc583, 2.1);
  sun.position.set(-13, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 45});
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(hemi, sun);
  const tone = {hemiA: new T.Color(0xfff0d8), hemiB: new T.Color(0x6f8fce), sunA: new T.Color(0xffc583), sunB: new T.Color(0x8fb0ff)};

  const turn = (obj, angle, k) => {
    const d = Math.atan2(Math.sin(angle - obj.rotation.y), Math.cos(angle - obj.rotation.y));
    obj.rotation.y += d * k;
  };
  const pose = (a, walking, dt, time, speed) => {
    a.walk += ((walking ? 1 : 0) - a.walk) * Math.min(1, dt * 8);
    a.step += dt * speed;
    a.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(a.step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * a.walk));
    a.root.position.y = Math.abs(Math.sin(a.step)) * 0.07 * a.walk;
    a.head.rotation.z = Math.sin(time * 1.1) * 0.08 * (1 - a.walk);
    a.head.rotation.x = Math.sin(a.step * 2) * 0.03 * a.walk;
  };

  return {T, renderer, scene, camera, island, spots, C, part, merge, box3, cyl, ball, ico, soft, lampHead, beamMat, sosMat, dog, cat, rabbit, clouds, hemi, sun, tone, turn, pose};
};

/* [ 3D 마을 ] */
const createVillage = (box, canvas, getArea, onFrame) => {
  const kit = createKit(canvas);
  if (!kit) return null;
  const {T, renderer, scene, camera, island, spots, C, part, merge, box3, cyl, ball, ico, lampHead, beamMat, sosMat, dog, cat, rabbit, clouds, hemi, sun, tone, turn, pose} = kit;

  /* 지형 : PC 는 둥근 섬, 태블릿과 모바일은 화면 끝까지 이어지는 언덕 */
  const lampGlow = new T.MeshStandardMaterial({color: 0xffe0a0, emissive: 0xffb84d, emissiveIntensity: 1});
  const lampLights = [0, 1, 2, 3].map(() => {
    const l = new T.PointLight(0xffb050, 0, 8, 2);
    island.add(l);
    return l;
  });
  const plan = {name: "", field: false, kx: 1, kz: 1, cat: 3.7};
  let land = [];

  const build = () => {
    const {field, kx, kz} = plan;
    const ground = [];
    const trees = [];
    const bulbs = [];
    const roads = [];
    const road = (x1, z1, x2, z2, w = 1.05) => {
      roads.push([x1, z1, x2, z2, w]);
      ground.push(part(box3(w, 0.07, Math.hypot(x2 - x1, z2 - z1)), C.path, [(x1 + x2) / 2, 0.025, (z1 + z2) / 2], [0, Math.atan2(x2 - x1, z2 - z1), 0]));
    };

    spots.forEach((s) => {
      s.x = s.baseX * kx;
      s.z = s.baseZ * kz;
      s.group.position.set(s.x, 0, s.z);
      s.group.rotation.y = Math.atan2(-s.x, 13 - s.z) * 0.75;
      s.hit.position.set(s.x, s.height / 2, s.z);
      const d = Math.hypot(s.x, s.z);
      s.door.set(s.x - (s.x / d) * 2.7, 0, s.z - (s.z / d) * 2.7);
      road((s.x / d) * 2.4, (s.z / d) * 2.4, s.x * 0.88, s.z * 0.88);
    });

    ground.push(
      part(cyl(2.9, 2.9, 0.08, 36), C.path, [0, 0.03, 0]), part(cyl(1.3, 1.45, 0.34, 20), C.stone, [0, 0.17, 0]),
      part(cyl(0.18, 0.28, 1.2, 8), C.wood, [0, 0.9, 0]),
      part(ico(0.78), 0xe7b04c, [0, 1.95, 0]), part(ico(0.54), 0xf0c25e, [0.5, 1.68, 0.2]), part(ico(0.52), 0xdf9d45, [-0.48, 1.72, 0.1]), part(ico(0.4), 0xf4cf78, [0.06, 2.46, 0.06])
    );

    /* 건물이나 길과 겹치는 자리에는 심지 않는다 */
    const free = (x, z, gap) => spots.every((s) => Math.hypot(s.x - x, s.z - z) > gap) && roads.every(([x1, z1, x2, z2, w]) => {
      const k = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / ((x2 - x1) ** 2 + (z2 - z1) ** 2)));
      return Math.hypot(x1 + (x2 - x1) * k - x, z1 + (z2 - z1) * k - z) > w / 2 + 0.55;
    });
    const tree = (x, z, s, i) => {
      if (field && !free(x, z, 2.3)) return;
      if (i % 3 === 0) {
        trees.push(part(cyl(0.12, 0.17, 0.7, 6), C.dark, [x, 0.35 * s, z], [0, 0, 0], [s, s, s]));
        [[0.95, 1.2, 1.1], [0.75, 1.05, 1.75], [0.5, 0.9, 2.35]].forEach((v, n) => trees.push(part(new T.ConeGeometry(v[0], v[1], 9), [0x5f8a5a, 0x6b9862, 0x7ba66d][n], [x, v[2] * s, z], [0, i, 0], [s, s, s])));
        return;
      }
      const leaf = i % 3 === 1 ? [0x8fae5b, 0x9dbb68] : [0xe3a64c, 0xedba62];
      trees.push(part(cyl(0.13, 0.18, 0.9, 6), C.wood, [x, 0.45 * s, z], [0, 0, 0], [s, s, s]), part(ico(0.85), leaf[0], [x, 1.5 * s, z], [0, i, 0], [s, s, s]), part(ico(0.55), leaf[1], [x + 0.4 * s, 2 * s, z + 0.2], [i, 0, 0], [s, s, s]));
    };
    const bush = (x, z, i) => {
      if (field && !free(x, z, 1.9)) return;
      trees.push(part(ico(0.36), 0x86a557, [x, 0.22, z], [i, i, 0]), part(ico(0.26), 0x9cba69, [x + 0.34, 0.16, z + 0.12], [0, i, 0]), part(ico(0.08, 0), i % 2 ? C.white : C.coral, [x + 0.08, 0.56, z + 0.16]), part(ico(0.08, 0), C.honey, [x + 0.36, 0.42, z + 0.2]));
    };
    const post = (x, z) => ground.push(part(box3(0.12, 0.5, 0.12), C.white, [x, 0.25, z]));
    const rail = (x1, z1, x2, z2) => ground.push(part(box3(0.05, 0.08, Math.hypot(x2 - x1, z2 - z1)), C.white, [(x1 + x2) / 2, 0.34, (z1 + z2) / 2], [0, Math.atan2(x2 - x1, z2 - z1), 0]));

    let pond = [-9, 5.6];
    if (field) {
      const RX = 40;
      const RZ = 34;
      const back = -7.4 * kz - 3;
      const edge = (x) => back + RZ * (1 - Math.sqrt(1 - (x / RX) ** 2));
      const front = 6.1 * kz;
      const side = 8.2 * kx;
      pond = [-side - 0.4, front + 3.2];
      ground.push(
        part(cyl(1, 1, 0.5, 96), C.grass, [0, -0.25, back + RZ], [0, 0, 0], [RX, 1, RZ]),
        part(ball(1, 40, 16), 0xb4c583, [-side - 2, -0.4, back - 1.6], [0, 0, 0], [12, 1.7, 3]),
        part(ball(1, 40, 16), 0xbfca8e, [side + 1, -0.4, back - 2], [0, 0, 0], [12, 2.1, 3.2]),
        part(ball(1, 40, 16), 0xced29d, [-1, -0.6, back - 3.6], [0, 0, 0], [17, 2.4, 3.2])
      );
      road(0, 2, 0, front + 22, 1.5);
      road(-0.4, front + 3.6, -side - 14, front + 6.6, 1.1);
      road(0.4, front + 5.4, side + 14, front + 3.4, 1.1);
      for (let x = -26; x < 26; x += 1.9) {
        post(x, edge(x) + 0.5);
        rail(x, edge(x) + 0.5, x + 1.9, edge(x + 1.9) + 0.5);
      }
      for (let i = 0; i < 17; i++) {
        const x = -20 + i * 2.5 + (i % 2) * 0.7;
        tree(x, edge(x) + 1.5 + (i % 3) * 0.5, 0.8 + (i % 4) * 0.12, i);
      }
      for (let i = 0; i < 20; i++) {
        const dir = i % 2 ? 1 : -1;
        const x = dir * (side + 2.9 + ((i * 1.7) % 7));
        const z = -5 * kz + i * 1.05;
        if (Math.hypot(x - pond[0], z - pond[1]) > 2.8) tree(x, z, 0.85 + (i % 3) * 0.13, i + (i >> 1));
      }
      [[0.42, 4.6], [-0.38, 5.4], [0.8, 6.8], [-0.75, 7.6], [0.3, 9.4], [-0.35, 10.2]].forEach(([k, z], i) => tree(side * k, front + z, 0.7 + (i % 3) * 0.1, i + 1));
    } else {
      ground.push(
        part(cyl(12, 12.2, 0.5, 56), C.grass, [0, -0.25, 0]), part(cyl(12.2, 11.6, 0.7, 56), 0xc79a62, [0, -0.85, 0]), part(cyl(11.6, 10.2, 0.9, 56), 0xa87a4b, [0, -1.65, 0])
      );
      road(0, 2, 0, 11.7, 1.5);
      const at = (i) => Math.PI / 2 + 0.16 + (i / 39) * (Math.PI * 2 - 0.32);
      for (let i = 0; i < 40; i++) {
        post(Math.cos(at(i)) * 11.6, Math.sin(at(i)) * 11.6);
        if (i < 39) rail(Math.cos(at(i)) * 11.6, Math.sin(at(i)) * 11.6, Math.cos(at(i + 1)) * 11.6, Math.sin(at(i + 1)) * 11.6);
      }
      [[-3.1, -9.2, 1.1], [3, -9.4, 1.2], [-9.7, -2.6, 1], [9.7, -2.4, 1.05], [-4.2, -7.9, 0.8], [3.9, -7.6, 0.75], [-9.2, -5.2, 1.15], [9.2, -5.4, 1.1], [9.6, 4.4, 1], [8.1, 6.6, 0.85], [-6.6, 8.4, 0.8], [6.9, 8.4, 0.95], [-2.2, 9.6, 0.7], [2.5, 9.7, 0.75], [-10.4, 3.3, 0.8]].forEach(([x, z, s], i) => tree(x, z, s, i));
    }
    ground.push(
      part(cyl(1.75, 1.75, 0.06, 28), C.stone, [pond[0], 0.03, pond[1]], [0, 0, 0], [1, 1, 0.72]),
      part(cyl(1.55, 1.55, 0.08, 28), 0x7fb9d6, [pond[0], 0.05, pond[1]], [0, 0, 0], [1, 1, 0.7])
    );
    rabbit.root.position.set(pond[0] + 1.6, 0, pond[1] - 1.5);

    [[-2.9, -4.4], [2.9, -4.4], [-4.9, -1.6], [5, -1.5], [-5, 2.7], [4.9, 3], [-1.7, 5.2], [1.7, 5.4], [-7.2, 7.1], [10.4, 1.9], [-1.6, 7.6], [1.7, 7.9]].forEach(([x, z], i) => bush(x * kx, z * kz, i));
    [[-1.25, 9.2 * kz], [2.6, 2], [-2.6, 2], [2.5, -2.4], [-2.5, -2.4], [1.25, 6.4 * kz]].forEach(([x, z], i) => {
      ground.push(part(cyl(0.05, 0.08, 1.7, 6), C.dark, [x, 0.85, z]), part(new T.ConeGeometry(0.24, 0.2, 8), C.dark, [x, 1.98, z]));
      bulbs.push(part(cyl(0.14, 0.1, 0.26, 8), 0xffffff, [x, 1.78, z]));
      if (i < 4) lampLights[i].position.set(x, 1.9, z);
    });

    land.forEach((mesh) => {
      island.remove(mesh);
      mesh.geometry.dispose();
    });
    land = [merge(ground), merge(trees), merge(bulbs, lampGlow)];
    island.add(...land);
    clouds.forEach((c) => (c.visible = !field));
    const reach = field ? 8.2 * kx + 8 : 14;
    Object.assign(sun.shadow.camera, {left: -reach, right: reach, top: 14, bottom: -14});
    sun.shadow.camera.updateProjectionMatrix();
  };

  dog.root.position.set(0, 0, 11);
  dog.root.rotation.y = Math.PI;

  /* 화면 상태 */
  const state = {night: 0, nightTo: 0, zoom: 1, zoomTo: 1, focus: null, mx: 0, my: 0, hover: null};
  const view = {target: new T.Vector3(0, 0.6, 0), dist: 60, sx: 0, sy: 0, az: 0, el: 0.6};
  const size = {w: 1, h: 1};
  let first = true;

  const HALF = Math.tan((camera.fov * Math.PI) / 360);
  const FIELD_EL = 0.74;
  const isWide = () => size.w >= 992 && size.w / size.h >= 0.95;
  const spanX = (kx) => 16.4 * kx + 6;
  const spanUp = (kz) => 7.4 * kz * Math.sin(FIELD_EL) + 3.9 * Math.cos(FIELD_EL);
  const spanDown = (kz) => (6.1 * kz + 2.2) * Math.sin(FIELD_EL) + 0.8 * Math.cos(FIELD_EL);

  /* 남은 공간이 넓적하면 건물을 옆으로, 길쭉하면 앞뒤로 벌린다 */
  const arrange = () => {
    const field = !isWide();
    let kx = 1;
    let kz = 1;
    if (field) {
      const area = getArea();
      const ratio = size.w / Math.max(160, area.bottom - area.top);
      const minX = 0.7;
      const minZ = 0.72;
      const base = spanX(minX) / (spanUp(minZ) + spanDown(minZ));
      if (ratio > base) {
        kx = Math.min(1.35, (ratio * (spanUp(minZ) + spanDown(minZ)) - 6) / 16.4);
        kz = minZ;
      } else {
        kx = minX;
        kz = Math.min(1.2, (spanX(minX) / ratio - 5.4 * Math.cos(FIELD_EL) - 2.2 * Math.sin(FIELD_EL)) / (13.5 * Math.sin(FIELD_EL)));
        kz = Math.max(minZ, kz);
      }
      kx = Math.round(kx * 20) / 20;
      kz = Math.round(kz * 20) / 20;
    }
    const name = [field, kx, kz].join();
    if (name === plan.name) return;
    Object.assign(plan, {name, field, kx, kz, cat: field ? 2.75 : 3.7});
    build();
  };

  const goal = () => {
    const wide = isWide();
    const ratio = size.w / size.h;
    if (state.focus) {
      const s = state.focus;
      const el = (wide ? 0.62 : FIELD_EL) - (s.z < 0 ? 0.08 : 0.2);
      const bottom = getArea().card;
      const near = wide ? Math.max(12.9 / (HALF * ratio * 0.68), 9.4 / (HALF * 0.88)) * 0.42 : Math.max(3.6 / (HALF * ratio), 3.1 / (HALF * Math.max(0.25, (bottom - 110) / size.h)));
      return {x: s.x * 0.92, y: s.height * 0.42, z: s.z * 0.92, dist: near / Math.sqrt(state.zoomTo), sx: wide ? 0.2 : 0, sy: wide ? 0.03 : (130 + bottom) / 2 / size.h - 0.5, el, az: s.x * 0.022};
    }
    if (wide) return {x: 0, y: 0.8, z: 0, dist: Math.max(12.9 / (HALF * ratio * 0.68), 9.4 / (HALF * 0.88)) / state.zoomTo, sx: 0.17, sy: 0.05, el: 0.62, az: 0};
    const area = getArea();
    const up = spanUp(plan.kz);
    const down = spanDown(plan.kz);
    const dist = Math.max(spanX(plan.kx) / (2 * HALF * ratio), (up + down) / (2 * HALF * Math.max(0.2, (area.bottom - area.top) / size.h)));
    return {x: 0, y: 0.8, z: 0, dist: dist / state.zoomTo, sx: 0, sy: (area.top + area.bottom) / 2 / size.h - 0.5 + (up - down) / (4 * HALF * dist), el: FIELD_EL, az: 0};
  };

  const resize = () => {
    size.w = box.clientWidth;
    size.h = box.clientHeight;
    arrange();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, size.w < 768 ? 1.75 : 2));
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    first = true;
    if (!running) draw(0);
  };

  /* 강아지는 광장을 거쳐 건물 앞까지 걸어간다 */
  let route = [];
  let patrol = 0;
  let rest = 0;
  const walkTo = (x, z) => {
    const p = dog.root.position;
    route = [];
    const from = Math.atan2(p.z, p.x);
    const to = Math.atan2(z, x);
    let diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    if (Math.hypot(p.x, p.z) > 2.4 || Math.abs(diff) > 0.3) {
      const n = Math.max(1, Math.ceil(Math.abs(diff) / 0.4));
      for (let i = 0; i <= n; i++) route.push(new T.Vector3(Math.cos(from + (diff * i) / n) * 2.2, 0, Math.sin(from + (diff * i) / n) * 2.2));
    }
    route.push(new T.Vector3(x, 0, z));
  };
  walkTo(1.7, 1.6);

  const v = new T.Vector3();
  const update = (dt, time) => {
    const k = first ? 1 : 1 - Math.exp(-dt * 3.2);
    const g = goal();
    view.target.x += (g.x - view.target.x) * k;
    view.target.y += (g.y - view.target.y) * k;
    view.target.z += (g.z - view.target.z) * k;
    view.dist += (g.dist - view.dist) * k;
    view.sx += (g.sx - view.sx) * k;
    view.sy += (g.sy - view.sy) * k;
    view.el += (g.el - state.my * 0.045 - view.el) * k;
    view.az += (g.az + state.mx * 0.11 - view.az) * k;
    first = false;
    camera.position.set(view.target.x + Math.sin(view.az) * Math.cos(view.el) * view.dist, view.target.y + Math.sin(view.el) * view.dist, view.target.z + Math.cos(view.az) * Math.cos(view.el) * view.dist);
    camera.lookAt(view.target);
    camera.setViewOffset(size.w, size.h, -view.sx * size.w, -view.sy * size.h, size.w, size.h);

    state.night += (state.nightTo - state.night) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.4));
    const n = state.night;
    hemi.color.lerpColors(tone.hemiA, tone.hemiB, n);
    hemi.intensity = 0.78 - n * 0.36;
    sun.color.lerpColors(tone.sunA, tone.sunB, n);
    sun.intensity = 2.1 - n * 1.62;
    lampLights.forEach((l) => (l.intensity = 0.35 + n * 2.4));
    lampGlow.emissiveIntensity = 0.9 + n * 1.6;
    beamMat.opacity = 0.1 + n * 0.16;
    clouds.forEach((c, i) => (c.position.x = c.userData.x + Math.sin(time * 0.07 + i * 2) * 1.6));

    spots.forEach((s) => {
      const on = state.hover === s.key || state.focus === s ? 1 : 0;
      s.hover += (on - s.hover) * Math.min(1, dt * 7 || 1);
      s.group.position.y = s.hover * 0.22;
      s.group.scale.setScalar(1 + s.hover * 0.045);
      s.light.emissiveIntensity = 0.75 + n * 1.15 + s.hover * 0.9;
    });
    lampHead.rotation.y = Math.sin(time * 0.35) * 1.1;
    sosMat.emissiveIntensity = 0.8 + Math.sin(time * 2.2) * 0.5;

    if (dt) {
      const p = dog.root.position;
      let walking = false;
      if (route.length) {
        walking = true;
        const next = route[0];
        const dx = next.x - p.x;
        const dz = next.z - p.z;
        const d = Math.hypot(dx, dz);
        const step = dt * (state.focus ? 4.2 : 2.3);
        if (d <= step) {
          p.x = next.x;
          p.z = next.z;
          route.shift();
          rest = 0;
        } else {
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
          turn(dog.root, Math.atan2(dx, dz), Math.min(1, dt * 9));
        }
      } else {
        rest += dt;
        turn(dog.root, Math.atan2(camera.position.x - p.x, camera.position.z - p.z), Math.min(1, dt * 3));
        if (!state.focus && rest > 5) {
          const s = spots[(patrol = (patrol + 3) % spots.length)];
          walkTo(s.door.x, s.door.z);
        }
      }
      pose(dog, walking, dt, time, state.focus ? 15 : 10);
      dog.tail.rotation.z = Math.sin(time * 9) * 0.45;

      const ca = -time * 0.16;
      cat.root.position.set(Math.cos(ca) * plan.cat, 0, Math.sin(ca) * plan.cat);
      cat.root.rotation.y = Math.PI - ca;
      pose(cat, true, dt, time, 6);
      cat.tail.rotation.z = Math.sin(time * 1.8) * 0.3;

      const hop = time % 5;
      rabbit.root.position.y = hop < 1.2 ? Math.abs(Math.sin(hop * 5.24)) * 0.32 : 0;
      rabbit.head.rotation.z = Math.sin(time * 1.4) * 0.1;
      rabbit.root.rotation.y = 0.9 + Math.sin(time * 0.4) * 0.5;
    }
  };

  const draw = (dt) => {
    clock += dt;
    update(dt, clock);
    renderer.render(scene, camera);
    onFrame(spots.map((s) => {
      v.set(s.x, s.height + 0.95 + s.group.position.y, s.z).project(camera);
      return {key: s.key, x: (v.x * 0.5 + 0.5) * size.w, y: (-v.y * 0.5 + 0.5) * size.h};
    }));
  };

  let clock = 0;
  let running = false;
  let last = 0;
  const loop = (now) => {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(dt);
  };
  const play = (on) => {
    if (reduceMotion || on === running) return;
    running = on;
    if (!on) return;
    last = performance.now();
    requestAnimationFrame(loop);
  };
  const still = () => {
    if (running) return;
    first = true;
    draw(0);
  };

  const ray = new T.Raycaster();
  const pick = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(spots.map((s) => s.hit))[0];
    return hit ? hit.object.userData.key : null;
  };

  if (reduceMotion) dog.root.position.set(1.7, 0, 1.6), (dog.root.rotation.y = 0.2), cat.root.position.set(-3.4, 0, 1.4);
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
  else window.addEventListener("resize", resize);

  return {
    play, pick,
    hover(key) {
      if (state.hover === key) return;
      state.hover = key;
      still();
    },
    focus(key) {
      state.focus = spots.find((s) => s.key === key) || null;
      state.zoomTo = 1;
      if (state.focus && !reduceMotion) walkTo(state.focus.door.x, state.focus.door.z);
      rest = 0;
      still();
    },
    zoom(d) {
      state.zoomTo = Math.min(1.7, Math.max(0.8, state.zoomTo + d));
      still();
    },
    reset() {
      state.zoomTo = 1;
      this.focus(null);
    },
    night(on) {
      state.nightTo = on ? 1 : 0;
      still();
    },
    look(x, y) {
      state.mx = x;
      state.my = y;
    },
  };
};

/* [ 3D 골목길 : 강아지를 따라 걷다가 입양의 집 창문 속으로 들어간다 ] */
const createAlley = (section) => {
  const pin = section.querySelector(".alley-pin");
  const photo = section.querySelector(".alley-photo");
  const copy = section.querySelector("h2");
  const kit = createKit(section.querySelector("canvas"));
  if (!kit) return null;
  const {T, renderer, scene, camera, spots, C, part, merge, box3, cyl, ball, ico, lampHead, beamMat, sosMat, dog, cat, rabbit, clouds, hemi, sun, tone, turn, pose} = kit;

  const small = window.innerWidth < 768;
  const HOME = -23; // 입양의 집 위치
  const pane = {y: 2.35, z: HOME + 1.27, half: 0.18}; // 들어갈 창문
  const ground = [];
  const bulbs = [];
  const houses = [];
  const lampMat = new T.MeshStandardMaterial({color: 0xffe0a0, emissive: 0xffb84d, emissiveIntensity: 1});

  spots.forEach((s) => (s.group.visible = s.hit.visible = false));
  clouds.forEach((c) => (c.visible = false));
  rabbit.root.visible = false;

  const house = (key, x, z, ry) => {
    const source = spots.find((s) => s.key === key);
    const group = source.group.clone();
    const light = source.light.clone();
    group.children[1].material = light;
    group.visible = true;
    group.position.set(x, 0, z);
    group.rotation.y = ry;
    scene.add(group);
    houses.push({light, z});
  };
  const tree = (x, z, s, i) => {
    if (i % 3 === 0) {
      ground.push(part(cyl(0.12, 0.17, 0.7, 6), C.dark, [x, 0.35 * s, z], [0, 0, 0], [s, s, s]));
      [[0.95, 1.2, 1.1], [0.75, 1.05, 1.75], [0.5, 0.9, 2.35]].forEach((v, n) => ground.push(part(new T.ConeGeometry(v[0], v[1], 9), [0x5f8a5a, 0x6b9862, 0x7ba66d][n], [x, v[2] * s, z], [0, i, 0], [s, s, s])));
      return;
    }
    const leaf = i % 3 === 1 ? [0x8fae5b, 0x9dbb68] : [0xe3a64c, 0xedba62];
    ground.push(part(cyl(0.13, 0.18, 0.9, 6), C.wood, [x, 0.45 * s, z], [0, 0, 0], [s, s, s]), part(ico(0.85), leaf[0], [x, 1.5 * s, z], [0, i, 0], [s, s, s]), part(ico(0.55), leaf[1], [x + 0.4 * s, 2 * s, z + 0.2], [i, 0, 0], [s, s, s]));
  };
  const bush = (x, z, i) => ground.push(part(ico(0.36), 0x86a557, [x, 0.22, z], [i, i, 0]), part(ico(0.26), 0x9cba69, [x + 0.34, 0.16, z + 0.12], [0, i, 0]), part(ico(0.08, 0), i % 2 ? C.white : C.coral, [x + 0.08, 0.56, z + 0.16]), part(ico(0.08, 0), C.honey, [x + 0.36, 0.42, z + 0.2]));
  const lamp = (x, z) => {
    ground.push(part(cyl(0.05, 0.08, 1.7, 6), C.dark, [x, 0.85, z]), part(new T.ConeGeometry(0.24, 0.2, 8), C.dark, [x, 1.98, z]));
    bulbs.push(part(cyl(0.14, 0.1, 0.26, 8), 0xffffff, [x, 1.78, z]));
  };
  const fence = (x1, x2, z) => {
    for (let x = x1; x <= x2 + 0.01; x += 1.2) ground.push(part(box3(0.12, 0.5, 0.12), C.white, [x, 0.25, z]));
    ground.push(part(box3(x2 - x1, 0.08, 0.05), C.white, [(x1 + x2) / 2, 0.34, z]));
  };

  ground.push(
    part(box3(120, 0.5, 90), C.grass, [0, -0.25, -20]), part(box3(2.7, 0.07, 42), C.path, [0, 0.03, HOME + 22.4]),
    part(ball(1, 40, 16), 0xb4c583, [-22, -1, HOME - 17], [0, 0, 0], [26, 7.5, 8]), part(ball(1, 40, 16), 0xbfca8e, [20, -1, HOME - 21], [0, 0, 0], [30, 9.5, 8])
  );
  [["school", -1, 5], ["intake", 1, 1.5], ["branch", -1, -3], ["hotel", 1, -7.5], ["detective", -1, -11.5], ["rescue", 1, -14.5]].forEach(([key, d, z], i) => {
    house(key, d * 4.6, z, -d * 1.05);
    ground.push(part(box3(3.4, 0.06, 1), C.path, [d * 2.3, 0.025, z + 0.5]));
    bush(d * 2.3, z + 2.6, i);
    tree(d * 8, z - 1.5, 1.1, i);
    tree(d * 5, z - 4, 0.8, i + 1);
    lamp(-d * 1.75, z + 1);
  });
  house("adopt", 0, HOME, 0);
  /* 들어갈 창문 : 나무 창틀과 꽃 화분 */
  [-1, 1].forEach((d) => ground.push(
    part(box3(0.05, 0.46, 0.09), C.wood, [d * 0.205, pane.y, pane.z]),
    part(box3(0.46, 0.05, 0.09), C.wood, [0, pane.y + d * 0.205, pane.z])
  ));
  ground.push(part(box3(0.58, 0.05, 0.18), C.dark, [0, pane.y - 0.25, pane.z + 0.04]));
  [-0.2, -0.07, 0.07, 0.2].forEach((x, i) => ground.push(part(ico(0.045, 0), i % 2 ? C.coral : C.white, [x, pane.y - 0.2, pane.z + 0.09])));
  [-1, 1].forEach((d) => {
    fence(d > 0 ? 1.8 : -7.8, d > 0 ? 7.8 : -1.8, HOME + 3.4);
    tree(d * 4, HOME - 1, 1.2, d + 2);
    tree(d * 6.6, HOME + 1, 1, d + 4);
    lamp(d * 1.9, HOME + 4.4);
    bush(d * 2.7, HOME + 2.4, d + 1);
  });
  for (let i = 0; i < (small ? 6 : 12); i++) tree((i % 2 ? 1 : -1) * (11 + ((i * 1.9) % 6)), 2 - i * (small ? 5 : 2.6), 1.1 + (i % 3) * 0.2, i);
  scene.add(merge(ground), merge(bulbs, lampMat), sun.target);
  const glow = [0, 1, 2, 3].map((i) => {
    const l = new T.PointLight(0xffb050, 0, 9, 2);
    l.position.set(i % 2 ? 1.7 : -1.7, 1.9, HOME + 4.6 + (i >> 1) * 5);
    scene.add(l);
    return l;
  });

  const fogs = [0xfbdcb4, 0xe0a59c, 0x3d587e].map((c) => new T.Color(c));
  scene.fog = new T.Fog(0xfbdcb4, 15, 56);
  camera.near = 0.1;
  if (small) sun.shadow.mapSize.set(1024, 1024);

  const ease = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const look = new T.Vector3();
  const corner = new T.Vector3();
  let w = 0;
  let h = 0;
  let now = -1;
  let time = 0;

  const draw = (dt) => {
    if (pin.clientWidth !== w || pin.clientHeight !== h) {
      w = pin.clientWidth;
      h = pin.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 0.95 ? 52 : 36;
    }
    const r = section.getBoundingClientRect();
    const goal = Math.min(1, Math.max(0, -r.top / (r.height - h)));
    now = now < 0 ? goal : now + (goal - now) * (1 - Math.exp(-dt * 5));
    time += dt;

    /* 카메라 : 골목을 지나 창문까지 한 번에 이어진다 */
    const u = Math.min(1, now / 0.7);
    const far = 0.2 + 32 * Math.pow(1 - u, 1.6);
    const z = pane.z + far;
    const aim = ease(0.2, 0.62, u);
    camera.position.set(Math.sin(u * 5) * 0.35 * (1 - aim), mix(3.1, pane.y, ease(0, 0.75, u)), z);
    look.set(0, mix(1.6, pane.y, aim), mix(z - 12, pane.z, aim));
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    /* 해 질 녘에서 밤으로 */
    const n = ease(0.12, 0.7, u);
    hemi.color.lerpColors(tone.hemiA, tone.hemiB, n);
    hemi.intensity = 0.78 - n * 0.3;
    sun.color.lerpColors(tone.sunA, tone.sunB, n);
    sun.intensity = 2.1 - n * 1.55;
    sun.position.set(-13, 13, z + 2);
    sun.target.position.set(0, 0, z - 9);
    lampMat.emissiveIntensity = 0.7 + n * 1.9;
    beamMat.opacity = 0.1 + n * 0.1;
    glow.forEach((l) => (l.intensity = n * 1.5));
    if (n < 0.5) scene.fog.color.lerpColors(fogs[0], fogs[1], n * 2);
    else scene.fog.color.lerpColors(fogs[1], fogs[2], n * 2 - 1);
    houses.forEach((v) => (v.light.emissiveIntensity = mix(0.25, 2, Math.max(ease(20, 11, z - v.z), n * 0.85))));
    lampHead.rotation.y = Math.sin(time * 0.35) * 1.1;
    sosMat.emissiveIntensity = 0.8 + Math.sin(time * 2.2) * 0.5;
    pin.style.setProperty("--dusk", ease(0, 0.5, n) * (1 - ease(0.6, 1, n)));
    pin.style.setProperty("--night", ease(0.45, 1, n));

    /* 동물 : 앞서 걷다가 집 앞 양옆에 선다 */
    const stop = HOME + 3;
    const step = Math.max(z - (camera.fov > 40 ? 12 : 11), stop);
    const side = ease(stop + 4, stop, step);
    [[dog, mix(0.45, 1.15, side), 0], [cat, mix(-0.6, -1.15, side), 0.4]].forEach(([a, x, gap]) => {
      const move = step + gap - a.root.position.z;
      const walking = Math.abs(move) > 0.004;
      a.root.position.set(x, 0, step + gap);
      pose(a, walking, dt, time, 10);
      a.tail.rotation.z = Math.sin(time * (a === cat ? 1.8 : 9)) * 0.4;
      turn(a.root, walking ? (move < 0 ? Math.PI : 0) : x * -0.25, Math.min(1, dt * 7));
    });

    /* 사진 : 창문 자리에 맞춰 두고 창문과 함께 커진다 */
    corner.set(-pane.half, pane.y + pane.half, pane.z).project(camera);
    const left = (corner.x * 0.5 + 0.5) * w;
    const top = (-corner.y * 0.5 + 0.5) * h;
    corner.set(pane.half, pane.y - pane.half, pane.z).project(camera);
    const pw = (corner.x * 0.5 + 0.5) * w - left;
    const ph = (-corner.y * 0.5 + 0.5) * h - top;
    const full = u > 0.995 || (pw >= w && ph >= h);
    const scale = full ? 1 : Math.min(1, Math.max(pw / w, ph / h));
    const cutX = full ? 0 : Math.max(0, (w - pw / scale) / 2);
    const cutY = full ? 0 : Math.max(0, (h - ph / scale) / 2);
    const cx = full ? 0 : (left + pw / 2 - w / 2) * (1 - ease(0.7, 1, scale));
    const cy = full ? 0 : (top + ph / 2 - h / 2) * (1 - ease(0.7, 1, scale));
    photo.style.opacity = ease(0.54, 0.76, u);
    photo.style.setProperty("--warm", 1 - ease(0.12, 0.9, scale));
    photo.style.transform = `translate(${cx}px, ${cy}px) scale(${scale})`;
    photo.style.clipPath = full ? "none" : `inset(${cutY}px ${cutX}px)`;
    const say = ease(0.7, 0.8, now);
    photo.style.setProperty("--shade", say);
    copy.style.opacity = say;
    copy.style.transform = `translateY(${(1 - say) * 36}px)`;

    /* 위아래 구역과는 둥근 카드로 이어진다 */
    pin.style.setProperty("--card", Math.max(ease(0, 1, r.top / h), ease(0.9, 1, now)));
    if (!full) renderer.render(scene, camera);
  };

  let running = false;
  let last = 0;
  const loop = (t) => {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    draw(dt);
  };
  draw(0);
  return {
    play(on) {
      if (on === running) return;
      running = on;
      if (!on) return;
      last = performance.now();
      requestAnimationFrame(loop);
    },
  };
};

$(function () {
  gsap.registerPlugin(ScrollTrigger);

  const $body = $("body");
  const $win = $(window);
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* [ header ] */
  const $menu = $(".full-menu");
  const $btnMenu = $(".btn-menu");
  const outside = $(".skip-navi, main, .footer, .quick-menu");
  const toggleMenu = (open) => {
    $body.toggleClass("menu-open", open);
    outside.prop("inert", open);
    $btnMenu.attr("aria-expanded", open).find(".blind").text(open ? "전체메뉴 닫기" : "전체메뉴 열기");
    if (!open) $menu.find("li").removeClass("open").find(".btn-big").attr("aria-expanded", false);
  };
  $btnMenu.on("click", () => toggleMenu(!$body.hasClass("menu-open")));
  $menu.on("click", ".btn-big", function () {
    const $li = $(this).parent();
    const open = !$li.hasClass("open");
    $menu.find("li").removeClass("open").find(".btn-big").attr("aria-expanded", false);
    $li.toggleClass("open", open);
    $(this).attr("aria-expanded", open);
  });

  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    $body.toggleClass("scrolled", y > 80);
    if (Math.abs(y - lastY) > 6) {
      $body.toggleClass("going-down", y > lastY && y > 300);
      lastY = y;
    }
  };
  $win.on("scroll", onScroll);
  onScroll();

  /* [ 흐르는 띠 : 끊김 없이 이어지도록 한 벌 복제 ] */
  $(".flow-track").each(function () {
    const $set = $(this).children().first();
    const $copy = $set.clone().attr("aria-hidden", "true");
    $copy.find("a").attr("tabindex", -1);
    $(this).append($copy);
  });

  /* [ 3D 마을 ] */
  const $stage = $(".stage");
  const $frame = $(".stage-frame");
  const $pins = $(".pins button");
  const $cards = $(".spot-card");
  const pinMap = {};
  $pins.each(function () {
    pinMap[this.dataset.spot] = this;
  });
  const village = createVillage($frame[0], $(".stage canvas")[0], () => {
    const copy = $(".stage .copy")[0];
    const card = $cards.filter(".on")[0];
    return {card: card ? card.offsetTop : $frame[0].clientHeight, top: copy.offsetTop + copy.offsetHeight + ($frame[0].clientWidth < 480 ? 74 : 56), bottom: $frame[0].clientHeight - 74};
  }, (list) => {
    list.forEach((p) => {
      const el = pinMap[p.key];
      const half = el.offsetWidth / 2 + 6;
      const x = Math.min($frame[0].clientWidth - half, Math.max(half, p.x));
      el.style.transform = `translate(${x.toFixed(1)}px, ${(p.y - (p.key === "adopt" && $frame[0].clientWidth < 480 ? 28 : 0)).toFixed(1)}px) translate(-50%, -100%)`;
    });
  });
  $stage.addClass(village ? "is-3d" : "is-poster");

  /* [ 골목길 : 높이는 처음부터 잡아 두고, 가까워지면 만든다. 3D 를 못 쓰면 사진과 문장만 보인다 ] */
  const alleyEl = document.querySelector(".alley");
  if (village && !reduceMotion) {
    alleyEl.classList.add("is-walk");
    new IntersectionObserver((list, io) => {
      if (!list[list.length - 1].isIntersecting) return;
      io.disconnect();
      const alley = createAlley(alleyEl);
      if (alley) {
        new IntersectionObserver((v) => alley.play(v[v.length - 1].isIntersecting), {rootMargin: "10%"}).observe(alleyEl);
        return;
      }
      alleyEl.classList.remove("is-walk");
      ScrollTrigger.refresh();
    }, {rootMargin: "150%"}).observe(alleyEl);
  }

  let lastPin = null;
  const openSpot = (key, move) => {
    const $card = $cards.filter(`[data-spot="${key}"]`);
    $stage.toggleClass("is-focus", !!key);
    $cards.removeClass("on");
    $pins.removeClass("on").attr("aria-expanded", false);
    if (key) $card.addClass("on");
    if (village) village.focus(key);
    if (!key) {
      if (move && lastPin) lastPin.focus({preventScroll: true});
      return;
    }
    lastPin = pinMap[key];
    $(lastPin).addClass("on").attr("aria-expanded", true);
    if (move) $card[0].focus({preventScroll: true});
  };
  $pins.on("click", function () {
    openSpot(this.dataset.spot, true);
  });
  $cards.find(".btn-close").on("click", () => openSpot(null, true));
  $cards.find(".btn-step").on("click", function () {
    const i = $cards.index($(this).closest(".spot-card")) + Number(this.dataset.step);
    openSpot($cards.get((i + $cards.length) % $cards.length).dataset.spot, true);
  });
  $(document).on("keydown", (e) => {
    if (e.key !== "Escape") return;
    if ($body.hasClass("menu-open")) {
      toggleMenu(false);
      $btnMenu.trigger("focus");
    } else if ($stage.hasClass("is-focus")) openSpot(null, true);
    $(".pill-nav li").addClass("shut");
  });
  $(".pill-nav li").on("mouseenter focusin", function () {
    $(this).removeClass("shut");
  });

  if (village) {
    $pins.on("mouseenter focus", function () {
      village.hover(this.dataset.spot);
    }).on("mouseleave blur", () => village.hover(null));
    if (canHover) {
      $frame.on("mousemove", (e) => {
        village.look((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        if (e.target.tagName !== "CANVAS") return;
        const key = village.pick(e.clientX, e.clientY);
        village.hover(key);
        $pins.removeClass("hover");
        if (key) $(pinMap[key]).addClass("hover");
        e.target.style.cursor = key ? "pointer" : "";
      });
    }
    $(".stage canvas").on("click", (e) => {
      const key = village.pick(e.clientX, e.clientY);
      if (key) openSpot(key, true);
    });
    $(".btn-zoom").on("click", function () {
      const d = Number(this.dataset.zoom);
      if (d) village.zoom(d);
      else {
        openSpot(null);
        village.reset();
      }
    });
    let inView = true;
    const sync = () => village.play(inView && !document.hidden);
    new IntersectionObserver((en) => {
      inView = en[0].isIntersecting;
      sync();
    }).observe($stage[0]);
    document.addEventListener("visibilitychange", sync);
    sync();
  }
  $(".btn-night").on("click", function () {
    const on = !$stage.hasClass("night");
    $stage.toggleClass("night", on);
    $(this).attr("aria-pressed", on);
    if (village) village.night(on);
  });

  /* [ 스크롤 전환 : 마을이 줄어들며 사진이 펼쳐진다 ] */
  if (!reduceMotion) {
    const $photos = $(".spread img");
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".village", start: "top top", end: "bottom bottom", scrub: 0.8, invalidateOnRefresh: true,
        onUpdate: (s) => {
          $stage.toggleClass("is-leaving", s.progress > 0.06);
          if (s.progress > 0.06 && $stage.hasClass("is-focus")) openSpot(null);
        },
      },
    });
    tl.to(".stage-ui", {autoAlpha: 0, duration: 0.1}, 0.02)
      .to($frame, {scale: 0.4, borderRadius: 60, duration: 0.45, ease: "power2.inOut"}, 0.04)
      .fromTo($photos, {
        x: (i, el) => window.innerWidth / 2 - (el.offsetLeft + el.offsetWidth / 2),
        y: (i, el) => $stage[0].clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2),
        scale: 0.35,
      }, {x: 0, y: 0, scale: 1, duration: 0.45, stagger: 0.012, ease: "power2.out"}, 0.12)
      .to($stage, {backgroundColor: "#FFD66B", duration: 0.2}, 0.52)
      .to($frame, {scale: 0.05, autoAlpha: 0, duration: 0.2, ease: "power2.in"}, 0.5)
      .fromTo(".spread-copy", {autoAlpha: 0, y: 40}, {autoAlpha: 1, y: 0, duration: 0.18}, 0.66)
      .to($photos, {y: (i) => (i % 2 ? -50 : -90) * (window.innerWidth < 768 ? 0.2 : 1), duration: 0.22, ease: "none"}, 0.78);
  }

  /* [ 소개 문장 : 컴퓨터 자판으로 치듯 자음, 모음, 받침 순으로 조합된다 ] */
  if (!reduceMotion) {
    const KEY = 0.036; // 자판 한 번 누르는 시간(초), 클수록 느리다
    const REST = 0.35; // 줄이 바뀔 때 쉬는 시간(초)
    const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
    const TWICE = {9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18}; // 두 번 눌러 만드는 모음 : 먼저 누르는 모음
    const spell = (c) => {
      const code = c.charCodeAt(0) - 0xAC00;
      if (code < 0 || code > 11171) return [c];
      const cho = Math.floor(code / 588);
      const jung = Math.floor((code % 588) / 28);
      const put = (v) => String.fromCharCode(0xAC00 + cho * 588 + v * 28);
      const keys = [CHO[cho]];
      if (jung in TWICE) keys.push(put(TWICE[jung]));
      keys.push(put(jung));
      if (code % 28) keys.push(c);
      return keys;
    };
    $(".mission .w, .mission .w a").contents().filter((i, node) => node.nodeType === 3).each(function () {
      $(this).replaceWith([...this.textContent].map((c) => $("<span class='ch'></span>").text(c)[0]));
    });
    const $title = $(".mission h2");
    const chars = gsap.utils.toArray(".mission .ch");
    const strokes = [];
    let clock = 0.7; // 커서만 깜빡이다가 시작
    chars.forEach((el, i) => {
      if (i && $(el).closest(".w")[0] !== $(chars[i - 1]).closest(".w")[0]) clock += KEY * 1.6;
      if (i && $(el).closest(".ln")[0] !== $(chars[i - 1]).closest(".ln")[0]) clock += REST;
      const keys = spell(el.textContent);
      keys.forEach((key, k) => {
        strokes.push({at: clock, el, key, done: k === keys.length - 1});
        clock += KEY;
      });
    });
    let typed = 0;
    let $caret = $(chars[0]).addClass("caret first");
    const typing = gsap.timeline({
      paused: true,
      onUpdate: () => {
        const now = typing.time();
        while (typed < strokes.length && strokes[typed].at <= now) {
          const {el, key, done} = strokes[typed++];
          if ($caret[0] !== el) $caret.removeClass("caret");
          $caret = $(el).removeClass("first").addClass("caret").toggleClass("on", done).attr("data-key", done ? null : key);
          if (done && el.parentNode.tagName === "A" && !el.nextSibling) el.parentNode.classList.add("on");
        }
        $title.toggleClass("busy", typed > 0 && typed < strokes.length);
      },
    }).to({}, {duration: clock});
    const clearText = () => {
      typing.pause(0);
      typed = 0;
      $title.removeClass("busy").find(".on, .caret").removeClass("on caret");
      $(chars).removeAttr("data-key");
      $caret = $(chars[0]).addClass("caret first");
    };
    ScrollTrigger.create({
      trigger: ".mission h2", start: "top 72%", end: "bottom top",
      onEnter: () => typing.play(),
      onLeave: () => typing.progress(1),
    });
    ScrollTrigger.create({trigger: ".mission h2", start: "top bottom", onLeaveBack: clearText});
    gsap.utils.toArray("[data-drift]").forEach((el) => {
      const d = Number(el.dataset.drift);
      gsap.fromTo(el, {xPercent: -d}, {xPercent: d, ease: "none", scrollTrigger: {trigger: el, start: "top bottom", end: "bottom top", scrub: 0.8}});
    });
    gsap.fromTo(".pair-friend", {yPercent: -22, rotation: -7}, {yPercent: 22, rotation: 7, ease: "none", scrollTrigger: {trigger: ".pair", start: "top bottom", end: "bottom top", scrub: 1}});
    gsap.fromTo(".footer-word span", {yPercent: 70}, {yPercent: 0, ease: "none", scrollTrigger: {trigger: ".footer-word", start: "top bottom", end: "bottom 78%", scrub: 0.6}});
  }

  /* [ 입양 동물 ] */
  new Swiper(".adopt .swiper", {
    slidesPerView: 1.25,
    spaceBetween: 14,
    watchOverflow: true,
    navigation: {prevEl: ".adopt .btn-prev", nextEl: ".adopt .btn-next"},
    breakpoints: {480: {slidesPerView: 1.8, spaceBetween: 16}, 768: {slidesPerView: 2.6, spaceBetween: 20}, 992: {slidesPerView: 3.4, spaceBetween: 20}, 1440: {slidesPerView: 4.2, spaceBetween: 24}},
  });

  /* [ 함께하는 방법 : 마우스를 따라오는 사진 ] */
  if (canHover) {
    const $float = $(".join-float");
    const moveX = gsap.quickTo($float[0], "x", {duration: reduceMotion ? 0 : 0.6, ease: "power3"});
    const moveY = gsap.quickTo($float[0], "y", {duration: reduceMotion ? 0 : 0.6, ease: "power3"});
    $(".join ul").on("mousemove", (e) => {
      moveX(e.clientX);
      moveY(e.clientY);
    }).on("mouseleave", () => $float.removeClass("on"));
    $(".join li").on("mouseenter", function () {
      $float.addClass("on").find("img").removeClass("on").eq($(this).index()).addClass("on");
    });
  }

  /* [ 탭 ] */
  $("[data-tabs]").each(function () {
    const $tabs = $(this).find("[role=tab]");
    const select = (i) => {
      $tabs.each(function (n) {
        const on = n === i;
        $(this).attr({"aria-selected": on, tabindex: on ? 0 : -1});
        $("#" + $(this).attr("aria-controls")).toggleClass("on", on);
      });
    };
    $tabs.on("click", function () {
      select($tabs.index(this));
    }).on("keydown", function (e) {
      const d = {ArrowRight: 1, ArrowLeft: -1}[e.key];
      if (!d) return;
      const i = ($tabs.index(this) + d + $tabs.length) % $tabs.length;
      select(i);
      $tabs.eq(i).trigger("focus");
    });
  });

  /* [ 지부 시설 : 올린 카드가 넓어진다 ] */
  $(".branch-card").on("mouseenter focusin click", function () {
    $(this).addClass("on").siblings().removeClass("on");
  });

  /* [ 스크롤 등장, 숫자 ] */
  const once = (selector, fn, threshold) => {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      fn(en.target);
    }), {threshold});
    document.querySelectorAll(selector).forEach((el) => io.observe(el));
  };
  once(".up", (el) => el.classList.add("on"), 0.12);
  if (!reduceMotion) {
    once("[data-num]", (el) => {
      const n = {v: 0};
      gsap.to(n, {v: Number(el.dataset.num), duration: 1.8, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(n.v))});
    }, 0.6);
  }

  /* [ quick menu ] */
  $(".btn-top, .go-top").on("click", (e) => {
    e.preventDefault();
    window.scrollTo({top: 0, behavior: reduceMotion ? "auto" : "smooth"});
  });

  $win.on("load", () => ScrollTrigger.refresh());
});
