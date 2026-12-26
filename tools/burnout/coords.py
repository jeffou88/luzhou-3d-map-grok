import re,glob,sys
sys.stdout.reconfigure(encoding='utf8')
n=r'-?\d+(?:\.\d+)?'
for f in sorted(glob.glob('js/*.js')):
  if f.endswith('ginzan.js') or f.endswith('ginzan3d.js'): continue
  for i,l in enumerate(open(f,encoding='utf8'),1):
    for m in re.finditer(r'(?<![\d.])-(1[89]|[234]\d)(\.\d+)?,\s*(?:(?:z:|y:)?\s*'+n+r',\s*)?(?:y:|z:)?\s*-(7[89]|8\d|9\d|1[0-3]\d)(\.\d+)?(?!\d)',l):
      print(f"{f}:{i}: ...{l[max(0,m.start()-50):m.end()+70].strip()}")
print('=== 3d outside hall')
for i,l in enumerate(open('js/ginzan3d.js',encoding='utf8'),1):
  if 244<=i<=274: continue
  for m in re.finditer(r'(?<![\d.\w])-(1[89]|[234]\d)(\.\d+)?(?![\d.])',l): print(i,l[max(0,m.start()-35):m.end()+35].strip())
