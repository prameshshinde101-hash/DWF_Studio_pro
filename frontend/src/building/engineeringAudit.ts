import type { CadModel } from '../modeler/model.ts';
import type { BuildingElement, BuildingResult } from './reconstruct.ts';
import type { ConstructionBudget } from './constructionBudget.ts';

export interface AuditVentilationInput {
  room?: string;
  floorArea?: number;
  openableArea?: number;
  targetPercent?: number;
}
export interface AuditFinding {
  id: string;
  domain: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  status: 'available' | 'partial' | 'missing';
  observation: string;
  action: string;
  inputs: { label: string; available: boolean }[];
  layers: string[];
  target: 'model' | 'boq' | 'elements' | 'cost' | null;
}
export interface AuditDomain {
  id: string;
  label: string;
  score: number;
  available: number;
  total: number;
  optional: boolean;
}
export interface EngineeringAudit {
  score: number;
  available: number;
  total: number;
  methodology: string;
  domains: AuditDomain[];
  findings: AuditFinding[];
  notices: string[];
  assumptions: string[];
  region: string;
}

const domainLabels = {
  drawing: 'Drawing & scale', structural: 'Structure & foundations', 'life-safety': 'NBC, egress & access',
  ventilation: 'Ventilation', energy: 'Energy & envelope', drainage: 'Roof & drainage',
  materials: 'Materials & takeoff', services: 'MEP coordination', vastu: 'Vastu & orientation',
};
const amount = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const countOf = (count: number, label: string) => amount(count) + ' ' + label + (count === 1 ? '' : 's');
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const nonnegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const input = (label: string, available = false) => ({ label, available });
const layerNames = (parts: BuildingElement[]) => [...new Set(parts.map(part => part.layer))];
const percentage = (available: number, total: number) => total ? Math.round(100 * available / total) : 0;

function roomVentilation(windows: BuildingElement[], measurement: AuditVentilationInput): AuditFinding {
  const { floorArea, openableArea, targetPercent } = measurement;
  const room = measurement.room?.trim() || 'selected room';
  const roomFloor = positive(floorArea);
  const opening = nonnegative(openableArea);
  const hasTarget = positive(targetPercent) && targetPercent <= 100;
  const notes = ['The model identifies ' + countOf(windows.length, 'window component') + ' in this region.'];
  if (roomFloor || opening) {
    notes.push('User measurements for ' + room + ' include ' + [
      ...(roomFloor ? [amount(floorArea) + ' m² of room floor'] : []),
      ...(opening ? [amount(openableArea) + ' m² of openable area'] : []),
    ].join(' and ') + '.');
  }
  if (roomFloor && opening) {
    const ratio = (openableArea / floorArea) * 100;
    if (Number.isFinite(ratio)) notes.push('Openable area is ' + amount(ratio) + '% of this room’s floor area.');
    if (hasTarget) {
      const required = floorArea * (targetPercent / 100);
      const difference = openableArea - required;
      const tolerance = Number.EPSILON * 4 * Math.max(required, openableArea);
      const comparison = Math.abs(difference) <= tolerance ? 'exactly meets the target'
        : difference < 0 ? amount(-difference) + ' m² shortfall' : amount(difference) + ' m² surplus';
      notes.push('The entered project target of ' + amount(targetPercent) + '% corresponds to ' + amount(required) + ' m² (' + comparison + ').');
    }
  } else if (hasTarget) notes.push('The entered project target is ' + amount(targetPercent) + '%.');
  const requested = [!roomFloor && 'room floor area', !opening && 'clear openable area'].filter(Boolean).join(' and ');
  const inputs = [input('User-measured room floor area', roomFloor), input('User-measured clear openable area', opening),
    input('Room use, opening locations and airflow path verified')];
  return finding('room-ventilation', 'ventilation', 'Room openings & natural ventilation', 'medium', notes.join(' '),
    (requested ? 'Enter the ' + requested + ' for the same room. ' : '') +
    'Check the room use, ventilation path and any mechanical provision against its ventilation design.',
    inputs, layerNames(windows), windows.length ? 'elements' : 'model');
}

function finding(id: string, domain: keyof typeof domainLabels, title: string, priority: AuditFinding['priority'],
  observation: string, action: string, inputs: AuditFinding['inputs'], layers: string[], target: AuditFinding['target']): AuditFinding {
  const available = inputs.filter(check => check.available).length;
  return { id, domain, title, priority, observation, action, inputs, layers, target,
    status: available === inputs.length ? 'available' : available ? 'partial' : 'missing' };
}

export function buildEngineeringAudit(source: CadModel, building: BuildingResult, budget: ConstructionBudget,
  ventilation: AuditVentilationInput = {}): EngineeringAudit {
  const parts = building.elements;
  const columns = parts.filter(part => part.kind === 'column');
  const beams = parts.filter(part => part.kind === 'beam');
  const walls = parts.filter(part => part.kind === 'wall');
  const windows = parts.filter(part => part.kind === 'window');
  const doors = parts.filter(part => part.kind === 'door');
  const slabs = parts.filter(part => part.kind === 'slab' && !part.duplicateSlab);
  const floors = slabs.filter(part => !part.isRoof);
  const roofs = slabs.filter(part => part.isRoof);
  const sourceRoofs = roofs.filter(part => !part.basis.startsWith('Assumed top slab') && !part.basis.includes('Repeated plan'));
  const layers = layerNames(parts);
  const region = building.regions.find(view => view.id === building.activeRegion)?.label || 'All drawing views';
  const geo = building.budgetGeometry;
  const sourceScale = positive(source.mmPerUnit);
  const activeScale = positive(building.model.mmPerUnit);
  const declared = sourceScale ? 'Source scale is ' + source.mmPerUnit + ' mm per drawing unit' : 'The source unit is unspecified';
  const scale = activeScale ? 'the model uses ' + building.model.mmPerUnit + ' mm per drawing unit.' : 'the active model scale is missing.';
  const longestBeam = beams.reduce<BuildingElement | undefined>((longest, beam) =>
    positive(beam.lengthM) && beam.lengthM > (longest?.lengthM ?? 0) ? beam : longest, undefined);
  const identified = parts.filter(part => part.kind === 'door' || part.kind === 'window' ||
    positive(part.kind === 'surface' ? part.areaM2 : part.volumeM3)).length;
  const knownRows = budget.materials.filter(row => nonnegative(row.quantity));
  const priced = knownRows.filter(row => nonnegative(row.amount));
  const floorArea = positive(budget.floorArea) ? 'The budget uses ' + amount(budget.floorArea) + ' m² of gross floor area. ' : 'Gross floor area is missing. ';
  const slabArea = floors.reduce((sum, slab) => sum + (slab.areaM2 ?? 0), 0);
  const openingDifferences: string[] = [];
  for (const [kind, modeled] of [['door', doors], ['window', windows]] as const) {
    const count = budget.materials.find(row => row.key === kind)?.quantity;
    if (nonnegative(count) && count !== modeled.length) {
      openingDifferences.push('The BOQ carries ' + amount(count) + ' ' + kind + ' sets against ' + modeled.length + ' modeled components.');
    }
  }
  const footprint = positive(geo.footprint) ? 'The modeled ground footprint is ' + amount(geo.footprint) + ' m².' : 'A modeled ground footprint is missing.';
  const flatRoofArea = roofs.reduce((sum, roof) => sum + (roof.areaM2 ?? 0), 0);
  const membrane = budget.materials.find(row => row.key === 'membrane');
  const populatedLayers = source.layers.filter(layer => layer.profiles.length || layer.lines.length || layer.triangles.length);
  const layersMatching = (pattern: RegExp) => populatedLayers.filter(layer =>
    pattern.test(layer.name.replace(/[^a-z]+/gi, ' '))).map(layer => layer.name);
  const northLayers = layersMatching(/\bnorth\b/i);
  const plumbingLayers = layersMatching(/\b(plumb(?:ing)?|sanitary|drain(?:age)?|water|pipe(?:s|work)?)\b/i);
  const electricalLayers = layersMatching(/\b(electrical|elec|power|lighting|wiring|conduits?)\b/i);
  const findings = [
    finding('scale', 'drawing', 'Drawing units & calibration', sourceScale && source.mmPerUnit === building.model.mmPerUnit ? 'low' : 'high',
      declared + ' and ' + scale, 'Compare a known dimension on the original plan with the model before using lengths and areas.',
      [input('Source unit conversion', sourceScale), input('Active model scale', activeScale), input('Independent scale check against a known dimension')], [], 'model'),
    finding('coverage', 'drawing', 'Plan region & model coverage', parts.length ? 'low' : 'high',
      region + ' contains ' + countOf(parts.length, 'modeled element') + ' from ' + countOf(layers.length, 'contributing layer') + '. The source drawing has ' + countOf(source.layers.length, 'layer') + ' across all views.',
      'Compare the selected view and layer assignments with the flat drawing. Inspect import notices for omitted geometry.',
      [input('Source layer inventory', source.layers.length > 0), input('Elements reconstructed in the selected scope', parts.length > 0)], layers, 'model'),
    finding('frame', 'structural', 'Frame members & load path', 'high',
      'The model contains ' + countOf(columns.length, 'column') + ', ' + countOf(beams.length, 'beam') + ' and ' + countOf(floors.length, 'floor slab component') + '. ' +
      (longestBeam ? 'The longest dimensioned beam is ' + longestBeam.id + ' at ' + amount(longestBeam.lengthM!) + ' m along its modeled length. ' : '') +
      (floors.length ? 'Floor slab outlines total ' + amount(slabArea) + ' m² across the selected levels. ' : '') +
      'Clear support spans and member capacities require structural drawings and calculations.',
      (columns.length && beams.length ? 'Trace the modeled beams to their supports on the framing plan.' :
        'Confirm the structural system and locate its load-bearing members on the framing plan.') +
      ' Review design loads, reinforcement and lateral stability.',
      [input('Column geometry', !!columns.length), input('Beam geometry', !!beams.length), input('Floor slab geometry', !!floors.length),
        input('Verified supports and design load combinations'), input('Member design, materials and reinforcement schedules')], layerNames([...columns, ...beams, ...floors]), 'elements'),
    finding('foundations', 'structural', 'Foundations & ground conditions', 'high', footprint + ' Footprint alone gives no bearing capacity or footing depth.',
      'Reconcile the ground investigation, support reactions and foundation drawings for this site.',
      [input('Modeled ground footprint', positive(geo.footprint)), input('Site ground investigation'), input('Foundation design and reactions')], layerNames([...walls, ...columns, ...floors]), 'model'),
    finding('egress', 'life-safety', 'Fire safety, escape routes & occupancy', 'high',
      'The selected model contains ' + countOf(doors.length, 'door component') + ' and ' + countOf(geo.occupiedStoreys, 'estimated occupied storey') + '. Exit designation, occupant load and travel distances are unverified.',
      'Identify the occupancy and trace each escape route to a designated exit on the fire and life-safety plans.',
      [input('Modeled door components', !!doors.length), input('Modeled occupied levels', geo.occupiedStoreys > 0),
        input('Occupancy and occupant load'), input('Designated exits, travel paths and fire strategy')], layerNames(doors), 'model'),
    finding('access', 'life-safety', 'Accessible route & clearances', 'high',
      (doors.length ? 'Compare ' + countOf(doors.length, 'modeled door') + ' with the clear openings on the access plan.' : 'The selected model has no classified doors. The accessible entrance and its clear opening still need to be identified on the plan.'),
      'Trace a continuous accessible route from the entrance and check door clearances, level changes, circulation and accessible facilities.',
      [input('Door locations in the model', !!doors.length), input('Verified clear openings and circulation dimensions'), input('Continuous accessible route and level changes')], layerNames(doors), 'model'),
    roomVentilation(windows, ventilation),
    finding('envelope', 'energy', 'Envelope, glazing & solar exposure', 'medium',
      'The model has ' + countOf(walls.length, 'wall component') + ' and ' + countOf(windows.length, 'window component') + '. Exterior classification, glazing properties, shading and facade bearings need confirmation.',
      'Identify the exterior walls, glazed areas and facade orientations. Review assembly properties and shading with the energy design.',
      [input('Modeled walls', !!walls.length), input('Modeled windows', !!windows.length), input('Exterior facade orientation and shading'), input('Glazing and opaque assembly properties')],
      layerNames([...walls, ...windows]), 'elements'),
    finding('roof-drainage', 'drainage', 'Roof falls, outlets & waterproofing', 'high',
      sourceRoofs.length + ' source-associated roof slab components and ' + (roofs.length - sourceRoofs.length) + ' generated roof components are modeled. ' +
      (roofs.length ? 'Their total modeled plan area is ' + amount(flatRoofArea) + ' m². ' : '') +
      (membrane && nonnegative(membrane.quantity) ? 'The BOQ carries ' + amount(membrane.quantity) + ' m² of membrane. ' : '') +
      'Drain levels, outlet locations and waterproofing details require roof drawings.',
      'Check roof high points, falls, outlets, overflow paths and membrane junctions against the drainage and waterproofing details.',
      [input('Roof outline associated with source roof geometry', !!sourceRoofs.length), input('Roof levels and falls to located outlets'), input('Drainage capacity and waterproofing details')], layerNames(roofs), 'model'),
    finding('quantities', 'materials', 'Material quantities & allowances', priced.length > 0 && priced.length === budget.materials.length && parts.length && !openingDifferences.length ? 'low' : 'medium',
      identified + ' of ' + parts.length + ' modeled elements have a takeoff quantity. ' + priced.length + ' of ' + budget.materials.length +
      ' material rows have a quantity and amount. ' + [floorArea + budget.areaBasis, ...openingDifferences].join(' '),
      'Open the BOQ and check the basis of each quantity, opening deductions, junction overlaps and material specifications.',
      [input('Measurable model elements', identified > 0), input('Complete material quantities', !!knownRows.length && knownRows.length === budget.materials.length),
        input('All material rows priced', !!priced.length && priced.length === budget.materials.length), input('Specified materials and reconciled deductions')], layers, 'boq'),
    finding('services', 'services', 'Plumbing & electrical coordination', 'medium',
      'Across all views, ' + plumbingLayers.length + ' populated layers have plumbing-related names and ' + electricalLayers.length +
      ' have electrical-related names. Layer names alone do not identify coordinated service routes in this plan region.',
      'Locate wet services, risers, electrical panels and penetrations on the discipline drawings. Check their clearances against the structure.',
      [input('Source geometry on plumbing-labelled layers', !!plumbingLayers.length),
        input('Source geometry on electrical-labelled layers', !!electricalLayers.length),
        input('Coordinated layouts and penetrations for the selected region'), input('Service capacities and schedules')],
      [...new Set([...plumbingLayers, ...electricalLayers])], 'model'),
    finding('orientation', 'vastu', 'North reference & room layout', 'low',
      (northLayers.length ? 'The full drawing contains a north-labelled layer. Its direction and association with this region require confirmation.' : 'The source has no identifiable north-labelled geometry layer.') +
      ' Room uses and entrance direction are unverified.',
      'For a Vastu review, confirm true north for this region and provide a labelled room plan and entrance bearing.',
      [input('Source layer labelled north', !!northLayers.length), input('Verified north and entrance bearing for this region'), input('Room-use layout registered to north')], northLayers, 'model'),
  ];
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const evidenceOrder = { missing: 0, partial: 1, available: 2 };
  findings.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || evidenceOrder[a.status] - evidenceOrder[b.status]);
  const domains = Object.entries(domainLabels).map(([id, label]) => {
    const checks = findings.filter(result => result.domain === id).flatMap(result => result.inputs);
    const available = checks.filter(check => check.available).length;
    return { id, label, available, total: checks.length, score: percentage(available, checks.length), optional: id === 'vastu' };
  });
  const required = domains.filter(domain => !domain.optional);
  const available = required.reduce((sum, domain) => sum + domain.available, 0);
  const total = required.reduce((sum, domain) => sum + domain.total, 0);
  const bases = new Map<string, number>();
  for (const part of parts) if (part.basis) bases.set(part.basis, (bases.get(part.basis) ?? 0) + 1);
  return { score: percentage(available, total), available, total, region, domains, findings,
    methodology: 'Coverage is the percentage of listed review inputs available in the active model, budget or room measurements. Each checklist entry counts once. Vastu is optional and excluded from overall coverage. Engineering approval requires a separate design review.',
    notices: [...new Set([...source.warnings, ...building.warnings])],
    assumptions: [...bases].map(([basis, count]) => basis + ' (' + count + (count === 1 ? ' element)' : ' elements)')) };
}
