#!/bin/bash
# After the renders: fades, the printed name, the web files. finir.sh <enseigne|calendrier|porte>
cd travail/3d; V=../venv/bin/python
case $1 in
enseigne) $V fin.py bruts/enseigne-vide.png rendus/enseigne-vide.png 0 3 3.5 9 1 .10 && $V imprimer.py rendus/enseigne-vide.png rendus/enseigne.json art/enseigne-ton-bar.png rendus/enseigne.png && for n in enseigne enseigne-vide; do $V encoder.py rendus/$n.png web/$n 1440 50 68; done;;
calendrier) $V encoder.py rendus/calendrier.png web/calendrier 900 50 70;;
porte) $V fin.py bruts/porte-ouverte.png rendus/porte-ouverte-vide.png 2 3 2 33 1 .10 && $V imprimer.py rendus/porte-ouverte-vide.png rendus/porte-ouverte.json art/enseigne-ton-bar.png rendus/porte-ouverte.png && $V encoder.py rendus/porte-ouverte.png web/porte-ouverte 1170 46 62;;
esac
