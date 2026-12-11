export type Point2 = [number, number];
export type Point3 = [number, number, number];

export interface CadProfile {
  outer: Point2[];
  holes: Point2[][];
  z: number;
  thickness: number | null;
}

export interface CadLayer {
  name: string;
  profiles: CadProfile[];
  lines: Point3[][];
  triangles: [Point3, Point3, Point3][];
}

/** Indices address the geometry of the current reconstructed model, scoped to its layer. */
export type ModelHighlight =
  | {layer: string; profileIndex: number}
  | {layer: string; triangleIndices: number[]};

export interface CadModel {
  detectedUnit: string;
  mmPerUnit: number | null;
  layers: CadLayer[];
  warnings: string[];
}

export interface ModelSettings {
  mmPerUnit: number;
  scale: number;
  heights: Record<string, number | null>;
  hidden: ReadonlySet<string>;
}

export const DEFAULT_HEIGHT_MM = 10;
const colors = ['#23877e', '#e5ab51', '#6e8dca', '#bc79a8', '#6ca08b', '#b78567'];
export const layerColor = (index: number) => colors[index % colors.length];
