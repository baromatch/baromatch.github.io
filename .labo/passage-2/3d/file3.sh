#!/bin/bash
cd travail/3d
for q in un deux trois paris; do ../venv3d/bin/python plaques.py -- $q 1 64 2>&1 | grep -i "still\|Trace\|Error:\|CERCLES"; done
echo FINI
