#!/bin/bash
cd travail/3d
while ! grep -q FINI file3.log; do sleep 2; done
for a in 62 0 34 10 48 22 74; do ../venv3d/bin/python ouverture.py -- rendus/porte 1400 1120 44 $a 2>&1 | grep -i "still\|Trace\|Error:"; done
echo FINI
sed -i "s/lampe_sur(1.55, .0, 1.7)/lampe_sur(1.55, .0, 1.25)/; s/lampe_sur(1.95, .05, 2.4)/lampe_sur(1.95, .05, 1.6)/" plaques.py
for q in deux trois; do ../venv3d/bin/python plaques.py -- $q 1 64 2>&1 | grep -i "still\|Trace\|Error:"; ../venv/bin/python -c "
from PIL import Image
Image.open('rendus/plaque-$q.png').convert('RGB').save('rendus/plaque-$q.jpg',quality=84,subsampling=2,optimize=True)"; cp rendus/plaque-$q.jpg ; done
echo FINI2
