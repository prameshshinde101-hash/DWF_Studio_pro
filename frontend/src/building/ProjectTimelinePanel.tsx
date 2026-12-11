import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ConstructionBudget } from './constructionBudget';
import type { ConstructionSchedule, PhaseProductivity, ScheduleMode, SchedulePhase } from './constructionSchedule';
import './projectTimeline.css';

const modes = [
  { id: 'standard', label: 'Standard', icon: '🟢' },
  { id: 'fast', label: 'Fast-Track', icon: '⚡' },
  { id: 'monsoon', label: 'Monsoon Buffer', icon: '🌧️' },
] as const;

const phaseColors = ['#0284c7', '#0369a1', '#2563eb', '#1d4ed8', '#059669', '#b45309', '#c2410c', '#0f766e', '#15803d'];
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const days = (value: number) => `${number.format(value)} ${value === 1 ? 'day' : 'days'}`;
const range = (phase: SchedulePhase) => phase.startDay === phase.endDay
  ? `Day ${phase.startDay}` : `Days ${phase.startDay}–${phase.endDay}`;

interface Props {
  name: string;
  budget: ConstructionBudget;
  schedules: Record<ScheduleMode, ConstructionSchedule>;
  mode: ScheduleMode;
  onModeChange: (mode: ScheduleMode) => void;
  crews: number;
  onCrewsChange: (crews: number) => void;
  outputs: PhaseProductivity;
  onOutputChange: (phase: number, percent: number | undefined) => void;
  onEditQuantities?: () => void;
}

function ScheduleNumber({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="pt-setting"><span>{label}</span>
    <input type="number" min={min} max={max} step={1} value={draft ?? value}
      onChange={event => {
        const input = event.currentTarget;
        setDraft(input.value);
        if (input.value && input.validity.valid) onChange(input.valueAsNumber);
      }} onBlur={() => setDraft(null)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}/>
  </label>;
}

function PhaseRoadmap({ phases, totalDays, onSelect }: {
  phases: SchedulePhase[]; totalDays: number; onSelect: (id: number) => void;
}) {
  // Share a horizontal track where phases are sequential; reserve another for simultaneous work.
  const tracks: SchedulePhase[][] = [];
  for (const phase of [...phases].sort((a, b) => a.startDay - b.startDay || a.id - b.id)) {
    const track = tracks.find(items => items[items.length - 1].endDay < phase.startDay);
    if (track) track.push(phase);
    else tracks.push([phase]);
  }
  return <section className="gantt-container" aria-labelledby="pt-gantt-title">
    <div className="pt-roadmap-heading"><h3 id="pt-gantt-title" className="section-title">Visual Phase Roadmap &amp; Timeline Gantt</h3>
      <p>Select a phase to see its milestones</p></div>
    <div className="pt-roadmap" aria-label="Construction phases by calendar day">
      {tracks.map(track => <div className="pt-track" key={track[0].id}>{track.map(phase => {
        const label = `Phase ${phase.id} · ${phase.title} · ${range(phase)}`;
        return <button key={phase.id} type="button" className="pt-segment" aria-label={label} title={label}
          onClick={() => onSelect(phase.id)}
          style={{ left: (phase.startDay - 1) / totalDays * 100 + '%', width: phase.duration / totalDays * 100 + '%', background: phaseColors[phase.id - 1] }}>
          P{phase.id}</button>;
      })}</div>)}
    </div>
    <div className="gantt-timeline-axis"><span>Day 1 · Site start</span>
      {totalDays > 8 && [1, 2, 3].map(index => <span className="pt-axis-mid" key={index}>Day {Math.round(1 + (totalDays - 1) * index / 4)}</span>)}
      <span>Day {totalDays} · Handover</span></div>
  </section>;
}

function TimelineMetric({ label, icon, value, unit, detail, color }: {
  label: string; icon: string; value: number | null; unit: string; detail: string; color: string;
}) {
  return <div className={'t-metric-card pt-' + color}><div className="t-metric-lbl"><span aria-hidden="true">{icon} </span>{label}</div>
    <div className="t-metric-val">{value === null ? '—' : <>{number.format(value)} <span>{unit}</span></>}</div>
    <div className="t-metric-sub">{detail}</div></div>;
}

export function ProjectTimelinePanel({ name, budget, schedules, mode, onModeChange, crews, onCrewsChange, outputs, onOutputChange, onEditQuantities }: Props) {
  const schedule = schedules[mode];
  const cards = useRef(new Map<number, HTMLElement>());
  const { phases, totalDays } = schedule;
  const selectPhase = (id: number) => {
    const card = cards.current.get(id);
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'center' });
  };
  const standard = schedules.standard.totalDays, fast = schedules.fast.totalDays;
  const saving = standard !== null && fast !== null ? standard - fast : 0;
  const holds = phases.filter(phase => phase.holdDays > 0);
  const installations = phases.find(phase => phase.id === 8);
  const longest = phases.reduce<SchedulePhase | null>((current, phase) =>
    !current || phase.workDays > current.workDays ? phase : current, null);
  const phaseCount = phases.length;

  return <div className="timeline-layout project-timeline">
    <section className="timeline-header-card" aria-labelledby="pt-title">
      <div className="pt-project-info"><h2 id="pt-title" className="section-title">Construction Schedule &amp; Timeline Estimator</h2>
        <p>{name} · {schedule.storeys} {schedule.storeys === 1 ? 'storey' : 'storeys'}{budget.floorArea !== null && ` · ${number.format(budget.floorArea)} m² gross floor area`}</p>
      </div>
      <div className="timeline-mode-bar">
        <div className="timeline-mode-pills" role="group" aria-label="Schedule scenario">{modes.map(option => {
          const duration = schedules[option.id].totalDays;
          return <button key={option.id} type="button" aria-pressed={option.id === mode} onClick={() => onModeChange(option.id)}
            className={'mode-pill' + (option.id === mode ? ' active' : '')}>
            <span aria-hidden="true">{option.icon} </span>{option.label}{duration !== null && ` (${duration}d)`}</button>;
        })}</div>
        <ScheduleNumber label="Crews per package" value={crews} min={1} max={100} onChange={onCrewsChange}/>
      </div>
      {totalDays !== null && <div className="timeline-metrics-grid" aria-live="polite" aria-atomic="true">
        <TimelineMetric label="Total Construction Time" icon="⏱️" value={totalDays} unit="days"
          detail={`≈ ${number.format(totalDays / 30.44)} calendar months`} color="green"/>
        <TimelineMetric label="Critical Path Duration" icon="⚠️" value={schedule.criticalPathDays} unit="days"
          detail="Longest chain of dependent work" color="amber"/>
        <TimelineMetric label="Daily Peak Workforce" icon="👷" value={schedule.peakWorkers} unit="workers"
          detail="Busiest scheduled working day" color="blue"/>
        <TimelineMetric label="Total Labor Effort" icon="📊" value={schedule.personDays} unit="person-days"
          detail="Crew members × productive shifts" color="blue"/>
      </div>}
    </section>
    {totalDays === null || phaseCount === 0 ? <section className="gantt-container pt-empty" role="status">
      <h3 className="section-title">Schedule needs quantities</h3><p>{schedule.reason}</p>
      {onEditQuantities && <button type="button" className="btn-secondary" onClick={onEditQuantities}>Open Cost Takeoff</button>}
    </section> : <>
      <PhaseRoadmap phases={phases} totalDays={totalDays} onSelect={selectPhase}/>
      <section aria-labelledby="pt-stages"><h3 className="section-title" id="pt-stages">Milestone Phases Breakdown ({phaseCount} Stages)</h3>
        <div className="phases-grid">{phases.map(phase => <article key={phase.id} tabIndex={-1} aria-labelledby={'pt-phase-' + phase.id}
          ref={node => { if (node) cards.current.set(phase.id, node); else cards.current.delete(phase.id); }}
          className={'phase-card' + (phase.critical ? ' is-critical' : '')} style={{ '--phase-color': phaseColors[phase.id - 1] } as CSSProperties}>
          <div className="phase-top"><span className="phase-badge">Phase {phase.id}</span>
            <span className="phase-days">{days(phase.duration)} <small>· {range(phase)}</small></span></div>
          <h4 id={'pt-phase-' + phase.id} className="phase-title">{phase.title}</h4>
          <ul className="phase-tasks">{phase.tasks.map(task => <li key={task}>{task}</li>)}</ul>
          <div className="phase-footer"><span className="crew-tag"><span aria-hidden="true">👷 </span>{phase.crew}</span>
            <span className={phase.critical ? 'crit-flag' : 'pt-float'}>{phase.critical ? '⚠ Critical path' : `${days(phase.floatDays)} of float`}</span></div>
          <p className="pt-inspection"><strong>🎯 Inspection gate</strong> · {phase.inspection}</p>
          <details className="pt-basis"><summary>Duration &amp; productivity</summary>
            <p>{phase.basis}</p>
            <p>{days(phase.workDays)} on site · {number.format(phase.workers)} workers{phase.holdDays > 0 && ` · ${days(phase.holdDays)} hold`}{phase.weatherDays > 0 && ` · ${days(phase.weatherDays)} weather allowance`}</p>
            <ScheduleNumber label={`Phase ${phase.id} productivity (%)`} value={phase.productivity} min={25} max={400}
              onChange={value => onOutputChange(phase.id, value === 100 ? undefined : value)}/>
            {outputs[phase.id] !== undefined && <button type="button" className="pt-reset" onClick={() => onOutputChange(phase.id, undefined)}>Restore 100%</button>}
          </details>
        </article>)}</div>
      </section>
      <div className="pt-insights">
        <section className="chart-card"><h3 className="section-title">⚡ Schedule Acceleration Insights</h3><ul>
          <li>{saving > 0 ? `Fast-Track saves ${days(saving)} against Standard with the current quantities and crew settings.` : 'Standard and Fast-Track have the same handover day with these inputs.'}</li>
          {longest && <li>Phase {longest.id} has the most productive shifts ({number.format(longest.workDays)}). Expand its duration details to adjust crew productivity.</li>}
        </ul></section>
        <section className="chart-card"><h3 className="section-title">⚠️ Critical Path &amp; Risk Management</h3><ul>
          {holds.length > 0 && <li>Phases {holds.map(phase => phase.id).join(', ')} include curing or inspection holds. The site team should confirm release criteria before work proceeds.</li>}
          {installations && <li>Plan delivery of the flooring and opening sets in scope by day {installations.startDay}, when phase {installations.id} is scheduled to start.</li>}
          <li>The Monsoon Buffer scenario includes a planning allowance for weather delays on exposed work.</li>
        </ul></section>
      </div>
      <details className="pt-assumptions"><summary>Schedule assumptions &amp; quantity sources</summary>
        <p>The calendar starts on a Monday. Crews work Monday to Saturday. Curing and inspection holds run in elapsed calendar days.</p>
        <p>Durations use the current drawing and takeoff quantities. Each phase shows its assumed output. A productivity setting of 100% uses that reference output.</p>
        <p>{budget.areaBasis}</p>
        {onEditQuantities && <button type="button" onClick={onEditQuantities} className="btn-secondary">Review quantities in Cost Takeoff</button>}
      </details>
    </>}
  </div>;
}
