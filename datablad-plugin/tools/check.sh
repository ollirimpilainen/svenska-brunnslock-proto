#!/bin/sh
# Measures every sheet in tools/out in headless Chrome: does Teknisk data run into the bottom block?
# Writes tools/out/overflow.txt ("id overlap_px", 0 = fits) and fills the Yli column of index.html.
# Run: sh tools/check.sh   (a few minutes for 553 sheets; images are off, they do not change the layout; 45 s limit per sheet)
cd "$(dirname "$0")/out" || exit 1
ls [0-9]*.html | xargs -P 8 -n 1 sh ../check-one.sh | sort -n > overflow.txt
python3 - <<'PY'
import re
o = dict(l.split() for l in open('overflow.txt') if l.strip())
h = open('index.html', encoding='utf-8').read()
def cell(m):
    v = o.get(m.group(1), '?')
    return m.group(0).replace('<td class="ovf"></td>', '<td class="ovf%s">%s</td>' % (' of' if v not in ('0', '?') else '', 'osuu %s px' % v if v not in ('0', '?') else ('ok' if v == '0' else '?')))
h = re.sub(r'<tr data-id="([^"]+)">.*?</tr>', cell, h, flags=re.S)
open('index.html', 'w', encoding='utf-8').write(h)
bad = {k: v for k, v in o.items() if v != '0'}
print(len(o), 'measured,', len(bad), 'not ok:', bad)
PY
