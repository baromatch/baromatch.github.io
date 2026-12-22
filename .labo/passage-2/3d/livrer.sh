#!/bin/bash
# livrer.sh source nom largeur qualite_avif qualite_webp : encodes one final picture into web/
cd travail/3d && ../venv/bin/python encoder.py rendus/$1.png web/$2 $3 $4 $5
