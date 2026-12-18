import {
  Box3,
  FrontSide,
  Group,
  LinearFilter,
  LineSegments,
  Mesh,
  NormalBlending,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type BufferGeometry,
  type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const SCULPTURAL_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    // Uniform-scale safe world normal transform (WebGL1/2 compatible)
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);

    gl_Position = projectionMatrix * mvPos;
  }
`;

// Pass 1: Physically-inspired studio 3D lighting with real positional point-light falloff
// across flat rotating planes, glossy specular sweeps, and opposing rim catchlights.
// Packs lighting data into the offscreen render target:
//   R = continuous 3D lit luminance (deep shadow -> bright facet gradient)
//   G = specular sheen & grazing Fresnel bevel catchlight energy
//   B = unused / reserved
//   A = exact 1.0 silhouette mask (0.0 outside 3D geometry)
const SCULPTURAL_FRAGMENT_SHADER = `
  uniform vec3 uKeyLightPos;
  uniform vec3 uRimLightPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 Vw = normalize(cameraPosition - vWorldPos);
    vec3 Nv = normalize(vViewNormal);
    vec3 Vv = normalize(vViewDir);

    // Primary overhead/upper-right studio point light matching the background spotlight
    vec3 toKey = uKeyLightPos - vWorldPos;
    float keyDist = length(toKey);
    vec3 Lkey = toKey / max(keyDist, 0.001);
    float keyAtten = clamp(19.0 / (1.0 + keyDist * keyDist * 0.55), 0.22, 1.4);

    float nDotKey = max(dot(N, Lkey), 0.0);
    float keyDiffuse = pow(nDotKey, 1.1) * keyAtten;

    // Sweeping specular highlights along flat planes and sharp chamfers
    vec3 Hkey = normalize(Lkey + Vw);
    float specWide = pow(max(dot(N, Hkey), 0.0), 12.0) * 0.44 * keyAtten;
    float specSharp = pow(max(dot(N, Hkey), 0.0), 56.0) * 0.85 * keyAtten;

    // Secondary opposing rim light sculpts silhouette edges out of shadow
    vec3 toRim = uRimLightPos - vWorldPos;
    float rimDist = length(toRim);
    vec3 Lrim = toRim / max(rimDist, 0.001);
    float rimAtten = clamp(13.0 / (1.0 + rimDist * rimDist * 0.48), 0.16, 1.05);
    float ndotv = clamp(dot(Nv, Vv), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.5);
    float rimGlow = max(dot(N, Lrim), 0.0) * fresnel * 0.9 * rimAtten;

    // Subtle soft studio floor bounce keeps shadow undersides readable as 3D form
    float bounce = max(dot(N, normalize(vec3(-0.25, -0.85, 0.45))), 0.0) * 0.11;

    float lum = clamp(
      0.045 + keyDiffuse * 0.72 + bounce + rimGlow * 0.45 + specWide * 0.42 + specSharp * 0.52,
      0.04,
      1.0
    );

    float specRim = clamp(specSharp + specWide * 0.5 + rimGlow * 0.75 + fresnel * 0.16, 0.0, 1.0);

    gl_FragColor = vec4(lum, specRim, 0.0, 1.0);
  }
`;

const POST_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Pass 2: Variable-scale micro-square halftone post-process masked strictly to the spinning 3D logo.
// Each fixed grid cell renders a centered crisp square whose area scales linearly with the live 3D
// light intensity (halfSize ~ sqrt(intensity)), swelling smoothly on lit bevels and shrinking to
// delicate pinpoints in shadow — and dissolving square-by-square via uDissolve on scroll.
const POST_HALFTONE_FRAGMENT_SHADER = `
  uniform sampler2D uSceneTex;
  uniform vec2 uResolution;
  uniform float uCellSize;
  uniform float uDissolve;
  uniform float uInk;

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

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    if (uDissolve >= 0.999) discard;

    vec2 cell = floor(gl_FragCoord.xy / uCellSize);
    vec2 local = fract(gl_FragCoord.xy / uCellSize) - 0.5;
    vec2 cellCenterUv = ((cell + 0.5) * uCellSize) / uResolution;

    vec4 sampleData = texture2D(uSceneTex, cellCenterUv);
    float mask = sampleData.a;

    // Strictly mask to the spinning 3D logo silhouette — zero squares outside it
    if (mask <= 0.04) discard;

    float lum = sampleData.r;
    float specRim = sampleData.g;

    // Perceptual light intensity combining sculpted diffuse gradient + sweeping specular bevels
    float intensity = clamp(pow(lum, 1.08) * 0.86 + specRim * 0.34, 0.0, 1.0);

    // Scroll-driven fade-dither dissolve: each micro-square has an ordered Bayer + blue-noise
    // threshold biased by light intensity so shadowed squares vanish first and bright ridges last.
    float dissolveSurvival = 1.0;
    if (uDissolve > 0.001) {
      float patternOrder = mix(ign(cell), bayer8(cell), 0.45);
      float cellThreshold = clamp(patternOrder * 0.78 + intensity * 0.22, 0.0, 0.999);
      float wave = uDissolve * 1.18;
      dissolveSurvival = 1.0 - smoothstep(cellThreshold, cellThreshold + 0.18, wave);
      if (dissolveSurvival <= 0.01) discard;
    }

    // Optical halftone scaling: square area (4 * halfSize^2) scales directly with 3D light intensity.
    // Max halfSize = 0.405 guarantees a crisp hairline gap between squares even at peak catchlight.
    float edgeTaper = smoothstep(0.04, 0.65, mask);
    float halfSize = sqrt(intensity * dissolveSurvival) * 0.405 * edgeTaper;

    if (halfSize <= 0.035) discard;

    // Chebyshev distance for razor-sharp square corners with ~0.65 framebuffer-pixel anti-aliasing
    // so squares inflate and deflate smoothly as the 3D logo turns without harsh snapping.
    float dist = max(abs(local.x), abs(local.y));
    float aa = 0.65 / uCellSize;
    float squareCoverage = 1.0 - smoothstep(halfSize - aa, halfSize + aa, dist);

    if (squareCoverage <= 0.01) discard;

    // Modulate square brightness alongside size so highlights gleam while deep shadows recede
    float toneAlpha = clamp(0.26 + intensity * 0.62 + specRim * 0.24, 0.26, 1.0) * dissolveSurvival;
    gl_FragColor = vec4(vec3(uInk), squareCoverage * toneAlpha);
  }
`;

/**
 * Two-pass WebGL Three.js scene for the hero 3D logo:
 * - Pass 1 renders the spinning GLB model with dynamic 3D studio point lighting & specular bevels
 *   into an offscreen render target (alpha channel = live silhouette mask).
 * - Pass 2 renders a crisp variable-scale micro-square halftone strictly masked to the logo,
 *   where each square's size and brightness respond smoothly to the live 3D lighting.
 */
export default class DitherLogoScene {
  private renderer: WebGLRenderer | null = null;
  private renderTarget: WebGLRenderTarget | null = null;
  private modelScene: Scene | null = null;
  private camera: PerspectiveCamera | null = null;
  private postScene: Scene | null = null;
  private postCamera: OrthographicCamera | null = null;
  private model: Object3D | null = null;
  private sculpturalMaterial: ShaderMaterial | null = null;

  private scrollHandler: (() => void) | null = null;
  private animationId: number | null = null;
  private initialized = false;
  private disposed = false;
  private modelFailed = false;
  private motionEnabled = true;
  private lastFrameTime = 0;
  private lastScrollY = 0;
  private lastWidth = 0;
  private lastHeight = 0;
  private elapsedSeconds = 0.8;

  private uResolution = { value: new Vector2(1, 1) };
  private uCellSize = { value: 5.0 };
  private uDissolve = { value: 0.0 };
  private uInk = { value: 1.0 };
  private uSceneTex = { value: null as Texture | null };
  private uKeyLightPos = { value: new Vector3(2.6, 2.2, 4.2) };
  private uRimLightPos = { value: new Vector3(-3.0, -1.4, -2.2) };

  private onReadyCallback?: () => void;

  constructor(options?: { onReady?: () => void }) {
    this.onReadyCallback = options?.onReady;
  }

  private isMobileViewport() {
    return (
      window.innerWidth < 768 ||
      /Android|webOS|iPhone|iPad|iPod/i.test(navigator.userAgent)
    );
  }

  private computeCameraFov(width: number, height: number) {
    // Keep desktop (>= 1024px) at its balanced 25° framing
    if (width >= 1024) return 25;
    const aspect = width / Math.max(1, height);
    // Tablet & mobile (< 1024px): derive FOV from a tight horizontal fit so the
    // spinning 3D logo commands generous width & height instead of shrinking on portrait screens.
    const targetVisibleWidth = width < 640 ? 1.54 : 1.68;
    const neededHeight = targetVisibleWidth / Math.max(0.35, aspect);
    const visibleHeight = Math.min(3.25, Math.max(2.1, neededHeight));
    return ((2 * Math.atan(visibleHeight / 12)) * 180) / Math.PI;
  }

  private computeMetrics(element: HTMLElement) {
    const isMobile = this.isMobileViewport();
    const width = Math.max(1, element.offsetWidth);
    const height = Math.max(1, element.offsetHeight);
    const fov = this.computeCameraFov(width, height);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    // 5px CSS cell pitch on desktop (4px on mobile), rounded to exact integer framebuffer pixels
    // so every micro-square cell and hairline gap aligns cleanly across all DPI scales.
    const cssPitch = width < 768 ? 4 : 5;
    const cellSize = Math.max(4, Math.round(pixelRatio * cssPitch));
    return { isMobile, width, height, fov, pixelRatio, cellSize };
  }

  private updateDynamicLights(t: number) {
    // Subtle overhead/upper-right studio spotlight arc synced with the background fill
    this.uKeyLightPos.value.set(
      2.2 + Math.cos(t * 0.36) * 1.4,
      2.1 + Math.sin(t * 0.27) * 1.0,
      4.2 + Math.sin(t * 0.23) * 0.7,
    );
    // Counter-drifting rim light catches trailing bevels out of shadow
    this.uRimLightPos.value.set(
      -2.8 + Math.sin(t * 0.31) * 1.2,
      -1.2 + Math.cos(t * 0.25) * 1.1,
      -2.2 + Math.cos(t * 0.21) * 0.9,
    );
  }

  setDarkMode(dark: boolean) {
    const nextInk = dark ? 1.0 : 0.067;
    if (Math.abs(nextInk - this.uInk.value) < 0.001) return;
    this.uInk.value = nextInk;
    if (this.animationId === null) this.render();
  }

  setDissolve(progress: number) {
    const clamped = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
    if (Math.abs(clamped - this.uDissolve.value) < 0.001) return;
    this.uDissolve.value = clamped;
    if (this.animationId === null) this.render();
  }

  setMotionEnabled(enabled: boolean) {
    const next = enabled && !this.modelFailed;
    if (next === this.motionEnabled) return;
    this.motionEnabled = next;
    if (!this.motionEnabled) {
      this.stopAnimation();
      this.render();
    }
  }

  startAnimation() {
    if (this.disposed || !this.motionEnabled || this.animationId !== null) return;
    this.lastFrameTime = 0;
    const animate = (time: number) => {
      if (this.disposed || !this.motionEnabled) {
        this.animationId = null;
        return;
      }
      const delta = this.lastFrameTime ? Math.min(time - this.lastFrameTime, 64) : 16;
      this.lastFrameTime = time;
      this.elapsedSeconds += delta * 0.001;

      this.updateDynamicLights(this.elapsedSeconds);

      if (this.model) {
        this.model.rotation.y += 0.00034 * delta;
        // Subtle sculptural pitch/roll breathing lets upper and lower chamfers sweep through the light
        this.model.rotation.x = -0.33 + Math.sin(this.elapsedSeconds * 0.26) * 0.14;
        this.model.rotation.z = Math.sin(this.elapsedSeconds * 0.19) * 0.06;
      }

      this.render();
      this.animationId = requestAnimationFrame(animate);
    };
    this.animationId = requestAnimationFrame(animate);
  }

  stopAnimation() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.lastFrameTime = 0;
  }

  private render() {
    if (
      this.disposed ||
      !this.renderer ||
      !this.renderTarget ||
      !this.modelScene ||
      !this.camera ||
      !this.postScene ||
      !this.postCamera
    ) {
      return;
    }

    // Pass 1: Render spinning 3D logo with dynamic studio lighting into offscreen target
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.modelScene, this.camera);

    // Pass 2: Render variable-scale micro-square halftone masked strictly by Pass 1 alpha
    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.postScene, this.postCamera);
  }

  private disposeMaterials(materials: Set<Material>) {
    const textures = new Set<Texture>();
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof Texture) textures.add(value);
      });
      material.dispose();
    });
    textures.forEach((texture) => texture.dispose());
  }

  private disposeObject(object: Object3D) {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    object.traverse((child) => {
      if (
        !(
          child instanceof Mesh ||
          child instanceof LineSegments ||
          child instanceof Points
        )
      ) {
        return;
      }
      geometries.add(child.geometry);
      const childMaterials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      childMaterials.forEach((material) => materials.add(material));
    });
    geometries.forEach((geometry) => geometry.dispose());
    this.disposeMaterials(materials);
  }

  init(element: HTMLElement, modelUrl: string) {
    if (this.initialized || this.disposed) return;
    this.initialized = true;

    const { isMobile, width, height, fov, pixelRatio, cellSize } =
      this.computeMetrics(element);
    this.lastWidth = width;
    this.lastHeight = height;
    this.uInk.value = document.documentElement.classList.contains("dark")
      ? 1.0
      : 0.067;

    this.modelScene = new Scene();
    this.camera = new PerspectiveCamera(
      fov,
      width / height,
      0.1,
      25,
    );
    this.camera.position.z = 6;

    this.renderer = new WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: isMobile ? "low-power" : "default",
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    element.appendChild(this.renderer.domElement);

    const drawingSize = new Vector2();
    this.renderer.getDrawingBufferSize(drawingSize);
    const rtWidth = Math.max(1, Math.round(drawingSize.x));
    const rtHeight = Math.max(1, Math.round(drawingSize.y));

    this.renderTarget = new WebGLRenderTarget(rtWidth, rtHeight, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      format: RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.uResolution.value.set(rtWidth, rtHeight);
    this.uCellSize.value = cellSize;
    this.uSceneTex.value = this.renderTarget.texture;
    this.updateDynamicLights(this.elapsedSeconds);

    this.postScene = new Scene();
    this.postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const postGeo = new PlaneGeometry(2, 2);
    const postMat = new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: {
        uSceneTex: this.uSceneTex,
        uResolution: this.uResolution,
        uCellSize: this.uCellSize,
        uDissolve: this.uDissolve,
        uInk: this.uInk,
      },
      vertexShader: POST_VERTEX_SHADER,
      fragmentShader: POST_HALFTONE_FRAGMENT_SHADER,
    });
    this.postScene.add(new Mesh(postGeo, postMat));

    const sculpturalMaterial = new ShaderMaterial({
      side: FrontSide,
      depthTest: true,
      depthWrite: true,
      uniforms: {
        uKeyLightPos: this.uKeyLightPos,
        uRimLightPos: this.uRimLightPos,
      },
      vertexShader: SCULPTURAL_VERTEX_SHADER,
      fragmentShader: SCULPTURAL_FRAGMENT_SHADER,
    });
    this.sculpturalMaterial = sculpturalMaterial;

    const gltfLoader = new GLTFLoader();
    gltfLoader.load(
      modelUrl,
      (gltf) => {
        if (this.disposed || !this.modelScene) {
          this.disposeObject(gltf.scene);
          sculpturalMaterial.dispose();
          return;
        }

        const pivotGroup = new Group();
        const logoRoot = gltf.scene;

        const bounds = new Box3().setFromObject(logoRoot);
        const center = bounds.getCenter(new Vector3());
        logoRoot.position.sub(center);

        const originalMaterials = new Set<Material>();
        logoRoot.traverse((child) => {
          if (!(child instanceof Mesh)) return;
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          mats.forEach((m) => originalMaterials.add(m));
          child.material = sculpturalMaterial;
        });
        this.disposeMaterials(originalMaterials);

        pivotGroup.add(logoRoot);
        this.model = pivotGroup;
        this.model.rotation.set(-0.33, 0.66, 0);
        this.modelScene.add(this.model);

        this.render();
        this.onReadyCallback?.();
      },
      undefined,
      () => {
        this.modelFailed = true;
        sculpturalMaterial.dispose();
        this.stopAnimation();
      },
    );

    this.lastScrollY = window.scrollY;
    this.scrollHandler = () => {
      const nextY = window.scrollY;
      const deltaY = nextY - this.lastScrollY;
      this.lastScrollY = nextY;
      if (!this.model || !this.motionEnabled || this.disposed) return;
      const clampedDelta = Math.max(-120, Math.min(120, deltaY));
      this.model.rotation.y += clampedDelta * (isMobile ? 0.0014 : 0.0018);
      if (this.animationId === null) this.render();
    };
    window.addEventListener("scroll", this.scrollHandler, { passive: true });
  }

  handleResize(element: HTMLElement) {
    if (
      this.disposed ||
      !this.camera ||
      !this.renderer ||
      !this.renderTarget
    ) {
      return;
    }

    const { isMobile, width, height, fov, pixelRatio, cellSize } =
      this.computeMetrics(element);

    // Ignore mobile browser URL-bar height shifts while scrolling (width unchanged)
    // so WebGL never reallocates framebuffers or flickers mid-swipe.
    if (
      isMobile &&
      this.lastWidth > 0 &&
      Math.abs(width - this.lastWidth) < 2 &&
      Math.abs(height - this.lastHeight) < 180
    ) {
      return;
    }

    this.lastWidth = width;
    this.lastHeight = height;

    this.camera.aspect = width / height;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);

    const drawingSize = new Vector2();
    this.renderer.getDrawingBufferSize(drawingSize);
    const rtWidth = Math.max(1, Math.round(drawingSize.x));
    const rtHeight = Math.max(1, Math.round(drawingSize.y));

    this.renderTarget.setSize(rtWidth, rtHeight);
    this.uResolution.value.set(rtWidth, rtHeight);
    this.uCellSize.value = cellSize;

    this.render();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopAnimation();

    if (this.scrollHandler) {
      window.removeEventListener("scroll", this.scrollHandler);
      this.scrollHandler = null;
    }

    if (this.modelScene) this.disposeObject(this.modelScene);
    if (this.postScene) this.disposeObject(this.postScene);
    this.sculpturalMaterial?.dispose();
    this.renderTarget?.dispose();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }

    this.model = null;
    this.sculpturalMaterial = null;
    this.modelScene = null;
    this.camera = null;
    this.postScene = null;
    this.postCamera = null;
    this.renderTarget = null;
    this.renderer = null;
    this.uSceneTex.value = null;
  }
}
