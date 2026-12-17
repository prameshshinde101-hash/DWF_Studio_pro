import {
  Box3, DirectionalLight, EdgesGeometry, GridHelper, Group, HemisphereLight, LineBasicMaterial,
  LineSegments, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Sphere, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { disposeModelGroup } from './geometry.ts';

export type Orientation = 'iso' | 'top' | 'front' | 'right';

const directions: Record<Orientation, Vector3> = {
  iso: new Vector3(1, -1.35, 0.95), top: new Vector3(0, -0.00001, 1),
  front: new Vector3(0, -1, 0), right: new Vector3(1, 0, 0),
};

export class ViewportScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(38, 1, 0.1, 10000);
  private readonly controls: OrbitControls;
  private readonly observer: ResizeObserver;
  private readonly bounds = new Box3();
  private model: Group | null = null;
  private highlight: Group | null = null;
  private outlines = new Group();
  private grid: GridHelper | null = null;
  private theme: 'light' | 'dark' = 'light';

  constructor(private readonly host: HTMLDivElement) {
    this.renderer = new WebGLRenderer({antialias:true, alpha:true});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '3D drawing. Drag to orbit, right drag to pan, scroll or pinch to zoom. Use arrow keys to orbit, Shift and arrows to pan, plus and minus to zoom, or F to fit.');
    this.host.append(canvas);
    this.camera.up.set(0, 0, 1);
    this.camera.position.copy(directions.iso).multiplyScalar(150);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.addEventListener('change', this.render);
    canvas.addEventListener('keydown', this.onKey);
    this.scene.add(new HemisphereLight(0xffffff, 0xd7dce2, 2.1));
    const key = new DirectionalLight(0xfff6e8, 2.3);
    key.position.set(-2, -4, 7);
    this.scene.add(key);
    const fill = new DirectionalLight(0xc3d6ff, 1.25);
    fill.position.set(4, 1, 3);
    this.scene.add(fill);
    this.scene.add(this.outlines);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(host);
    this.resize();
    this.controls.update();
  }

  private render = () => { this.renderer.render(this.scene, this.camera); };

  private resize = () => {
    const {clientWidth: width, clientHeight: height} = this.host;
    if (!width || !height) return;
    this.camera.aspect = width/height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.render();
  };

  private updateGrid() {
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.dispose();
    }
    const span = this.bounds.isEmpty() ? 150 : Math.max(this.bounds.getSize(new Vector3()).length(), 1e-8);
    const roughStep = span / 12;
    const base = 10 ** Math.floor(Math.log10(roughStep));
    const step = [1, 2, 5, 10].map(n => n*base).find(n => n >= roughStep) ?? base;
    const dark = this.theme === 'dark';
    this.grid = new GridHelper(step*96, 96, dark ? 0x445e6b : 0x9bb1ae, dark ? 0x2c414a : 0xcad5d1);
    this.grid.rotation.x = Math.PI/2;
    const center = this.bounds.getCenter(new Vector3());
    this.grid.position.set(
      Math.round(center.x/step)*step, Math.round(center.y/step)*step,
      (this.bounds.isEmpty() ? 0 : this.bounds.min.z) - span*0.002,
    );
    this.scene.add(this.grid);
  }

  setTheme(theme: 'light' | 'dark') {
    this.theme = theme;
    this.updateGrid();
    this.render();
  }

  setModel(group: Group | null, frame: boolean) {
    if (this.model) {
      this.scene.remove(this.model);
      disposeModelGroup(this.model);
    }
    this.scene.remove(this.outlines);
    disposeModelGroup(this.outlines);
    this.outlines = new Group();
    this.model = group;
    this.bounds.makeEmpty();
    if (group) {
      this.scene.add(group);
      this.bounds.setFromObject(group);
      for (const child of group.children) {
        if (!(child instanceof Mesh) || child.geometry.getAttribute('position').count > 90_000) continue;
        const material = new LineBasicMaterial({color:0x153b42, transparent:true, opacity:0.57});
        this.outlines.add(new LineSegments(new EdgesGeometry(child.geometry, 25), material));
      }
    }
    this.scene.add(this.outlines);
    this.updateGrid();
    if (frame) this.orient('iso');
    this.render();
  }

  setHighlight(group: Group | null) {
    if (this.highlight) {
      this.scene.remove(this.highlight);
      disposeModelGroup(this.highlight);
    }
    this.highlight = group;
    if (group) this.scene.add(group);
    this.render();
  }

  focusHighlight() {
    if (!this.highlight) return;
    const bounds = new Box3().setFromObject(this.highlight);
    if (!bounds.isEmpty()) {
      const sphere = bounds.getBoundingSphere(new Sphere());
      const modelSpan = this.bounds.getSize(new Vector3()).length();
      sphere.radius = Math.max(sphere.radius, modelSpan * 0.025);
      this.fitSphere(sphere, this.camera.position.clone().sub(this.controls.target));
    }
  }

  setWireframe(wireframe: boolean) {
    this.model?.children.forEach(child => {
      if (child instanceof Mesh && child.material instanceof MeshStandardMaterial) child.material.wireframe = wireframe;
    });
    this.outlines.visible = !wireframe;
    this.render();
  }

  fit(direction = this.camera.position.clone().sub(this.controls.target)) {
    const sphere = this.bounds.isEmpty() ? new Sphere(new Vector3(), 60) : this.bounds.getBoundingSphere(new Sphere());
    this.fitSphere(sphere, direction);
  }

  private fitSphere(sphere: Sphere, direction: Vector3) {
    const radius = Math.max(sphere.radius, 1e-8);
    if (direction.lengthSq() === 0) direction.copy(directions.iso);
    const vertical = this.camera.fov * Math.PI/360;
    const halfAngle = Math.min(vertical, Math.atan(Math.tan(vertical)*this.camera.aspect));
    const distance = radius/Math.sin(halfAngle)*1.08;
    this.controls.minDistance = radius*0.001;
    this.controls.maxDistance = distance*50;
    this.camera.near = Math.max(radius*0.0001, 1e-12);
    this.camera.far = distance*120;
    this.controls.target.copy(sphere.center);
    this.camera.position.copy(sphere.center).addScaledVector(direction.normalize(),distance);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.render();
  }

  orient(view: Orientation) { this.fit(directions[view].clone()); }

  private onKey = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', 'f', 'F'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (event.key.toLowerCase() === 'f') { this.fit(); return; }
    const offset = this.camera.position.clone().sub(this.controls.target);
    if (['+', '=', '-', '_'].includes(event.key)) {
      offset.setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance,
        offset.length() * (event.key === '+' || event.key === '=' ? 0.8 : 1.25))));
    } else {
      const horizontal = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      const vertical = event.key === 'ArrowDown' ? -1 : event.key === 'ArrowUp' ? 1 : 0;
      const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      if (event.shiftKey) {
        const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
        const step = offset.length()*0.06;
        this.controls.target.addScaledVector(right, horizontal*step).addScaledVector(up, vertical*step);
      } else {
        const polar = offset.angleTo(this.camera.up);
        const pitch = Math.max(0.001-polar, Math.min(Math.PI-0.001-polar,-vertical*0.13));
        offset.applyAxisAngle(right, -pitch).applyAxisAngle(this.camera.up, horizontal*0.13);
      }
    }
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.render();
  };

  dispose() {
    this.observer.disconnect();
    this.controls.removeEventListener('change', this.render);
    this.controls.dispose();
    if (this.model) disposeModelGroup(this.model);
    if (this.highlight) disposeModelGroup(this.highlight);
    disposeModelGroup(this.outlines);
    this.grid?.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('keydown', this.onKey);
    canvas.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
