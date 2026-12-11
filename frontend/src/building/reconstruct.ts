import type { CadLayer, CadModel, CadProfile, ModelHighlight, Point2, Point3 } from '../modeler/model.ts';

export type BuildingRole = 'wall' | 'column' | 'beam' | 'slab' | 'door' | 'window' | 'surface' | 'reference';
type Kind = Exclude<BuildingRole, 'reference'>;

export interface BuildingSettings {
  mmPerUnit: number;
  storeyHeightMm: number;
  wallWidthMm: number;
  slabThicknessMm: number;
  roles: Record<string, BuildingRole>;
  region: string;
  repeatStoreys: number;
  includeRoofSlab: boolean;
}
export interface BuildingElement {
  id: string;
  kind: Kind;
  layer: string;
  lengthM: number | null;
  widthM: number | null;
  heightM: number | null;
  areaM2: number | null;
  volumeM3: number | null;
  isRoof?: boolean;
  duplicateSlab?: boolean;
  planBounds?: Box;
  highlight?: ModelHighlight;
  flags?: {code: string; title: string; detail: string; planBounds?: Box}[];
  basis: string;
}
export interface BudgetGeometry {
  occupiedStoreys: number;
  floorArea: number | null;
  footprint: number | null;
  areaBasis: string;
  storeyHeight: number;
  slabThickness: number;
  wallThickness: number;
  wallFaceArea: number;
}

export interface BuildingResult {
  budgetGeometry: BudgetGeometry;
  model: CadModel;
  elements: BuildingElement[];
  warnings: string[];
  regions: {id: string; label: string}[];
  activeRegion: string;
}

export function detectBuildingRole(layer: CadLayer): BuildingRole {
  const name = layer.name.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
  if (/\b(dim|dims|dimension|axis|grid|hatch|furn|furniture|sanitary|text|elev|elevation|section|legend|tag|annotation|detail|pattern)\w*\b/.test(name)) return 'reference';
  // A combined openings layer often contains swing arcs, frames and glazing.
  if (/door/.test(name) && /win/.test(name)) return 'reference';
  if (/\b(walls?|murs?|muro[s]?|masonry|partitions?|exterior|footprint|parede[s]?)\b/.test(name)) return 'wall';
  if (/\b(col|cols|columns?|pillars?|poteaux|pilier[s]?)\b/.test(name)) return 'column';
  if (/\b(beams?|girder[s]?|poutre[s]?)\b/.test(name)) return 'beam';
  if (/\b(slabs?|floors?|deck|dalle[s]?|roofslabs?|slabroof)\b/.test(name)) return 'slab';
  if (/\b(doors?|porte[s]?)\b/.test(name)) return 'door';
  if (/\b(windows?|glazing|fenetre[s]?|fenêtre[s]?)\b/.test(name)) return 'window';
  if (layer.triangles.length || layer.profiles.some(p => !!p.thickness)) return 'surface';
  return 'reference';
}
export function defaultBuildingSettings(source: CadModel): BuildingSettings {
  return {mmPerUnit: source.mmPerUnit || 1, storeyHeightMm: 3000, wallWidthMm: 200,
    slabThicknessMm: 150, roles: Object.create(null), region: 'auto', repeatStoreys: 1, includeRoofSlab: false};
}

type Box = [number, number, number, number];
type XY = readonly number[];
const emptyBox = (): Box => [Infinity, Infinity, -Infinity, -Infinity];
function includePoint(box: Box, p: XY) {
  box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]);
  box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]);
}
function bounds(points: readonly XY[]): Box {
  const box = emptyBox();
  for (const p of points) includePoint(box, p);
  return box;
}
function extend(box: Box, other: Box) {
  box[0] = Math.min(box[0], other[0]); box[1] = Math.min(box[1], other[1]);
  box[2] = Math.max(box[2], other[2]); box[3] = Math.max(box[3], other[3]);
}
const distance = (a: XY, b: XY) => Math.hypot(b[0]-a[0], b[1]-a[1]);
function area(ring: Point2[]) {
  if (!ring.length) return 0;
  const [ox,oy] = ring[0];
  let value = 0;
  for (let i=0; i<ring.length; i++) {
    const a=ring[i], b=ring[(i+1)%ring.length];
    value += (a[0]-ox)*(b[1]-oy) - (b[0]-ox)*(a[1]-oy);
  }
  return Math.abs(value)*.5;
}
function perimeter(ring: Point2[]) {
  return ring.reduce((sum,p,i) => sum+distance(p,ring[(i+1)%ring.length]),0);
}
const footprint = (p: CadProfile) => Math.max(0, area(p.outer)-p.holes.reduce((s,h)=>s+area(h),0));
function inRegion(box: Box, point: XY, margin = 0) {
  return point[0]>=box[0]-margin && point[0]<=box[2]+margin && point[1]>=box[1]-margin && point[1]<=box[3]+margin;
}
type Item = {box: Box; name: string; role: Kind; profile?: CadProfile; path?: Point3[]};
interface Region { id: string; label: string; box: Box; score: number }
function split<T extends {box: Box}>(items: T[], axis: 0 | 1, gap: number) {
  const groups: T[][] = [];
  let far = -Infinity;
  for (const item of [...items].sort((a,b) => a.box[axis]-b.box[axis])) {
    if (item.box[axis] > far + gap) groups.push([]);
    groups[groups.length-1].push(item);
    far = Math.max(far, item.box[axis+2]);
  }
  return groups;
}
function chooseRegions(items: Item[], source: CadModel, unit: number) {
  const anchors = items.filter(i => i.role==='wall' || i.role==='column' || i.role==='slab' || i.role==='beam');
  const regions: Region[] = [];
  const gap = 1100 / unit;
  for (const col of split(anchors,0,gap)) for (const group of split(col,1,gap)) {
    const box = emptyBox();
    for (const i of group) extend(box,i.box);
    regions.push({id:'view-'+(regions.length+1),label:'',box,score:0});
  }
  // An isolated column or loose detail may form its own group. Small plans must
  // still work, so only filter loose details when an architectural-scale group exists.
  const substantial = regions.filter(r => (r.box[2]-r.box[0])*unit >= 2500 && (r.box[3]-r.box[1])*unit >= 2500);
  const choices = substantial.length ? substantial : regions;
  if (!choices.length || choices.length>48) return [];
  for (const layer of source.layers) {
    let weight = 0;
    if (/furn|sanit|kitchen|bath|stair|room/i.test(layer.name)) weight=3;
    else if (/door|window|colum/i.test(layer.name)) weight=1;
    if (!weight) continue;
    for (const p of [...layer.profiles.map(p=>p.outer[0]), ...layer.lines.map(l=>l[0])]) {
      if (!p) continue;
      const r=choices.find(r=>inRegion(r.box,p,gap*.4));
      if (r) r.score+=weight;
    }
  }
  for (const [i,r] of choices.entries()) {
    const w=((r.box[2]-r.box[0])*unit/1000).toFixed(1), h=((r.box[3]-r.box[1])*unit/1000).toFixed(1);
    r.label='View '+(i+1)+' · '+w+' × '+h+' m';
  }
  return choices;
}

interface Axis {a:Point2; b:Point2; z:number}
function strip(a: XY, b: XY, width:number, z:number, height:number):CadProfile {
  const len=distance(a,b);
  const x=(a[1]-b[1])*width/(2*len), y=(b[0]-a[0])*width/(2*len);
  return {outer:[[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]],holes:[],z,thickness:height};
}
function otherAxis(a:Axis,b:Axis,min:number,max:number) {
  const l=distance(a.a,a.b), l2=distance(b.a,b.b);
  if (Math.abs(l-l2)>Math.min(l,l2)*.09) return null;
  const ux=(a.b[0]-a.a[0])/l, uy=(a.b[1]-a.a[1])/l;
  const projection=(p:XY)=>(p[0]-a.a[0])*ux+(p[1]-a.a[1])*uy;
  const normal=(p:XY)=>(p[1]-a.a[1])*ux-(p[0]-a.a[0])*uy;
  const n=normal(b.a), end=normal(b.b);
  if (Math.abs(n-end)>min*.15 || Math.abs(n)<min || Math.abs(n)>max || Math.abs(a.z-b.z)>min*.02) return null;
  const pa=projection(b.a), pb=projection(b.b), overlap=Math.min(l,Math.max(pa,pb))-Math.max(0,Math.min(pa,pb));
  if (overlap<l*.93 || overlap<l2*.93) return null;
  return {width:Math.abs(n), offsetX:-uy*n*.5,offsetY:ux*n*.5};
}
const xy = (p:XY):Point2=>[p[0],p[1]];

type ProfilePart = {profile: CadProfile; element: BuildingElement};
type FloorPart = ProfilePart & {box: Box; elevation: number};

function hullArea(points: Point2[]): number {
  if (points.length < 3) return 0;
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function append(chain: Point2[], p: Point2) {
    while (chain.length >= 2) {
      const a = chain[chain.length - 2], b = chain[chain.length - 1];
      if ((b[0]-a[0])*(p[1]-a[1]) > (b[1]-a[1])*(p[0]-a[0])) break;
      chain.pop();
    }
    chain.push(p);
  }
  const lower: Point2[] = [], upper: Point2[] = [];
  for (const p of points) append(lower, p);
  for (let i = points.length - 1; i >= 0; i--) append(upper, points[i]);
  lower.pop(); upper.pop();
  return area(lower.concat(upper));
}

function contourKey(profile: CadProfile) {
  function key(ring: Point2[]) {
    // An undirected edge set keeps contour order meaningful while allowing a
    // different first vertex, winding or an explicitly repeated closing point.
    const edges: string[] = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i].join(','), b = ring[(i+1) % ring.length].join(',');
      if (a !== b) edges.push(a < b ? a + ':' + b : b + ':' + a);
    }
    return edges.sort().join(';');
  }
  return [key(profile.outer), ...profile.holes.map(key).sort()].join('|');
}

function narrowFloorContour(netAreaM2: number, outerPerimeterM: number) {
  return 2 * netAreaM2 < 0.25 * outerPerimeterM;
}

// Only compare complete contours when the role, XY bounds and Z range already match.
function flagCoincidentSolids(candidates: Map<string, ProfilePart[]>) {
  for (const group of candidates.values()) {
    if (group.length < 2) continue;
    const byContour = new Map<string, BuildingElement[]>();
    for (const {profile, element} of group) {
      const key = contourKey(profile);
      const matches = byContour.get(key);
      if (matches) matches.push(element);
      else byContour.set(key, [element]);
    }
    for (const matches of byContour.values()) {
      if (matches.length < 2) continue;
      // Keep the original takeoff convention: prefer the first occupied slab to a roof copy.
      const retained = matches.find(element => !element.isRoof) ?? matches[0];
      const sample = matches.slice(0, 4);
      for (const element of matches) {
        if (element.kind === 'slab' && element !== retained) element.duplicateSlab = true;
        const others = sample.filter(other => other !== element).slice(0, 3);
        const remaining = matches.length - 1 - others.length;
        const names = others.map(other => other.id).join(', ') + (remaining ? ' and ' + remaining + ' more' : '');
        (element.flags ??= []).push({code:'coincident-solid', title:'Coincident geometry',
          detail:'This modeled solid has the same plan outline and elevation range as ' + names + '. Check the source layers for duplicate or intentionally superimposed geometry.'});
      }
    }
  }
}

function measureFloor(parts: FloorPart[], metre: number) {
  const slabKeys = new Set<string>();
  const hullPoints: Point2[] = [];
  let slabArea = 0, wallPlanArea = 0, frameParts = 0, closedWallArea = 0;
  for (const {element, profile} of parts) {
    const net = element.areaM2 ?? 0;
    if (element.kind === 'slab') {
      // A thin detail on a floor layer is a common source of misleading gross floor areas.
      if (narrowFloorContour(net, perimeter(profile.outer) * metre)) continue;
      const key = contourKey(profile);
      if (!slabKeys.has(key)) slabArea += net;
      slabKeys.add(key);
    } else {
      frameParts++;
      wallPlanArea += net;
      if (element.kind === 'wall' && profile.holes.length) {
        closedWallArea = Math.max(closedWallArea, area(profile.outer) * metre * metre);
      }
      for (const point of profile.outer) hullPoints.push(point);
    }
  }
  const hull = frameParts >= 3 ? hullArea(hullPoints) * metre * metre : closedWallArea;
  // A single wall, column or row of collinear strips does not establish an occupied floor.
  const envelope = hull > wallPlanArea * 1.5 ? hull : 0;
  if (slabArea > 0 && slabArea >= envelope * 0.35) return {area: slabArea, inferred: false};
  return {area: envelope, inferred: true};
}

function measureBudgetGeometry(parts: ProfilePart[], metre: number, copies: number,
  storeyHeight: number, slabThickness: number, wallThickness: number): BudgetGeometry {
  let wallFaceArea = 0, floorArea = 0, footprintArea = 0;
  let slabLevels = 0, inferredLevels = 0, occupiedStoreys = 0;
  const anchors: FloorPart[] = [];
  for (const part of parts) {
    const {profile, element} = part;
    if (element.kind === 'wall') {
      const boundary = perimeter(profile.outer) + profile.holes.reduce((sum, ring) => sum + perimeter(ring), 0);
      wallFaceArea += (element.lengthM ?? 0.5 * boundary * metre) * (element.heightM ?? 0);
    }
    if (element.isRoof || !['wall', 'column', 'slab'].includes(element.kind)) continue;
    const end = profile.z + (profile.thickness ?? 0);
    const elevation = element.kind === 'slab' ? Math.max(profile.z, end) : Math.min(profile.z, end);
    anchors.push({...part, box: bounds(profile.outer), elevation: elevation * metre});
  }
  // Disjoint drawing views are separate footprints, including when the user selects all views.
  const gap = 1.1 / metre;
  const elevationTolerance = Math.min(0.45, storeyHeight * 0.15);
  for (const column of split(anchors, 0, gap)) for (const group of split(column, 1, gap)) {
    const levels: FloorPart[][] = [];
    for (const part of group.sort((a,b) => a.elevation - b.elevation)) {
      const level = levels[levels.length-1];
      if (level && part.elevation - level[0].elevation <= elevationTolerance) level.push(part);
      else levels.push([part]);
    }
    let occupiedLevels = 0;
    for (const level of levels) {
      const measurement = measureFloor(level, metre);
      if (!(measurement.area > 0)) continue;
      floorArea += measurement.area;
      if (occupiedLevels === 0) footprintArea += measurement.area;
      occupiedLevels++;
      if (measurement.inferred) inferredLevels++; else slabLevels++;
    }
    occupiedStoreys = Math.max(occupiedStoreys, occupiedLevels);
  }
  const notes: string[] = [];
  if (slabLevels) notes.push('Modeled floor slab contours, with slab openings deducted.');
  if (inferredLevels) notes.push('Estimated outer wall/column envelope where floor slabs are missing or cover too little of the plan. Recesses and courtyards may reduce the occupied area.');
  if (floorArea && copies > 1) notes.push(copies + ' modeled storeys repeat the selected plan.');
  if (!floorArea) notes.push('The selected model has no usable floor slab or building enclosure. Enter a confirmed floor area to estimate area-based work.');
  return {occupiedStoreys: occupiedStoreys * copies, floorArea: floorArea * copies || null, footprint: footprintArea || null,
    areaBasis: notes.join(' '), storeyHeight, slabThickness, wallThickness, wallFaceArea: wallFaceArea * copies};
}

export function reconstructBuilding(source: CadModel, settings: BuildingSettings): BuildingResult {
  const unit = Number.isFinite(settings.mmPerUnit) && settings.mmPerUnit>0 ? settings.mmPerUnit : source.mmPerUnit || 1;
  const inUnits = (mm:number, fallback:number) => (Number.isFinite(mm)&&mm>0 ? mm : fallback) / unit;
  const wall = inUnits(settings.wallWidthMm,200), storey=inUnits(settings.storeyHeightMm,3000), slab=inUnits(settings.slabThicknessMm,150);
  const metre=unit/1000, warnings=new Set<string>(), elements:BuildingElement[]=[], layers=new Map<string,CadLayer>();
  const items: Item[]=[];
  function roleFor(layer:CadLayer) {
    return Object.prototype.hasOwnProperty.call(settings.roles,layer.name) ? settings.roles[layer.name] : detectBuildingRole(layer);
  }
  for (const layer of source.layers) {
    const role=roleFor(layer);
    if (role==='reference') continue;
    for (const profile of layer.profiles) if (profile.outer.length>=3) items.push({name:layer.name,role,box:bounds(profile.outer),profile});
    for (const path of layer.lines) if (path.length>=2) items.push({name:layer.name,role,box:bounds(path),path});
  }
  const regions=chooseRegions(items,source,unit);
  const best = regions.reduce<Region|undefined>((a,b)=>(!a || a.score<b.score)?b:a,undefined);
  const selected=settings.region==='all'?undefined:regions.find(r=>r.id===settings.region) ?? best;
  const visible=(p:XY)=>!selected || inRegion(selected.box,p,450/unit);
  if (regions.length>1) warnings.add('Separate drawing views were detected. Confirm the selected plan before using its quantities.');
  if (!source.mmPerUnit) warnings.add('Source units are unspecified. Confirm the model scale before taking quantities.');
  if (source.warnings.some(w=>/published 2D sheet/i.test(w))) warnings.add('Published sheet coordinates may be scaled. Calibrate against a known building dimension.');
  function layerFor(name:string):CadLayer {
    let layer=layers.get(name);
    if (!layer) {layer={name,profiles:[],lines:[],triangles:[]}; layers.set(name,layer);}
    return layer;
  }
  const counters=new Map<string,number>();
  function id(kind:Kind){const n=(counters.get(kind)??0)+1;counters.set(kind,n);return kind+'-'+n;}
  // Retain the association between each analytical component and its exact footprint.
  const repeatable: ProfilePart[] = [];
  const coincidentCandidates = new Map<string, ProfilePart[]>();
  function recordSolid(profile: CadProfile, element: BuildingElement) {
    element.planBounds ??= bounds(profile.outer);
    // A repeated storey or a generated roof gets checks for its own placement and role.
    delete element.flags;
    if (profile.thickness) {
      const end = profile.z + profile.thickness;
      const key = [element.kind, ...element.planBounds, Math.min(profile.z, end), Math.max(profile.z, end)].join('/');
      const part = {profile, element};
      const group = coincidentCandidates.get(key);
      if (group) group.push(part);
      else coincidentCandidates.set(key, [part]);
    }
    if (element.kind === 'slab' && !element.isRoof &&
        narrowFloorContour(element.areaM2 ?? 0, perimeter(profile.outer) * metre)) {
      element.flags = [{code:'narrow-floor-contour', title:'Check floor outline',
        detail:'This contour is narrow relative to its perimeter and is excluded from the floor-area estimate. Check whether the layer contains a floor boundary or a drawing detail.'}];
    }
    const {lengthM, widthM} = element;
    if (element.kind === 'wall' && lengthM !== null && widthM !== null && Math.min(lengthM, widthM) > 0 &&
        Math.max(lengthM, widthM) <= 1.1 * Math.min(lengthM, widthM)) {
      element.flags = [{code:'compact-wall', title:'Check wall classification',
        detail:'The modeled wall footprint measures ' + lengthM.toFixed(3) + ' × ' + widthM.toFixed(3) +
          ' m. Its sides are within 10% of each other. Check this location on layer ' + element.layer +
          ' for a short wall return, pier or column symbol.'}];
    }
    const profiles = layerFor(element.layer).profiles;
    element.highlight = {layer: element.layer, profileIndex: profiles.length};
    profiles.push(profile);
    elements.push(element);
  }
  function add(name:string,kind:Kind,p:CadProfile,length:number|null,width:number|null,basis:string) {
    const a=footprint(p)*metre*metre;
    if (!Number.isFinite(a) || a<=0) return;
    const h=Math.abs(p.thickness ?? 0)*metre;
    const element: BuildingElement = {id:id(kind),kind,layer:name,lengthM:length===null?null:length*metre,widthM:width===null?null:width*metre,heightM:h,areaM2:a,volumeM3:h ? a*h : null,basis};
    if (kind === 'slab' && /\b(roofs?|roofslabs?|rooftop|slabroof)\b/.test(name.toLowerCase().replace(/[^a-z]+/g, ' '))) element.isRoof = true;
    recordSolid(p, element);
    if (kind !== 'surface') repeatable.push({profile: p, element});
  }
  function dimensions(role:Kind,z:number) {
    if (role==='beam') return {z:z+storey*.85,height:storey*.15};
    if (role==='slab') return {z:z-slab,height:slab};
    if (role==='door') return {z,height:Math.min(storey,2100/unit)};
    if (role==='window') return {z:z+storey*.3,height:storey*.4};
    return {z,height:role==='surface'?0:storey};
  }
  const axes=new Map<string,Axis[]>();
  const minimumSegment = Math.max(80/unit,wall*1.6);
  let omitted=0;
  for (const item of items) {
    const {name,role,profile,path,box}=item;
    if (!visible([(box[0]+box[2])/2,(box[1]+box[3])/2])) continue;
    if (profile) {
      const dim=dimensions(role,profile.z);
      const native=!!profile.thickness;
      const height=native?profile.thickness!:dim.height, z=native?profile.z:dim.z;
      const area2=footprint(profile), per=perimeter(profile.outer)+profile.holes.reduce((s,h)=>s+perimeter(h),0);
      if (!(area2>0 && per>0)) continue;
      const effectiveWidth=2*area2/per;
      if (role==='wall' && !native && !profile.holes.length && effectiveWidth>Math.max(wall*2.2,550/unit)) {
        for(let i=0;i<profile.outer.length;i++){
          const a=profile.outer[i], b=profile.outer[(i+1)%profile.outer.length], l=distance(a,b);
          if (l<=0) continue;
          add(name,role,strip(a,b,wall,z,height),l,wall,'Closed perimeter edge; assumed wall width and storey height.');
        }
      } else {
        const rectangular=profile.outer.length===4 && !profile.holes.length;
        const edgeA=distance(profile.outer[0],profile.outer[1]),edgeB=distance(profile.outer[1],profile.outer[2]);
        // Only report edge dimensions for rectangles, not bounding boxes around irregular parts.
        const rightAngle=rectangular && Math.abs(edgeA*edgeB-area2)<=area2*.001;
        const len=rightAngle?Math.max(edgeA,edgeB):null;
        const width=rightAngle?Math.min(edgeA,edgeB):null;
        const basis=native?'Source contour, elevation and CAD thickness.':
          role==='surface'?'Source planar surface.':role==='door'||role==='window'?'Opening symbol contour with an assumed height and placement.':
          role==='beam'?'Source beam contour; assumed soffit and depth (15% of storey height).':
          'Source contour; '+(role==='slab'?'assumed slab thickness.':'assumed storey height.');
        add(name,role,{...profile,z,thickness:height},len,width,basis);
      }
    } else if (path && (role==='wall'||role==='beam')) {
      if (!axes.has(name)) axes.set(name,[]);
      for (let i=1;i<path.length;i++) {
        const a=path[i-1],b=path[i];
        if (Math.abs(b[2]-a[2])*unit>1 || distance(a,b)<minimumSegment) {omitted++;continue;}
        axes.get(name)!.push({a:xy(a),b:xy(b),z:a[2]});
      }
    } else if (path && role==='surface') {
      layerFor(name).lines.push(path);
    } else if(path) omitted++;
  }

  for (const [name,segments] of axes) {
    const role=items.find(i=>i.name===name)!.role;
    const visited=new Set<number>();
    // Nearby equal-length parallel outlines form a measured wall. Index both
    // endpoints by location to keep dense drawing layers bounded.
    const cell=Math.max(wall*3,650/unit);
    const key=(x:number,y:number)=>x+','+y;
    const grid=new Map<string,number[]>();
    for(let i=0;i<segments.length;i++) {
      const s=segments[i];
      for(const p of [s.a,s.b]){
        const k=key(Math.floor(p[0]/cell),Math.floor(p[1]/cell));
        let ids=grid.get(k);if(!ids)grid.set(k,ids=[]);ids.push(i);
      }
    }
    for(let i=0;i<segments.length;i++) {
      if (visited.has(i)) continue;
      const s=segments[i], x=Math.floor(s.a[0]/cell), y=Math.floor(s.a[1]/cell);
      let closest:ReturnType<typeof otherAxis>=null, partner=-1;
      if(role==='wall') for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) {
        const ids=grid.get(key(x+dx,y+dy))??[];
        for(const j of ids.slice(0,160)) {
          if(j<=i || visited.has(j)) continue;
          const match=otherAxis(s,segments[j],60/unit,Math.min(cell,500/unit));
          if(match && (!closest||match.width<closest.width)){closest=match;partner=j;}
        }
      }
      let a=s.a,b=s.b,width=wall;
      if(closest){
        a=[a[0]+closest.offsetX,a[1]+closest.offsetY]; b=[b[0]+closest.offsetX,b[1]+closest.offsetY];
        width=closest.width;visited.add(partner);
      }
      const d=dimensions(role,s.z);
      add(name,role,strip(a,b,width,d.z,d.height),distance(a,b),width,closest?
        'Paired parallel source outlines; measured spacing and assumed height.':
        role==='beam'?'Source line; assumed beam width, soffit and depth.':'Source line treated as a centreline; assumed wall width and height.');
    }
  }
  for(const input of source.layers){
    if(!input.triangles.length || roleFor(input)==='reference') continue;
    let area3=0, count=0;
    const degenerateFaces: number[] = [];
    const planBounds = emptyBox();
    const degenerateBounds = emptyBox();
    for(const face of input.triangles){
      const [a,b,c]=face;
      if(!visible([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]))continue;
      const triangles = layerFor(input.name).triangles;
      const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      const faceArea = .5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
      area3 += faceArea;
      if (faceArea === 0) {
        degenerateFaces.push(triangles.length);
        for (const vertex of face) includePoint(degenerateBounds, vertex);
      }
      for (const vertex of face) includePoint(planBounds, vertex);
      triangles.push(face); count++;
    }
    if (count) {
      const element: BuildingElement = {kind:'surface',id:id('surface'),layer:input.name,lengthM:null,widthM:null,heightM:null,
        volumeM3:null,areaM2:area3*metre*metre,planBounds,basis:count+' native triangular faces at their source coordinates.'};
      if (degenerateFaces.length) {
        element.highlight = {layer:input.name, triangleIndices:degenerateFaces};
        element.flags = [{code:'degenerate-faces',title:'Zero-area mesh faces',planBounds:degenerateBounds,
          detail:degenerateFaces.length+' of '+count+' mesh faces have zero area. Inspect coincident or collinear vertices on this source layer.'}];
      }
      elements.push(element);
    }
  }
  let modeledCopies = 1;
  const storeys = Math.max(1, Math.min(12, Math.trunc(settings.repeatStoreys) || 1));
  if (storeys > 1 || settings.includeRoofSlab) {
    const baseElevations = items.filter(item =>
      (item.role === 'wall' || item.role === 'column' || item.role === 'slab') &&
      visible([(item.box[0]+item.box[2])/2, (item.box[1]+item.box[3])/2]));
    let low = Infinity, high = -Infinity;
    for (const item of baseElevations) {
      const z = item.profile?.z ?? item.path?.[0]?.[2];
      if (z === undefined) continue;
      low = Math.min(low, z); high = Math.max(high, z);
    }
    const floorParts = repeatable.filter(part => part.element.kind === 'slab' && !part.element.isRoof);
    const vertices = repeatable.reduce((n,{profile}) => n + profile.outer.length +
      profile.holes.reduce((m,hole) => m + hole.length, 0), 0);
    if (high - low > slab + 1/unit || elements.some(e => e.kind === 'surface' && e.basis.includes('triangular faces'))) {
      warnings.add('The source contains multiple elevations or native faces. Its original vertical placement has been retained.');
    } else if (vertices * (storeys + (settings.includeRoofSlab ? 1 : 0)) * 4 > 500000) {
      warnings.add('Repeating this selection would exceed the preview limit. A single storey is shown. Select a smaller plan region.');
    } else {
      modeledCopies = storeys;
      for (let level = 1; level < storeys; level++) {
        for (const {profile,element} of repeatable) {
          recordSolid({...profile, z: profile.z + level * storey},
            {...element, id: id(element.kind), basis: element.basis + ' Repeated plan, storey ' + (level+1) + '.'});
        }
      }
      if (storeys > 1) warnings.add('Assumed ' + storeys + ' identical storeys using the selected plan and storey height.');
      if (settings.includeRoofSlab) {
        if (!floorParts.length) warnings.add('A top slab needs a closed floor outline. Assign its source layer to Slab.');
        for (const {profile,element} of floorParts) {
          recordSolid({...profile, z: profile.z + storeys * storey},
            {...element, id: id('slab'), isRoof: true, basis: 'Assumed top slab using the selected floor outline and its thickness.'});
        }
      }
    }
  }
  flagCoincidentSolids(coincidentCandidates);
  if(omitted) warnings.add('Short detail strokes, sloped centreline candidates and unclosed component symbols remain in the original drawing.');
  if(!elements.length) warnings.add('Map a plan layer to walls, columns or slabs to build components from this drawing.');
  else if(elements.some(e=>e.kind==='wall')) warnings.add('Wall segments are gross quantities. Verify junction overlaps and openings against the flat drawing.');
  if(source.layers.some(l=>/door/i.test(l.name)&&/win/i.test(l.name)&&roleFor(l)==='reference'))
    warnings.add('A shared door/window symbol layer is retained in the plan. Confirm the opening types before assigning quantities.');
  const notes=Array.from(warnings);
  const budgetGeometry = measureBudgetGeometry(repeatable, metre, modeledCopies, storey*metre, slab*metre, wall*metre);
  return {budgetGeometry,model:{detectedUnit:source.detectedUnit,mmPerUnit:unit,layers:Array.from(layers.values()),warnings:notes},
    elements,warnings:notes,regions:regions.map(({id,label})=>({id,label})),activeRegion:selected?.id??'all'};
}
