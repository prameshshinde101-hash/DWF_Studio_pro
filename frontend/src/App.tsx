import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { DrawingProgress } from './building/DrawingProgress';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { apiService } from './services/api';
import { DEMO_OVERVIEW } from './services/demoData';
import type { Project } from './types';

const ModelWorkspace = lazy(() => import('./modeler/ModelWorkspace'));
const ProjectDrawing = lazy(() => import('./modeler/ModelWorkspace').then(m => ({ default: m.ProjectDrawing })));
const LandingPage = lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage').then(m => ({ default: m.ProjectDetailPage })));
const DwfUploader = lazy(() => import('./components/upload/DwfUploader').then(m => ({ default: m.DwfUploader })));

type Tab = 'workspace' | 'landing' | 'dashboard' | 'project';
function readTab(route = location.hash): Tab {
  const hash = route.slice(1);
  if (hash.startsWith('project/')) return 'project';
  return hash === 'landing' || hash === 'dashboard' || hash === 'project' ? hash : 'workspace';
}
function readTheme(): 'light' | 'dark' {
  try {
    const preference = localStorage.getItem('dwf-studio-theme');
    if (preference === 'light' || preference === 'dark') return preference;
  } catch { /* Private browsing may restrict storage. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function App() {
  const [route, setRoute] = useState(location.hash);
  const tab = readTab(route);
  const projectId = /^#project\/([a-zA-Z0-9_-]+)$/.exec(route)?.[1] ?? '';
  const importFailure = route.startsWith('#import-error?') ? new URLSearchParams(route.slice(route.indexOf('?')+1)) : null;
  const [projectError, setProjectError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [theme, setTheme] = useState(readTheme);
  const [project, setProject] = useState<Project | null>(null);
  const [overview, setOverview] = useState(DEMO_OVERVIEW);
  const [uploadOpen, setUploadOpen] = useState(location.hash === '#upload-dwf');
  const [initialFile, setInitialFile] = useState<File | null>(null);
  const [visitedWorkspace, setVisitedWorkspace] = useState(readTab() === 'workspace');
  const consumeFile = useCallback(() => setInitialFile(null), []);

  useEffect(() => {
    const navigate = () => {
      if (location.hash === '#upload-dwf') setUploadOpen(true);
      const next = readTab();
      setRoute(location.hash);
      if (next === 'workspace') setVisitedWorkspace(true);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem('dwf-studio-theme', theme); } catch { /* Session preference still works. */ }
  }, [theme]);
  useEffect(() => {
    if (!projectId || project?.id === projectId) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 30000);
    setProjectError('');
    fetch('/api/v1/projects/' + projectId, {signal: controller.signal}).then(async response => {
      if (!response.ok) throw new Error(response.status === 404 ? 'This saved drawing could not be found.' : 'The drawing service is unavailable.');
      const next: Project = await response.json();
      if (next.id !== projectId) throw new Error('The service returned a different project.');
      if (active) setProject(next);
    }).catch(problem => {
      if (active) setProjectError(controller.signal.aborted ? 'The drawing service took too long to respond.' : problem.message);
    }).finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [projectId, project?.id, attempt]);
  const selected = projectId && project?.id !== projectId ? null : project;
  const page = tab === 'project' && !selected && !projectId ? 'dashboard' : tab;
  useEffect(() => {
    let active = true;
    if (page === 'dashboard') apiService.getDashboardOverview().then(data => { if (active) setOverview(data); });
    return () => { active = false; };
  }, [page]);
  const openDemo = () => { window.location.assign('/studio/#demo'); };
  const openProject = (selected: Project) => {
    if (selected.is_demo) { openDemo(); return; }
    setProject(selected);
    location.hash = 'project/' + encodeURIComponent(selected.id);
  };
  const openUpload = () => setUploadOpen(true);
  const loading = projectId ? <DrawingProgress stage={1} message="Reading drawing geometry…"/> : <div className="studio-loading" role="status">Opening workspace…</div>;
  const drawingRoute = page === 'project' && !!projectId;
  return <div className={'studio-shell' + (drawingRoute ? ' studio-project' : '')} data-theme={drawingRoute ? 'dark' : theme}>
    <a href="#main-area" className="studio-skip" onClick={event => { event.preventDefault(); document.getElementById('main-area')?.focus(); }}>Skip to content</a>
    {!drawingRoute && <Navbar page={page} theme={theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} onOpenUpload={openUpload} />}
    <main id="main-area" tabIndex={-1}>
      {importFailure && <div className="studio-loading" role="alert"><strong>{importFailure.get('name')}</strong> · {importFailure.get('detail')} <a href="#workspace">Choose another drawing</a></div>}
      {page === 'project' && !selected && (projectError ? <div className="studio-loading" role="alert">{projectError}
        <button onClick={() => setAttempt(n => n+1)}>Retry</button> <a href="#dashboard">Projects</a></div> : loading)}
      {page === 'project' && selected && !selected.is_demo && <Suspense fallback={loading}><ProjectDrawing key={selected.id} project={selected} theme="dark"/></Suspense>}
      {visitedWorkspace && <section hidden={page !== 'workspace'} aria-label="Model workspace">
        <Suspense fallback={loading}><ModelWorkspace theme={theme} initialFile={initialFile} onInitialFileConsumed={consumeFile} /></Suspense>
      </section>}
      {page !== 'workspace' && (page !== 'project' || !!selected?.is_demo) && <div className="studio-legacy"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <Suspense fallback={loading}>
          {page === 'landing' && <LandingPage onOpenDemo={openDemo} onOpenUpload={openUpload} onNavigateDashboard={() => { location.hash = 'dashboard'; }} />}
          {page === 'dashboard' && <DashboardPage overviewData={overview} onOpenProject={openProject} onOpenUpload={openUpload} onOpenDemo={openDemo} />}
          {page === 'project' && selected && <ProjectDetailPage key={selected.id} project={selected} theme={theme} onBack={() => { location.hash = 'dashboard'; }} />}
        </Suspense>
      </div><Footer /></div>}
    </main>
    {uploadOpen && <div className="studio-legacy"><Suspense fallback={loading}><DwfUploader isOpen onClose={() => setUploadOpen(false)}
      onSuccess={openProject} onModelFile={file => {
        setInitialFile(file); setUploadOpen(false); setVisitedWorkspace(true); location.hash = 'workspace';
      }} /></Suspense></div>}
  </div>;
}
export default App;
