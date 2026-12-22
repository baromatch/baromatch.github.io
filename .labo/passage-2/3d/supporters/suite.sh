# once the phone is done, the laptop
cd "$(dirname "$0")"; P=../../venv3d/bin/python
while pgrep -f "soir.py -- tel bruts/tel-r3" > /dev/null; do sleep 2; done; echo "tel $(date -u +%H:%M:%S)" >> finales.fini
FILS=16 $P soir.py -- ordi bruts/ordi-r3.png 1920 1200 40 0.35 '{"place": 80}' > r3o.log 2>&1; echo "ordi $(date -u +%H:%M:%S)" >> finales.fini
