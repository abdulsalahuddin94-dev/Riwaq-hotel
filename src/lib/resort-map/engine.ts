/*
  Riwaq 3D resort map engine (Live Board → "3D Map" view).
  Plain three.js, ported from the Blender prototype viewer (Riwaq-3D/viewer.html). Client-only: import it
  dynamically from an effect, never at module top level of a route (it touches window / WebGL).

  Scene-graph contract of public/models/resort_map.glb (exported from Blender):
    Wing_<n>_<Key>  extras: wing, wing_key, wing_name, wing_name_ar, description
      └ Room_<num>  extras: room_number, wing, room_type
          ├ Room_<num>_Mesh…
          └ Anchor_<num>       point above the roof, used for the room label
  Room numbers match the dashboard: Marina 1xx, Lagoon 2xx, Palm 3xx, Dune 4xx, Oasis 5xx.

  The engine owns only the 3D scene. Every word on screen (wing labels, room labels, status) is HTML drawn
  by the React component, which reads positions from `project()` once per frame (onFrame).
*/
import * as THREE from "three";
import { trackingPolicy, trackingFrame } from "./tracking";
import { mapLayout } from "./layout";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const MODEL_URL = "/models/resort_map.glb";
const SKY_URL = "/textures/qwantani_sunset_puresky_2k.hdr";

export type WingInfo = { no: number; name: string; nameAr: string; description: string; rooms: string[] };
export type MapCallbacks = {
  /** a room was clicked while its wing is focused */
  onRoom: (num: string) => void;
  /** focused wing changed (null = whole resort) */
  onWing: (no: number | null) => void;
  /** called every frame after the camera moved, so HTML overlays can follow */
  onFrame: () => void;
  onProgress?: (ratio: number) => void;
};

type RoomRec = {
  num: string;
  wing: number;
  node: THREE.Object3D;
  anchor: THREE.Vector3;
  box: THREE.Box3;
  mats: THREE.MeshStandardMaterial[];
  meshes: THREE.Mesh[];
};
type WingRec = { no: number; node: THREE.Object3D; info: WingInfo; rooms: RoomRec[]; spots: THREE.Vector3[]; hulls: [number, number][][]; outline: THREE.Group };

const DEG = Math.PI / 180;
const HOME_TILT = 22 * DEG; // near top-down, north up: every wing and the walkways between them read at once
const BRASS = new THREE.Color("#e0b060");

/** Procedural ripple normal map (tileable sum of sines), so the water needs no external texture. */
function waterNormalTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const waves: [number, number, number, number][] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14; i++) waves.push([Math.floor(rnd() * 9) - 4 || 1, Math.floor(rnd() * 9) - 4 || 2, rnd() * Math.PI * 2, 1 / (1 + i * 0.35)]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, ph, a] of waves) {
      const t = ((kx * x + ky * y) / size) * Math.PI * 2 + ph;
      const c = Math.cos(t) * a;
      dx += c * kx; dy += c * ky;
    }
    const n = new THREE.Vector3(-dx * 0.06, -dy * 0.06, 1).normalize();
    const i = (y * size + x) * 4;
    data[i] = (n.x * 0.5 + 0.5) * 255; data[i + 1] = (n.y * 0.5 + 0.5) * 255; data[i + 2] = (n.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // mipmaps + anisotropy: without them the far sea shimmers in diagonal stripes (moiré)
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function floatAttr(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) {
  const out = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k);
  return new THREE.BufferAttribute(out, n);
}
function cleanGeometry(src: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  const g = new THREE.BufferGeometry();
  const { position, normal, color, uv } = src.attributes;
  if (!position) return g;
  g.setAttribute("position", floatAttr(position, 3));
  if (normal) g.setAttribute("normal", floatAttr(normal, 3));
  else g.computeVertexNormals();
  // baked ambient occlusion (glTF COLOR_0 from Blender); white where a mesh has none, so batches still merge
  const n = position.count;
  g.setAttribute("color", color ? floatAttr(color, 3) : new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute("uv", uv ? floatAttr(uv, 2) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setIndex(src.index ? Array.from(src.index.array) : [...Array(n).keys()]);
  g.applyMatrix4(matrix);
  return g;
}
function hull2d(input: [number, number][]) {
  const pts = input.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length >= 2 && cross(up[up.length - 2]!, up[up.length - 1]!, p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function clusters(list: RoomRec[], eps = 20) {
  const out: RoomRec[][] = [], seen = new Set<RoomRec>();
  for (const r of list) {
    if (seen.has(r)) continue;
    const c = [r]; seen.add(r);
    for (let i = 0; i < c.length; i++) for (const o of list) {
      if (seen.has(o)) continue;
      const a = c[i]!.box.getCenter(new THREE.Vector3()), b = o.box.getCenter(new THREE.Vector3());
      if (Math.hypot(a.x - b.x, a.z - b.z) < eps) { c.push(o); seen.add(o); }
    }
    out.push(c);
  }
  return out;
}

/* ───────────── realism: calmer colours, ground grain, a light grade ─────────────
   The Blender colours were tuned for a stylised look (lime grass, toy-bright leaves, flat sand). These nudges keep
   the model as it is and move it toward photographed daylight. */
const GRASS = new THREE.Color(0.56, 0.62, 0.42), HEDGE = new THREE.Color(0.46, 0.56, 0.38), LEAVES = new THREE.Color(0.8, 0.84, 0.72);
function realism(m: THREE.MeshStandardMaterial) {
  // materials are shared by many meshes: adjust each one once (the nudges multiply, so repeats would compound)
  if (!m.color || m.userData["realism"]) return;
  m.userData["realism"] = true;
  if (m.name === "Grass") { m.color.copy(GRASS); groundGrain(m, 1.2); }
  else if (m.name === "Hedge") m.color.copy(HEDGE);
  else if (m.name === "palm_leaves") m.color.multiply(LEAVES);
  else if (m.name === "TreeLeaf" || m.name === "Olive") m.color.setRGB(0.2, 0.27, 0.13); // were near-black blots from above
  else if (/Card$/.test(m.name)) m.color.setScalar(1.2); // foliage cards: lift the dark leaf texture to daylight
  else if (m.name === "Sand") groundGrain(m, 1);
  else if (/^Play/.test(m.name)) m.color.lerp(new THREE.Color(0.5, 0.45, 0.4), 0.35); // playground primaries read as toys
  // stone, plaster, paving and lawns: deeper relief from their normal maps, and whites a shade under paper-white,
  // so the texture reads in sunlight instead of a flat white block
  if (m.normalMap && /Plaster|Limestone|Najdi|Travertine|Asphalt|Grass|Sand|Marble|Wood|Barasti/.test(m.name)) m.normalScale.multiplyScalar(1.8);
  if (/^(Plaster|Limestone|Najdi|PlasterWarm)$/.test(m.name)) m.color.multiplyScalar(0.88);
  // every tint loses a little saturation; textures keep theirs
  const hsl = { h: 0, s: 0, l: 0 };
  m.color.getHSL(hsl); m.color.setHSL(hsl.h, hsl.s * 0.82, hsl.l);
  if (m.roughness !== undefined && m.roughness < 0.5 && m.metalness < 0.5 && !/Glass|Water/.test(m.name)) m.roughness = 0.5;
}
/** Breaks up large flat ground (sand, lawns) with world-space grain and patches, so it stops reading as one flat colour. */
function groundGrain(m: THREE.MeshStandardMaterial, k: number) {
  m.userData["grain"] = k;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGrain;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvGrain = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec2 vGrain;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{ float patches = gNoise(vGrain * 0.025) * 0.6 + gNoise(vGrain * 0.09) * 0.4;
  float fine = gNoise(vGrain * 1.7) * 0.6 + gNoise(vGrain * 6.0) * 0.4;
  diffuseColor.rgb *= 1.0 + ${k.toFixed(2)} * ((patches - 0.5) * 0.22 + (fine - 0.5) * 0.12); }`);
  };
  m.customProgramCacheKey = () => "grain" + k;
}
/** Animated caustics (the bright light network on a pool floor), in world space, added to the water's colour. */
function caustics(m: THREE.MeshPhysicalMaterial, time: { value: number }, k: number) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms["uTime"] = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCaus;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvCaus = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform float uTime; varying vec2 vCaus;
float causNet(vec2 uv) {
  vec2 p = mod(uv * 6.2831, 6.2831) - 250.0; vec2 i = p; float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float t = uTime * 0.35 * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.005), p.y / (cos(i.y + t) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
diffuseColor.rgb += ${k.toFixed(2)} * causNet(vCaus / 2.4) * vec3(0.8, 1.0, 0.95);`);
  };
  m.customProgramCacheKey = () => "caustics" + k;
}
/** Last pass, in display space: a touch of contrast, slightly less saturation, a soft vignette. */
const GradeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  c.rgb = mix(vec3(l), c.rgb, 0.9);
  c.rgb = (c.rgb - 0.5) * 1.06 + 0.5;
  vec2 d = vUv - 0.5;
  c.rgb *= 1.0 - 0.22 * smoothstep(0.35, 0.85, length(d * vec2(1.0, 0.8)));
  gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
}`,
};

type Tween = { done?: (() => void) | undefined; arc: number; t0: number; ms: number; q0: THREE.Vector3; q1: THREE.Vector3; r0: number; r1: number; p0: number; p1: number; a0: number; a1: number };

class ResortMapEngine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.5, 4000);
  controls: OrbitControls;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  sun = new THREE.DirectionalLight("#ffe2bd", 3.2);
  waterNormals = waterNormalTexture();
  poolNormals: THREE.Texture;
  seaDetail: THREE.Texture;
  /** shared clock for the water shaders */
  time = { value: 0 };
  ao: GTAOPass;
  seaMat: THREE.MeshPhysicalMaterial;
  poolMat: THREE.MeshPhysicalMaterial;
  root: THREE.Group | null = null;
  wings = new Map<number, WingRec>();
  rooms = new Map<string, RoomRec>();
  /** download progress of the model, 0..1 */
  loaded = 0;
  /** skip drawing (used by the poster capture script) */
  paused = false;
  pickables: THREE.Mesh[] = [];
  ready: Promise<void>;
  container: HTMLElement | null = null;
  cb: MapCallbacks | null = null;
  W = 800; H = 600;
  home = { pos: new THREE.Vector3(), target: new THREE.Vector3(0, 0, -20) };
  tween: Tween | null = null;
  /** pixels on the right covered by the wing drawer: the picture is shifted left by half of it, so its centre
   *  sits in the middle of what is still visible (eased in frame()) */
  inset = 0;
  insetTo = 0;
  focus: WingRec | null = null;
  hoverWing: WingRec | null = null;
  hoverRoom: RoomRec | null = null;
  selRoom: RoomRec | null = null;
  lastMove: PointerEvent | null = null;
  downAt: [number, number] | null = null;
  clock = new THREE.Clock();
  ro: ResizeObserver | null = null;
  private v = new THREE.Vector3();
  tracking = false;

  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    // AgX: filmic roll-off without ACES's oversaturated, plastic look
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.0; // whites (plaster roofs) keep their texture instead of burning out
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false; // static scene: shadow map is rendered on demand
    r.domElement.className = "resort-map-canvas";
    r.domElement.setAttribute("aria-hidden", "true");

    const { scene, camera, sun } = this;
    scene.fog = new THREE.Fog("#d8c6ad", 380, 1700); // light dusty haze (aerial perspective) toward the horizon
    this.home.pos.setFromSpherical(new THREE.Spherical(470, 30 * DEG, 0.543)).add(this.home.target); // near top-down: rooms never hide behind each other
    camera.position.copy(this.home.pos);
    this.controls = new OrbitControls(camera, r.domElement);
    this.controls.target.copy(this.home.target);
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 900;
    this.controls.enableDamping = true;

    // low golden sun over the sea; re-aimed at the sky's own sun once the HDRI loads
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); // static scene, rendered once per view: crisp shadows in close views
    Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 175, bottom: -175, near: 10, far: 900 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4; sun.shadow.radius = 4;
    scene.add(sun, sun.target);
    this.aimSun(0.2);
    scene.add(new THREE.HemisphereLight("#cfe0ef", "#9a7a58", 0.35)); // sky blue from above, warm sand bounce from below

    this.waterNormals.repeat.set(1 / 9, 1 / 9);
    // sea: deep teal body, sky reflection through Fresnel, two ripple layers drifting in different directions
    // (normal map + clearcoat normal map), sun glints from the directional light
    this.seaDetail = this.waterNormals.clone(); this.seaDetail.repeat.set(1 / 2.6, 1 / 2.6);
    this.seaMat = new THREE.MeshPhysicalMaterial({ color: "#0e4656", roughness: 0.07, ior: 1.333, envMapIntensity: 1.0, specularIntensity: 1,
      normalMap: this.waterNormals, normalScale: new THREE.Vector2(0.32, 0.32), clearcoat: 1, clearcoatRoughness: 0.03,
      clearcoatNormalMap: this.seaDetail, clearcoatNormalScale: new THREE.Vector2(0.22, 0.22) });
    this.poolNormals = this.waterNormals.clone(); this.poolNormals.repeat.set(1 / 3, 1 / 3);
    this.poolMat = new THREE.MeshPhysicalMaterial({ color: "#2b97a8", roughness: 0.05, envMapIntensity: 0.9,
      normalMap: this.poolNormals, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 1, clearcoatRoughness: 0.03 });
    caustics(this.poolMat, this.time, 0.32);
    caustics(this.seaMat, this.time, 0.05); // faint light network in the shallows
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(4000, 2000), this.seaMat);
    ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -0.32, -1150);
    const uv = ocean.geometry.attributes["uv"]!.array as Float32Array;
    ocean.geometry.setAttribute("uv", new THREE.BufferAttribute(uv.map((v, i) => v * (i % 2 ? 2000 : 4000)), 2));
    ocean.receiveShadow = true; scene.add(ocean);
    const sandMat = new THREE.MeshStandardMaterial({ color: "#c8ab86", roughness: 1 });
    groundGrain(sandMat, 1);
    for (const [w, d, x, z] of [[4000, 1900, 0, 1066], [1900, 270, -1072, -19], [1900, 270, 1072, -19]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sandMat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, -0.05, z); m.receiveShadow = true; scene.add(m);
    }

    new RGBELoader().load(SKY_URL, (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      // find the sun in the sky, then turn the sky so it sits where the directional light comes from
      const { data, width, height } = hdr.image as unknown as { data: Uint16Array | Float32Array; width: number; height: number };
      const half = data instanceof Uint16Array;
      const f = (v: number) => (half ? THREE.DataUtils.fromHalfFloat(v) : v);
      let best = -1, bx = 0, by = 0;
      for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
        const i = (y * width + x) * 4, l = f(data[i]!) + f(data[i + 1]!);
        if (l > best) { best = l; bx = x; by = y; }
      }
      const phi = (bx / width - 0.5) * Math.PI * 2;
      // a higher afternoon sun than the sky's own: shorter, crisper shadows read as daylight, not a stage set
      const elev = THREE.MathUtils.clamp(Math.abs(by / height - 0.5) * Math.PI, 0.55, 0.75);
      scene.environmentRotation.y = scene.backgroundRotation.y = phi - SUN_AZ;
      scene.environment = hdr; scene.background = hdr;
      scene.environmentIntensity = 0.7; scene.backgroundIntensity = 0.95;
      this.aimSun(elev);
      r.shadowMap.needsUpdate = true;
    });

    // multisampled (MSAA) half-float target: the composer otherwise renders without antialiasing (jagged roof edges)
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(800, 600, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, camera));
    // screen-space ambient occlusion: soft contact shadows under arches, eaves, crenellations and furniture.
    // Only in close views (wing / room), where it shows; the overview skips its cost.
    this.ao = new GTAOPass(scene, camera, 800, 600);
    this.ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.6, thickness: 1.5, scale: 1.2, samples: 12 });
    this.ao.blendIntensity = 0.85;
    this.ao.enabled = false;
    this.composer.addPass(this.ao);
    // no screen-space AO: the baked AO from Blender already shades corners, and GTAO cost the most per frame
    // soft glow only on the brightest highlights (sun glints, lanterns): reads as a real lens
    this.bloom = new UnrealBloomPass(new THREE.Vector2(800, 600), 0.12, 0.5, 0.95);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(new ShaderPass(GradeShader)); // gentle contrast, a touch less saturation, soft vignette

    const el = r.domElement;
    el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.lastMove = e; });
    el.addEventListener("pointerleave", () => { this.lastMove = null; this.setHoverWing(null); this.setHoverRoom(null); el.style.cursor = ""; });
    el.addEventListener("pointerdown", (e) => { this.downAt = [e.clientX, e.clientY]; });
    el.addEventListener("pointerup", (e) => {
      if (!trackingPolicy(this.tracking).canPickRoom) return;
      if (!this.downAt || Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > (e.pointerType === "mouse" ? 5 : 12)) return;
      const room = this.pick(e);
      if (!room) return;
      if (!this.focus || room.wing !== this.focus.no) this.focusWing(room.wing);
      else this.cb?.onRoom(room.num);
    });

    this.ready = this.load();
  }

  aimSun(elev: number) {
    const d = new THREE.Vector3(Math.cos(SUN_AZ) * Math.cos(elev), Math.sin(elev), Math.sin(SUN_AZ) * Math.cos(elev));
    this.sun.position.copy(d).multiplyScalar(420);
    this.sun.target.position.set(0, 0, -20);
  }

  private load() {
    return new Promise<void>((resolve, reject) => {
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(MODEL_URL, (g) => {
        try { this.loaded = 1; this.index(g.scene); resolve(); } catch (err) { reject(err); }
      }, (p) => { if (p.total) { this.loaded = p.loaded / p.total; this.cb?.onProgress?.(this.loaded); } }, reject);
    });
  }

  private index(root: THREE.Group) {
    this.root = root;
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
      const name = mats[0]?.name || "";
      if (name === "Water_Sea" || name === "Water_Lagoon") { mesh.material = this.seaMat; mesh.receiveShadow = true; return; }
      if (name === "Water_Pool") { mesh.material = this.poolMat; mesh.receiveShadow = true; return; }
      for (const m of mats) {
        realism(m);
        // alpha-to-coverage on the multisampled target: soft leaf edges instead of black jagged fringes
        if (m.name.endsWith("Card")) { m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.side = THREE.DoubleSide; }
        if (m.name === "LampGlow") m.emissiveIntensity = 2.5; // daylight: lamps glow softly instead of white specks
        if (m.map) m.map.anisotropy = 8;
      }
      mesh.castShadow = !/Ground|Hardscape/.test(mesh.name);
      mesh.receiveShadow = true;
    });
    root.updateMatrixWorld(true);
    const wingNodes: THREE.Object3D[] = [], staticNodes: THREE.Object3D[] = [];
    for (const node of root.children) (/^Wing_\d_/.test(node.name) ? wingNodes : staticNodes).push(node);

    // everything that is not a wing collapses into a few merged meshes per material (thousands of draw calls → dozens)
    const DECOR = /^(Palms|Trees|StreetLamp|Bollard|Car_|Dhow|Beach_Furniture)/;
    const BASE = /^(Ground|Water_|Hardscape|Lagoon_Boardwalks|Oasis_Courtyards|Sea_Jetties)/;
    const baseGroup = new THREE.Group(); baseGroup.userData["base"] = true;
    for (const m of this.mergeByMaterial(staticNodes.filter((n) => BASE.test(n.name)))) baseGroup.add(m);
    const staticGroup = new THREE.Group();
    for (const m of this.mergeByMaterial(staticNodes.filter((n) => !DECOR.test(n.name) && !BASE.test(n.name)))) staticGroup.add(m);
    // each palm / tree / lamp / car belongs to the wing whose rooms it stands among (within 30 m)
    const spots: [number, number, number][] = [];
    for (const wn of wingNodes) {
      const no = +/^Wing_(\d)_/.exec(wn.name)![1]!;
      wn.traverse((r) => { if (/^Room_\d+$/.test(r.name)) { const p = r.getWorldPosition(new THREE.Vector3()); spots.push([p.x, p.z, no]); } });
    }
    const byWing = new Map<number, THREE.Object3D[]>();
    for (const n of staticNodes.filter((n) => DECOR.test(n.name))) {
      const p = n.getWorldPosition(new THREE.Vector3());
      let best = 0, bd = 30 * 30;
      for (const [x, z, no] of spots) { const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < bd) { bd = d; best = no; } }
      if (!byWing.has(best)) byWing.set(best, []);
      byWing.get(best)!.push(n);
    }
    const decor: THREE.Group[] = [];
    for (const [no, nodes] of byWing) {
      const g = new THREE.Group(); g.userData["wing"] = no;
      for (const m of this.mergeByMaterial(nodes)) g.add(m);
      decor.push(g);
    }
    for (const n of staticNodes) root.remove(n);
    root.add(baseGroup, staticGroup, ...decor);

    for (const node of wingNodes) {
      const no = +/^Wing_(\d)_/.exec(node.name)![1]!;
      const ud = node.userData;
      const w: WingRec = { no, node, rooms: [], spots: [], hulls: [], outline: new THREE.Group(),
        info: { no, name: ud["wing_name"], nameAr: ud["wing_name_ar"], description: ud["description"], rooms: [] } };
      this.wings.set(no, w);
      const merged = this.mergeByMaterial([node]);
      const inv = node.matrixWorld.clone().invert();
      // the merged copy draws the wing; the original meshes stay only as hidden per-room overlays for picking / glow
      node.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.visible = false; });
      for (const mm of merged) { mm.matrixAutoUpdate = false; mm.matrix.copy(inv); node.add(mm); }
      node.traverse((r) => {
        if (!/^Room_\d+$/.test(r.name)) return;
        const num = String(r.userData["room_number"]);
        const room: RoomRec = { num, wing: no, node: r, mats: [], meshes: [], box: new THREE.Box3(), anchor: new THREE.Vector3() };
        r.traverse((o) => {
          if (!(o as THREE.Mesh).isMesh || o.parent === node) return;
          const mesh = o as THREE.Mesh;
          if (merged.includes(mesh)) return;
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map((x) => x.clone()) : mesh.material.clone();
          for (const x of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
            if (x.emissive) room.mats.push(x);
            // overlay sits exactly on the merged copy: pull it forward in the depth test so it doesn't flicker
            x.polygonOffset = true; x.polygonOffsetFactor = -2; x.polygonOffsetUnits = -8;
          }
          mesh.userData["room"] = num;
          mesh.visible = false; mesh.castShadow = false; mesh.renderOrder = 1;
          room.meshes.push(mesh);
          this.pickables.push(mesh);
        });
        room.box.setFromObject(r, true);
        const a = r.getObjectByName("Anchor_" + num);
        if (a) a.getWorldPosition(room.anchor);
        else room.box.getCenter(room.anchor).setY(room.box.max.y + 1);
        w.rooms.push(room); this.rooms.set(num, room);
      });
      w.rooms.sort((a, b) => a.num.localeCompare(b.num));
      w.info.rooms = w.rooms.map((r) => r.num);
    }
    this.scene.add(root);
    this.buildOutlines();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Bake world transforms (and GPU instances) into one geometry per material. */
  private mergeByMaterial(nodes: THREE.Object3D[]) {
    const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean }>();
    const tmp = new THREE.Matrix4();
    for (const n of nodes) n.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      let b = buckets.get(mesh.material);
      if (!b) { b = { geos: [], cast: false }; buckets.set(mesh.material, b); }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const im = mesh as THREE.InstancedMesh;
        for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, tmp); b.geos.push(cleanGeometry(im.geometry, tmp.clone().premultiply(im.matrixWorld))); }
      } else b.geos.push(cleanGeometry(mesh.geometry, mesh.matrixWorld));
      b.cast = b.cast || mesh.castShadow;
    });
    const out: THREE.Mesh[] = [];
    for (const [mat, b] of buckets) {
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue;
      const own = mat.clone(); // own copy per group (vertex colours switched on below)
      if (mat.userData["grain"]) groundGrain(own as THREE.MeshStandardMaterial, mat.userData["grain"]);
      if (!/^Water_/.test(mat.name) && mat !== this.seaMat && mat !== this.poolMat) own.vertexColors = true; // baked AO
      const mesh = new THREE.Mesh(merged, own);
      mesh.castShadow = b.cast && mat !== this.seaMat && mat !== this.poolMat;
      mesh.userData["castDefault"] = mesh.castShadow;
      mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }

  private buildOutlines() {
    const line = new THREE.MeshBasicMaterial({ color: "#fff3dc", transparent: true, opacity: 0.38, depthWrite: false });
    const fill = new THREE.MeshBasicMaterial({ color: "#fff3dc", transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide });
    for (const w of this.wings.values()) {
      for (const c of clusters(w.rooms).sort((a, b) => b.length - a.length)) {
        const cb = new THREE.Box3(); for (const r of c) cb.union(r.box);
        const spot = cb.getCenter(new THREE.Vector3()); spot.y = cb.max.y + 2; w.spots.push(spot);
        const pts: [number, number][] = [];
        for (const r of c) { const b = r.box; pts.push([b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]); }
        let h = hull2d(pts);
        const cx = h.reduce((s, p) => s + p[0], 0) / h.length, cz = h.reduce((s, p) => s + p[1], 0) / h.length;
        h = h.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / d) * 3.5, z + ((z - cz) / d) * 3.5]; });
        w.hulls.push(h);
        const y = Math.min(...c.map((r) => r.box.min.y)) + 0.35;
        const shape = new THREE.Shape(h.map(([x, z]) => new THREE.Vector2(x, -z)));
        const f = new THREE.Mesh(new THREE.ShapeGeometry(shape), fill);
        f.rotation.x = -Math.PI / 2; f.position.y = y; f.renderOrder = 3;
        w.outline.add(f);
        for (let i = 0; i < h.length; i++) {
          const [ax, az] = h[i]!, [bx, bz] = h[(i + 1) % h.length]!;
          const seg = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(bx - ax, bz - az) + 0.3, 0.3), line);
          seg.rotation.set(-Math.PI / 2, 0, -Math.atan2(bz - az, bx - ax));
          seg.position.set((ax + bx) / 2, y + 0.02, (az + bz) / 2); seg.renderOrder = 4;
          w.outline.add(seg);
        }
      }
      this.scene.add(w.outline);
    }
  }

  // ------------------------------------------------------------------ mounting
  mount(container: HTMLElement, cb: MapCallbacks) {
    this.container = container; this.cb = cb;
    container.prepend(this.renderer.domElement);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.clock.getDelta();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }
  unmount() {
    this.tracking = false;
    this.controls.enabled = true;
    this.renderer.setAnimationLoop(null);
    this.ro?.disconnect(); this.ro = null;
    this.renderer.domElement.remove();
    this.container = null; this.cb = null;
  }
  private resize() {
    if (!this.container) return;
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.W = w; this.H = h;
    this.camera.aspect = w / h; this.applyInset();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + "px"; this.renderer.domElement.style.height = h + "px";
    this.composer.setSize(w, h);
    if (this.tracking) this.setTrackingMode(true);
  }

  // ------------------------------------------------------------------ public API
  wingList(): WingInfo[] { return [...this.wings.values()].sort((a, b) => a.no - b.no).map((w) => w.info); }
  wingSpots(no: number) { return this.wings.get(no)?.spots ?? []; }
  /** ground outline of each group of a wing's rooms, [x, z] in metres */
  wingHulls(no: number) { return this.wings.get(no)?.hulls ?? []; }
  roomAnchor(num: string) { return this.rooms.get(num)?.anchor ?? null; }
  /** North-up overview; camera gestures and room flights stay disabled until tracking exits. */
  setTrackingMode(active: boolean) {
    this.tracking = active;
    this.tween = null;
    this.controls.enabled = trackingPolicy(active).canOrbit;
    this.setHoverWing(null);
    this.setHoverRoom(null);
    this.focus = null;
    // The housekeeper panel covers the right of the stage: keep the rooms inside the free area left of it, so no
    // name pill can end up hidden under the card. The panel is a sibling of the canvas, so look from the stage,
    // not from the canvas container. On narrow screens the panel is a bottom strip, so only a panel that is
    // clearly a side panel counts as an inset.
    const panel = this.container?.closest(".resort-map-stage")?.querySelector(".rm-tracking-panel") as HTMLElement | null;
    const pw = panel ? panel.getBoundingClientRect().width : 0;
    this.insetTo = active && pw > 0 && pw < this.W * 0.5 ? Math.round(pw + 16) : 0;
    this.inset = this.insetTo;
    this.applyInset();
    if (active) {
      // Frame the rooms, not the whole resort rectangle: the housekeeper view reads a tight top-down picture.
      const b = Object.keys(mapLayout.rooms).length ? trackingFrame(mapLayout.rooms) : mapLayout.home;
      const box = new THREE.Box3(new THREE.Vector3(b.minX, 0, b.minZ), new THREE.Vector3(b.maxX, 12, b.maxZ));
      const target = box.getCenter(new THREE.Vector3());
      const polar = 0.001;
      const radius = this.fitRadius(target, polar, 0, box, 0.92);
      this.controls.target.copy(target);
      this.camera.position.setFromSpherical(new THREE.Spherical(radius, polar, 0)).add(target);
      this.camera.lookAt(target);
    } else {
      this.controls.target.copy(this.home.target);
      this.camera.position.copy(this.home.pos);
      this.camera.lookAt(this.home.target);
    }
    this.camera.updateMatrixWorld();
  }
  trackingProject(x: number, z: number) { return this.project(new THREE.Vector3(x, 12, z)); }
  isMoving() { return !!this.tween; }
  /** Overview camera: north up, tilted 56° from straight down, framing the given ground rectangle by height only,
   *  so the same distance works at any canvas width (wider canvases just show more on the sides). Becomes "home" (where focusWing(null) returns) and the camera jumps there. */
  fitHome(b: { minX: number; maxX: number; minZ: number; maxZ: number }) {
    const box = new THREE.Box3(new THREE.Vector3(b.minX, 0, b.minZ), new THREE.Vector3(b.maxX, 6, b.maxZ));
    const c = box.getCenter(new THREE.Vector3()).setY(0);
    const phi = HOME_TILT, theta = 0;
    const radius = this.fitRadius(c, phi, theta, box, 1.05, true);
    this.home.target.copy(c);
    this.home.pos.setFromSpherical(new THREE.Spherical(radius, phi, theta)).add(c);
    this.tween = null; this.controls.enabled = true; this.focus = null;
    for (const x of this.wings.values()) x.outline.visible = false;
    this.controls.target.copy(c);
    this.camera.position.copy(this.home.pos);
    this.camera.lookAt(c);
    this.renderer.shadowMap.needsUpdate = true;
  }
  /** The wing drawer covers `px` on the right: ease the picture left by half of it. Set before focusWing so the
   *  wing is framed inside the visible part. */
  setInset(px: number) { this.insetTo = Math.max(0, Math.round(px)); if (!this.container) this.inset = this.insetTo; }
  private applyInset() {
    const s = this.inset / 2;
    if (s > 0.5) this.camera.setViewOffset(this.W, this.H, s, 0, this.W, this.H);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  private stepInset() {
    if (this.inset === this.insetTo) return;
    const d = this.insetTo - this.inset;
    this.inset = Math.abs(d) < 1 ? this.insetTo : this.inset + d * 0.16;
    this.applyInset();
  }
  /** zoom toward / away from the current target (buttons) */
  zoomBy(f: number) {
    if (!trackingPolicy(this.tracking).canZoom) return;
    const s0 = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    const r = THREE.MathUtils.clamp(s0.radius * f, this.controls.minDistance, this.controls.maxDistance);
    this.flyOrbit(this.controls.target.clone(), r, s0.phi, s0.theta, 350, 0);
  }
  /** draw one frame now, even while paused */
  renderOnce() { this.controls.update(); this.composer.render(); }
  /** compile shaders ahead of the first frame, so the first flight does not stall */
  warm() { this.renderer.compile(this.scene, this.camera); }
  focusedWing() { return this.focus?.no ?? null; }

  /** world → container pixels; null when behind the camera */
  project(p: THREE.Vector3): [number, number] | null {
    this.v.copy(p).project(this.camera);
    if (this.v.z > 1) return null;
    return [((this.v.x + 1) / 2) * this.W, ((1 - this.v.y) / 2) * this.H];
  }

  glowRoom(num: string | null, k: number) {
    const r = num ? this.rooms.get(num) : null;
    if (!r) return;
    for (const m of r.mats) { m.emissive.copy(BRASS); m.emissiveIntensity = k; }
    for (const o of r.meshes) o.visible = k > 0;
  }
  private glowWing(w: WingRec | null, k: number) { if (w) for (const r of w.rooms) this.glowRoom(r.num, k); }
  setHoverWing(no: number | null) {
    const w = no ? this.wings.get(no) ?? null : null;
    if (w === this.hoverWing) return;
    this.glowWing(this.hoverWing, 0);
    this.hoverWing = w;
    if (!this.focus) this.glowWing(w, 0.4);
  }
  setHoverRoom(num: string | null) {
    const r = num ? this.rooms.get(num) ?? null : null;
    if (r === this.hoverRoom) return;
    if (this.hoverRoom && this.hoverRoom !== this.selRoom) this.glowRoom(this.hoverRoom.num, 0);
    this.hoverRoom = r;
    if (r && r !== this.selRoom) this.glowRoom(r.num, 0.3);
  }
  /** the room whose drawer is open stays lit */
  setSelectedRoom(num: string | null) {
    const r = num ? this.rooms.get(num) ?? null : null;
    if (r === this.selRoom) return;
    if (this.selRoom) this.glowRoom(this.selRoom.num, 0);
    this.selRoom = r;
    if (r) this.glowRoom(r.num, 0.22);
  }

  focusWing(no: number | null, force = false) {
    if (this.tracking) return;
    const w = no ? this.wings.get(no) ?? null : null;
    if (w === this.focus && !force) return;
    this.glowWing(this.hoverWing, 0); this.hoverWing = null;
    this.focus = w;
    for (const x of this.wings.values()) x.outline.visible = false;
    if (w) {
      const box = new THREE.Box3().setFromObject(w.node);
      const c = box.getCenter(new THREE.Vector3()); c.y = Math.max(0, box.min.y);
      const theta = 20 * DEG, phi = 46 * DEG; // tilt in from the overview; a small fixed turn keeps north roughly up
      this.flyOrbit(c, this.fitRadius(c, phi, theta, box), phi, theta);
    } else this.flyTo(this.home.pos.clone(), this.home.target.clone(), 1600);
    this.cb?.onWing(w?.no ?? null);
  }

  /** Fly to just in front of one room, looking at its facade (the model's rooms face their local -Z), then call
   *  done(). Focuses the room's wing too. The rest of the resort always stays fully drawn. */
  focusRoom(num: string, done?: () => void) {
    if (this.tracking) return;
    const room = this.rooms.get(num);
    if (!room) { done?.(); return; }
    const w = this.wings.get(room.wing) ?? null;
    if (w !== this.focus) {
      this.glowWing(this.hoverWing, 0); this.hoverWing = null;
      this.focus = w;
      for (const x of this.wings.values()) x.outline.visible = false;
      this.cb?.onWing(w?.no ?? null);
    }
    const q = room.node.getWorldQuaternion(new THREE.Quaternion());
    const front = new THREE.Vector3(0, 0, -1).applyQuaternion(q).setY(0).normalize();
    const c = room.box.getCenter(new THREE.Vector3());
    c.y = room.box.min.y + (room.box.max.y - room.box.min.y) * 0.4;
    const theta = Math.atan2(front.x, front.z), phi = 56 * DEG; // high enough to look over the palms in front
    this.flyOrbit(c, Math.max(16, this.fitRadius(c, phi, theta, room.box, 0.42)), phi, theta, 1400);
    if (this.tween) this.tween.done = done;
  }

  // ------------------------------------------------------------------ camera
  private flyOrbit(target: THREE.Vector3, radius: number, polar: number, theta: number, ms = 1500, arc = 0.18) {
    const s0 = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    let d = theta - s0.theta; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.tween = { arc, t0: performance.now(), ms, q0: this.controls.target.clone(), q1: target.clone(), r0: s0.radius, r1: radius, p0: s0.phi, p1: polar, a0: s0.theta, a1: s0.theta + d };
    this.controls.enabled = false;
  }
  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, ms: number) {
    const s = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
    this.flyOrbit(target, s.radius, s.phi, s.theta, ms);
  }
  private stepTween(now: number) {
    const t = this.tween;
    if (!t) return false;
    const raw = Math.min(1, (now - t.t0) / t.ms);
    const e = raw < 0.5 ? 4 * raw ** 3 : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    this.controls.target.lerpVectors(t.q0, t.q1, e);
    const r = THREE.MathUtils.lerp(t.r0, t.r1, e) + Math.sin(Math.PI * e) * t.arc * Math.max(t.r0, t.r1);
    this.camera.position.setFromSpherical(new THREE.Spherical(r, THREE.MathUtils.lerp(t.p0, t.p1, e), THREE.MathUtils.lerp(t.a0, t.a1, e))).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    if (raw >= 1) { this.tween = null; this.controls.enabled = true; t.done?.(); }
    return true;
  }
  /** smallest distance at which a box fits the view */
  private fitRadius(target: THREE.Vector3, phi: number, theta: number, box: THREE.Box3, fill = 0.9, heightOnly = false) {
    const pts: THREE.Vector3[] = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
    const cam = this.camera.clone();
    cam.clearViewOffset();
    // only the part of the canvas left of the wing drawer counts as visible
    const xs = this.W / Math.max(1, this.W - this.insetTo);
    const v = new THREE.Vector3();
    const fits = (r: number) => {
      cam.position.setFromSpherical(new THREE.Spherical(r, phi, theta)).add(target);
      cam.lookAt(target); cam.updateMatrixWorld();
      for (const p of pts) {
        v.copy(p).project(cam);
        if (v.z > 1 || (!heightOnly && Math.abs(v.x) * xs > fill) || Math.abs(v.y) > fill * 0.92) return false;
      }
      return true;
    };
    let lo = 4, hi = 4000;
    for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
    return hi;
  }

  // ------------------------------------------------------------------ picking
  private pick(e: PointerEvent) {
    if (!this.root) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObjects(this.pickables, false)[0];
    return hit ? this.rooms.get(hit.object.userData["room"]) ?? null : null;
  }
  private handleHover() {
    if (this.tracking || !this.lastMove || this.tween || !this.root) return;
    const e = this.lastMove; this.lastMove = null;
    const room = this.pick(e);
    this.renderer.domElement.style.cursor = room ? "pointer" : "";
    if (!this.focus) this.setHoverWing(room?.wing ?? null);
    else this.setHoverRoom(room && room.wing === this.focus.no ? room.num : null);
  }

  private frame(now: number) {
    const dt = this.clock.getDelta();
    if (this.paused && !this.tween && this.inset === this.insetTo) return;
    this.waterNormals.offset.x += dt * 0.012; this.waterNormals.offset.y += dt * 0.007; this.poolNormals.offset.x -= dt * 0.02;
    this.seaDetail.offset.x -= dt * 0.02; this.seaDetail.offset.y += dt * 0.013; this.time.value += dt;
    this.ao.enabled = this.camera.position.distanceTo(this.controls.target) < 260;
    this.stepTween(now); this.stepInset(); this.handleHover();
    if (!this.tracking) this.controls.update();
    this.composer.render();
    this.cb?.onFrame();
  }
}

const SUN_AZ = Math.atan2(-0.48, -0.85);

let engine: ResortMapEngine | null = null;
/** One engine per page load: switching views keeps the parsed model, so the map reopens instantly. */
export function getResortMap() {
  if (!engine) engine = new ResortMapEngine();
  return engine;
}
export type { ResortMapEngine };
