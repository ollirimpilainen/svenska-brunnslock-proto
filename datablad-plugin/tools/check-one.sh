#!/bin/sh
# One sheet: prints "id overlap_px" (0 = fits, ? = no answer within 45 s). Used by check.sh.
# Chrome writes to a file, not a pipe: a helper process that stays alive cannot make this script wait.
CH="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp)
perl -e 'alarm 45; exec @ARGV' "$CH" --headless=new --disable-gpu --blink-settings=imagesEnabled=false \
  --virtual-time-budget=4000 --window-size=900,1200 --dump-dom "file://$PWD/$1" > "$T" 2>/dev/null
o=$(grep -o 'data-overflow="[0-9-]*"' "$T" | head -1 | cut -d'"' -f2)
rm -f "$T"
echo "$(basename "$1" .html) ${o:-?}"
