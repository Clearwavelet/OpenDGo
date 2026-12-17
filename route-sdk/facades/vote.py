from segment import *
from infer import query
prompt="""Inspect the orange box in a railway photograph. Right panel is a zoom. Name the object INSIDE the orange box, not its surroundings. Only use glazed_window when there is a clear glass pane and window frame. A pole, structural post, vertical pipe, shadow on a wall, sign character, cabinet door, fence or small wall light is NOT a window. If unclear choose unknown. Return exactly {"object":"glazed_window|post|wall|fence|equipment|sign|vegetation|unknown","detail":"brief visual evidence in Chinese"}."""
def patch(o):
 im,_=load(o['frame']);x,y,u,v=o['box']
 w,h=u-x,v-y
 a,b=max(0,x-max(55,w)),max(0,y-max(40,h))
 ctx=im[b:v+max(40,h),a:u+max(55,w)].copy()
 cv2.rectangle(ctx,(x-a,y-b),(u-a,v-b),(0,154,255),2)
 def panel(img,W):
  H=184;out=np.full((H,W,3),25,'uint8')
  scale=min((H-6)/img.shape[0],(W-6)/img.shape[1])
  im=cv2.resize(img,None,fx=scale,fy=scale)
  yy,xx=(H-im.shape[0])//2,(W-im.shape[1])//2
  out[yy:yy+im.shape[0],xx:xx+im.shape[1]]=im
  return out
 return np.hstack([panel(ctx,330),panel(im[y:v,x:u],196)])
if __name__=='__main__':
 groups=defaultdict(list)
 for o in read(site/'instances.json'):
  if o['instance']>=0:groups[(o['key'],o['instance'])].append(o)
 rows={r['key']:r for r in read(site/'predictions.json')}
 out=[]
 for (key,idx),g in groups.items():
  if len(g)<2:continue
  r=rows[key]['result']
  if not (r.get('openings',0) or r.get('feature') in ('ribbon','arched','small')):continue
  a,b=[np.load(cache/(o['name']+'.npz'))['obj'] for o in g]
  overlap=iou(a,b)
  if overlap<cfg.get('minMaskIoU',.5):continue
  o=max(g,key=lambda q:q['score'])
  im=patch(o)
  cv2.imwrite(str(ev/f"crop-{key}-{idx}.jpg"),im)
  res=query(o['name'],cv2.imencode('.jpg',im)[1].tobytes(),prompt)
  print(key,idx,res['result'],flush=True)
  out.append(dict(key=key,idx=idx,pairIoU=overlap,frame=o['frame'],**res))
 save(site/'votes.json',out)
