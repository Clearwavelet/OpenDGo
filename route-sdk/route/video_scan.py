"""Resumable inbound POV survey. Pixel boxes are observations, not world coordinates."""
import os, sys, json, base64, hashlib, time, fcntl, urllib.request
from pathlib import Path
import cv2, numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project

cfg=project['collection']
out=root/'output/route'/cfg['id']
out.mkdir(parents=True,exist_ok=True)
lock=(out/'video.lock').open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
lock.seek(0);lock.truncate();lock.write(str(os.getpid()));lock.flush()
src=root/project['video']
cap=cv2.VideoCapture(str(src))
fps=cap.get(cv2.CAP_PROP_FPS)
lo,hi,step=cfg['start'],cfg['end'],cfg['interval']
assert cap.isOpened() and 0<=lo<hi<cap.get(cv2.CAP_PROP_FRAME_COUNT)/fps and step>=2
prompt="""Railway forward video contact sheet. Read each numbered panel separately in row order. Return ONLY a JSON array, one object per panel. Schema: {"id":1,"scene":"station|turnout|crossing|bridge|portal|tunnel|urban|rural|other","tracks":2,"buildings":[{"side":"left|right","box":[x1,y1,x2,y2],"look":"short Chinese facade description"}]}. Box coordinates 0..1000 relative to THAT panel alone, origin top left. At most one nearest clearly visible distinct building per side. Empty list if uncertain. Ignore all overlay graphics, trains, fences and platform roofs. Never infer hidden buildings. Prioritize junction, crossing, portal and station over urban. Use integer tracks, 0 if unclear."""
key=hashlib.sha256(str((src.stat().st_size,src.stat().st_mtime_ns,cfg,prompt)).encode()).hexdigest()[:12]
base=out/'video'/key
frames=base/'frames';sheets=base/'sheets';results=base/'results'
for d in (frames,sheets,results):d.mkdir(parents=True,exist_ok=True)
def save(p,obj):
 tmp=p.with_suffix('.tmp')
 tmp.write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False))
 tmp.replace(p)
def jpeg(p,img):
 buf=cv2.imencode('.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,92])[1]
 tmp=p.with_suffix('.tmp');tmp.write_bytes(buf.tobytes());tmp.replace(p)
def frame(t):
 p=frames/f'{t}.jpg'
 if not p.exists():
  n=round(fps*t)
  cap.set(cv2.CAP_PROP_POS_FRAMES,n)
  ok,img=cap.read()
  if not ok or abs(cap.get(1)-n-1)>1:raise RuntimeError(f'cannot decode {t}')
  jpeg(p,cv2.resize(img,(1280,720),interpolation=cv2.INTER_AREA))
 return cv2.imread(str(p))
def board(times):
 p=sheets/('-'.join(map(str,times))+'.jpg')
 if not p.exists():
  grid=np.zeros((720,1280,3),np.uint8)
  for i,t in enumerate(times):
   x=i%2*640;y=i//2*360
   im=cv2.resize(frame(t),(640,360),interpolation=cv2.INTER_AREA)
   im[:24,:102]=0
   cv2.putText(im,f'{i+1}  {t}s',(3,18),0,.54,(0,255,255),1,cv2.LINE_AA)
   grid[y:y+360,x:x+640]=im
  jpeg(p,grid)
 return p
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args):return None
client=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
def analyze(p,times):
 content=[dict(type='image_url',image_url={'url':'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode()}),dict(type='text',text=prompt+f' Exactly {len(times)} panels.')]
 payload=dict(model=cfg['model'],messages=[dict(role='user',content=content)],temperature=0,max_tokens=1400,chat_template_kwargs={'enable_thinking':False})
 req=urllib.request.Request('http://127.0.0.1:11434/v1/chat/completions',json.dumps(payload).encode(),{'Content-Type':'application/json'})
 with client.open(req,timeout=220) as res:
  text=json.load(res)['choices'][0]['message']['content'].split('</think>')[-1]
 rows=json.JSONDecoder().raw_decode(text[text.index('['):])[0]
 if not isinstance(rows,list) or len(rows)!=len(times):raise ValueError('panel count')
 for i,(r,t) in enumerate(zip(rows,times)):
  if int(r['id'])!=i+1 or r['scene'] not in 'station turnout crossing bridge portal tunnel urban rural other'.split():raise ValueError('panel schema')
  r.update(t=t,frame=round(fps*t),sheet=p.name)
  for obj in r['buildings']:
   a,b,c,d=obj['box']
   if not (0<=a<c<=1000 and 0<=b<d<=1000 and obj['side'] in ('left','right')):raise ValueError('box')
   obj['xywh']=[a/1000,b/1000,(c-a)/1000,(d-b)/1000]
 return rows
coarse=sorted(set(range(lo,hi,step))|{hi})
data={}
def status(stage,times,**extra):
 s=dict(stage=stage,done=sum(t in data for t in times),total=len(times),base_frames=len(coarse),analyzed=len(data),directory=str(base.relative_to(out)),model=cfg['model'],updated=time.strftime('%F %T'),**extra)
 save(out/'video.json',s);print(s,flush=True)
def run(stage,times):
 missing=[]
 for t in times:
  p=results/f'{t}.json'
  if p.exists():data[t]=json.loads(p.read_text())
  else:missing.append(t)
 for i in range(0,len(missing),4):
  group=missing[i:i+4]
  p=board(group)
  status(stage,times,processing=group)
  for retry in range(3):
   try:
    rows=analyze(p,group)
    break
   except Exception as e:
    status(stage,times,error=str(e),processing=group)
    if retry==2:raise
    time.sleep(5*(retry+1))
  for row in rows:
   save(results/f"{row['t']}.json",row)
   data[row['t']]=row
  status(stage,times)
run('base',coarse)
dense=set(coarse)
for t in coarse:
 scene=data[t]['scene']
 gap={'station':2,'turnout':1,'crossing':1,'bridge':2,'portal':1,'urban':5}.get(scene)
 if gap:dense.update(range(max(lo,t-step//2),min(hi,t+step//2)+1,gap))
for a,b in zip(coarse,coarse[1:]):
 if (data[a]['scene']=='tunnel')!=(data[b]['scene']=='tunnel'):dense.update(range(a,b))
dense=sorted(dense)
save(base/'schedule.json',dense)
run('dense',dense)
save(base/'observations.json',[data[t] for t in dense])
status('complete',dense)
