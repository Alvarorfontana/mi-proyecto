import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  VSMShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bookSpec, jacketSpec } from './geometry/profiles.js';
import { sweptProfileGeometry } from './geometry/sweptProfile.js';
import { createBookMaterials } from './materials.js';
import { createHeadbands } from './headband.js';
import { createHingeUniforms } from './hinge.js';
import { createFirstPage } from './firstPage.js';
import { DEFAULT_DESIGN } from './textures/coverArt.js';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Millimeters -> scene units. */
const MM = 0.01;

export const DEFAULT_PARAMS = {
  // format
  height: 240,
  width: 160,
  spine: 32,
  binding: 'hardcover',      // 'hardcover' | 'bodoni' | 'paperback'
  spineRound: 0.7,           // 0 = square spine, 1 = fully round
  square: 3,                 // square: how far the boards overhang the block
  board: 2.7,                // board thickness
  grooveDepth: 0.9,          // groove depth
  coverThickness: 0.32,      // paperback cover thickness

  // materials
  coverSurface: 'cloth',     // cloth | uncoated | coatedMatte | coatedGloss | laid
  coverColor: '#2f1d16',
  inkColor: '#e8d9c2',
  endpaperColor: '#cdbb9c',
  pageColor: '#efe7d6',
  pageThickness: 0.105,
  headband: true,
  headbandColors: ['#8d2f28', '#efe4cc'],

  // Bodoni binding: cloth spine, boards in paper (coverSurface/coverColor)
  spineClothWidth: 10,       // millimeters of cloth exposed on the board
  spineClothSurface: 'cloth',
  spineClothColor: '#9e2b2e',

  // cover artwork
  showText: true,            // procedural text editor on the cover
  embossMode: 'none',        // 'none' | 'deboss' | 'emboss'
  embossDepth: 0.6,
  embossSource: 'text',      // 'text' = titles · 'image' = artwork luminance
  embossInkless: false,      // blind emboss: no ink, just the impression
  embossBevel: 0.6,          // shoulder in mm: 0 = rectangular cross-section, wider = triangular on thin strokes
  embossSoftness: 0.55,      // 0 = straight, faceted shoulder, 1 = rounded

  // opening
  openable: true,           // the front board opens on click
  openOnClick: true,
  openAngle: 125,           // opening angle, in degrees
  openSpeed: 5.5,

  // dust jacket
  jacket: false,
  jacketSurface: 'coatedMatte',
  jacketFlapArt: false,      // the wrap artwork extends onto the printed flaps
  jacketGap: 0.28,
  jacketThickness: 0.18,
  flapWidth: 95,
  grain: 1,
  textureDensity: 6,
  design: { ...DEFAULT_DESIGN },

  // scene
  exposure: 1.08,
  envIntensity: 0.65,
  keyIntensity: 2.6,
  fillIntensity: 0.5,
  rimIntensity: 1.1,
  shadowOpacity: 0.34,
  toneMapping: 'neutral',
  fov: 26,
  cameraAzimuth: -34,        // degrees
  cameraElevation: 10,
  zoom: 0.95,
  autoRotate: true,
  autoRotateSpeed: 0.6,
  // seconds to wait after the last interaction (drag/zoom) before auto-rotate
  // resumes — 0 = resumes immediately on release
  autoRotateResumeDelay: 4,
  pointerParallax: true,
  idleSway: true,
};

const TONE = {
  neutral: NeutralToneMapping,
  agx: AgXToneMapping,
  aces: ACESFilmicToneMapping,
};

/**
 * Creates the viewer inside `container`. The canvas is transparent: the page
 * hosting it decides the background.
 *
 * @param {HTMLElement} container
 * @param {Partial<typeof DEFAULT_PARAMS>} [options]
 */
export function createBookViewer(container, options = {}) {
  const params = { ...DEFAULT_PARAMS, ...options, design: { ...DEFAULT_DESIGN, ...(options.design ?? {}) } };
  const images = { front: null, back: null, spine: null, wrap: null, firstPage: null };
  const hinge = createHingeUniforms();

  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    // needed for reliable canvas.captureStream()/toDataURL() snapshots from
    // export.js — without it some browsers can hand back a cleared buffer
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  renderer.toneMapping = TONE[params.toneMapping] ?? NeutralToneMapping;
  renderer.toneMappingExposure = params.exposure;
  renderer.setClearAlpha(0);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = params.envIntensity;

  const camera = new PerspectiveCamera(params.fov, 1, 0.05, 100);

  // --- lights: high key to the left, cool fill, rim light on the spine ---
  const key = new DirectionalLight(0xfff4e8, params.keyIntensity);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.blurSamples = 16;
  scene.add(key, key.target);

  const fill = new DirectionalLight(0xdfe8ff, params.fillIntensity);
  const rim = new DirectionalLight(0xffffff, params.rimIntensity);
  const ambient = new HemisphereLight(0xffffff, 0x8a7a6a, 0.35);
  scene.add(fill, rim, ambient);

  const ground = new Mesh(
    new PlaneGeometry(40, 40),
    new ShadowMaterial({ opacity: params.shadowOpacity, transparent: true })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const book = new Group();
  scene.add(book);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.7;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.autoRotate = params.autoRotate;
  controls.autoRotateSpeed = params.autoRotateSpeed;

  let firstBuild = true;
  let lastFitDistance = 0;
  let openTarget = 0;
  let openCurrent = 0;
  let hingeActive = false;
  let firstPage = null;
  let coverMesh = null;
  let pagesMesh = null;
  let jacketMesh = null;
  let headbands = null;
  let materials = null;
  let spec = null;
  let bookSize = new Vector3();
  // suspends idle sway/pointer parallax/auto-rotate so export.js can drive
  // the camera or book rotation deterministically for a capture — see
  // beginExport()/endExport() below
  let exportMode = false;

  function disposeBook() {
    for (const mesh of [coverMesh, pagesMesh, jacketMesh]) {
      if (!mesh) continue;
      book.remove(mesh);
      mesh.geometry.dispose();
    }
    jacketMesh = null;
    if (firstPage) {
      book.remove(firstPage);
      firstPage.userData.dispose();
      firstPage = null;
    }
    if (headbands) {
      book.remove(headbands);
      headbands.userData.dispose();
      headbands = null;
    }
    materials?.dispose();
    coverMesh = pagesMesh = materials = null;
  }

  /** Rebuilds geometry and materials from the current parameters. */
  function rebuild() {
    disposeBook();
    spec = bookSpec(params);

    const coverGeometry = sweptProfileGeometry({ ...spec.cover, capMaterial: 2 });
    const pagesGeometry = sweptProfileGeometry({ ...spec.pages, capMaterial: 2 });

    // the dust jacket only exists on hardcover
    const useJacket = params.jacket && spec.meta.binding === 'hardcover';
    const jacketGeometry = useJacket
      ? sweptProfileGeometry({ ...jacketSpec(params), capMaterial: 2 })
      : null;

    // hardcover and paperback both open, on different hinges
    hingeActive = Boolean(params.openable) && spec.meta.hingeX !== undefined;
    if (hingeActive) {
      hinge.bookHingeCenter.value.set(spec.meta.hingeX, spec.meta.hingeZ);
      hinge.bookHingeBlend.value = spec.meta.hingeBlend;
    } else {
      openTarget = openCurrent = 0;
      hinge.bookOpenAngle.value = 0;
    }

    materials = createBookMaterials({
      params, coverGeometry, jacketGeometry, images, spec,
      hingeUniforms: hingeActive ? hinge : null,
    });

    coverMesh = new Mesh(coverGeometry, materials.cover);
    pagesMesh = new Mesh(pagesGeometry, materials.pages);
    if (jacketGeometry) jacketMesh = new Mesh(jacketGeometry, materials.jacket);
    for (const mesh of [coverMesh, pagesMesh, jacketMesh]) {
      if (!mesh) continue;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.scale.setScalar(MM);
      book.add(mesh);
    }
    if (materials.depthMaterial) {
      for (const mesh of [coverMesh, jacketMesh]) {
        if (mesh) mesh.customDepthMaterial = materials.depthMaterial;
      }
    }

    if (hingeActive) {
      pagesGeometry.computeBoundingBox();
      firstPage = createFirstPage({
        pagesBounds: pagesGeometry.boundingBox,
        params,
        image: images.firstPage,
      });
      if (firstPage) {
        firstPage.scale.setScalar(MM);
        firstPage.position.multiplyScalar(MM);
        book.add(firstPage);
      }
    }

    if (params.headband) {
      pagesGeometry.computeBoundingBox();
      headbands = createHeadbands({ spec, params, pagesBounds: pagesGeometry.boundingBox });
      if (headbands) {
        headbands.scale.setScalar(MM);
        book.add(headbands);
      }
    }

    // rests the book on the ground plane
    book.position.y = (params.height / 2) * MM;
    bookSize.set(params.width, params.height, params.spine).multiplyScalar(MM);

    frameLights();
    frameCamera(firstBuild ? 'initial' : 'refit');
    firstBuild = false;
    invalidate();
  }

  function frameLights() {
    const r = bookSize.length() * 0.5;
    const center = new Vector3(0, bookSize.y * 0.5, 0);
    key.position.set(-2.2, 3.0, 2.6).normalize().multiplyScalar(r * 6).add(center);
    key.target.position.copy(center);
    key.target.updateMatrixWorld();
    fill.position.set(3.4, 1.2, 2.0).normalize().multiplyScalar(r * 6).add(center);
    rim.position.set(0.6, 1.6, -3.2).normalize().multiplyScalar(r * 6).add(center);

    const cam = key.shadow.camera;
    const extent = r * 2.4;
    cam.left = -extent;
    cam.right = extent;
    cam.top = extent;
    cam.bottom = -extent;
    cam.near = r;
    cam.far = r * 12;
    cam.updateProjectionMatrix();
  }

  /**
   * @param {'initial'|'refit'|'keep'} mode  'initial' snaps the camera to the
   * default angle, 'refit' keeps the user's viewpoint and only rescales the
   * distance (used after a rebuild), 'keep' doesn't touch the position at all.
   */
  function frameCamera(mode = 'initial') {
    const sphere = new Sphere(new Vector3(0, bookSize.y * 0.5, 0), bookSize.length() * 0.5);
    const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.05 / params.zoom;
    if (mode === 'initial') {
      const az = (params.cameraAzimuth * Math.PI) / 180;
      const el = (params.cameraElevation * Math.PI) / 180;
      camera.position.set(
        sphere.center.x + Math.sin(az) * Math.cos(el) * distance,
        sphere.center.y + Math.sin(el) * distance,
        sphere.center.z + Math.cos(az) * Math.cos(el) * distance
      );
    } else if (mode === 'refit') {
      // same viewpoint and relative zoom, rescaled to the new extent
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1e-9) dir.set(0, 0, 1);
      const ratio = lastFitDistance > 0 ? dir.length() / lastFitDistance : 1;
      camera.position.copy(sphere.center).add(dir.normalize().multiplyScalar(distance * ratio));
    }
    lastFitDistance = distance;
    controls.target.copy(sphere.center);
    controls.minDistance = distance * 0.45;
    controls.maxDistance = distance * 2.6;
    camera.near = Math.max(0.02, distance * 0.02);
    camera.far = distance * 12;
    camera.updateProjectionMatrix();
    controls.update();
  }

  // --- interaction: pointer parallax and idle sway ---
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false };
  // -Infinity: "never interacted yet" — auto-rotate can start right away, it
  // doesn't need to wait out a delay that doesn't make sense yet
  let lastInteraction = -Infinity;
  const onPointerMove = (e) => {
    const rect = container.getBoundingClientRect();
    pointer.tx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.ty = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    invalidate();
  };
  const onPointerLeave = () => {
    pointer.tx = 0;
    pointer.ty = 0;
  };
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerleave', onPointerLeave);
  controls.addEventListener('start', () => {
    pointer.active = true;
    lastInteraction = performance.now();
  });
  controls.addEventListener('end', () => {
    pointer.active = false;
    // the resume delay starts here — at release, not at the start of the
    // gesture — otherwise a drag longer than the delay itself would let
    // auto-rotate kick back in while the user is still interacting
    lastInteraction = performance.now();
  });

  // --- opening on click, distinguishing a tap from a drag ---
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  let pressed = null;

  const onPointerDown = (e) => {
    pressed = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onPointerUp = (e) => {
    const start = pressed;
    pressed = null;
    if (!start || !params.openOnClick || !hingeActive) return;
    // a drag rotates the scene and shouldn't open the book
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) return;
    if (performance.now() - start.t > 500) return;

    const rect = renderer.domElement.getBoundingClientRect();
    ndc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const targets = [coverMesh, pagesMesh, jacketMesh, firstPage].filter(Boolean);
    if (raycaster.intersectObjects(targets, false).length) toggleOpen();
  };
  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointerup', onPointerUp);

  // --- render loop, paused while the canvas isn't visible ---
  let running = true;
  let needsRender = true;
  let raf = 0;
  const clock = { t: performance.now() };
  const invalidate = () => { needsRender = true; };

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!running) return;
    const dt = Math.min(0.05, (now - clock.t) / 1000);
    clock.t = now;

    if (!exportMode) {
      const damp = 1 - Math.exp(-dt * 6);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      let ry = 0;
      let rx = 0;
      if (params.pointerParallax && !pointer.active) {
        ry += pointer.x * 0.16;
        rx += pointer.y * 0.07;
      }
      if (params.idleSway && !pointer.active) {
        ry += Math.sin(now / 3400) * 0.035;
        rx += Math.sin(now / 5200) * 0.012;
      }
      if (Math.abs(book.rotation.y - ry) > 1e-5 || Math.abs(book.rotation.x - rx) > 1e-5) needsRender = true;
      book.rotation.y = ry;
      book.rotation.x = rx;

      if (hingeActive) {
        const ease = 1 - Math.exp(-dt * (params.openSpeed ?? 5.5));
        const next = openCurrent + (openTarget - openCurrent) * ease;
        if (Math.abs(next - openCurrent) > 1e-5) {
          openCurrent = Math.abs(next - openTarget) < 1e-4 ? openTarget : next;
          hinge.bookOpenAngle.value = openCurrent * ((params.openAngle ?? 125) * Math.PI) / 180;
          needsRender = true;
        }
      }

      // controls.autoRotate is decided here, not in update(): it depends on
      // the time elapsed since the last interaction, which changes every
      // frame even if no parameter changed.
      if (params.autoRotate) {
        const resumeDelay = params.autoRotateResumeDelay ?? 4;
        const shouldRotate = (now - lastInteraction) / 1000 >= resumeDelay;
        if (controls.autoRotate !== shouldRotate) controls.autoRotate = shouldRotate;
      } else if (controls.autoRotate) {
        controls.autoRotate = false;
      }

      if (controls.enableDamping || controls.autoRotate) {
        if (controls.update()) needsRender = true;
      }
    }
    if (needsRender) {
      needsRender = false;
      renderer.render(scene, camera);
    }
  }
  raf = requestAnimationFrame(tick);

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    invalidate();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const io = new IntersectionObserver(
    ([entry]) => { running = entry.isIntersecting; invalidate(); },
    { rootMargin: '120px' }
  );
  io.observe(container);

  resize();
  rebuild();

  // images passed in at creation: loaded without blocking the first render
  if (options.images) {
    for (const [slot, src] of Object.entries(options.images)) {
      if (src) setImage(slot, src);
    }
  }

  /** Applies a batch of parameters; rebuilds only if needed. */
  function update(patch = {}) {
    const heavyKeys = [
      'height', 'width', 'spine', 'binding', 'spineRound', 'square', 'board',
      'grooveDepth', 'coverThickness', 'coverSurface', 'coverColor', 'inkColor',
      'endpaperColor', 'pageColor', 'pageThickness', 'grain', 'textureDensity',
      'surfaceSeed', 'design', 'headband', 'showText', 'embossMode', 'embossDepth',
      'embossSource', 'embossInkless', 'embossBevel', 'embossSoftness',
      'spineClothWidth', 'spineClothSurface', 'spineClothColor',
      'jacket', 'jacketSurface', 'jacketGap',
      'jacketThickness', 'flapWidth', 'openable', 'jacketFlapArt',
    ];
    let heavy = false;
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'design') {
        Object.assign(params.design, v);
        heavy = true;
        continue;
      }
      if (params[k] === v) continue;
      params[k] = v;
      if (heavyKeys.includes(k)) heavy = true;
    }

    renderer.toneMapping = TONE[params.toneMapping] ?? NeutralToneMapping;
    renderer.toneMappingExposure = params.exposure;
    scene.environmentIntensity = params.envIntensity;
    key.intensity = params.keyIntensity;
    fill.intensity = params.fillIntensity;
    rim.intensity = params.rimIntensity;
    ground.material.opacity = params.shadowOpacity;
    // controls.autoRotate is NOT set here: the render loop decides it every
    // frame, based on the delay since the last interaction (see tick()
    // below) — setting it here too would force it to true on every update(),
    // overriding the pause after a user drag/zoom.
    controls.autoRotateSpeed = params.autoRotateSpeed;
    camera.fov = params.fov;

    if (heavy) rebuild();
    else {
      frameCamera('keep');
      camera.updateProjectionMatrix();
      invalidate();
    }
  }

  /**
   * Sets (or clears) a cover image.
   * @param {'front'|'back'|'spine'} slot
   * @param {HTMLImageElement|string|null} image  an image element, or a URL
   */
  async function setImage(slot, image) {
    images[slot] = typeof image === 'string' ? await loadImage(image) : (image ?? null);
    rebuild();
  }

  function resetCamera() {
    frameCamera('initial');
    invalidate();
  }

  function dispose() {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointerup', onPointerUp);
    controls.dispose();
    disposeBook();
    ground.geometry.dispose();
    ground.material.dispose();
    envRT.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  function setOpen(open) {
    if (!hingeActive) return;
    openTarget = open ? 1 : 0;
    invalidate();
  }
  const toggleOpen = () => setOpen(openTarget < 0.5);

  /**
   * Freezes idle sway, pointer parallax and auto-rotate so external code
   * (export.js's turntable capture) can set `book.rotation`/`camera`
   * directly and know the render loop won't fight it on the next frame.
   * Call `endExport()` to hand control back.
   */
  function beginExport() {
    exportMode = true;
    controls.enabled = false;
  }
  function endExport() {
    exportMode = false;
    controls.enabled = true;
    lastInteraction = performance.now();
    invalidate();
  }

  return {
    params, update, setImage, resetCamera, dispose, invalidate,
    rebuild, setOpen, toggleOpen, beginExport, endExport,
    get isOpen() { return openTarget > 0.5; },
    get canOpen() { return hingeActive; },
    get spec() { return spec; },
    get atlasCanvas() { return materials?.atlas.canvas ?? null; },
    renderer, scene, camera, controls, book,
  };
}
