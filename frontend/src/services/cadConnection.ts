export function cadConnectionMessage(retryButton: 'Retry import' | 'Retry this drawing') {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  let recovery = 'Check your connection to the studio server.';
  if (local) {
    recovery = navigator.userAgent.includes('Macintosh')
      ? 'Double-click “Start DWF Studio.command” in the project folder.'
      : 'Start the CAD service on this computer.';
  }
  return `The CAD service is unavailable. ${recovery} Return to this tab and click “${retryButton}” to reopen the same drawing.`;
}
