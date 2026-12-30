import * as T from 'three';
import { createHome, disposeTree, levelShade } from '../model/house.js';
import { spaces, limits, devices } from '../core/plan.js';

const { Vector3: V, MathUtils: M } = T;
const TAU = 2 * Math.PI;
const up = new V(0, 1, 0);
const center = new V(...limits.center);
const views = { isometric: [0.343, 0.929], plan: [0, Math.PI / 2 - 0.0001] };
const climates = {
  day: {
    sky: 0xfffcf4,
    ground: 0xaaa5a3,
    ambient: 1.81,
    sun: 0xfff3da,
    strength: 2.36,
    from: [-5, 9, 7],
    tint: 0xd8eaff,
    fill: 0.59,
    exposure: 1.08,
  },
  evening: {
    sky: 0xffebde,
    ground: 0xad9893,
    ambient: 1.09,
    sun: 0xffc17b,
    strength: 2.08,
    from: [9, 5, 4.8],
    tint: 0xaccdff,
    fill: 0.42,
    exposure: 1.05,
  },
  night: {
    sky: 0xacc7fa,
    ground: 0x657689,
    ambient: 0.62,
    sun: 0xc4ddff,
    strength: 0.68,
    from: [4, 10, -5],
    tint: 0xb0cbff,
    fill: 0.21,
    exposure: 1.04,
  },
};
function padGround() {
  const material = new T.ShadowMaterial({ opacity: 0.245, color: 0x3a362d, depthWrite: false });
  const mesh = new T.Mesh(new T.PlaneGeometry(85, 85), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(5, -0.391, 4);
  mesh.receiveShadow = true;
  return mesh;
}
function ledColor(kelvin) {
  const warm = new T.Color(0xffb25d),
    cool = new T.Color(0xe3f3ff);
  return warm.lerp(cool, M.clamp((kelvin - 2200) / 4300, 0, 1));
}
export class Viewer {
  constructor(canvas, { onLayout, onSpace, onLoss, signal }) {
    this.canvas = canvas;
    this.onLayout = onLayout;
    this.onSpace = onSpace;
    this.active = true;
    this.points = new Map();
    const options = {
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    };
    const context = canvas.getContext('webgl2', options);
    if (!context) throw new Error('WebGL2');
    const renderer = new T.WebGLRenderer({ ...options, canvas, context });
    this.renderer = renderer;
    this.home = createHome();
    this.scene = new T.Scene();
    this.scene.add(this.home.root, padGround());
    this.camera = new T.OrthographicCamera(-8, 8, 8, -8, 0.1, 88);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.hemi = new T.HemisphereLight();
    this.sun = new T.DirectionalLight();
    this.fill = new T.DirectionalLight();
    this.fill.position.set(3, 6, -9);
    this.sun.target.position.copy(center);
    this.sun.castShadow = true;
    const small = matchMedia('(max-width:640px)').matches;
    this.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -8,
      right: 8,
      bottom: -8,
      top: 8,
      near: 0.1,
      far: 34,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.00023;
    this.sun.shadow.normalBias = 0.015;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.fill);
    // Fixed light count avoids shader recompilation on rapid changes.
    this.accents = new Map();
    for (const d of devices.filter((d) => d.kind === 'light')) {
      const [x, y, z] = d.pin;
      const broad = ['ceiling', 'rest', 'pendant'].includes(d.key);
      const beam = new T.PointLight(0xffffff, 0, broad ? 3.25 : 1.8, 1.65);
      beam.position.set(x, broad ? 1.98 : y + 0.39, z);
      this.accents.set(d.key, { beam, power: broad ? 2.8 : 0.91 });
      this.scene.add(beam);
    }
    this.sunlight('day');
    this.reset();
    const listen = (type, fn, extra = {}) => canvas.addEventListener(type, fn, { signal, ...extra });
    listen('webglcontextlost', (ev) => {
      ev.preventDefault();
      onLoss();
    });
    listen('pointerdown', (e) => this.start(e));
    listen('pointermove', (e) => this.move(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      listen(type, (e) => this.end(e, type === 'pointerup'));
    listen(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) return;
        e.preventDefault();
        this.magnify(Math.exp(M.clamp(-e.deltaY * 0.006, -0.3, 0.3)));
      },
      { passive: false },
    );
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }
  reset(name = 'isometric') {
    this.view = name;
    [this.yaw, this.pitch] = views[name] || views.isometric;
    this.zoom = 1;
    this.shift = new V();
    this.target = new V();
    this.layout();
  }
  resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h || !this.active) return;
    this.size = [w, h];
    const cap = Math.sqrt(2200000 / (w * h));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, cap));
    this.renderer.setSize(w, h, false);
    this.layout();
  }
  sunlight(mode) {
    this.mode = mode;
    const p = climates[mode];
    this.hemi.color.set(p.sky);
    this.hemi.groundColor.set(p.ground);
    this.hemi.intensity = p.ambient;
    this.sun.color.set(p.sun);
    this.sun.intensity = p.strength;
    this.sun.position.fromArray(p.from).add(center);
    this.fill.color.set(p.tint);
    this.fill.intensity = p.fill;
    this.renderer.toneMappingExposure = p.exposure;
    this.renderer.shadowMap.needsUpdate = true;
    this.draw();
  }
  update(state) {
    this.data = state;
    for (const [id, { core, patch }] of this.home.lights) {
      const l = state[id];
      const amount = l?.on && l.available ? (l.level ?? 100) * 0.01 : 0;
      const color = ledColor(l?.kelvin ?? 3000);
      core.color.set(l?.on && l.available ? 0xfff3d7 : 0xe4dfce);
      core.emissive.copy(color);
      core.emissiveIntensity = amount * 2.6;
      patch.color.copy(color);
      const { beam, power } = this.accents.get(id);
      beam.color.copy(color);
      beam.intensity = power * amount * { day: 0.53, evening: 0.82, night: 1.23 }[this.mode];
      patch.opacity = amount * { day: 0.32, evening: 0.54, night: 0.89 }[this.mode];
    }
    for (const [id, rig] of this.home.curtains) {
      const s = state[id],
        position = s?.available ? s.position : null;
      // Never manufacture a position reading for an unreported device.
      if (!Number.isFinite(position)) {
        if (rig.last !== null) this.renderer.shadowMap.needsUpdate = true;
        for (const obj of rig.parts) obj.visible = false;
        rig.last = null;
      } else {
        for (const obj of rig.parts) obj.visible = true;
        levelShade(rig, position);
        if (rig.last !== position) this.renderer.shadowMap.needsUpdate = true;
        rig.last = position;
      }
    }
    this.draw();
  }
  layout() {
    if (!this.size || !this.active) return;
    const [w, h] = this.size,
      cam = this.camera;
    const d = new V(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const right = new V().crossVectors(up, d).normalize(),
      vertical = new V().crossVectors(d, right);
    this.axes = [right, vertical];
    const hull = [
      [0, 0],
      [10.6, 0],
      [10.6, 7.4],
      [6, 8.69],
      [0.25, 8.69],
      [-0.18, 7.25],
    ];
    const range = (axis) => {
      const pts = hull.flatMap(([x, z]) => [-0.4, 1.17].map((y) => new V(x, y, z).dot(axis)));
      return [Math.min(...pts), Math.max(...pts)];
    };
    const [xa, xb] = range(right),
      [ya, yb] = range(vertical);
    // Fit the cutaway instead of fitting the square around it.
    this.unit = Math.max(((xb - xa) * 1.065) / w, ((yb - ya) * 1.075) / h) / this.zoom;
    this.shift.clampLength(0, Math.max(0, 5.6 * (1 - 1 / this.zoom)));
    this.target
      .copy(center)
      .addScaledVector(right, (xa + xb) / 2 - center.dot(right))
      .addScaledVector(vertical, (ya + yb) / 2 - center.dot(vertical))
      .add(this.shift);
    cam.position.copy(this.target).addScaledVector(d, 27);
    cam.lookAt(this.target);
    cam.right = (this.unit * w) / 2;
    cam.left = -cam.right;
    cam.top = (this.unit * h) / 2;
    cam.bottom = -cam.top;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.onLayout?.((xyz) => this.project(xyz), this);
    this.draw();
  }
  project(xyz) {
    const [w, h] = this.size,
      q = new V(...xyz).project(this.camera);
    return [(q.x + 1) * w * 0.5, (1 - q.y) * h * 0.5];
  }
  focus(key) {
    const s = spaces.find((r) => r.key === key);
    if (!s || !this.size) return;
    this.zoom = 1.65;
    this.shift.set(0, 0, 0);
    this.layout();
    this.shift.fromArray(s.pin).sub(this.target);
    this.shift.y = 0;
    this.layout();
  }
  magnify(factor) {
    this.zoom = M.clamp(this.zoom * factor, 1, 3.05);
    this.layout();
  }
  start(e) {
    if ((e.button !== 0 && e.button !== 2) || !this.size) return;
    if (!this.points.size) {
      this.drag = false;
      this.alternate = !!e.shiftKey || e.button === 2;
    } else this.drag = true;
    this.canvas.setPointerCapture(e.pointerId);
    this.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  move(e) {
    const origin = this.points.get(e.pointerId);
    if (!origin || !this.size) return;
    const dx = e.clientX - origin.x,
      dy = e.clientY - origin.y;
    if (!this.drag && Math.hypot(dx, dy) < 6) return;
    this.drag = true;
    if (this.points.size === 2) {
      const p = [...this.points.values()].find((v) => v !== origin);
      const d = Math.hypot(origin.x - p.x, origin.y - p.y);
      if (d >= 12)
        this.zoom = M.clamp((this.zoom * Math.hypot(e.clientX - p.x, e.clientY - p.y)) / d, 1, 3.05);
    }
    if ((this.alternate || this.points.size === 2 || this.zoom > 1.025) && this.zoom > 1) {
      const factor = this.unit * (this.points.size > 1 ? 0.5 : 1);
      this.shift.addScaledVector(this.axes[0], -dx * factor).addScaledVector(this.axes[1], dy * factor);
    } else if (this.points.size === 1) {
      this.yaw = (this.yaw - dx * 0.009) % TAU;
      this.pitch = M.clamp(this.pitch + dy * 0.006, 0.42, Math.PI / 2 - 0.0001);
      this.view = 'free';
    }
    origin.x = e.clientX;
    origin.y = e.clientY;
    this.layout();
  }
  end(e, select) {
    const p = this.points.get(e.pointerId);
    if (!p) return;
    this.points.delete(e.pointerId);
    if (!select || this.drag || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
    const b = this.canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) * 2) / b.width - 1, 1 - ((e.clientY - b.top) * 2) / b.height),
      this.camera,
    );
    const point = ray.ray.intersectPlane(new T.Plane(up, 0), new V());
    if (!point) return;
    const zone = spaces.find(
      ({ bounds: [x, z, u, v] }) => x <= point.x && point.x <= u && z <= point.z && point.z <= v,
    );
    if (zone) this.onSpace?.(zone.key);
  }
  draw() {
    if (!this.active || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.active && this.size) this.renderer.render(this.scene, this.camera);
    });
  }
  close() {
    this.active = false;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    disposeTree(this.scene);
    this.sun.shadow.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.points.clear();
  }
}
