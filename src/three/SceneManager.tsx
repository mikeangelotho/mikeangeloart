import * as three from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// True mathematical recursive geometric fractal (Menger / self-similar orthogonal subdivision)
// + branchless 8x8 Bayer ordered dithering + unified geometric block disintegration
const FRACTAL_HOLO_GLSL = `
  float mengerCross(vec3 p) {
    vec3 a = abs(fract(p) - 0.5);
    float dxy = max(a.x, a.y);
    float dyz = max(a.y, a.z);
    float dzx = max(a.z, a.x);
    return min(dxy, min(dyz, dzx));
  }

  // 4-level recursive self-similar geometric fractal lattice in 3D space
  float geometricFractal(vec3 pos, float t) {
    float acc = 0.0;
    float weight = 0.54;
    float scale = 1.0;

    for (int i = 0; i < 4; i++) {
      float fi = float(i + 1);
      vec3 sp = pos * scale + vec3(0.0, t * 0.028 * fi, t * 0.014 * fi);
      float c = mengerCross(sp);
      // Crisp geometric recursive cells + thin self-similar subdivision ribs
      float cell = smoothstep(0.14, 0.17, c) - smoothstep(0.36, 0.39, c);
      float rib = 1.0 - smoothstep(0.0, 0.045, abs(c - 0.333));
      acc += (cell * 0.58 + rib * 0.82) * weight;
      scale *= 2.4;
      weight *= 0.58;
    }
    return clamp(acc, 0.0, 1.0);
  }

  float cellHash3(vec3 cell) {
    return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  // Matches JS computeDissolveOrder() identically so fragments detach from the exact eroding cells
  float dissolveOrder(vec3 p, float refRadius) {
    float safeR = max(0.001, refRadius);
    float r = min(1.0, length(p) / safeR);
    float diag = 0.5 - (p.x * 0.35 + p.y * 0.25) / (safeR * 1.4);
    float cellScale = 3.6 / safeR;
    float ch = cellHash3(floor(p * cellScale));
    return clamp(0.62 * (1.0 - r * 0.55) + 0.18 * diag + 0.28 * ch, 0.02, 0.98);
  }

  float bayer2(vec2 a) {
    return 2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y;
  }

  float bayer8(vec2 pos) {
    vec2 p = mod(floor(pos), 8.0);
    vec2 p0 = mod(p, 2.0);
    vec2 p1 = mod(floor(p * 0.5), 2.0);
    vec2 p2 = floor(p * 0.25);
    return (bayer2(p0) * 16.0 + bayer2(p1) * 4.0 + bayer2(p2) + 0.5) / 64.0;
  }
`;

function computeDissolveOrder(p: three.Vector3, refRadius: number): number {
  const safeR = Math.max(0.001, refRadius);
  const r = Math.min(1, p.length() / safeR);
  const diag = 0.5 - (p.x * 0.35 + p.y * 0.25) / (safeR * 1.4);
  const cellScale = 3.6 / safeR;
  const cx = Math.floor(p.x * cellScale);
  const cy = Math.floor(p.y * cellScale);
  const cz = Math.floor(p.z * cellScale);
  const raw = Math.sin(cx * 127.1 + cy * 311.7 + cz * 74.7) * 43758.5453;
  const ch = raw - Math.floor(raw);
  const val = 0.62 * (1 - r * 0.55) + 0.18 * diag + 0.28 * ch;
  return Math.min(0.98, Math.max(0.02, val));
}

export default class SceneManager {
  #renderer: three.WebGLRenderer | null = null;
  private containerEl: HTMLElement | null = null;
  private scene: three.Scene | null = null;
  private camera: three.PerspectiveCamera | null = null;
  private model: three.Object3D | null = null;
  private scrollHandler: (() => void) | null = null;
  private animationId: number | null = null;
  private initialized = false;
  private disposed = false;
  private modelFailed = false;
  private motionEnabled = true;
  private lastFrameTime = 0;
  private elapsedSeconds = 0.8;
  private timeUniforms: Array<{ value: number }> = [];
  private blurUniforms: Array<{ value: number }> = [];
  private pixelScaleUniforms: Array<{ value: number }> = [];
  private pointPixelRatioUniforms: Array<{ value: number }> = [];
  _zoom: number;

  constructor(zoom: number = 16) { this._zoom = zoom; }

  private lastFilterKey = "";

  private computeBlurAmount(): number {
    // Smooth 14-second rack-focus cycle: 0 = sharp geometric hologram, 1 = blurred & dispersed
    const raw = 0.5 - 0.5 * Math.cos((this.elapsedSeconds / 14) * Math.PI * 2);
    return raw * raw * (3 - 2 * raw);
  }

  private applyLensFocus(blurAmount: number) {
    for (const u of this.blurUniforms) u.value = blurAmount;
    if (!this.containerEl) return;
    // Quantize to 0.004 increments so slow cosine peaks/troughs skip redundant filter string churn.
    const q = Math.round(blurAmount * 250) / 250;
    const key = `${q}`;
    if (key === this.lastFilterKey) return;
    this.lastFilterKey = key;
    const blurPx = (q * 7.5).toFixed(2);
    const glowInner = (8 + q * 8).toFixed(1);
    const glowOuter = (20 + q * 14).toFixed(1);
    const opacity = (0.36 - q * 0.14).toFixed(3);
    this.containerEl.style.filter =
      `blur(${blurPx}px) drop-shadow(0 0 ${glowInner}px rgba(255, 255, 255, ${(0.68 - q * 0.22).toFixed(2)})) drop-shadow(0 0 ${glowOuter}px rgba(210, 210, 210, 0.36))`;
    this.containerEl.style.opacity = opacity;
  }

  setMotionEnabled(enabled: boolean) {
    const next = enabled && !this.modelFailed;
    if (next === this.motionEnabled) return;
    this.motionEnabled = next;
    if (!this.motionEnabled) {
      this.stopAnimation();
      this.applyLensFocus(0);
      this.render();
    }
  }

  startAnimation() {
    if (this.disposed || !this.motionEnabled || this.animationId !== null) return;
    this.lastFrameTime = 0;
    const animate = (time: number) => {
      if (this.disposed || !this.motionEnabled) return;
      const delta = this.lastFrameTime ? Math.min(time - this.lastFrameTime, 64) : 16;
      this.lastFrameTime = time;
      this.elapsedSeconds += delta * 0.001;
      for (const u of this.timeUniforms) u.value = this.elapsedSeconds;
      this.applyLensFocus(this.computeBlurAmount());
      if (this.model) this.model.rotation.y += 0.0003 * delta;
      this.render();
      this.animationId = requestAnimationFrame(animate);
    };
    this.animationId = requestAnimationFrame(animate);
  }

  stopAnimation() {
    if (this.animationId !== null) cancelAnimationFrame(this.animationId);
    this.animationId = null;
    this.lastFrameTime = 0;
  }

  private render() {
    if (!this.disposed && this.#renderer && this.scene && this.camera) {
      this.#renderer.render(this.scene, this.camera);
    }
  }

  private disposeMaterials(materials: Set<three.Material>) {
    const textures = new Set<three.Texture>();
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof three.Texture) textures.add(value);
      });
      material.dispose();
    });
    textures.forEach((texture) => texture.dispose());
  }

  private disposeObject(object: three.Object3D) {
    const geometries = new Set<three.BufferGeometry>();
    const materials = new Set<three.Material>();
    object.traverse((child) => {
      if (
        !(
          child instanceof three.Mesh ||
          child instanceof three.LineSegments ||
          child instanceof three.Points
        )
      ) {
        return;
      }
      geometries.add(child.geometry);
      const childMaterials = Array.isArray(child.material) ? child.material : [child.material];
      childMaterials.forEach((material) => materials.add(material));
    });
    geometries.forEach((geometry) => geometry.dispose());
    this.disposeMaterials(materials);
  }

  /**
   * Single clean FrontSide depth-writing hologram shader (zero duplicate solidify shell,
   * zero wireframe/vertex lines, zero back-face clutter):
   * - True recursive 4-scale geometric Menger fractal with subtle interior parallax depth
   * - Crisp 8x8 Bayer ordered micro-dot dithering across the body
   * - Unified fractal-cell disintegration as uBlur rises: outer/edge geometric blocks
   *   physically erode away while matching micro-fragments detach from those exact seams
   */
  private createFractalHologramMaterial(
    dotPixelScale: number,
    fractalScale: number,
    refRadius: number,
    meshToPivot: three.Matrix4,
  ) {
    const uTime = { value: this.elapsedSeconds };
    const uBlur = { value: 0 };
    const uDotScale = { value: dotPixelScale };
    this.timeUniforms.push(uTime);
    this.blurUniforms.push(uBlur);
    this.pixelScaleUniforms.push(uDotScale);

    return new three.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: true,
      side: three.FrontSide,
      uniforms: {
        uTime,
        uBlur,
        uDotScale,
        uFractalScale: { value: fractalScale },
        uRefRadius: { value: refRadius },
        uMeshToPivot: { value: meshToPivot },
        uDeepBlue: { value: new three.Color("#525252") },
        uCyanGlass: { value: new three.Color("#dcdcdc") },
        uVioletAccent: { value: new three.Color("#9e9e9e") },
        uRimWhite: { value: new three.Color("#ffffff") },
      },
      vertexShader: `
        uniform mat4 uMeshToPivot;
        varying vec3 vLocalPos;
        varying vec3 vPivotPos;
        varying vec3 vLocalViewDir;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vLocalPos = position;
          vPivotPos = (uMeshToPivot * vec4(position, 1.0)).xyz;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vec3 worldView = normalize(cameraPosition - worldPos.xyz);
          // Transform view vector into object space via rotation transpose (WebGL1/2 safe)
          vLocalViewDir = normalize(vec3(
            dot(modelMatrix[0].xyz, worldView),
            dot(modelMatrix[1].xyz, worldView),
            dot(modelMatrix[2].xyz, worldView)
          ));
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBlur;
        uniform float uDotScale;
        uniform float uFractalScale;
        uniform float uRefRadius;
        uniform vec3 uDeepBlue;
        uniform vec3 uCyanGlass;
        uniform vec3 uVioletAccent;
        uniform vec3 uRimWhite;
        varying vec3 vLocalPos;
        varying vec3 vPivotPos;
        varying vec3 vLocalViewDir;
        varying vec3 vNormalView;
        varying vec3 vViewDir;

        ${FRACTAL_HOLO_GLSL}

        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);

          // Optical glass contour border directly along the shape's true bevels & silhouette
          float fresnel = pow(1.0 - ndotv, 2.2);
          float glassBorder = smoothstep(0.46, 0.94, 1.0 - ndotv);

          // Two-layer parallax geometric fractal inside the crystal volume
          vec3 pSurface = vLocalPos * uFractalScale;
          vec3 pDeep = (vLocalPos - normalize(vLocalViewDir) * (0.14 / uFractalScale)) * uFractalScale;
          float fracFront = geometricFractal(pSurface, uTime);
          float fracInner = geometricFractal(pDeep * 1.35 + vec3(0.17), -uTime * 0.55);
          float fractal = clamp(fracFront * 0.7 + fracInner * 0.52, 0.0, 1.0);

          float threshold = bayer8(gl_FragCoord.xy / uDotScale);

          // Unified geometric cell erosion: as uBlur rises, outer/edge fractal blocks break apart
          float wave = uBlur * 0.68;
          float dOrder = dissolveOrder(vPivotPos, uRefRadius);
          float erodeDelta = dOrder + (fracFront - 0.5) * 0.07 - wave;
          if (wave > 0.01 && erodeDelta < (threshold - 0.5) * 0.08) discard;

          // Subtle bright break-line right along the actively crumbling geometric seam
          float fractureEdge = wave > 0.01 ? (1.0 - smoothstep(0.0, 0.11, erodeDelta)) * uBlur : 0.0;

          // Clean directional lighting so the sculptural 3D planes stay legible
          vec3 L = normalize(vec3(0.55, 0.72, 0.75));
          float diffuse = 0.42 + 0.58 * max(dot(N, L), 0.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0);

          // Subtle fine horizontal hologram phase modulation
          float scan = 0.9 + 0.1 * sin(gl_FragCoord.y * 0.55 - uTime * 2.0);

          // Interior body dissolves cleanly via 8x8 Bayer ordered dithering
          float bodyDensity = clamp((0.14 + fractal * 0.62) * diffuse * scan + fresnel * 0.72 + fractureEdge * 0.35, 0.0, 1.0);
          if (glassBorder < 0.74 && fractureEdge < 0.35 && bodyDensity < threshold) discard;

          // Quantized holographic tonal palette: cobalt -> violet -> cyan glass -> white rim
          float quantized = floor(bodyDensity * 5.0) / 5.0;
          vec3 col = mix(uDeepBlue, uVioletAccent, smoothstep(0.25, 0.8, fracInner));
          col = mix(col, uCyanGlass, smoothstep(0.32, 0.86, fracFront * 0.7 + fresnel * 0.65));
          col = mix(col, uRimWhite, clamp(glassBorder * 0.82 + fractureEdge * 0.85 + spec * 0.75 + quantized * 0.14, 0.0, 1.0));

          float alpha = clamp(0.45 + glassBorder * 0.5 + fresnel * 0.35 + fractureEdge * 0.4 + spec * 0.25, 0.0, 0.98);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }

  /**
   * Restrained micro-fragment dispersion coupled directly to the mesh's dissolve wave.
   * Fragments stay hidden while their parent cell on the model is intact; the moment
   * that cell erodes away during lens blur, matching 2-3px dither shards detach gently
   * from that exact spot and drift a short cohesive distance before re-assembling.
   */
  private buildDispersionParticles(
    pivotGroup: three.Group,
    refRadius: number,
    pixelRatio: number,
    isMobile: boolean,
  ): three.Points | null {
    pivotGroup.updateMatrixWorld(true);

    type Tri = {
      a: three.Vector3;
      b: three.Vector3;
      c: three.Vector3;
      n: three.Vector3;
      cumArea: number;
    };

    const tris: Tri[] = [];
    let totalArea = 0;

    const vA = new three.Vector3();
    const vB = new three.Vector3();
    const vC = new three.Vector3();
    const e1 = new three.Vector3();
    const e2 = new three.Vector3();
    const cross = new three.Vector3();

    pivotGroup.traverse((child) => {
      if (!(child instanceof three.Mesh)) return;
      const pos = child.geometry.getAttribute("position");
      if (!pos) return;
      const index = child.geometry.getIndex();
      const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

      for (let t = 0; t < triCount; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(pos, i0).applyMatrix4(child.matrixWorld);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(child.matrixWorld);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(child.matrixWorld);

        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        cross.crossVectors(e1, e2);
        const area = cross.length() * 0.5;
        if (area <= 1e-8) continue;

        totalArea += area;
        tris.push({
          a: vA.clone(),
          b: vB.clone(),
          c: vC.clone(),
          n: cross.clone().normalize(),
          cumArea: totalArea,
        });
      }
    });

    if (tris.length === 0 || totalArea <= 0) return null;

    // Deterministic mulberry32 PRNG
    let seed = 0x51a7c3d1;
    const rand = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Restrained count — only fine micro-fragments peeling off actively eroding cells
    const count = isMobile ? 280 : 560;
    const positions = new Float32Array(count * 3);
    const dirs = new Float32Array(count * 3);
    const dissolves = new Float32Array(count);
    const seeds = new Float32Array(count * 3);

    const p = new three.Vector3();
    const dir = new three.Vector3();

    for (let i = 0; i < count; i++) {
      const target = rand() * totalArea;
      let lo = 0;
      let hi = tris.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (tris[mid].cumArea < target) lo = mid + 1;
        else hi = mid;
      }
      const tri = tris[lo];

      const r1 = Math.sqrt(rand());
      const r2 = rand();
      const b0 = 1 - r1;
      const b1 = r1 * (1 - r2);
      const b2 = r1 * r2;

      p.set(
        tri.a.x * b0 + tri.b.x * b1 + tri.c.x * b2,
        tri.a.y * b0 + tri.b.y * b1 + tri.c.y * b2,
        tri.a.z * b0 + tri.b.z * b1 + tri.c.z * b2,
      );

      // Cohesive gentle breeze (upper-right) + subtle surface normal lift so fragments
      // read as pieces flaking directly off the disintegrating model
      dir.set(0.52, 0.36, 0.14).addScaledVector(tri.n, 0.45);
      dir.x += (rand() - 0.5) * 0.35;
      dir.y += (rand() - 0.5) * 0.35;
      dir.z += (rand() - 0.5) * 0.35;
      dir.normalize();

      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;

      dirs[i * 3] = dir.x;
      dirs[i * 3 + 1] = dir.y;
      dirs[i * 3 + 2] = dir.z;

      dissolves[i] = computeDissolveOrder(p, refRadius);

      // x = short drift distance multiplier, y = phase seed, z = color/size seed
      seeds[i * 3] = 0.45 + rand() * 0.75;
      seeds[i * 3 + 1] = rand() * Math.PI * 2;
      seeds[i * 3 + 2] = rand();
    }

    const geometry = new three.BufferGeometry();
    geometry.setAttribute("position", new three.BufferAttribute(positions, 3));
    geometry.setAttribute("aDir", new three.BufferAttribute(dirs, 3));
    geometry.setAttribute("aDissolve", new three.BufferAttribute(dissolves, 1));
    geometry.setAttribute("aSeed", new three.BufferAttribute(seeds, 3));

    const uTime = { value: this.elapsedSeconds };
    const uBlur = { value: 0 };
    const uPixelRatio = { value: pixelRatio };
    this.timeUniforms.push(uTime);
    this.blurUniforms.push(uBlur);
    this.pointPixelRatioUniforms.push(uPixelRatio);

    const material = new three.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: three.NormalBlending,
      uniforms: {
        uTime,
        uBlur,
        uPixelRatio,
        uDeepBlue: { value: new three.Color("#525252") },
        uCyanGlass: { value: new three.Color("#dcdcdc") },
        uVioletAccent: { value: new three.Color("#9e9e9e") },
        uRimWhite: { value: new three.Color("#ffffff") },
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute float aDissolve;
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uBlur;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vAge;
        varying float vColorMix;

        void main() {
          // Exact same dissolve front as the mesh (wave = uBlur * 0.68)
          float wave = uBlur * 0.68;
          float past = wave - aDissolve;

          // Stay completely hidden while this cell of the 3D model is still solid
          if (past <= 0.0 || wave <= 0.01) {
            vAlpha = 0.0;
            vAge = 0.0;
            vColorMix = aSeed.z;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            return;
          }

          float age = clamp(past / 0.36, 0.0, 1.0);
          float ease = age * (2.0 - age);

          // Restrained short drift right off the eroding fracture edge
          float dist = ease * aSeed.x * 0.24;
          float wobble = sin(uTime * 1.4 + aSeed.y) * 0.018 * age;
          vec3 displaced = position + aDir * dist + vec3(0.0, wobble, wobble * 0.6);

          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          gl_Position = projectionMatrix * mvPos;

          // Tiny crisp 2px-3.5px dither-scale shards matching the logo's own dots
          float size = mix(2.2, 3.6, aSeed.z) * (1.0 - age * 0.32);
          gl_PointSize = clamp(size * uPixelRatio * (5.2 / max(1.0, -mvPos.z)), 1.5, 4.5);

          // Appear cleanly as the cell breaks, then gently dissolve away as fragments drift
          float fadeIn = smoothstep(0.0, 0.14, age);
          float fadeOut = 1.0 - smoothstep(0.35, 1.0, age);
          vAlpha = fadeIn * fadeOut * 0.78;
          vAge = age;
          vColorMix = aSeed.z;
        }
      `,
      fragmentShader: `
        uniform vec3 uDeepBlue;
        uniform vec3 uCyanGlass;
        uniform vec3 uVioletAccent;
        uniform vec3 uRimWhite;
        varying float vAlpha;
        varying float vAge;
        varying float vColorMix;

        void main() {
          if (vAlpha <= 0.01) discard;
          // Sharp square dither shard matching the mesh's 8x8 Bayer dots
          vec2 uv = abs(gl_PointCoord - 0.5);
          if (max(uv.x, uv.y) > 0.46) discard;

          vec3 col = mix(uDeepBlue, uVioletAccent, smoothstep(0.0, 0.5, vColorMix));
          col = mix(col, uCyanGlass, smoothstep(0.45, 1.0, vColorMix));
          // Slightly brighter right as it breaks free from the glowing fracture seam
          col = mix(col, uRimWhite, (1.0 - smoothstep(0.0, 0.35, vAge)) * 0.55);

          gl_FragColor = vec4(col, vAlpha);
        }
      `,
    });

    const points = new three.Points(geometry, material);
    points.renderOrder = 2;
    return points;
  }

  private applyFractalHologram(
    pivotGroup: three.Group,
    dotPixelScale: number,
  ): number {
    pivotGroup.updateMatrixWorld(true);

    const meshes: three.Mesh[] = [];
    pivotGroup.traverse((child) => {
      if (child instanceof three.Mesh) meshes.push(child);
    });

    const overallBounds = new three.Box3().setFromObject(pivotGroup);
    const overallSize = overallBounds.getSize(new three.Vector3());
    const refSpan = Math.max(overallSize.x, overallSize.y, 0.25);
    const refRadius = overallSize.length() * 0.5;
    const fractalScale = 2.6 / refSpan;

    const originals = new Set<three.Material>();
    for (const mesh of meshes) {
      const childMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      childMaterials.forEach((m) => originals.add(m));
      const meshToPivot = mesh.matrixWorld.clone();
      mesh.material = this.createFractalHologramMaterial(
        dotPixelScale,
        fractalScale,
        refRadius,
        meshToPivot,
      );
    }
    this.disposeMaterials(originals);
    return refRadius;
  }

  init(element: HTMLElement, modelName: string) {
    if (this.initialized || this.disposed) return;
    this.initialized = true;
    this.containerEl = element;
    const isMobile = window.innerWidth < 768 || /Android|webOS|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const width = Math.max(1, element.offsetWidth);
    const height = Math.max(1, element.offsetHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5);
    const dotPixelScale = Math.max(1.5, pixelRatio * 2.0);

    this.scene = new three.Scene();
    this.camera = new three.PerspectiveCamera(isMobile ? 40 : 25, width / height, 0.1, 25);
    this.camera.position.z = 6;
    this.#renderer = new three.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: isMobile ? "low-power" : "default",
    });
    this.#renderer.setPixelRatio(pixelRatio);
    this.#renderer.setSize(width, height);
    element.appendChild(this.#renderer.domElement);

    const gltfLoader = new GLTFLoader();
    gltfLoader.load(modelName, (gltf) => {
      if (this.disposed || !this.scene) {
        this.disposeObject(gltf.scene);
        return;
      }

      const pivotGroup = new three.Group();
      const logoRoot = gltf.scene;

      // Center logo cleanly around its exact geometric pivot
      const bounds = new three.Box3().setFromObject(logoRoot);
      const center = bounds.getCenter(new three.Vector3());
      logoRoot.position.sub(center);

      pivotGroup.add(logoRoot);
      const refRadius = this.applyFractalHologram(pivotGroup, dotPixelScale);

      // Attach restrained micro-fragments synced to the exact same fractal cell dissolve wave
      const dispersionPoints = this.buildDispersionParticles(
        pivotGroup,
        refRadius,
        pixelRatio,
        isMobile,
      );
      if (dispersionPoints) pivotGroup.add(dispersionPoints);

      this.model = pivotGroup;
      this.scene.add(this.model);
      this.model.rotation.set(-0.33, 0.66, 0);
      this.applyLensFocus(this.motionEnabled ? this.computeBlurAmount() : 0);
      this.render();
    }, undefined, () => {
      this.modelFailed = true;
      this.stopAnimation();
    });

    this.scrollHandler = () => {
      if (!this.model || !this.motionEnabled || this.disposed) return;
      this.model.rotation.y += isMobile ? 0.04 : 0.075;
      if (this.animationId === null) this.render();
    };
    window.addEventListener("scroll", this.scrollHandler, { passive: true });
  }

  handleResize(element: HTMLElement) {
    if (this.disposed || !this.camera || !this.#renderer) return;
    const isMobile = window.innerWidth < 768 || /Android|webOS|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const width = Math.max(1, element.offsetWidth);
    const height = Math.max(1, element.offsetHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5);
    const dotPixelScale = Math.max(1.5, pixelRatio * 2.0);
    for (const u of this.pixelScaleUniforms) u.value = dotPixelScale;
    for (const u of this.pointPixelRatioUniforms) u.value = pixelRatio;
    this.camera.aspect = width / height;
    this.camera.fov = isMobile ? 40 : 25;
    this.camera.updateProjectionMatrix();
    this.#renderer.setPixelRatio(pixelRatio);
    this.#renderer.setSize(width, height);
    this.render();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopAnimation();
    if (this.scrollHandler) window.removeEventListener("scroll", this.scrollHandler);
    if (this.scene) this.disposeObject(this.scene);
    if (this.#renderer) {
      this.#renderer.dispose();
      this.#renderer.domElement.remove();
    }
    if (this.containerEl) {
      this.containerEl.style.filter = "";
      this.containerEl.style.opacity = "";
    }
    this.containerEl = null;
    this.scrollHandler = null;
    this.model = null;
    this.scene = null;
    this.camera = null;
    this.#renderer = null;
    this.timeUniforms = [];
    this.blurUniforms = [];
    this.pixelScaleUniforms = [];
    this.pointPixelRatioUniforms = [];
  }
}
