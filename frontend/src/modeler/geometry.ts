import {
  Box3, BufferGeometry, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, ShapeUtils, Vector2, Vector3,
} from 'three';
import { DEFAULT_HEIGHT_MM, layerColor } from './model.ts';
import type { CadModel, CadProfile, ModelHighlight, ModelSettings, Point2, Point3 } from './model.ts';

const MAX_TRIANGLES = 500_000;
const MAX_SEGMENTS = 250_000;

function drawingOrigin(model: CadModel) {
  const bounds = new Box3();
  const point = new Vector3();
  const include = (x: number, y: number, z: number) => {
    if (![x, y, z].every(Number.isFinite)) throw new Error('The drawing contains an invalid coordinate.');
    bounds.expandByPoint(point.set(x, y, z));
  };
  for (const layer of model.layers) {
    for (const profile of layer.profiles) {
      for (const ring of [profile.outer, ...profile.holes]) {
        for (const [x, y] of ring) include(x, y, profile.z);
      }
    }
    for (const path of layer.lines) for (const vertex of path) include(...vertex);
    for (const triangle of layer.triangles) for (const vertex of triangle) include(...vertex);
  }
  return bounds.getCenter(point);
}

function appendProfile(
  target: number[], profile: CadProfile, origin: Vector3, factor: number, height: number,
) {
  // Tiny profiles may be far from the scene center. Test their area and
  // triangulate at the profile origin before placing them in the scene.
  const [originX, originY] = profile.outer[0];
  const offsetX = (originX - origin.x) * factor;
  const offsetY = (originY - origin.y) * factor;
  const ring = (points: Point2[], clockwise: boolean) => {
    const vertices = points.map(([x,y]) => new Vector2((x-originX)*factor, (y-originY)*factor));
    if (ShapeUtils.isClockWise(vertices) !== clockwise) vertices.reverse();
    return vertices;
  };
  const outer = ring(profile.outer, false);
  const holes = profile.holes.map(points => ring(points, true));
  const cap = ShapeUtils.triangulateShape(outer, holes);
  const loops = [outer, ...holes];
  const vertices = loops.flat();
  // For a simple polygon with h holes a complete triangulation has n + 2h - 2
  // triangles in the absence of collinear vertices. Check area instead so those
  // vertices, common on CAD boundaries, are allowed.
  const area = Math.abs(ShapeUtils.area(outer)) - holes.reduce((sum,hole) => sum + Math.abs(ShapeUtils.area(hole)), 0);
  let triangulatedArea = 0;
  const elevation = (profile.z-origin.z)*factor;
  const top = elevation + Math.max(0, height);
  const bottom = elevation + Math.min(0, height);
  const appendVertex = (v: Vector2, z: number) => target.push(v.x + offsetX, v.y + offsetY, z);
  for (const [i,j,k] of cap) {
    const a = vertices[i], b = vertices[j], c = vertices[k];
    triangulatedArea += ((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;
    appendVertex(a, top);
    appendVertex(b, top);
    appendVertex(c, top);
    if (height !== 0) {
      appendVertex(c, bottom);
      appendVertex(b, bottom);
      appendVertex(a, bottom);
    }
  }
  // Curves separated by a tiny gap have much less area than their bounding
  // square. Allow for roundoff in the shoelace products at the local scale.
  const extent = vertices.reduce((largest, v) => Math.max(largest, Math.abs(v.x), Math.abs(v.y)), 0);
  const roundoff = Number.EPSILON * extent * extent * vertices.length * 4;
  if (!cap.length || !Number.isFinite(area) || area <= 0 || Math.abs(triangulatedArea-area) > area*1e-6 + roundoff) {
    throw new Error('A closed profile could not be triangulated. Check for crossing edges or overlapping holes.');
  }
  if (height === 0) return;
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i+1)%loop.length];
      appendVertex(a, bottom);
      appendVertex(b, bottom);
      appendVertex(b, top);
      appendVertex(a, bottom);
      appendVertex(b, top);
      appendVertex(a, top);
    }
  }
}

function buffer(positions: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  return geometry;
}

function scaledHeight(profile: CadProfile, override: number | null, settings: ModelSettings) {
  const height = override ?? (profile.thickness == null ? DEFAULT_HEIGHT_MM : profile.thickness * settings.mmPerUnit);
  const scaled = height * settings.scale;
  if (!Number.isFinite(scaled)) throw new Error('Enter a finite layer height.');
  return scaled;
}

/** A separate overlay keeps the selection out of the rendered model's export geometry. */
export function createHighlightGroup(model: CadModel, settings: ModelSettings, selection: ModelHighlight): Group | null {
  const layer = model.layers.find(item => item.name === selection.layer);
  if (!layer || settings.hidden.has(layer.name)) return null;
  const origin = drawingOrigin(model);
  const factor = settings.mmPerUnit * settings.scale;
  const overlay = new Group();
  // Main geometry and transparent outlines should remain behind the locator even for an interior member.
  overlay.renderOrder = 20;
  const amber = 0xffb84a;
  const edges = new LineBasicMaterial({color:amber, transparent:true, depthTest:false, depthWrite:false});
  const vertices: number[] = [];
  if ('profileIndex' in selection) {
    const profile = layer.profiles[selection.profileIndex];
    if (!profile) { edges.dispose(); return null; }
    const override = Object.prototype.hasOwnProperty.call(settings.heights, layer.name) ? settings.heights[layer.name] : null;
    appendProfile(vertices, profile, origin, factor, scaledHeight(profile, override, settings));
    const geometry = buffer(vertices);
    const fill = new MeshBasicMaterial({color:amber, side:DoubleSide, transparent:true, opacity:0.55, depthTest:false, depthWrite:false});
    fill.forceSinglePass = true;
    overlay.add(new Mesh(geometry, fill));
    const outline = new LineSegments(new EdgesGeometry(geometry), edges);
    outline.renderOrder = 1;
    overlay.add(outline);
  } else {
    // A zero-area triangle cannot render as a solid. Display its exact segments and
    // screen-sized vertices, including the case where all three vertices coincide.
    const segments: number[] = [];
    const local = (target: number[], [x,y,z]: Point3) => target.push((x-origin.x)*factor,(y-origin.y)*factor,(z-origin.z)*factor);
    for (const index of selection.triangleIndices) {
      const face = layer.triangles[index];
      if (!face) continue;
      for (let i = 0; i < 3; i++) {
        local(vertices, face[i]);
        local(segments, face[i]);
        local(segments, face[(i+1)%3]);
      }
    }
    if (!vertices.length) { edges.dispose(); return null; }
    overlay.add(new LineSegments(buffer(segments), edges));
    const points = new Points(buffer(vertices), new PointsMaterial({color:amber, size:7, sizeAttenuation:false, transparent:true, depthTest:false, depthWrite:false}));
    points.renderOrder = 1;
    overlay.add(points);
  }
  return overlay;
}

/** Local Z-up millimetres for GPU precision. Restore cadOriginMm when exporting. */
export function createModelGroup(model: CadModel, settings: ModelSettings): Group {
  const factor = settings.mmPerUnit * settings.scale;
  if (!Number.isFinite(factor) || settings.mmPerUnit <= 0 || settings.scale <= 0 || factor <= 0) {
    throw new Error('Enter a positive, finite unit factor and scale.');
  }
  const origin = drawingOrigin(model);
  const group = new Group();
  group.userData.cadOriginMm = origin.clone().multiplyScalar(factor).toArray();
  let triangles = 0;
  let segments = 0;
  const addPoint = (target: number[], p: Point3) => target.push(
    (p[0]-origin.x)*factor, (p[1]-origin.y)*factor, (p[2]-origin.z)*factor,
  );
  try {
    model.layers.forEach((layer,index) => {
      if (settings.hidden.has(layer.name)) return;
      const faces: number[] = [];
      const lines: number[] = [];
      const override = Object.prototype.hasOwnProperty.call(settings.heights, layer.name) ? settings.heights[layer.name] : null;
      for (const profile of layer.profiles) {
        const height = scaledHeight(profile, override, settings);
        const points = profile.outer.length + profile.holes.reduce((sum,hole) => sum + hole.length, 0);
        const capEstimate = points+2*profile.holes.length-2;
        triangles += height === 0 ? capEstimate : 2*(capEstimate+points);
        if (triangles > MAX_TRIANGLES) throw new Error('The model exceeds 500,000 triangles. Hide layers or simplify the drawing.');
        appendProfile(faces, profile, origin, factor, height);
      }
      triangles += layer.triangles.length;
      if (triangles > MAX_TRIANGLES) throw new Error('The model exceeds 500,000 triangles. Hide layers or simplify the drawing.');
      for (const face of layer.triangles) for (const p of face) addPoint(faces, p);
      for (const path of layer.lines) {
        segments += Math.max(0,path.length-1);
        if (segments > MAX_SEGMENTS) throw new Error('The drawing exceeds 250,000 line segments. Hide layers or simplify the drawing.');
        for (let i = 1; i < path.length; i++) {
          addPoint(lines, path[i-1]);
          addPoint(lines, path[i]);
        }
      }
      const color = layerColor(index);
      const name = layer.name.replace(/[\r\n\t]/g, ' ');
      if (faces.length) {
        const geometry = buffer(faces);
        geometry.computeVertexNormals();
        const mesh = new Mesh(geometry, new MeshStandardMaterial({color, roughness: 0.72, side: DoubleSide}));
        mesh.name = name;
        group.add(mesh);
      }
      if (lines.length) {
        const curves = new LineSegments(buffer(lines), new LineBasicMaterial({color}));
        curves.name = name + ' — curves';
        group.add(curves);
      }
    });
    return group;
  } catch (error) {
    disposeModelGroup(group);
    throw error;
  }
}

export function disposeModelGroup(group: Group) {
  group.traverse(object => {
    if (object instanceof Mesh || object instanceof LineSegments || object instanceof Points) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    }
  });
}
