import { detail } from "./detail";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";

/** Procedural armored infantry model. The same geometry is reused across players. */
const templates = new Map<number, T.Group>();
export function createSoldier(team: number) {
  if (!templates.has(team)) templates.set(team, build(team));
  const model = templates.get(team)!.clone();
  model.userData.leftLeg = model.getObjectByName("left");
  model.userData.rightLeg = model.getObjectByName("right");
  model.userData.torso = model.getObjectByName("torso");
  model.userData.arms = [
    model.getObjectByName("arm-1"),
    model.getObjectByName("arm1"),
  ];
  model.userData.equipment = model.getObjectByName("equipment");
  model.userData.stance = model.getObjectByName("stance");
  model.userData.head = model.getObjectByName("head");
  model.userData.gait = model.userData.phase = 0;
  return model;
}

function build(team: number) {
  const root = new T.Group(),
    V = T.Vector3;
  const slate = team ? 0x766c60 : 0x555f69,
    web = team ? 0x544d42 : 0x38414b,
    rubber = 0x20232b,
    black = 0x10141b,
    edge = 0x70747a,
    accent = team ? 0xb43b22 : 0x19588f;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  let seed = 21;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = team ? "#827c71" : "#6b7278";
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 560; i++) {
    c.fillStyle = (
      team
        ? ["#554e48", "#a39d90", "#736859", "#433f39"]
        : ["#454952", "#97999a", "#62666b", "#333c46"]
    )[i % 4];
    let x = rand() * 512,
      y = rand() * 512;
    for (let j = 0; j < 7; j++) {
      for (const dx of [-512, 0, 512])
        for (const dy of [-512, 0, 512]) {
          c.beginPath();
          c.ellipse(x + dx, y + dy, 12, 5, j * 0.4, 0, Math.PI * 2);
          c.fill();
        }
      x += rand() * 22 - 9;
      y += rand() * 14 - 6;
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const fabric = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.92,
    normalMap: detail("denim_fabric_nor_gl", 2),
    normalScale: new T.Vector2(0.47, 0.47),
  });
  const kit = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.16,
    normalMap: detail("denim_fabric_nor_gl"),
    normalScale: new T.Vector2(0.18, 0.18),
  });

  kit.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `
 #include <normal_fragment_maps>
 float weave=texture2D(normalMap,vNormalMapUv*vec2(2.,3.)).g;
 diffuseColor.rgb*=clamp(.65+.7*weave,.72,1.22);
 `,
    );
  };
  const glass = new T.MeshPhysicalMaterial({
    color: team ? 0xe18432 : 0x16b9cd,
    metalness: 0.78,
    roughness: 0.15,
    clearcoat: 1,
    envMapIntensity: 1.55,
    emissive: team ? 0x411503 : 0x004556,
  });
  const group = (
    parent: T.Group,
    name: string,
    x: number,
    y: number,
    z: number,
  ) => {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  function add(
    g: T.Group,
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    mat: T.Material = kit,
  ) {
    const a = geo.attributes.position,
      colors = [],
      t = new T.Color(color);
    for (let i = 0; i < a.count; i++) {
      const f =
        (geo.userData.shade?.[i] ?? 1) *
        (0.92 + 0.08 * geo.attributes.normal.getY(i));
      colors.push(t.r * f, t.g * f, t.b * f);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function panel(
    g: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    r = 0.012,
  ) {
    return add(
      g,
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      x,
      y,
      z,
      col,
    );
  }
  function oval(
    g: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    mat: T.Material = kit,
  ) {
    return add(
      g,
      new T.SphereGeometry(1, 18, 12).scale(w, h, d),
      x,
      y,
      z,
      col,
      mat,
    );
  }
  // Cross sections follow the body. Stagger creases and darken the fabric inside each fold.
  function form(
    g: T.Group,
    x: number,
    y: number,
    z: number,
    rows: number[][],
    color: number,
    mat: T.Material = kit,
    crease = 0,
    n = 20,
  ) {
    const p = [],
      uv = [],
      idx = [],
      shade = [];
    for (let j = 0; j < rows.length; j++) {
      const [height, w, d, offset = 0, light = 1] = rows[j];
      for (let i = 0; i <= n; i++) {
        const a = (i * Math.PI * 2) / n,
          k = j * (n + 1) + i;
        const wave =
          crease *
          Math.sin(3 * a + j * 1.7) *
          Math.sin((Math.PI * j) / (rows.length - 1));
        p.push(
          Math.sin(a) * (w + wave),
          height + wave * 0.85,
          Math.cos(a) * (d + wave) + offset,
        );
        uv.push(i / n, j / (rows.length - 1));
        shade.push(light + wave * 5);
        if (i < n && j) idx.push(k - n - 1, k - n, k, k - n, k + 1, k);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    geo.userData.shade = shade;
    return add(g, geo, x, y, z, color, mat);
  }
  function cable(g: T.Group, points: number[][], r: number, col: number) {
    return add(
      g,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map(([x, y, z]) => new V(x, y, z))),
        points.length * 3,
        r,
        6,
        false,
      ),
      0,
      0,
      0,
      col,
    );
  }
  const camo = 0xc4c9cf;
  form(
    root,
    0,
    0,
    0,
    [
      [0.77, 0, 0],
      [0.82, 0.21, 0.139],
      [0.96, 0.183, 0.135, 0, 0.54],
      [1.02, 0.216, 0.155],
      [1.07, 0.2, 0.14, 0, 0.47],
      [1.33, 0.25, 0.16],
      [1.43, 0.24, 0.14],
      [1.49, 0.1, 0.09],
    ],
    camo,
    fabric,
    0.009,
  );
  oval(root, 0, 0.848, 0, 0.219, 0.145, 0.151, camo, fabric);
  form(
    root,
    0,
    0,
    0,
    [
      [0.884, 0.214, 0.15],
      [0.89, 0.232, 0.17],
      [0.977, 0.234, 0.166],
      [0.982, 0.2, 0.148],
    ],
    rubber,
  );
  panel(root, 0, 0.932, -0.17, 0.115, 0.074, 0.025, edge);
  panel(root, 0, 0.932, -0.186, 0.086, 0.049, 0.012, rubber);
  panel(root, 0, 1.259, 0, 0.44, 0.403, 0.35, web, 0.065);
  panel(root, 0, 1.277, -0.159, 0.363, 0.34, 0.078, slate, 0.038);
  for (let i = 0; i < 6; i++)
    panel(root, 0, 1.134 + i * 0.042, -0.201, 0.35, 0.024, 0.014, web, 0.003);
  panel(root, 0, 1.359, -0.216, 0.164, 0.062, 0.022, rubber);
  for (let i = -1; i <= 1; i++)
    panel(
      root,
      i * 0.03,
      1.36,
      -0.23,
      0.017,
      0.041,
      0.005,
      i ? edge : accent,
      0,
    ).rotation.z = -0.42;
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.123;
    panel(root, x, 1.135, -0.229, 0.115, 0.18, 0.079, web, 0.015);
    panel(root, x, 1.18, -0.266, 0.106, 0.08, 0.019, slate);
    panel(root, x, 1.122, -0.277, 0.037, 0.119, 0.012, rubber, 0.003);
    panel(root, x, 1.117, -0.285, 0.044, 0.035, 0.01, edge, 0.003);
  }
  panel(root, 0, 1.237, 0.185, 0.366, 0.406, 0.139, rubber, 0.045);
  panel(root, 0, 1.22, 0.25, 0.307, 0.36, 0.113, slate, 0.04);
  panel(root, 0, 1.162, 0.307, 0.266, 0.176, 0.052, web, 0.019);
  for (let i = 0; i < 4; i++)
    panel(root, 0, 1.1 + 0.04 * i, 0.336, 0.25, 0.021, 0.01, slate, 0.002);
  panel(root, 0, 1.344, 0.31, 0.16, 0.056, 0.013, rubber);
  panel(root, 0, 1.344, 0.319, 0.115, 0.02, 0.008, accent);
  for (const s of [-1, 1]) {
    panel(root, s * 0.134, 0.931, -0.139, 0.091, 0.092, 0.061, web).rotation.y =
      -s * 0.48;
    panel(root, s * 0.224, 0.932, 0.021, 0.084, 0.144, 0.127, web);
    panel(root, s * 0.24, 0.963, 0.021, 0.067, 0.053, 0.133, slate);
    panel(
      root,
      s * 0.139,
      1.404,
      -0.106,
      0.084,
      0.19,
      0.128,
      web,
      0.025,
    ).rotation.x = 0.48;
    panel(root, s * 0.139, 1.387, -0.191, 0.089, 0.056, 0.036, rubber);
    panel(root, s * 0.139, 1.387, -0.211, 0.064, 0.03, 0.01, edge, 0.003);
    cable(
      root,
      [
        [s * 0.116, 1.3, -0.225],
        [s * 0.16, 1.432, -0.151],
        [s * 0.164, 1.474, 0.008],
        [s * 0.175, 1.403, 0.188],
      ],
      0.01,
      rubber,
    );
    panel(root, s * 0.106, 1.237, 0.318, 0.032, 0.346, 0.023, rubber);
  }
  cable(
    root,
    [
      [-0.19, 1.3, 0.19],
      [-0.198, 1.494, 0.212],
      [-0.214, 1.713, 0.243],
    ],
    0.005,
    black,
  );
  const head = group(root, "head", 0, 1.487, -0.041);
  oval(head, 0, 0.14, 0, 0.122, 0.177, 0.135, rubber);
  for (let i = 0; i < 5; i++) {
    const r = 0.181 - i * 0.013;
    form(
      head,
      0,
      0.021 * i,
      0,
      [
        [-0.048, r * 0.79, r * 0.89, 0, 0.42],
        [-0.023, r, r * 1.1],
        [0.003, r * 1.02, r * 1.08],
        [0.018, r * 0.85, r, 0, 0.48],
      ],
      i % 2 ? web : slate,
      kit,
      0.005,
      32,
    ).rotation.z = Math.sin(i * 4) * 0.12;
  }
  oval(head, 0, 0.161, -0.056, 0.107, 0.116, 0.107, 0xac7355);
  oval(head, 0, 0.163, -0.156, 0.021, 0.032, 0.021, 0xc88966);
  oval(head, 0, 0.121, -0.152, 0.037, 0.006, 0.007, 0x563832);
  oval(head, 0, 0.101, -0.121, 0.064, 0.034, 0.033, 0x845d49);
  form(
    head,
    0,
    0,
    0,
    [
      [0.213, 0.147, 0.162],
      [0.241, 0.154, 0.175],
      [0.294, 0.145, 0.164],
      [0.339, 0.116, 0.132],
      [0.366, 0.075, 0.088],
      [0.378, 0, 0],
    ],
    slate,
    kit,
    0.001,
    32,
  );
  form(
    head,
    0,
    0,
    0,
    [
      [0.206, 0.143, 0.163],
      [0.22, 0.159, 0.186],
      [0.233, 0.156, 0.182],
    ],
    rubber,
  );
  panel(head, 0, 0.293, -0.168, 0.078, 0.088, 0.028, rubber);
  panel(head, 0, 0.291, -0.186, 0.05, 0.058, 0.017, edge);
  panel(head, 0, 0.297, -0.198, 0.033, 0.026, 0.008, black);
  for (const s of [-1, 1]) {
    oval(head, s * 0.133, 0.19, 0.002, 0.042, 0.076, 0.056, black);
    oval(head, s * 0.154, 0.19, 0.002, 0.028, 0.064, 0.047, web);
    panel(head, s * 0.171, 0.199, 0, 0.02, 0.07, 0.041, slate);
    panel(head, s * 0.145, 0.26, 0, 0.026, 0.044, 0.163, rubber).rotation.x =
      -0.11;
    for (let i = -1; i <= 1; i++)
      oval(head, s * 0.16, 0.263, i * 0.048, 0.006, 0.008, 0.008, edge);
    cable(
      head,
      [
        [s * 0.134, 0.168, 0.006],
        [s * 0.108, 0.103, -0.063],
        [s * 0.062, 0.068, -0.113],
        [0, 0.067, -0.134],
      ],
      0.014,
      rubber,
    );
  }

  for (const s of [-1, 1]) {
    cable(
      head,
      [
        [s * 0.069, 0.242, -0.163],
        [s * 0.071, 0.312, -0.124],
        [s * 0.061, 0.359, -0.047],
        [s * 0.066, 0.351, 0.061],
        [s * 0.083, 0.282, 0.126],
      ],
      0.005,
      web,
    );
    for (let j = 0; j < 3; j++)
      panel(
        head,
        s * 0.111,
        0.287 + j * 0.013,
        -0.089 + j * 0.012,
        0.029,
        0.006,
        0.014,
        rubber,
        0.002,
      ).rotation.y = -s * 0.85;
    oval(head, s * 0.084, 0.261, -0.14, 0.009, 0.009, 0.009, edge);
  }
  const visor = (rim: boolean) => {
    const pos = [],
      uv = [],
      idx = [];
    for (let j = 0; j <= 6; j++)
      for (let i = 0; i <= 32; i++) {
        const u = (i - 16) / 16,
          v = j / 6,
          k = j * 33 + i;
        const x = u * (rim ? 0.144 : 0.134);
        const notch = 0.028 * Math.exp(-u * u * 35);
        pos.push(
          x,
          0.201 +
            (v - 0.5) * (rim ? 0.099 : 0.079) * (1 - 0.18 * u * u) +
            notch * (1 - v),
          -0.196 +
            0.092 * u * u +
            0.013 * (v - 0.5) ** 2 +
            (rim ? 0.006 : -0.01),
        );
        uv.push(i / 32, v);
        if (i && j) idx.push(k - 34, k - 1, k, k - 34, k, k - 33);
      }
    const geo = new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    add(head, geo, 0, 0, 0, rim ? black : 0xffffff, rim ? kit : glass);
  };
  visor(true);
  visor(false);
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 float band=dot(normalize(vViewPosition),normal);
 outgoingLight*=.22+.46*smoothstep(.72,1.,band);
 #include <opaque_fragment>`,
    );
  };
  cable(
    head,
    [
      [-0.14, 0.239, -0.091],
      [-0.084, 0.247, -0.17],
      [0, 0.25, -0.19],
      [0.084, 0.247, -0.17],
      [0.14, 0.239, -0.091],
    ],
    0.009,
    edge,
  );
  cable(
    head,
    [
      [0.157, 0.17, -0.017],
      [0.15, 0.12, -0.136],
      [0.09, 0.112, -0.191],
      [0.045, 0.119, -0.2],
    ],
    0.005,
    black,
  );
  oval(head, 0.046, 0.119, -0.2, 0.022, 0.011, 0.011, rubber);
  for (const s of [-1, 1]) {
    const arm = group(root, "arm" + s, s * 0.236, 1.386, 0);
    const elbow = new V(s * 0.094, -0.272, s > 0 ? -0.112 : -0.197);
    const hand = new V(
      (s > 0 ? 0.117 : 0.091) - s * 0.236,
      -0.127,
      s > 0 ? -0.346 : -0.596,
    );
    function sleeve(a: T.Vector3, b: T.Vector3, r: number) {
      const h = a.distanceTo(b);
      const m = form(
        arm,
        a.x,
        a.y,
        a.z,
        [
          [0, 0, 0],
          [0.04, r, r],
          [h * 0.26, r * 1.04, r],
          [h * 0.47, r * 0.92, r * 0.92],
          [h * 0.55, r, r],
          [h * 0.61, r * 0.84, r * 0.84, 0, 0.52],
          [h * 0.68, r, r],
          [h * 0.74, r * 0.8, r * 0.8, 0, 0.58],
          [h * 0.83, r * 0.94, r * 0.94],
          [h, r * 0.74, r * 0.74],
          [h + 0.024, 0, 0],
        ],
        camo,
        fabric,
        0.008,
      );
      m.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        b.clone().sub(a).normalize(),
      );
      return m;
    }
    const upper = sleeve(new V(), elbow, 0.092);
    sleeve(elbow, hand, 0.078);
    oval(arm, 0, -0.038, 0, 0.092, 0.098, 0.097, camo, fabric);
    const band = add(
      arm,
      new T.CylinderGeometry(0.098, 0.096, 0.061, 18),
      0,
      0,
      0,
      accent,
    );
    band.position.copy(elbow).multiplyScalar(0.48);
    band.quaternion.copy(upper.quaternion);
    panel(
      arm,
      s * 0.109,
      -0.101,
      -0.047,
      0.028,
      0.106,
      0.113,
      web,
      0.012,
    ).rotation.z = s * 0.24;
    for (const i of [-1, 1])
      panel(
        arm,
        s * 0.126,
        -0.094 + i * 0.017,
        -0.048,
        0.013,
        0.012,
        0.071,
        i > 0 ? accent : edge,
        0.002,
      );
    oval(arm, elbow.x, elbow.y, elbow.z, 0.082, 0.08, 0.08, web);
    oval(arm, hand.x, hand.y, hand.z, 0.067, 0.068, 0.084, rubber);
    for (let i = 0; i < 4; i++)
      panel(
        arm,
        hand.x + s * 0.037,
        hand.y + 0.036,
        hand.z + (i - 1.5) * 0.032,
        0.063,
        0.071,
        0.03,
        i % 2 ? web : accent,
        0.012,
      );
    const leg = group(root, s < 0 ? "left" : "right", s * 0.115, 0.838, 0);
    leg.rotation.z = s * 0.09;
    const knee = group(leg, "knee", 0, -0.413, 0);
    form(
      leg,
      0,
      0,
      0,
      [
        [-0.446, 0.078, 0.084],
        [-0.391, 0.095, 0.102],
        [-0.354, 0.107, 0.116],
        [-0.33, 0.092, 0.106, 0, 0.55],
        [-0.28, 0.116, 0.127],
        [-0.209, 0.119, 0.133],
        [-0.125, 0.125, 0.139],
        [-0.07, 0.116, 0.122, 0, 0.72],
        [0.028, 0.105, 0.116],
        [0.062, 0, 0],
      ],
      camo,
      fabric,
      0.008,
    );
    for (const y of [-0.115, -0.25])
      form(
        leg,
        0,
        y,
        0,
        [
          [-0.024, 0.12, 0.134],
          [-0.019, 0.13, 0.142],
          [0.018, 0.13, 0.142],
          [0.023, 0.12, 0.134],
        ],
        rubber,
      );
    panel(leg, s * 0.125, -0.184, 0, 0.089, 0.215, 0.185, web, 0.023);
    panel(leg, s * 0.163, -0.142, 0, 0.034, 0.093, 0.176, slate);
    panel(leg, s * 0.177, -0.19, 0, 0.014, 0.134, 0.034, rubber);
    form(
      knee,
      0,
      0,
      0,
      [
        [-0.302, 0.078, 0.075],
        [-0.268, 0.091, 0.092],
        [-0.246, 0.077, 0.081, 0, 0.58],
        [-0.209, 0.098, 0.097],
        [-0.18, 0.086, 0.084, 0, 0.56],
        [-0.159, 0.095, 0.1],
        [-0.097, 0.099, 0.108],
        [-0.052, 0.09, 0.092],
        [0, 0.099, 0.109],
        [0.051, 0.08, 0.091],
      ],
      camo,
      fabric,
      0.008,
    );
    oval(knee, 0, -0.018, -0.085, 0.095, 0.118, 0.053, rubber);
    oval(knee, 0, -0.017, -0.108, 0.081, 0.099, 0.042, slate);
    for (let j = -1; j <= 1; j++)
      panel(
        knee,
        0,
        -0.019 + j * 0.032,
        -0.147,
        0.082,
        0.009,
        0.009,
        web,
        0.003,
      );
    form(
      knee,
      0,
      0,
      0,
      [
        [-0.397, 0.081, 0.119, -0.014],
        [-0.324, 0.08, 0.098],
        [-0.29, 0.082, 0.086],
        [-0.253, 0.092, 0.092],
        [-0.242, 0.077, 0.082],
      ],
      rubber,
    );
    panel(knee, 0, -0.366, -0.06, 0.181, 0.1, 0.326, rubber, 0.044);
    panel(knee, 0, -0.407, -0.06, 0.188, 0.041, 0.332, black, 0.014);
    for (let i = 0; i < 5; i++) {
      for (const dir of [-1, 1])
        panel(
          knee,
          0,
          -0.273 - i * 0.017,
          -0.092 - i * 0.01,
          0.108,
          0.007,
          0.012,
          web,
          0.002,
        ).rotation.z = dir * 0.17;
      panel(knee, 0, -0.417, 0.07 - i * 0.063, 0.191, 0.021, 0.036, web, 0);
    }
  }
  const weapon = group(root, "equipment", 0.117, 1.344, -0.286);
  panel(weapon, 0, 0, -0.143, 0.082, 0.097, 0.423, rubber);
  panel(weapon, 0, 0.028, -0.138, 0.087, 0.048, 0.436, web);
  panel(weapon, 0, 0, 0.133, 0.067, 0.107, 0.19, rubber);
  panel(weapon, 0, -0.078, -0.061, 0.052, 0.143, 0.067, black).rotation.x =
    0.26;
  for (let i = 0; i < 13; i++)
    panel(weapon, 0, 0.059, -0.32 + i * 0.027, 0.06, 0.015, 0.013, black, 0);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      panel(
        weapon,
        s * 0.044,
        0.018,
        -0.318 + i * 0.026,
        0.006,
        0.02,
        0.012,
        black,
        0,
      );
  const tube = group(weapon, "tube", 0, 0.01, -0.53);
  tube.rotation.x = Math.PI / 2;
  add(tube, new T.CylinderGeometry(0.022, 0.022, 0.394, 16), 0, 0, 0, black);
  add(tube, new T.CylinderGeometry(0.032, 0.032, 0.107, 16), 0, -0.155, 0, web);
  const optic = group(weapon, "optic", 0, 0.108, -0.123);
  add(
    optic,
    new T.CylinderGeometry(0.05, 0.05, 0.165, 20).rotateX(Math.PI / 2),
    0,
    0,
    0,
    black,
  );
  oval(optic, 0, 0, -0.082, 0.041, 0.041, 0.008, 0xffffff, glass);
  const mag = group(weapon, "magazine", 0, -0.12, -0.181);
  mag.rotation.x = 0.22;
  panel(mag, 0, 0, 0, 0.063, 0.18, 0.093, web);
  panel(mag, 0, -0.087, 0, 0.07, 0.02, 0.1, black);
  for (const group of [
    root,
    head,
    weapon,
    tube,
    optic,
    mag,
    ...["arm1", "arm-1", "left", "right"].map((name) =>
      root.getObjectByName(name)!,
    ),
    ...root.getObjectsByProperty("name", "knee"),
  ]) {
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    for (const child of [...group.children]) {
      if (!(child instanceof T.Mesh)) continue;
      child.updateMatrix();
      if (!batches.has(child.material)) batches.set(child.material, []);
      const geometry = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry;
      batches.get(child.material)!.push(geometry.applyMatrix4(child.matrix));
      group.remove(child);
    }
    for (const [material, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  const stance = group(root, "stance", 0, 1.386, 0);
  for (const child of [
    weapon,
    root.getObjectByName("arm1")!,
    root.getObjectByName("arm-1")!,
  ]) {
    child.position.y -= 1.386;
    stance.add(child);
  }
  stance.rotation.x = -0.19;
  const torso = new T.Group();
  torso.name = "torso";
  torso.position.y = 0.79;
  for (const child of [...root.children]) {
    if (child.name === "left" || child.name === "right") continue;
    child.position.y -= 0.79;
    torso.add(child);
  }
  root.add(torso);
  const shade = document.createElement("canvas");
  shade.width = shade.height = 64;
  const ctx = shade.getContext("2d")!,
    fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, "rgba(12,9,7,.74)");
  fade.addColorStop(0.55, "rgba(12,9,7,.3)");
  fade.addColorStop(1, "rgba(12,9,7,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.55, 1.12),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.018;
  root.add(contact);
  return root;
}
