#!/bin/zsh
# Double-click this launcher on macOS after the one-time Python setup.
set -eu
studio_backend="${0:A:h}/backend"
studio_python="$HOME/.venvs/dwf-studio/bin/python"
studio_url='http://127.0.0.1:8000/studio/'
studio_job='local.dwf-studio.cad'
studio_log="${TMPDIR:-/tmp}/dwf-studio-$UID/service.log"

studio_ready() {
  /usr/bin/curl --noproxy '*' -fsS --max-time 6 "$studio_url" 2>/dev/null | /usr/bin/grep -iq '<title>DWF Studio'
}
if ! studio_ready; then
  if [[ ! -x "$studio_python" ]]; then
    echo 'Complete the one-time Python setup in README.md, then open this launcher again.'
    exit 1
  fi
  umask 077
  /bin/mkdir -p "${studio_log:h}"
  echo 'Starting the local CAD service…'
  if /bin/launchctl list "$studio_job" >/dev/null 2>&1; then
    /bin/launchctl start "$studio_job"
  else
    # launchd owns the server for this login session after the launcher exits.
    /bin/launchctl submit -l "$studio_job" -o "$studio_log" -e "$studio_log" -- \
      /bin/zsh -c 'cd -- "$1" && exec "$2" -m uvicorn app.main:app --host 127.0.0.1 --port 8000' \
      dwf-studio "$studio_backend" "$studio_python" || /bin/launchctl list "$studio_job" >/dev/null
  fi
  for attempt in {1..90}; do
    studio_ready && break
    /bin/sleep 1
  done
  if ! studio_ready; then
    echo "DWF Studio could not start at $studio_url. See $studio_log for the service output."
    [[ ! -f "$studio_log" ]] || /usr/bin/tail -n 12 "$studio_log"
    exit 1
  fi
fi
echo "DWF Studio is ready at $studio_url. If a drawing is waiting, click Retry import in its tab."
if [[ "${1:-}" != --no-open ]]; then
  /usr/bin/open "$studio_url"
fi
