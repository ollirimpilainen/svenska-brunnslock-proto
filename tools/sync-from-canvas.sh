#!/bin/sh
# Tuo canvaksen artboardit protoon kolmisuuntaisella yhdistämisellä (proton omat muutokset säilyvät).
# Käyttö: tools/sync-from-canvas.sh <canvaksen project-kansio> [--dry]
exec python3 "$(dirname "$0")/sync_from_canvas.py" "$@"
