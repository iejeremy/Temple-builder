import * as THREE from "three";
import type { LandscapeTheme } from "./sceneryPresets";
import { ecologyVisible } from "./biomeEcology";

const random = (n: number) => {
  const x = Math.sin(n * 127.1 + 41.7) * 43758.5453;
  return x - Math.floor(x);
};

type DetailKind = "shrub" | "stone" | "pebble" | "flower" | "fern";
type DetailMesh = { mesh: THREE.InstancedMesh; kind: DetailKind };

/**
 * Deterministic, clustered understory around the complete site perimeter.
 * Decorative instances never join selectable/savable temple geometry.
 */
export function createEnvironmentDetails() {
  const root = new THREE.Group();
  root.name = "environment-natural-details";
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let currentTheme: LandscapeTheme = "garden";
  let lastBounds = new THREE.Box3();

  const makeMaterial = () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true });

  const shrubGeometry = new THREE.IcosahedronGeometry(1, 1);
  const shrubPosition = shrubGeometry.getAttribute("position");
  for (let i = 0; i < shrubPosition.count; i++) {
    const x = shrubPosition.getX(i), y = shrubPosition.getY(i), z = shrubPosition.getZ(i);
    const wobble = 1 + 0.12 * Math.sin(x * 8 + z * 5) * Math.cos(y * 7);
    shrubPosition.setXYZ(i, x * wobble, y * wobble, z * wobble);
  }
  shrubGeometry.computeVertexNormals();

  const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
  const pebbleGeometry = new THREE.IcosahedronGeometry(1, 0);
  const flowerGeometry = new THREE.OctahedronGeometry(0.075, 0);
  const fernGeometry = new THREE.BufferGeometry();
  fernGeometry.setAttribute("position", new THREE.Float32BufferAttribute(
    [-0.025, 0, 0, 0.025, 0, 0, 0.012, 0.38, 0.015], 3,
  ));
  fernGeometry.computeVertexNormals();

  // Increase the visible understory without adding draw calls: each species
  // remains one instanced mesh, with more natural clusters instead of speckles.
  const specs: Array<[DetailKind, THREE.BufferGeometry, number]> = [
    ["shrub", shrubGeometry, 1300],
    ["stone", stoneGeometry, 650],
    ["pebble", pebbleGeometry, 5200],
    ["flower", flowerGeometry, 3800],
    ["fern", fernGeometry, 2700],
  ];
  const details: DetailMesh[] = specs.map(([kind, geometry, count]) => {
    const mesh = new THREE.InstancedMesh(geometry, makeMaterial(), count);
    mesh.name = `environment-${kind}s`;
    mesh.castShadow = kind === "shrub" || kind === "stone";
    mesh.receiveShadow = true;
    root.add(mesh);
    return { mesh, kind };
  });

  const palette: Record<LandscapeTheme, {
    shrub: number[]; stone: number[]; pebble: number[]; flower: number[]; fern: number[];
  }> = {
    garden: { shrub: [0x496b3b, 0x5c7841, 0x71834a], stone: [0x77786e, 0x928d7e, 0x686d68], pebble: [0x8c887b, 0xaaa18e, 0x6e756f], flower: [0xe9e0c2, 0xc7a6d7, 0xe0b56b], fern: [0x4e7543, 0x63884c, 0x799257] },
    desert: { shrub: [0x8d824e, 0xa28c57, 0x6e7948], stone: [0x9c7959, 0xb18b67, 0x766b5c], pebble: [0xb69a75, 0x8f7c65, 0xc4ad88], flower: [0xc58b63, 0xd1b36e, 0x9d9a61], fern: [0x8b8a55, 0xa39b61, 0x777b4c] },
    twilight: { shrub: [0x334d43, 0x4c5e52, 0x665d50], stone: [0x555c68, 0x77717a, 0x484e5b], pebble: [0x69717b, 0x8a8580, 0x535d66], flower: [0xb9a0cb, 0xe0a68e, 0xd6c48b], fern: [0x405f52, 0x526e61, 0x687c68] },
    autumn: { shrub: [0x76533a, 0x98623b, 0xa17b43], stone: [0x7c7468, 0x96836d, 0x6a625b], pebble: [0x9b826c, 0xb29b7a, 0x746e64], flower: [0xc76c3d, 0xd3a24e, 0x9d684b], fern: [0x687044, 0x927346, 0xa17d4b] },
    alpine: { shrub: [0x465f4b, 0x5f7658, 0x71816b], stone: [0x818b8c, 0xa1a9a6, 0x6b777b], pebble: [0x9aa3a1, 0xb6bcb5, 0x737e80], flower: [0xe6e3d1, 0xa8c5d8, 0xc3a6cb], fern: [0x547354, 0x78916a, 0x93a17a] },
    coast: { shrub: [0x657653, 0x879064, 0x9c9b6b], stone: [0x99958a, 0xb4ad9c, 0x777d78], pebble: [0xb4ad9c, 0x8d9994, 0xc6bba5], flower: [0xe5d6b4, 0xc4a7a1, 0xe0c77f], fern: [0x75805c, 0x91946a, 0xa4a078] },
  };

  const sitePoint = (seed: number, hx: number, hz: number) => {
    const angle = random(seed * 19 + 5) * Math.PI * 2;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const edge = Math.max(hx / Math.max(Math.abs(dx), 0.001), hz / Math.max(Math.abs(dz), 0.001));
    const reach = 4 + Math.sqrt(random(seed * 23 + 9)) * 150;
    return new THREE.Vector2(dx * (edge + reach), dz * (edge + reach));
  };

  const clusteredPoint = (index: number, kindOffset: number, clusterSize: number, radius: number, hx: number, hz: number) => {
    const cluster = Math.floor(index / clusterSize);
    const center = sitePoint(cluster + kindOffset * 1000, hx, hz);
    const seed = index + kindOffset * 10000;
    const angle = random(seed * 7 + 3) * Math.PI * 2;
    const distance = Math.sqrt(random(seed * 11 + 5)) * radius;
    return new THREE.Vector2(center.x + Math.cos(angle) * distance, center.y + Math.sin(angle) * distance);
  };

  const setBounds = (bounds: THREE.Box3) => {
    lastBounds = bounds.clone();
    const size = bounds.isEmpty() ? new THREE.Vector3(10, 0, 10) : bounds.getSize(new THREE.Vector3());
    const hx = Math.max(5, size.x / 2) + 2, hz = Math.max(5, size.z / 2) + 2;
    const shore = hz + 7;

    for (const { mesh, kind } of details) {
      for (let i = 0; i < mesh.count; i++) {
        const config = ({
          shrub: { offset: 101, cluster: 10, radius: 7.2 },
          stone: { offset: 203, cluster: 8, radius: 4.8 },
          pebble: { offset: 307, cluster: 13, radius: 4.1 },
          flower: { offset: 409, cluster: 16, radius: 5.8 },
          fern: { offset: 503, cluster: 13, radius: 5.4 },
        } as const)[kind];
        const point = clusteredPoint(i, config.offset, config.cluster, config.radius, hx, hz);
        const x = point.x, z = point.y;
        const coastalSea = currentTheme === "coast" && z > shore - 1;
        const flowerGap = kind === "flower" && random(i + 401) > 0.46;
        const ecologyKind = kind === "shrub" ? "shrubs" : kind === "stone" ? "stones" : kind === "pebble" ? "pebbles" : kind === "flower" ? "flowers" : "ferns";
        const hidden = coastalSea || flowerGap || !ecologyVisible(currentTheme, ecologyKind, i) || (Math.abs(x) < hx + 2.8 && Math.abs(z) < hz + 2.8);
        const scale = kind === "shrub" ? 0.72 + random(i + 51) * 1.05
          : kind === "stone" ? 0.2 + random(i + 71) * 0.78
          : kind === "pebble" ? 0.045 + random(i + 81) * 0.15
          : kind === "flower" ? 0.65 + random(i + 91) * 1.05
          : 0.65 + random(i + 101) * 1.05;

        dummy.position.set(x, kind === "stone" ? scale * 0.28 : kind === "pebble" ? scale * 0.35 : 0.025, z);
        dummy.rotation.set(
          kind === "fern" ? -0.08 + random(i + 11) * 0.16 : 0,
          random(i + 17) * Math.PI * 2,
          kind === "fern" ? -0.12 + random(i + 29) * 0.24 : 0,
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
      const desert = theme === "desert", coastal = theme === "coast";
      const alpine = theme === "alpine", autumn = theme === "autumn";
      mesh.visible = kind !== "fern" || (!desert && !coastal);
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
