# essai2.sh name samples exposure [json] : the phone and the laptop, small, one after the other
cd "$(dirname "$0")"; P=../../venv3d/bin/python
FILS=4 timeout 300 $P soir.py -- tel $1-tel.png 390 845 $2 $3 "${4:-{\}}" > $1t.log 2>&1; FILS=4 timeout 300 $P soir.py -- ordi $1-ordi.png 960 600 $2 $3 "${4:-{\}}" > $1o.log 2>&1
../../venv/bin/python -c "
from PIL import Image
a=Image.open('$1-tel.png').convert('RGB'); b=Image.open('$1-ordi.png').convert('RGB'); s=Image.new('RGB',(1360,845),'#222'); s.paste(a,(0,0)); s.paste(b,(400,0)); s.save('$1-vue.png')"
