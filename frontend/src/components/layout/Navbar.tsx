import { Box, FileUp, Moon, Sun } from 'lucide-react';

interface NavbarProps {
  page: string;
  theme: 'light' | 'dark';
  onOpenUpload: () => void;
  onToggleTheme: () => void;
}
export function Navbar({ page, theme, onOpenUpload, onToggleTheme }: NavbarProps) {
  return <header className="studio-header">
    <a className="studio-brand" href="#workspace" aria-label="DWF Studio workspace">
      <span className="studio-mark"><Box size={23} strokeWidth={1.7} /></span>
      <span>DWF <strong>Studio</strong></span>
    </a>
    <nav className="studio-nav" aria-label="Main navigation">
      {([['workspace', 'Modeler'], ['dashboard', 'Projects'], ['landing', 'DWF reader']] as const)
        .map(([id, label]) => <a key={id} href={'#' + id} aria-current={(page === id || (id === 'dashboard' && page === 'project')) ? 'page' : undefined}>{label}</a>)}
    </nav>
    <div className="studio-head-actions">
      <button type="button" className="studio-upload" onClick={onOpenUpload}><FileUp size={16} /> <span>Upload drawing</span></button>
      <button type="button" className="studio-theme" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
    </div>
  </header>;
}
