#!/bin/sh
# Tuo canvaksen ruotsinkieliset artboardit (Sv*) protoon kolmisuuntaisella yhdistämisellä; Fi-sivut jäävät canvakselle.
# Käyttö: tools/sync-from-canvas.sh <canvaksen project-kansio> [--dry]
exec python3 "$(dirname "$0")/sync_from_canvas.py" "$@"
