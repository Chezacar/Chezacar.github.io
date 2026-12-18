// Transparent WebGL workcells. Both use the same articulated model and inverse kinematics.
window.createWorkcell = function (canvas) {
  const T = window.AgentGraphics.kit;
  const { RoundedBoxGeometry } = T;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;
  const world = new T.Scene(),
    V = (...args) => new T.Vector3(...args),
    pi = Math.PI,
    tau = 2 * pi;
  const day = false;
  const span = 8.38,
    cam = new T.OrthographicCamera(-span / 2, span / 2, (span * 5) / 12, (-span * 5) / 12, 0.1, 60);
  cam.position.set(2.65, 10.65, 13.1);
  cam.lookAt(0, 0.92, 0);
  const add = (p, m, x = 0, y = 0, z = 0) => {
    p.add(m);
    m.position.set(x, y, z);
    return m;
  };
  const group = (p, ...coords) => add(p, new T.Group(), ...coords);
  function mesh(p, g, m, ...args) {
    const o = add(p, new T.Mesh(g, m), ...args);
    o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial;
    return o;
  }
  const paint = (color, metalness = 0.2, roughness = 0.38) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const lamp = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const casing = paint(0xd5e0ec, 0.36, 0.31),
    enamel = paint(0xf7f9ff, 0.16, 0.28),
    steel = paint(0x92a0b6, 0.85, 0.24),
    black = paint(0x1b2430, 0.53, 0.32),
    rubber = paint(0x0b1018, 0.06, 0.67),
    plate = paint(0x253245, 0.55, 0.47),
    pad = paint(0x111c28, 0.32, 0.63),
    chrome = paint(0xd1e4ed, 0.96, 0.15),
    ice = lamp(0x8df9ff),
    aqua = lamp(0x3be5ef),
    ink = lamp(0x45617e),
    orange = paint(0xff7625, 0.28, 0.26),
    amber = lamp(0xffb569),
    muted = lamp(0x577b91);
  const rotZ = (o, d) => {
    o.rotation.z = d;
    return o;
  };
  const box = (p, m, w, h, d, x, y, z, r = 0) =>
    mesh(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
  const cylinder = (p, m, r, h, x, y, z, rTop = r, N = 24) =>
    mesh(p, new T.CylinderGeometry(rTop, r, h, N), m, x, y, z);
  const disk = (p, m, r, d, x, y, z, n = 20) => {
    let o = cylinder(p, m, r, d, x, y, z, r, n);
    o.rotation.x = pi / 2;
    return o;
  };
  function ring(p, m, r, w, x, y, z, normal = 'y', arc = tau) {
    const o = mesh(p, new T.TorusGeometry(r, w, 6, 48, arc), m, x, y, z);
    if (normal === 'y') o.rotation.x = pi / 2;
    return o;
  }
  function tube(p, m, pts, r = 0.02) {
    let path = new T.CatmullRomCurve3(pts.map((q) => V(...q)));
    return mesh(p, new T.TubeGeometry(path, 16, r, 5, false), m);
  }
  const ball = (p, m, r, ...pos) => mesh(p, new T.SphereGeometry(r, 9, 6), m, ...pos);
  // Softbox reflections in brushed edges and ceramic covers.
  const studio = new T.Scene();
  studio.background = new T.Color(0x303c52);
  for (const [x, y, z, a, b, l] of [
    [-5, 5, 4, 5, 5, 3.8],
    [4, 5, -4, 7, 3, 5],
    [-3, 0.1, -4, 2, 5, 2],
    [4, 0, 3, 2, 5, 1.7],
    [0, 6, 0, 6, 6, 2],
  ]) {
    const o = add(
      studio,
      new T.Mesh(new T.PlaneGeometry(a, b), lamp(new T.Color(l * 0.93, l, l * 1.12))),
      x,
      y,
      z,
    );
    o.lookAt(0, 0, 0);
  }
  const pm = new T.PMREMGenerator(renderer);
  world.environment = pm.fromScene(studio, 0.03, 0.01, 50, { size: 64 }).texture;
  world.environmentIntensity = 0.48;
  pm.dispose();
  studio.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  add(world, new T.HemisphereLight(0xdcecff, 0x6480b5, 0.7));
  const key = add(world, new T.DirectionalLight(0xfff0de, 2.15), -3, 7, 4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 0.1, far: 20 });
  key.shadow.mapSize.set(512, 512);
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.00018;
  add(world, new T.DirectionalLight(0x8ae9ff, 3.65), 2.5, 4, -6);
  add(world, new T.DirectionalLight(0x90abdf, 0.8), -3, 0.5, -1);
  const lerp = (a, b, u) => a + (b - a) * u,
    clip = (x) => Math.max(0, Math.min(1, x));
  function step(t, a, b) {
    const u = clip((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  const sim = group(world),
    arena = group(sim);
  let seed = 1337;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const cyan = day ? 0x007caa : 0x42eaff,
    mint = day ? 0x00936e : 0x52ffba,
    red = day ? 0xe23129 : 0xff5343,
    violet = day ? 0x8444e8 : 0xd292ff;
  const hot = lamp(0xff4937),
    gold = lamp(0xffb22a),
    two = lamp(0xc7abff),
    turq = lamp(0x55efec),
    glow = lamp(0x71ffb3);
  const brass = paint(0xff8832, 0.66, 0.28),
    carbon = paint(0x0a1421, 0.42, 0.33);
  const metal = paint(0x465879, 0.75, 0.36),
    blue = paint(0x205994, 0.52, 0.34);
  const cyanPaint = paint(0x00bedd, 0.4, 0.29),
    ruby = paint(0xfd4e33, 0.3, 0.36),
    lilac = paint(0xa469ff, 0.34, 0.34);
  const still = paint(0x1c3155, 0.48, 0.52);
  function translucent(hex, alpha) {
    return new T.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: alpha,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }
  function view(target, extent, heading, pitch) {
    cam.zoom = span / extent;
    cam.position
      .set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch))
      .multiplyScalar(15)
      .add(target);
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  function arm(cx, cz, scheme) {
    const base = group(sim, cx, 0, cz);
    cylinder(base, black, 0.68, 0.1, 0, 0.054, 0, 0.68);
    cylinder(base, steel, 0.668, 0.045, 0, 0.12, 0, 0.645);
    cylinder(base, black, 0.548, 0.14, 0, 0.209, 0, 0.522);
    cylinder(base, casing, 0.526, 0.242, 0, 0.416, 0, 0.443);
    cylinder(base, black, 0.445, 0.088, 0, 0.574, 0);
    ring(base, scheme, 0.52, 0.013, 0, 0.279, 0);
    ring(base, chrome, 0.45, 0.019, 0, 0.529, 0);
    for (let i = 0; i < 10; i++) {
      let g = group(base);
      g.rotation.y = (i * tau) / 10;
      cylinder(g, black, 0.035, 0.024, 0.6, 0.146, 0, 0.035, 6);
      cylinder(g, chrome, 0.022, 0.026, 0.6, 0.146, 0, 0.022, 6);
    }
    const axis = group(base, 0, 0, 0),
      shoulder = 1.03,
      L = 2.06,
      F = 2.01,
      offset = 1.05;
    cylinder(axis, casing, 0.44, 0.161, 0, 0.692, 0, 0.421);
    box(axis, casing, 0.77, 0.45, 0.682, 0, 0.865, 0, 0.145);
    function joint(parent, r, w, yy = 0) {
      const j = group(parent, 0, yy, 0);
      disk(j, black, r * 0.97, w, 0, 0, 0);
      for (const s of [-1, 1]) {
        let g = group(j);
        if (s < 0) g.rotation.y = pi;
        const z = w / 2;
        disk(g, casing, r, 0.087, 0, 0, z);
        disk(g, steel, r * 0.86, 0.035, 0, 0, z + 0.046);
        disk(g, rubber, r * 0.763, 0.045, 0, 0, z + 0.071);
        disk(g, black, r * 0.685, 0.035, 0, 0, z + 0.1);
        ring(g, chrome, r * 0.695, 0.008, 0, 0, z + 0.106, 'z');
        disk(g, plate, r * 0.48, 0.02, 0, 0, z + 0.119);
        ring(g, scheme, r * 0.51, 0.009, 0, 0, z + 0.123, 'z', pi * 1.63).rotation.z = -0.78;
        disk(g, steel, r * 0.22, 0.015, 0, 0, z + 0.134, 8);
        disk(g, black, r * 0.121, 0.02, 0, 0, z + 0.14, 6);
        for (let k = 0; k < 6; k++)
          disk(
            g,
            rubber,
            r * 0.048,
            0.015,
            r * 0.81 * Math.cos((k * pi) / 3),
            r * 0.81 * Math.sin((k * pi) / 3),
            z + 0.063,
            6,
          );
      }
    }
    function link(parent, len, w, d, slim = false) {
      const g = group(parent);
      box(g, black, w * 0.89, len - 0.19, d * 0.85, 0, len / 2, 0, 0.088);
      box(g, casing, w, len - 0.48, d, 0, len / 2, 0, 0.11);
      for (let s of [-1, 1]) {
        const m = group(g);
        m.rotation.y = s < 0 ? pi : 0;
        box(m, enamel, w * 0.8, len - 0.6, 0.061, 0, len / 2, d / 2 - 0.01, 0.03);
        box(m, steel, 0.024, len - 0.87, 0.01, -w * 0.27, len * 0.5, d / 2 + 0.02, 0.005);
        for (let k = 0; k < 4; k++)
          box(m, black, w * 0.24, 0.017, 0.012, 0.032, 0.45 + k * 0.047, d / 2 + 0.022, 0.005);
        box(m, black, w * 0.27, 0.24, 0.008, 0.038, len - 0.57, d / 2 + 0.026, 0.004);
        box(m, scheme, 0.024, 0.125, 0.009, 0.038, len - 0.57, d / 2 + 0.03, 0.003);
      }
      for (let t of [0.3, len - 0.3]) box(g, steel, w * 1.01, 0.035, d * 1.01, 0, t, 0, 0.017);
      for (let s of [-1, 1])
        tube(
          g,
          rubber,
          [
            [s * w * 0.38, 0.08, -d * 0.33],
            [s * w * 0.64, 0.33, -d * 0.26],
            [s * w * 0.64, len - 0.38, -d * 0.26],
            [s * w * 0.36, len - 0.03, -d * 0.33],
          ],
          0.035,
        );
      return g;
    }
    const upper = group(axis, 0, shoulder, 0),
      lower = group(upper, 0, L, 0);
    link(upper, L, 0.556, 0.568);
    joint(upper, 0.405, 0.66);
    link(lower, F, 0.455, 0.49, true);
    joint(lower, 0.342, 0.595);
    joint(lower, 0.248, 0.425, F);
    const hand = group(sim),
      led = lamp(0x6feaf6);
    cylinder(hand, black, 0.213, 0.19, 0, 0.87, 0);
    cylinder(hand, steel, 0.222, 0.081, 0, 0.756, 0);
    cylinder(hand, led, 0.215, 0.034, 0, 0.698, 0);
    cylinder(hand, casing, 0.234, 0.162, 0, 0.603, 0, 0.208);
    box(hand, black, 1.21, 0.178, 0.323, 0, 0.441, 0, 0.053);
    box(hand, steel, 1.15, 0.052, 0.346, 0, 0.496, 0, 0.021);
    box(hand, plate, 0.316, 0.146, 0.106, 0, 0.438, 0.185, 0.037);
    for (let i of [-1, 1]) {
      disk(hand, rubber, 0.047, 0.02, i * 0.087, 0.438, 0.24);
      disk(hand, i < 0 ? led : chrome, 0.027, 0.012, i * 0.087, 0.438, 0.255);
    }
    const jaws = [];
    for (let s of [-1, 1]) {
      const jaw = group(hand);
      box(jaw, steel, 0.187, 0.139, 0.239, 0, 0.347, 0, 0.026);
      box(jaw, casing, 0.122, 0.406, 0.183, 0, 0.133, 0, 0.033);
      box(jaw, rubber, 0.046, 0.272, 0.188, -s * 0.063, 0.005, 0, 0.013);
      disk(jaw, black, 0.027, 0.014, 0, 0.198, 0.09, 6);
      box(jaw, black, 0.061, 0.122, 0.009, 0, 0.054, 0.094, 0.004);
      jaws.push(jaw);
    }
    function pose(x, y, z, gap) {
      hand.position.set(x, y, z);
      const dx = cx - x,
        dz = z - cz,
        d = Math.hypot(dx, dz),
        h = y + offset - shoulder;
      if (Math.hypot(d, h) > L + F + 0.001) throw new Error('reach ' + Math.hypot(d, h));
      const el = Math.acos(T.MathUtils.clamp((d * d + h * h - L * L - F * F) / (2 * L * F), -1, 1));
      const q = Math.atan2(h, d) + Math.atan2(F * Math.sin(el), L + F * Math.cos(el));
      axis.rotation.y = Math.atan2(dz, dx);
      upper.rotation.z = pi / 2 - q;
      lower.rotation.z = el;
      jaws[0].position.x = -gap / 2 - 0.086;
      jaws[1].position.x = gap / 2 + 0.086;
    }
    return (x, y, z, yaw, gap) => {
      pose(x, y, z, gap);
      hand.rotation.y = yaw;
    };
  }
  const left = arm(-2.37, -0.96, aqua),
    right = arm(2.37, -0.96, gold);
  const base = group(arena),
    Z = 0.48;
  const grip = 0.91,
    seat = 0.296,
    stop = 0.803,
    low = 0.103;
  const spent = paint(0x6b7d95, 0.63, 0.27);
  const rackX = 2.35,
    rackZ = 1.13,
    tx = -1.267,
    tz = -0.47;
  const powered = lamp(0x407389),
    blip = lamp(0x78ffff),
    cool = lamp(0xb9f5ff);
  box(base, black, 6.69, 0.297, 4.46, 0, -0.253, 0.04, 0.142);
  box(base, metal, 6.81, 0.083, 4.56, 0, -0.147, 0.04, 0.04);
  box(base, plate, 6.855, 0.136, 4.61, 0, -0.068, 0.04, 0.062);
  for (let k = -12; k <= 12; k++) box(base, ink, 0.006, 0.002, 4.19, k * 0.26, 0, 0.04);
  for (let k = -8; k <= 8; k++) box(base, ink, 6.51, 0.002, 0.006, 0, 0, k * 0.26 + 0.04);
  for (let s of [-1, 1])
    for (let f of [-1, 1]) {
      const x = s * 3.221,
        z = f * 2.1 + 0.04;
      cylinder(base, black, 0.095, 0.013, x, 0.001, z);
      cylinder(base, steel, 0.065, 0.018, x, 0.002, z, 0.065, 6);
    }
  for (let s of [-1, 1]) {
    box(base, carbon, 2.07, 0.178, 0.018, s * 1.86, -0.154, 2.34, 0.009);
    box(base, powered, 1.78, 0.039, 0.022, s * 1.86, -0.154, 2.35);
    box(base, black, 0.22, 0.014, 3.29, s * 3.147, 0.004, 0.04);
    for (let j = 0; j < 10; j++) box(base, metal, 0.153, 0.02, 0.174, s * 3.147, 0.012, -1.38 + j * 0.313);
    for (let j = 0; j < 6; j++)
      box(base, powered, 0.034, 0.008, 0.141, s * (1.42 + j * 0.187), 0.012, 1.962).rotation.y = -0.5;
  }
  const supply = group(base);
  for (const [x, z, r] of [
    [rackX, rackZ, 0.71],
    [-rackX, rackZ, 0.71],
    [tx, tz, 0.439],
  ]) {
    const rack = x > 0 ? supply : base;
    cylinder(rack, black, r, 0.05, x, 0.026, z, r, 12);
    cylinder(rack, metal, r * 0.916, 0.052, x, 0.076, z, r * 0.878, 12);
    ring(rack, x > 0 ? gold : aqua, r * 0.794, 0.013, x, 0.105, z);
    for (let j = 0; j < 4; j++) {
      const o = group(rack, x, 0, z);
      o.rotation.y = (j * pi) / 2;
      box(o, carbon, r * 0.23, 0.11, 0.087, r * 0.86, 0.067, 0, 0.018);
    }
  }
  const socket = group(base, 0, 0, Z);
  cylinder(socket, black, 1.31, 0.19, 0, 0.108, 0, 1.31, 16);
  cylinder(socket, steel, 1.28, 0.08, 0, 0.23, 0, 1.24, 16);
  cylinder(socket, rubber, 1.16, 0.057, 0, 0.269, 0, 1.16, 16);
  ring(socket, powered, 1.205, 0.02, 0, 0.268, 0);
  ring(socket, black, 0.99, 0.098, 0, 0.36, 0);
  ring(socket, steel, 0.96, 0.045, 0, 0.421, 0);
  ring(socket, plate, 0.799, 0.166, 0, 0.472, 0);
  ring(socket, black, 0.697, 0.12, 0, 0.637, 0);
  ring(socket, chrome, 0.707, 0.048, 0, 0.724, 0);
  ring(socket, powered, 0.851, 0.023, 0, 0.627, 0);
  for (let j = 0; j < 24; j++) {
    const f = group(socket);
    f.rotation.y = (j * tau) / 24;
    box(f, j % 3 ? metal : steel, 0.126, 0.258, 0.069, 0, 0.493, 0.913, 0.023);
    box(f, powered, 0.082, 0.052, 0.034, 0, 0.536, 0.957, 0.008);
    if (j % 3 === 0) {
      cylinder(f, carbon, 0.094, 0.067, 0, 0.301, 1.1, 0.094, 6);
      cylinder(f, chrome, 0.054, 0.073, 0, 0.305, 1.1, 0.054, 6);
    }
  }
  // Two notches in the collar accept the locking pins. The groove below it allows a quarter turn.
  function sector(p, inner, outer, h, y, from, to, m) {
    const profile = new T.Shape();
    profile.absarc(0, 0, outer, from, to, false);
    profile.absarc(0, 0, inner, to, from, true);
    profile.closePath();
    const arc = mesh(
      p,
      new T.ExtrudeGeometry(profile, { depth: h, bevelEnabled: false, curveSegments: 48 }),
      m,
      0,
      y,
      0,
    );
    arc.rotation.x = -pi / 2;
    return arc;
  }
  for (let j = 0; j < 2; j++) {
    const angle = j * pi;
    sector(socket, 0.4, 0.73, 0.135, 0.664, 0.21 + angle, pi - 0.21 + angle, spent);
    sector(socket, 0.49, 0.519, 0.009, 0.798, 0.215 + angle, pi - 0.215 + angle, blip);
    for (let s of [-1, 1]) box(socket, blip, 0.19, 0.009, 0.039, j ? -0.511 : 0.511, 0.8, s * 0.139);
  }
  const bolt = group(socket, -0.84, 0, 0.88);
  cylinder(bolt, black, 0.188, 0.292, 0, 0.32, 0, 0.18, 10);
  cylinder(bolt, chrome, 0.133, 0.099, 0, 0.492, 0, 0.133, 6);
  cylinder(bolt, rubber, 0.081, 0.015, 0, 0.541, 0, 0.081, 6);
  const lockLed = lamp(0xfd5a33);
  ring(bolt, lockLed, 0.16, 0.023, 0, 0.47, 0);
  const latch = group(socket);
  for (let f of [-1, 1]) {
    const a = group(latch);
    a.rotation.y = f > 0 ? pi : 0;
    box(a, black, 0.4, 0.37, 0.22, 0, 0.666, 0.927, 0.04);
    box(a, steel, 0.351, 0.155, 0.25, 0, 0.81, 0.878, 0.033);
    box(a, powered, 0.193, 0.064, 0.009, 0, 0.786, 1.009);
  }
  function cartridge(chassis, m) {
    const g = group(sim);
    cylinder(g, black, 0.353, 0.486, 0, 0.245, 0);
    for (let s of [-1, 1]) {
      box(g, chassis, 0.219, 0.174, 0.133, s * 0.459, 0.087, 0, 0.022);
      box(g, m, 0.154, 0.037, 0.138, s * 0.465, 0.09, 0);
    }
    for (let j = 0; j < 12; j++) {
      let o = group(g);
      o.rotation.y = (pi * j) / 6;
      box(o, m, 0.067, 0.232, 0.022, 0, 0.299, 0.35, 0.007);
    }
    cylinder(g, black, 0.594, 0.097, 0, 0.55, 0, 0.582, 24);
    cylinder(g, chassis, 0.563, 0.135, 0, 0.656, 0, 0.551, 24);
    ring(g, m, 0.552, 0.022, 0, 0.705, 0);
    box(g, chassis, 0.724, 0.346, 0.644, 0, 0.891, 0, 0.063);
    for (let j of [-1, 1]) {
      box(g, black, 0.411, 0.139, 0.016, 0, 0.897, j * 0.322, 0.008);
      for (let k = -1; k < 2; k++) box(g, m, 0.062, 0.077, 0.022, k * 0.1, 0.898, j * 0.322);
    }
    cylinder(g, carbon, 0.217, 0.05, 0, 1.067, 0, 0.211, 12);
    ring(g, m, 0.166, 0.02, 0, 1.092, 0);
    box(g, m, 0.206, 0.009, 0.035, 0.033, 1.099, 0);
    return g;
  }
  const old = cartridge(spent, hot),
    fresh = cartridge(orange, gold);
  const wrench = group(sim);
  cylinder(wrench, steel, 0.072, 0.37, 0, 0.189, 0, 0.072, 6);
  cylinder(wrench, black, 0.193, 0.172, 0, 0.419, 0, 0.161);
  cylinder(wrench, blue, 0.23, 0.303, 0, 0.61, 0, 0.219);
  ring(wrench, aqua, 0.221, 0.024, 0, 0.696, 0);
  box(wrench, casing, 0.437, 0.37, 0.446, 0, 0.907, 0, 0.06);
  box(wrench, black, 0.233, 0.207, 0.015, 0, 0.907, 0.224, 0.007);
  box(wrench, aqua, 0.149, 0.051, 0.02, 0, 0.953, 0.225);
  const target = group(sim, 0, 0, Z);
  const guide = lamp(cyan);
  const haloMat = translucent(cyan, 0.11);

  for (const s of [-1, 1]) {
    const g = group(target);
    g.rotation.y = s === 1 ? 0 : pi;
    box(g, guide, 0.386, 0.022, 0.033, 0.809, 0.86, 0);
    box(g, haloMat, 0.069, 1.13, 0.143, 0.566, 1.398, 0);
    for (let i = 0; i < 6; i++) box(g, guide, 0.054, 0.054, 0.047, 0.576, 0.957 + 0.165 * i, 0);
  }
  const dial = group(sim, 0, 0, Z);
  for (let j = 0; j < 2; j++) {
    const g = group(dial);
    g.rotation.y = j * pi;
    ring(g, guide, 0.965, 0.022, 0, 0, 0, 'y', 1.965);
    const head = mesh(g, new T.ConeGeometry(0.088, 0.206, 10), guide, 0.965, 0, 0);
    head.rotation.x = -pi / 2;
  }
  const energy = group(sim, 0, 0.04, Z);
  const wave = lamp(mint);
  wave.transparent = true;
  for (let j = 0; j < 3; j++) ring(energy, wave, 1.01 + j * 0.148, 0.014, 0, j * 0.027, 0);
  const motes = Array.from({ length: 56 }, (_, i) => {
    const dot = ball(sim, i % 4 === 0 ? gold : glow, 0.025 + rand() * 0.02, 0, 0, 0);
    const a = i * 2.4;
    return { dot, x: Math.sin(a), z: Math.cos(a), speed: 0.44 + rand() * 0.82 };
  });
  const light = add(sim, new T.PointLight(0x15ffd0, 0, 3.85), 0, 1.25, Z + 0.37);
  const plans = [group(sim), group(sim)];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 25; j++) {
      const u = j / 25;
      ball(
        plans[i],
        i ? gold : aqua,
        0.024,
        i ? rackX * (1 - u) : -rackX * u,
        (i ? 1.39 : 1.65) + 0.75 * Math.sin(pi * u),
        lerp(Z, rackZ, i ? 1 - u : u),
      );
    }
  }
  function draw(t) {
    const test = t >= 17.55;
    const a = test ? -0.56 : 0;
    const time = test ? t - 17.55 : t;
    const local = test ? time * 1.22 : time;
    const s = (x, y) => step(local, x, y);
    const proc = test ? local + 2.16 * s(4.06, 5.73) : local;
    const k = (x, y) => step(proc, x, y);
    const start = test ? 0.45 : 0;
    const rightX = test ? 1.97 : rackX,
      rightZ = test ? 1.52 : rackZ;
    supply.position.x = rightX - rackX;
    supply.position.z = rightZ - rackZ;
    const dest = V(-0.84, 0, 0.88).applyAxisAngle(V(0, 1, 0), a);
    socket.rotation.y = a;
    target.rotation.y = a;
    const off = seat + grip;
    const oldYaw = a + (pi / 2) * (1 - s(1.07, 1.94));
    const away = s(2.42, 3.94),
      drop = s(3.72, 4.48);
    const extract = lerp(off, 2.35, s(1.96, 2.72)) - (2.35 - grip - low) * drop;
    old.position.set(-rackX * away, extract - grip, lerp(Z, rackZ, away));
    old.rotation.y = oldYaw;
    const out = s(4.78, 5.44),
      toTool = s(5.48, 6.67),
      desc = s(6.55, 7.19);
    const lift = k(8.07, 9.22);
    const reach = k(9.82, 11.01),
      tight = k(11.32, 12.1),
      up = k(12.12, 12.85);
    const toolY = low + grip + 0.994 * lift + (0.547 - low - 0.994) * k(10.99, 11.32) + 0.638 * up;
    const toolX = lerp(tx, dest.x, reach),
      toolZ = lerp(tz, Z + dest.z, reach);
    wrench.position.set(toolX, toolY - grip, toolZ);
    wrench.rotation.y = pi * 1.5 * tight;
    const leftY = extract + 0.794 * (1 - s(0.13, 0.82)) + 1.02 * (out - desc);
    const gap = 0.724 + 0.226 * (1 - s(0.78, 1.07) + s(4.48, 4.76)) - 0.513 * s(7.19, 7.59);
    if (local < 7.59)
      left(lerp(old.position.x, tx, toTool), leftY, lerp(old.position.z, tz, toTool), oldYaw * (1 - toTool), gap);
    else left(toolX, toolY, toolZ, wrench.rotation.y, 0.437);
    // The first two rollouts terminate on a key collision and an unlocked spring return.
    const inwards = s(2.81, 4.09);
    const engaged = k(6.48, 7.28),
      recoil = test ? 0 : k(7.4, 8.03) - k(8.27, 8.91);
    const twist = k(8.96, 9.83);
    const wrong = test ? 0 : 0.526 * (s(4.17, 4.95) - s(5.18, 5.68));
    const height = lerp(low, 1.329, s(1.32, 2.64)) - wrong - (1.329 - seat) * (engaged - recoil);
    const align = test ? s(2.63, 4.17) : s(5.64, 6.48);
    const yaw = lerp(-pi / 2 + start, a, align) + (pi / 2) * twist;
    fresh.position.set(rightX * (1 - inwards), height, lerp(rightZ, Z, inwards));
    fresh.rotation.y = yaw;
    const retreat = k(10.51, 11.55);
    right(
      fresh.position.x + 1.61 * retreat,
      height + grip + 0.974 * (1 - s(0.25, 1.06)) + 0.77 * k(10.04, 10.68),
      fresh.position.z - 0.71 * retreat,
      yaw,
      0.724 + 0.236 * (1 - s(1.06, 1.32) + k(9.83, 10.07)),
    );
    const jam = !test && local > 4.86 && local < 5.68;
    const slip = !test && local > 7.52 && local < 8.91;
    const success = proc > 12.08;
    for (const [i, line] of plans.entries()) {
      const q = i === 0 ? away : inwards;
      line.visible = local > 0.21 && q < 0.99;
      const n = step(local, 0.21, 1.21);
      if (line.visible)
        line.children.forEach((dot, j) => {
          dot.visible = j / line.children.length > q && j / line.children.length < n;
          dot.scale.setScalar(1.1 + 0.56 * Math.cos(j * 0.54 - t * 8));
        });
    }
    const color = jam ? red : slip ? (day ? 0xba5400 : 0xffaa31) : twist > 0.97 ? mint : cyan;
    target.visible = local > 3.52 && proc < 9.02;
    guide.color.set(color);
    blip.color.set(jam ? 0xff332b : slip ? 0xff982b : 0x6bfbff);
    haloMat.color.set(color);
    dial.visible =
      (local > 1 && local < 2.39) ||
      (local > (test ? 2.72 : 5.55) && proc < 6.91) ||
      (proc > 8.63 && proc < 10.05);
    dial.position.y = local < 2.39 ? 1.22 : height + 0.83;
    dial.rotation.y = local < 2.39 ? oldYaw : yaw;
    powered.color.set(success ? 0x4bffc4 : jam ? 0xff4736 : slip ? 0xff9038 : twist > 0.98 ? 0x73e7ff : 0x416995);
    lockLed.color.set(success ? 0x48ffb7 : proc > 10.8 ? 0xffaa29 : 0xeb5231);
    light.color.set(jam ? 0xff3400 : slip ? 0xff9012 : 0x12ffc1);
    light.intensity = jam || slip ? 2.78 : success ? 3.6 : 0;
    const pulse = k(12.02, 13.48);
    energy.visible = success;
    energy.scale.setScalar(0.76 + 2.074 * pulse);
    wave.opacity = 1 - pulse;
    for (const { dot, x, z, speed } of motes) {
      dot.visible = success;
      const r = 0.89 + 1.27 * pulse * speed;
      dot.position.set(r * x, 0.701 + speed * (2.18 * pulse - 0.66 * pulse * pulse), Z + r * z);
      dot.scale.setScalar(Math.sin(pi * pulse) ** 0.5);
    }
  }
  const holo = new T.ShaderMaterial({
    uniforms: { pale: { value: day ? 1 : 0 } },
    vertexShader: `varying vec3 n; varying vec3 pos;
 void main(){ vec4 v=vec4(position,1.);vec3 nm=normal;
 #ifdef USE_INSTANCING
 v=instanceMatrix*v;nm=mat3(instanceMatrix)*nm;
 #endif
 n=normalize(normalMatrix*nm);pos=(modelMatrix*v).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*v; }`,
    fragmentShader: `varying vec3 n; varying vec3 pos; uniform float pale;
 void main(){
  float rim=pow(1.-abs(n.z),1.55);
  vec3 line=abs(fract(pos*5.+.5)-.5)/max(fwidth(pos*5.),vec3(.00001));
  float grid=1.-min(1.,min(line.x,min(line.y,line.z)));
  float luma=clamp(.22+.9*rim+.13*dot(n,normalize(vec3(.1,1.,.6)))+.22*grid,.03,1.);
  vec3 c=mix(vec3(.008,.063,.146),vec3(.20,.99,1.),luma);
  if(pale>.5)c=mix(vec3(.88,.984,1.),vec3(.015,.26,.65),luma);
  gl_FragColor=vec4(c,1.); }`,
  });
  // The two views share a scene, but retain separate joint poses and lighting.
  // Each viewport has a transparent clear color. Geometry stays inside its bounds.
  const unit = 432,
    height = 360,
    stride = 648;
  renderer.setSize(stride + unit, height, false);
  renderer.autoClear = false;
  function viewport(x, y, w, pose, heading, blueprint) {
    draw(pose);
    view(V(0, 1.22, 0.07), 8.47, heading, 0.495);
    world.overrideMaterial = blueprint ? holo : null;
    renderer.setViewport(x, y, w, (w * height) / unit);
    renderer.shadowMap.autoUpdate = !blueprint;
    renderer.render(world, cam);
  }
  function render(t, light) {
    const delivered = t >= 24.7;
    let physical = t < 4.94 ? t : t < 5.78 ? 4.94 + (0.05 * (t - 4.94)) / 0.84 : Math.min(t - 0.79, 8.05);
    if (delivered) physical = 18.05 + Math.max(0, t - 26.46) * 1.045;
    const twin =
      t < 9.5
        ? 3.75
        : t < 13.5
          ? 4.22 + (t - 9.5) * 0.968
          : t < 18.3
            ? 8.05
            : t < 24.7
              ? 4.2 + (t - 18.3) * 1.28
              : Math.min(27.2, physical + 0.43);
    holo.uniforms.pale.value = light ? 1 : 0;
    renderer.clear();
    viewport(0, 0, unit, physical, 0.21 * Math.cos(t * 0.53), false);
    if (t >= 19.24 && t < 24.7) {
      // Representative randomized workcells during batched policy updates.
      for (let i = 0; i < 4; i++) {
        const attempt = (t - 19.24 + i * 1.47) % 5.8;
        const sample = i === 3 ? 19.5 + attempt : 3.74 + attempt * 1.41;
        viewport(
          stride + ((i % 2) * unit) / 2,
          (Math.floor(i / 2) * height) / 2,
          unit / 2,
          sample,
          (i - 1.5) * 0.227,
          true,
        );
      }
    } else {
      viewport(stride, 0, unit, twin, -0.23 * Math.cos(t * 0.52), true);
    }
  }
  return render;
};
window.dispatchEvent(new Event('agent-model-ready'));
