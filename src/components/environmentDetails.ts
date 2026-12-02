import * as THREE from "three";
import type { LandscapeTheme } from "./sceneryPresets";

const random = (n: number) => {
  const x = Math.sin(n * 127.1 + 41.7) * 43758.5453;
  return x - Math.floor(x);
};

type DetailKind = "shrub" | "stone" | "pebble" | "flower" | "fern";
type DetailMesh = { mesh: THREE.InstancedMesh; kind: DetailKind };

/**
 * A deterministic, low-draw-call understory layer for the landscape perimeter.
 * It deliberately stays outside the editable building clearing and never joins
 * the selectable/savable temple geometry.
 */
export function createEnvironmentDetails() {
  const root = new THREE.Group();
  root.name = "environment-natural-details";
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let currentTheme: LandscapeTheme = "garden";
  let lastBounds = new THREE.Box3();

  const makeMaterial = () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      vertexColors: true,
    });

  const shrubGeometry = new THREE.IcosahedronGeometry(1, 1);
  const shrubPosition = shrubGeometry.getAttribute("position");
  for (let i = 0; i < shrubPosition.count; i++) {
    const x = shrubPosition.getX(i);
    const y = shrubPosition.getY(i);
    const z = shrubPosition.getZ(i);
    const wobble = 1 + 0.12 * Math.sin(x * 8 + z * 5) * Math.cos(y * 7);
    shrubPosition.setXYZ(i, x * wobble, y * wobble, z * wobble);
  }
  shrubGeometry.computeVertexNormals();

  const shrubRoundGeometry = new THREE.SphereGeometry(1, 8, 6);
  const shrubLowGeometry = new THREE.DodecahedronGeometry(1, 1);
  shrubLowGeometry.scale(1.25, 0.72, 1.05);
  const shrubTallGeometry = new THREE.IcosahedronGeometry(1, 1);
  shrubTallGeometry.scale(0.82, 1.28, 0.82);
  const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
  const pebbleGeometry = new THREE.IcosahedronGeometry(1, 0);
  const flowerGeometry = new THREE.OctahedronGeometry(0.075, 0);
  const fernGeometry = new THREE.BufferGeometry();
  fernGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-0.025, 0, 0, 0.025, 0, 0, 0.012, 0.38, 0.015],
      3,
    ),
  );
  fernGeometry.computeVertexNormals();

  const specs: Array<[DetailKind, THREE.BufferGeometry, number]> = [
    ["shrub", shrubGeometry, 300],
    ["shrub", shrubRoundGeometry, 300],
    ["shrub", shrubLowGeometry, 300],
    ["shrub", shrubTallGeometry, 300],
    ["stone", stoneGeometry, 260],
    ["pebble", pebbleGeometry, 1500],
    ["flower", flowerGeometry, 1800],
    ["fern", fernGeometry, 900],
  ];
  const details: DetailMesh[] = specs.map(([kind, geometry, count], index) => {
    const mesh = new THREE.InstancedMesh(geometry, makeMaterial(), count);
    mesh.name = kind === "shrub" ? `environment-shrubs-${index + 1}` : `environment-${kind}s`;
    mesh.castShadow = kind === "shrub" || kind === "stone";
    mesh.receiveShadow = true;
    root.add(mesh);
    return { mesh, kind };
  });

  const palette: Record<LandscapeTheme, {
    shrub: number[]; stone: number[]; pebble: number[]; flower: number[]; fern: number[];
  }> = {
    jungle: { shrub: [0x174b32, 0x23613a, 0x2f7540, 0x397c48, 0x477e3d, 0x1e593b], stone: [0x555e4b, 0x74775c, 0x4b6250], pebble: [0x777b67, 0x96957a, 0x5d6c5c], flower: [0xe5c65e, 0xe58b83, 0xd8d1a0], fern: [0x175b35, 0x267344, 0x3d874b] },
    forest: { shrub: [0x244a2c, 0x315d35, 0x456b3b, 0x587642, 0x2c5538], stone: [0x62685c, 0x777a6c, 0x505b50], pebble: [0x777c6b, 0x969987, 0x5d685c], flower: [0xd9d1a7, 0xc5a4c8, 0xe0b76a], fern: [0x2d6539, 0x417b46, 0x5a8b4f] },
    garden: { shrub: [0x355c35, 0x496b3b, 0x5c7841, 0x71834a, 0x78904c, 0x294d36], stone: [0x77786e, 0x928d7e, 0x686d68], pebble: [0x8c887b, 0xaaa18e, 0x6e756f], flower: [0xe9e0c2, 0xc7a6d7, 0xe0b56b], fern: [0x4e7543, 0x63884c, 0x799257] },
    desert: { shrub: [0x8d824e, 0xa28c57, 0x6e7948, 0xb09a60, 0x777b45], stone: [0x9c7959, 0xb18b67, 0x766b5c], pebble: [0xb69a75, 0x8f7c65, 0xc4ad88], flower: [0xc58b63, 0xd1b36e, 0x9d9a61], fern: [0x8b8a55, 0xa39b61, 0x777b4c] },
    twilight: { shrub: [0x334d43, 0x4c5e52, 0x665d50, 0x293f3b, 0x59684b], stone: [0x555c68, 0x77717a, 0x484e5b], pebble: [0x69717b, 0x8a8580, 0x535d66], flower: [0xb9a0cb, 0xe0a68e, 0xd6c48b], fern: [0x405f52, 0x526e61, 0x687c68] },
    autumn: { shrub: [0x76533a, 0x98623b, 0xa17b43, 0xb28b4a, 0x86513b, 0x6d663b], stone: [0x7c7468, 0x96836d, 0x6a625b], pebble: [0x9b826c, 0xb29b7a, 0x746e64], flower: [0xc76c3d, 0xd3a24e, 0x9d684b], fern: [0x687044, 0x927346, 0xa17d4b] },
    alpine: { shrub: [0x465f4b, 0x5f7658, 0x71816b, 0x354e43, 0x879477], stone: [0x818b8c, 0xa1a9a6, 0x6b777b], pebble: [0x9aa3a1, 0xb6bcb5, 0x737e80], flower: [0xe6e3d1, 0xa8c5d8, 0xc3a6cb], fern: [0x547354, 0x78916a, 0x93a17a] },
    coast: { shrub: [0x657653, 0x879064, 0x9c9b6b, 0x526c4e, 0xb0a778], stone: [0x99958a, 0xb4ad9c, 0x777d78], pebble: [0xb4ad9c, 0x8d9994, 0xc6bba5], flower: [0xe5d6b4, 0xc4a7a1, 0xe0c77f], fern: [0x75805c, 0x91946a, 0xa4a078] },
  };

  const setBounds = (bounds: THREE.Box3) => {
    lastBounds = bounds.clone();
    const size = bounds.isEmpty() ? new THREE.Vector3(10, 0, 10) : bounds.getSize(new THREE.Vector3());
    const hx = Math.max(5, size.x / 2) + 2;
    const hz = Math.max(5, size.z / 2) + 2;
    const shore = hz + 7;

    let meshIndex = 0;
    for (const { mesh, kind } of details) {
      const variantOffset = meshIndex++ * 10007;
      for (let i = 0; i < mesh.count; i++) {
        const kindOffset = ({ shrub: 101, stone: 203, pebble: 307, flower: 409, fern: 503 } as const)[kind];
        const seed = i + kindOffset + variantOffset;
        // Place each species around the whole site and out through the visible
        // landscape. A radial distribution avoids the old square/strip boundary.
        const angle = random(seed * 19 + 5) * Math.PI * 2;
        const dx = Math.cos(angle), dz = Math.sin(angle);
        const edge = Math.max(hx / Math.max(Math.abs(dx), 0.001), hz / Math.max(Math.abs(dz), 0.001));
        const reach = 3.2 + Math.sqrt(random(seed * 23 + 9)) * (kind === "shrub" ? (currentTheme === "jungle" ? 104 : currentTheme === "forest" ? 94 : 88) : 68);
        const x = dx * (edge + reach);
        const z = dz * (edge + reach);
        const coastalSea = currentTheme === "coast" && z > shore - 1;
        const flowerGap = kind === "flower" && random(i + 401) > 0.42;
        const hidden = coastalSea || flowerGap || (Math.abs(x) < hx + 2.8 && Math.abs(z) < hz + 2.8);
        const scale = kind === "shrub"
          ? (currentTheme === "jungle" ? 0.72 + random(seed + 51) * 1.55 : currentTheme === "forest" ? 0.58 + random(seed + 51) * 1.35 : currentTheme === "desert" ? 0.3 + random(seed + 51) * 0.75 : 0.42 + random(seed + 51) * 1.18)
          : kind === "stone"
            ? 0.18 + random(i + 71) * 0.72
            : kind === "pebble"
              ? 0.035 + random(i + 81) * 0.12
              : kind === "flower"
                ? 0.55 + random(i + 91) * 0.9
                : 0.5 + random(i + 101) * 0.9;

        dummy.position.set(x, kind === "stone" ? scale * 0.28 : kind === "pebble" ? scale * 0.35 : 0.025, z);
        dummy.rotation.set(
          kind === "fern" ? -0.08 + random(seed + 11) * 0.16 : kind === "shrub" ? (random(seed + 29) - 0.5) * 0.28 : 0,
          random(seed + 17) * Math.PI * 2,
          kind === "fern" ? -0.12 + random(seed + 29) * 0.24 : kind === "shrub" ? (random(seed + 37) - 0.5) * 0.28 : 0,
        );
        const yScale = kind === "shrub" ? 0.55 : kind === "stone" ? 0.5 + random(i + 7) * 0.4 : 1;
        dummy.scale.set(hidden ? 0 : scale, hidden ? 0 : scale * yScale, hidden ? 0 : scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };

  const setTheme = (theme: LandscapeTheme) => {
    currentTheme = theme;
    setBounds(lastBounds);
    const colors = palette[theme];
    for (const { mesh, kind } of details) {
      const shades = colors[kind];
      const desert = theme === "desert";
      const coastal = theme === "coast";
      const alpine = theme === "alpine";
      const autumn = theme === "autumn";
      const visibility = kind !== "fern" || (!desert && !coastal);
      mesh.visible = visibility;
      for (let i = 0; i < mesh.count; i++) {
        color.setHex(shades[i % shades.length]);
        if (kind === "shrub" && autumn) color.offsetHSL(0.015, 0.08, -0.02);
        if (kind === "stone" && (alpine || coastal)) color.offsetHSL(0, -0.08, 0.08);
        if (kind === "shrub" && desert) color.offsetHSL(-0.02, -0.12, 0.02);
        mesh.setColorAt(i, color);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  setBounds(new THREE.Box3());
  setTheme("garden");
  return { root, setBounds, setTheme, dispose() {
    for (const { mesh } of details) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }};
}
