def sub(f,prs):
  s=open(f,encoding='utf8',newline='').read();nl='\r\n' if '\r\n' in s else '\n'
  for a,b in prs:
    a=a.replace('\n',nl);b=b.replace('\n',nl)
    assert s.count(a)==1,(f,ascii(a),s.count(a));s=s.replace(a,b)
  open(f,'w',encoding='utf8',newline='').write(s)
def script(after,new):
  s=open('index.html',encoding='utf8',newline='').read();nl='\r\n' if '\r\n' in s else '\n'
  a='<script src="js/%s"></script>'%after;assert s.count(a)==1 and new not in s
  open('index.html','w',encoding='utf8',newline='').write(s.replace(a,a+nl+'<script src="js/%s"></script>'%new))
