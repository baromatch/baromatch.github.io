#!/bin/bash
# one lock for a batch of small tests: essais.sh "script args" "script args" ...
cd travail/3d
exec 9>verrou; flock 9
for t in "$@"; do ../venv3d/bin/python $t 2>&1 | grep "still\|rror\|Trace\|line \|COINS\|taille\|BOITE" | grep -v WARN; done; echo FINI
