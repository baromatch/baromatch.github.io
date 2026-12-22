# the finals, one at a time: phone, laptop
cd "$(dirname "$0")"; P=../../venv3d/bin/python; rm -f finales.fini
FILS=8 $P soir.py -- tel bruts/tel-r3.png 780 1690 48 0.35 '{"place": 80, "f": 5.6}' > r3t.log 2>&1; echo "tel $(date -u +%H:%M:%S)" >> finales.fini
FILS=8 $P soir.py -- ordi bruts/ordi-r3.png 1920 1200 48 0.35 '{"place": 80}' > r3o.log 2>&1; echo "ordi $(date -u +%H:%M:%S)" >> finales.fini
