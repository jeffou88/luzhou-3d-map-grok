import sys
t=sys.stdin.buffer.read().decode('utf8').strip();f='BURNOUT.md';s=open(f,encoding='utf8',newline='').read();nl='\r\n' if '\r\n' in s else '\n'
open(f,'w',encoding='utf8',newline='').write(s.rstrip()+nl+nl+t.replace('\r','').replace('\n',nl)+nl)
