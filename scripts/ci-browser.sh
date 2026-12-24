#!/usr/bin/env bash
# CI: installs a browser for the journeys, with what it needs from the system. `ci-browser.sh webkit`
# The system packages come from a mirror that sometimes stops answering. On 2026-12-24 that held a job until its
# 12 minutes were over, and a job that does not finish stops a publish. So: a limit, and a second try.
set -euo pipefail
for attempt in 1 2; do
  if timeout --kill-after=10 "${LIMIT:-200}" npx playwright install --with-deps "$1"; then exit 0; fi
  echo "attempt $attempt to install $1 did not finish" >&2
  sudo -n pkill -x apt-get || true # it runs as root, so `timeout` cannot stop it, and it holds the lock
done
exit 1
