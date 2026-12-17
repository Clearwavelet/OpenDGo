"""Geometry-prompted SAM2. Project masks back to the registered plane for consensus."""
from register import *
from vision import detect
from sam_model import Segmenter
from collections import defaultdict
def warp(a,M,size):
 return cv2.warpPerspective(a,M,size,flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
def rectmask(shape,box):
 m=np.zeros(shape,bool);x,y,w,h=box;m[y:y+h,x:x+w]=1;return m
def iou(a,b):
 return float((a&b).sum()/max(1,(a|b).sum()))
def merge(pool,b,level=.35):
 for a in pool:
  x,y,w,h=b;u,v,j,k=a
  ov=max(0,min(x+w,u+j)-max(x,u))*max(0,min(y+h,v+k)-max(y,v))
  if ov>level*min(w*h,j*k):return False
 pool.append(b);return True
def components(im,valid):
 gray=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
 out=[]
 # MSER proposals, including openings missed by global contrast cutoffs.
 ms=cv2.MSER_create(6,int(.18*ppm**2),int(5*ppm**2),.32,.25)
 for pts,(x,y,w,h) in zip(*ms.detectRegions(gray)):
  if not (.4*ppm<w<3.4*ppm and .52*ppm<h<2.3*ppm and .39<w/h<3.8 and len(pts)>.52*w*h and x>2 and y>2):continue
  if valid[y:y+h,x:x+w].mean()<.78 or y+h*.5>len(gray)-1.45*ppm:continue
  pad=gray[y-2:y+h+2,x-2:x+w+2]
  if abs(float(np.mean(pad[2:-2,2:-2]))-float(np.mean(np.r_[pad[0],pad[-1],pad[:,0],pad[:,-1]])))<10:continue
  out.append(list(map(int,[x,y,w,h])))
 return sorted(out,key=lambda b:-b[2]*b[3])
def prepare(r):
 k=r['key']
 with np.load(cache/f'{k}.npz') as z:
  imgs=z['ims'];weights=z['weights'];frames=z['frames'];mats=z['mats']
 valid=(weights>0).sum(0)>=2
 # Keep a sharp anchor, suppress inconsistent colors with a robust per-pixel reweight.
 w=weights[...,None]
 avg=(imgs*w).sum(0)/np.maximum(1e-8,w.sum(0))
 w=w**1.65/(1+(np.abs(imgs-avg).mean(3,keepdims=True)/24)**2)
 im=np.uint8(np.clip((imgs*w).sum(0)/np.maximum(1e-12,w.sum(0)),0,255))
 orig=ev/f'{k}.png';raw=ev/f'{k}-raw.png'
 raw.write_bytes(orig.read_bytes())
 aligned=ev/f'{k}-aligned.png'
 cv2.imwrite(str(aligned),np.dstack([im,valid.astype('uint8')*255]))
 props=[]
 for a in [k,k+'-aligned']:
  for box in detect(dict(key=a,top=r['top']))[0]:merge(props,box)
 if r['result']['type']=='building':
  for b in components(im,valid):merge(props,b)
 else:props=[]
 props=props[:cfg.get('maxWindowPrompts',14)]
 for j,(frm,M,wt) in enumerate(zip(frames,mats,weights)):
  support=wt>0
  if j<2:
   tasks[int(frm)].append((k,-1,M,support))
  for idx,b in enumerate(props):
   boxmask=rectmask(valid.shape,b)
   if np.sum(boxmask&support)<boxmask.sum()*.6:continue
   if sum((weights[:j,boxmask]>0).mean(1)>.6)>=2:continue
   tasks[int(frm)].append((k,idx,M,boxmask))
 save(cache/(k+'-boxes.json'),props)
def prompt(s,key,idx,M,mask):
 h,w=mask.shape
 pts=cv2.findNonZero(mask.astype('uint8'));p=cv2.perspectiveTransform(pts.astype('f').reshape(-1,1,2),M).reshape(-1,2)
 lo,hi=np.percentile(p,[2,98] if idx==-1 else [0,100],axis=0)
 extend=(hi-lo)*(.04 if idx==-1 else .13)
 box=np.r_[np.maximum(0,lo-extend),np.minimum([s.w-1,s.h-1],hi+extend)].round().astype(int).tolist()
 if min(box[2]-box[0],box[3]-box[1])<7:return
 dt=cv2.distanceTransform(mask.astype('uint8'),cv2.DIST_L2,3)
 y,x=np.unravel_index(dt.argmax(),dt.shape)
 point=cv2.perspectiveTransform(np.float32([[[x,y]]]),M).reshape(-1,2)[0].round().astype(int).tolist()
 if not (0<=point[0]<s.w and 0<=point[1]<s.h):return
 scores,logits=s.predict(box,point)
 options=[]
 for sc,logit in zip(scores,logits):
  prob=warp(logit.astype('f'),np.diag([256/s.w,256/s.h,1])@M,(w,h))
  obj=prob>0
  overlap=iou(obj,mask)
  if overlap<(.16 if idx==-1 else .24):continue
  options.append((float(sc)*.42+overlap*.58,overlap,float(sc),obj,logit))
 if not options:return
 score,ov,conf,obj,logit=max(options,key=lambda x:x[0])
 if conf<.35:return
 return dict(score=score,overlap=ov,conf=conf,obj=obj,box=box,point=point,logit=logit)
if __name__=='__main__':
 tasks=defaultdict(list);rows=read(site/'predictions.json')
 for r in rows:prepare(r)
 sam=Segmenter();log=[]
 for i,work in sorted(tasks.items()):
  im,_=load(i);sam.image(im)
  for k,idx,M,mask in work:
   res=prompt(sam,k,idx,M,mask)
   if not res:continue
   name=f'{k}-{idx}-{i}'
   np.savez_compressed(cache/(name+'.npz'),obj=res.pop('obj'),logit=res.pop('logit'))
   log.append(dict(key=k,instance=idx,frame=i,name=name,**res))
  print(i,len(work),len(log),flush=True)
 save(site/'instances.json',log)
