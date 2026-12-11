// The reference landing page and demo work without mounting the drawing editor.
declare const isWorkspaceRoute: () => boolean;

const openedWorkspace = isWorkspaceRoute();
if (openedWorkspace) void import('./main');
window.addEventListener('hashchange', () => {
  if (isWorkspaceRoute() !== openedWorkspace) window.location.reload();
});
