#!/bin/bash
cd travail/3d
../venv3d/bin/python assets.py -- paris 1500 1240 80 0.35 2>&1 | grep -i "still\|Trace\|Error:"
D=
../venv/bin/python encoder.py rendus/paris.png t-paris 1100 48 65 && cp t-paris.avif $D/paris.avif && cp t-paris.webp $D/paris.webp
echo FINI
