#!/bin/bash
cd travail/3d
P=../venv3d/bin/python
$P assets.py -- carton 900 900 96 0.45 2>&1 | grep -i "still\|Trace\|Error:"
$P assets.py -- table 1600 1000 64 0.35 8.6 2>&1 | grep -i "still\|Trace\|Error:"
$P assets.py -- paris 1500 1240 96 0.35 2>&1 | grep -i "still\|Trace\|Error:"
echo FINI
