import type { BuildingResult } from './reconstruct';
import type { ConstructionBudget } from './constructionBudget';
import { buildEngineeringAudit, type EngineeringAudit } from './engineeringAudit';
import { SCHEDULE_MODE_LABELS, type ConstructionSchedule, type SchedulePhase } from './constructionSchedule';
import { num, qtyText, type TakeoffRow } from './takeoff';
import type { CadModel } from '../modeler/model';

const budgetAmount = (value: number | null) => value === null ? 'Unpriced' : 'INR ' + num(value, 0);

function describeBudgetArea(budget: ConstructionBudget) {
  const area = budget.floorArea === null ? 'Unavailable' : num(budget.floorArea) + ' m²';
  return 'Floor area: ' + area + '. ' + budget.areaBasis;
}

function budgetTotals(budget: ConstructionBudget) {
  return [
    ['Construction subtotal', budgetAmount(budget.subtotal)],
    ['Contingencies (5%)', budgetAmount(budget.contingency)],
    ['Total construction budget', budgetAmount(budget.total)]
  ];
}

function scheduleSummary(schedule: ConstructionSchedule) {
  const scope = SCHEDULE_MODE_LABELS[schedule.mode] + ' scenario / ' + schedule.storeys + ' modeled storey(s) / ' + schedule.crews + ' base crew(s) per trade.';
  if (schedule.totalDays === null) return [scope, schedule.reason || 'Insufficient quantity information to estimate the construction period.'];
  return [scope,
    num(schedule.totalDays, 0) + ' calendar days to handover / ' + num(schedule.criticalPathDays!, 0) + ' calendar days on the critical path.',
    'Peak workforce of ' + num(schedule.peakWorkers!, 0) + ' workers / ' + num(schedule.personDays!, 0) + ' person-days of labour.',
    'Day 1 is a Monday. Crews work Monday through Saturday. Holds and weather allowances run in calendar days.'
  ];
}

function phaseTiming(phase: SchedulePhase) {
  const restDays = phase.duration - phase.workDays - phase.holdDays - phase.weatherDays;
  return phase.workDays + ' work + ' + phase.holdDays + ' hold + ' + phase.weatherDays + ' weather + ' + restDays + ' rest';
}

function auditReportContent(audit: EngineeringAudit) {
  const domains = new Map(audit.domains.map(domain => [domain.id, domain.label]));
  return {
    summary: [
      'Plan region · ' + audit.region,
      'Evidence coverage · ' + audit.score + '% (' + audit.available + ' of ' + audit.total + ' inputs available)',
      audit.methodology,
    ],
    domains: audit.domains.map(domain => [
      domain.label + (domain.optional ? ' (optional)' : ''),
      domain.available + ' of ' + domain.total + ' inputs available',
      domain.score + '%',
    ]),
    findings: audit.findings.map(finding => ({
      title: finding.title,
      lines: [
        (domains.get(finding.domain) ?? finding.domain) + ' · ' + finding.priority + ' review priority · ' + finding.status + ' evidence',
        finding.observation,
        'Recommended action · ' + finding.action,
        ...finding.inputs.map(input => (input.available ? 'Available' : 'Needed') + ' · ' + input.label),
        ...(finding.layers.length ? ['Source layers · ' + finding.layers.join(', ')] : []),
      ],
    })),
  };
}

export async function downloadProjectReport(name: string, source: CadModel, building: BuildingResult, rows: TakeoffRow[], schedule: ConstructionSchedule, budget: ConstructionBudget,
  audit: EngineeringAudit = buildEngineeringAudit(source, building, budget)) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  let y = 25;
  let page = 1;
  const asciiUnits = (s: string) => s.replace(/³/g, '3').replace(/²/g, '2').replace(/₹/g, 'INR ').replace(/·/g, '/');
  const line = (s: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 12 : 10);
    const text: string[] = doc.splitTextToSize(asciiUnits(s), 172);
    for (const piece of text) {
      if (y > 272) { doc.addPage(); page++; y = 22; }
      doc.text(piece, 18, y);
      y += bold ? 6.5 : 5;
    }
    y += 2;
  };
  doc.setProperties({title: name + ' | Drawing report'});
  line('DWF STUDIO   /   DRAWING REPORT', true);
  line(name, true);
  line(new Date().toLocaleDateString('en-GB') + '   /   ' + source.layers.length + ' source layers   /   ' + building.elements.length + ' modeled elements');
  const region = building.regions.find(r => r.id === building.activeRegion)?.label;
  line('Plan region: ' + (region || building.activeRegion || 'Entire drawing'));
  line('Source unit: ' + (source.detectedUnit || 'unspecified') + '. Model scale: ' + (building.model.mmPerUnit ?? 1) + ' mm per drawing unit.');
  line('Model scope', true);
  line('Contours, centerlines and existing faces are interpreted using the selected layer roles and model dimensions. Confirm the selected plan, scale and dimensions before procurement or site work.');
  line('Measured CAD elements and source layers', true);
  for (const row of rows) {
    line(row.label + ' / ' + qtyText(row) + ' / ' + row.measured + ' of ' + row.count + ' elements measured', true);
    line('Layers: ' + row.layers.join(', '));
    line(row.cost === null ? 'Subtotal unpriced.' : 'INR ' + num(row.rate) + ' per ' + row.unit + ' / INR ' + num(row.cost, 0) + ' subtotal.');
  }
  if (!rows.length) line('Assign architectural layer roles to calculate quantities.');
  const priced = rows.filter(r => r.cost !== null);
  if (priced.length) line('Measured work subtotal: INR ' + num(priced.reduce((s, r) => s + r.cost!, 0), 0), true);
  line('These quantities cover modeled elements. Connected element volumes may overlap.');
  line('Construction budget', true);
  line(describeBudgetArea(budget));
  line('Residential RCC planning allowances include supply and installation. Rates exclude GST.');
  for (const category of budget.categories.filter(category => category.items.length)) {
    line(category.label + ' / ' + budgetAmount(category.amount), true);
    for (const item of category.items) {
      const quantity = item.quantity === null ? 'Unmeasured' : num(item.quantity);
      line(item.label + ' / ' + quantity + ' ' + item.unit + ' / INR ' + num(item.rate) + ' per ' + item.unit + ' / ' + budgetAmount(item.amount));
      line('Quantity source: ' + item.basis);
    }
  }
  line('Material bill of quantities (BOQ)', true);
  line('These materials make up the construction budget above. Line amounts use full-precision quantities and rates and are rounded to whole INR.');
  for (const material of budget.materials) {
    line(material.label + ' / ' + material.category, true);
    const quantity = material.quantity === null ? 'Needs quantity' : num(material.quantity, 4);
    line(quantity + ' ' + material.unit + ' / INR ' + num(material.rate, 4) + ' per ' + material.unit + ' / ' + budgetAmount(material.amount));
    line(material.basis);
  }
  for (const [label, value] of budgetTotals(budget)) line(label + ': ' + value, true);
  line('Construction schedule', true);
  for (const summary of scheduleSummary(schedule)) line(summary);
  for (const phase of schedule.phases) {
    line('Phase ' + phase.id + '. ' + phase.title, true);
    line('Days ' + phase.startDay + ' to ' + phase.endDay + ' / ' + phase.duration + ' calendar days' + (phase.critical ? ' / Critical path' : ''));
    line('Days: ' + phaseTiming(phase) + '. ' + phase.basis + ' Crew productivity: ' + phase.productivity + '% of reference output.');
    line('Crew: ' + phase.crew + '. Inspection: ' + phase.inspection);
  }
  const auditSection = auditReportContent(audit);
  line('Engineering audit', true);
  for (const summary of auditSection.summary) line(summary);
  for (const domain of auditSection.domains) line(domain.join(' / '));
  for (const finding of auditSection.findings) {
    // Keep the heading and its evidence status together.
    if (y > 249) { doc.addPage(); page++; y = 22; }
    line(finding.title, true);
    for (const detail of finding.lines) line(detail);
  }
  if (audit.notices.length) line('Drawing notices', true);
  for (const note of audit.notices) line(note);
  if (audit.assumptions.length) line('Geometry assumptions', true);
  for (const assumption of audit.assumptions) line(assumption);
  for (let i = 1; i <= page; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text('DWF Studio   /   ' + i + ' of ' + page, 18, 289);
  }
  doc.save(name.replace(/[/\\:*?"<>|]/g, '_') + '-drawing-report.pdf');
}

// Both the sample and an imported drawing use the same printable document shell.
declare function showEngineeringDossier(title: string, content: string): void;

export function previewProjectDossier(name: string, source: CadModel, building: BuildingResult, rows: TakeoffRow[], schedule: ConstructionSchedule, budget: ConstructionBudget,
  audit: EngineeringAudit = buildEngineeringAudit(source, building, budget)) {
  const content = document.createElement('section');
  function textBlock(tag: string, text: string, className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }
  function table(title: string, headings: string[], data: (string | number)[][]) {
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    headings.forEach(label => header.append(textBlock('th', label)));
    const body = table.createTBody();
    data.forEach(values => {
      const row = body.insertRow();
      values.forEach(value => { row.insertCell().textContent = String(value); });
    });
    content.append(textBlock('h2', title), table);
  }

  const header = textBlock('div', '', 'header-row');
  const heading = document.createElement('div');
  heading.append(textBlock('h1', '🏗️ Executive Engineering & BOQ Dossier'), textBlock('p', name, 'header-sub'));
  const count = textBlock('div', '', 'score-badge-card');
  count.append(textBlock('div', num(building.elements.length, 0), 'score-badge-num'), textBlock('div', 'Modeled elements', 'score-badge-label'));
  header.append(heading, count);
  content.append(header);

  const region = building.regions.find(region => region.id === building.activeRegion)?.label || 'Full drawing';
  table('1. Project Scope & Structural Parameters', ['Parameter', 'Drawing value'], [
    ['Plan region', region], ['Source layers', source.layers.length], ['Model scale', num(building.model.mmPerUnit ?? 1,5) + ' mm per drawing unit']
  ]);
  const auditSection = auditReportContent(audit);
  content.append(textBlock('h2', '2. Engineering Audit'), ...auditSection.summary.map(detail => textBlock('p', detail)));
  table('Coverage by review area', ['Review area', 'Drawing evidence', 'Coverage'], auditSection.domains);
  for (const finding of auditSection.findings) {
    const entry = document.createElement('article');
    entry.style.breakInside = 'avoid';
    entry.style.marginBottom = '1em';
    entry.append(textBlock('h3', finding.title), ...finding.lines.map(detail => textBlock('p', detail)));
    content.append(entry);
  }
  if (audit.notices.length) table('Drawing notices', ['Source and model notices'], audit.notices.map(note => [note]));
  if (audit.assumptions.length) table('Geometry assumptions', ['Basis of reconstruction'], audit.assumptions.map(note => [note]));
  const priced = rows.filter(row => row.cost !== null);
  table('3. Measured CAD Elements and Source Layers', ['Work item', 'Elements measured', 'Source layers', 'Quantity', 'Unit rate (INR)', 'Amount'], [
    ...rows.map(row => [row.label, row.measured + ' / ' + row.count, row.layers.join(', '), qtyText(row), num(row.rate), budgetAmount(row.cost)]),
    ['Measured work subtotal', '', '', '', '', budgetAmount(priced.length ? priced.reduce((sum, row) => sum + row.cost!, 0) : null)]
  ]);
  table('4. Construction Budget', ['Cost category', 'Amount'], [
    ...budget.categories.filter(category => category.items.length).map(category => [category.label, budgetAmount(category.amount)]),
    ...budgetTotals(budget)
  ]);
  content.append(textBlock('p', describeBudgetArea(budget) + ' Residential RCC planning allowances include supply and installation. Rates exclude GST.'));
  for (const category of budget.categories.filter(category => category.items.length)) {
    table(category.label, ['Item', 'Quantity', 'Unit', 'Rate (INR)', 'Amount', 'Quantity source'],
      category.items.map(item => [item.label, item.quantity === null ? 'Unmeasured' : num(item.quantity), item.unit, num(item.rate), budgetAmount(item.amount), item.basis]));
  }
  table('5. Material Bill of Quantities (BOQ)', ['Material / item', 'Category', 'Quantity', 'Unit', 'Rate (INR)', 'Amount'],
    [...budget.materials.map(material => [material.label, material.category, material.quantity === null ? 'Needs quantity' : num(material.quantity, 4),
      material.unit, num(material.rate, 4), budgetAmount(material.amount)]),
      ...budgetTotals(budget).map(([label, value]) => [label, '', '', '', '', value])]);
  content.append(textBlock('p', 'These materials make up the construction budget above. Line amounts use full-precision quantities and rates and are rounded to whole INR.'));
  table('Material quantity sources', ['Material / item', 'Measurement or allowance'],
    budget.materials.map(material => [material.label, material.basis]));
  content.append(textBlock('h2', '6. Construction Schedule'), ...scheduleSummary(schedule).map(summary => textBlock('p', summary)));
  if (schedule.phases.length) {
    table('Phase dates', ['Phase', 'Day range (inclusive)', 'Calendar days', 'Duration breakdown', 'Critical path'],
      schedule.phases.map(phase => [phase.id + '. ' + phase.title, phase.startDay + ' – ' + phase.endDay, phase.duration, phaseTiming(phase), phase.critical ? 'Yes' : 'No']));
    table('Phase quantities and inspections', ['Phase', 'Planning basis', 'Crew', 'Inspection gate'],
      schedule.phases.map(phase => [phase.id, phase.basis + ' Crew productivity: ' + phase.productivity + '% of reference output.', phase.crew, phase.inspection]));
  }
  content.append(textBlock('p', 'Preliminary planning estimate. Check source dimensions, quantities, rate allowances, overlaps and schedule assumptions before construction.'));
  showEngineeringDossier(name, content.innerHTML);
}
