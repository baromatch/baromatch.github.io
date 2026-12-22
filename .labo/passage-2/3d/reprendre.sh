#!/bin/bash
# Resume one of the three pictures left: reprendre.sh <enseigne|calendrier|porte>. Takes the shared lock, two threads, then writes rendus/ and web/.
cd travail/3d; P=../venv3d/bin/python
case $1 in
enseigne)   flock verrou $P enseigne.py -- vide bruts/enseigne-vide.png 1440 756 24 .45 ;;
calendrier) flock verrou $P calendrier.py -- rendus/calendrier.png 900 900 24 .42 ;;
porte)      flock verrou $P porte.py -- bruts/porte-ouverte.png 1170 1500 24 .45 ;;
*) echo "reprendre.sh <enseigne|calendrier|porte>"; exit 2 ;;
esac && ./finir.sh $1
