"""Depth-aware local refinement of the plane homographies. No change to pose or route."""
from geo import *
from functools import lru_cache
import hashlib
reg=cfg.get('registration',{})
cache=root/'work/registration'/hashlib.sha256(str(site).encode()).hexdigest()[:12]
cache.mkdir(parents=True,exist_ok=True)
frames=sorted(int(t.stem) for t in (rec/'geometry/dep').glob('*.npy'))
@lru_cache(64)
def load(i):
 return cv2.imread(str(rec/f'all/{i:03}.jpg')),np.load(rec/f'geometry/dep/{i}.npy')
def sample(r):
 fw,rt=axes(r['d'])
 vec=fw+rt*r['slope'];vec/=np.linalg.norm(vec)
 base=at(r['d'])+r['mid']*fw+r['x']*rt
 w,h=[round(r[k]*ppm) for k in ('width','top')]
 # Explicit homography from metric facade pixels to each raw image, with y pointing down.
 grid=np.stack([vec/ppm,[0,-1/ppm,0],base-vec*w/(2*ppm)+[0,h/ppm,0]])
 out=[]
 for i in frames:
  if abs(ms[i]-r['d'])>90:continue
  im,dep=load(i);H,W=im.shape[:2]
  mat=grid.copy();mat[2]-=cam[i];mat=mat@T.T@R[i]
  if mat[2,2]+mat[0,2]*w/2<2:continue
  K=np.array([[f,0,W/2],[0,f,H/2],[0,0,1]])
  M=K@mat.T
  Md=np.diag([dep.shape[1]/W,dep.shape[0]/H,1])@M
  z=mat[2,2]+np.arange(w)*mat[0,2]+np.arange(h)[:,None]*mat[1,2]
  diff=abs(cv2.warpPerspective(dep,Md,(w,h),flags=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP)-z)
  good=(diff<.55+.023*z)&(z>2)
  if good.sum()<300:continue
  weight=good/((1+4*diff**2)*np.maximum(2,z)**1.6)
  out.append((float(weight.sum()),i,M,weight.astype('f')))
 chosen=[]
 for score,i,M,weight in sorted(out,reverse=True):
  if len(chosen)>=reg.get('views',8):break
  if any(abs(i-j)<2 for j,*_ in chosen):continue
  im,_=load(i)
  a=cv2.warpPerspective(im,M,(w,h),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
  chosen.append((i,a,weight,M))
 return chosen
def fit(anchor,other,valid):
 a,b=[cv2.cvtColor(t,cv2.COLOR_BGR2GRAY) for t in (anchor,other)]
 mask=cv2.erode(np.uint8(valid),np.ones((7,7),'uint8'))
 p=cv2.goodFeaturesToTrack(a,300,.009,6,mask=mask)
 if p is None or len(p)<12:return
 def track(i,j,x):return cv2.calcOpticalFlowPyrLK(i,j,x,None,winSize=(17,17),maxLevel=2)
 q,u,_=track(a,b,p);back,v,_=track(b,a,q)
 use=((u*v).ravel()>0)&(np.linalg.norm((back-p)[:,0],axis=1)<.9)&(np.linalg.norm((p-q)[:,0],axis=1)<ppm*reg.get('maxShiftMetres',.45))
 x,y=p[use,0],q[use,0]
 if len(x)<14:return
 fold=np.arange(len(x))%5;train=fold>=2
 A,inliers=cv2.estimateAffinePartial2D(x[train],y[train],ransacReprojThreshold=1.8)
 if A is None or inliers.sum()<6 or abs(np.linalg.norm(A[0,:2])-1)>.05 or abs(A[0,1])>.05:return
 pred=x@A[:,:2].T+A[:,2]
 pre=np.linalg.norm(x-y,axis=1)[fold==0];post=np.linalg.norm(pred-y,axis=1)[fold==0]
 if np.median(post)>=np.median(pre)*.94 or np.median(post)>2.6:return
 pre=np.linalg.norm(x-y,axis=1)[fold==1];post=np.linalg.norm(pred-y,axis=1)[fold==1]
 return A,dict(pairs=len(pre),before=pre.tolist(),after=post.tolist())
def align(r):
 views=sample(r)
 if not views:return
 key=r['key'];anchor=views[0]
 ims=[];weights=[];mats=[];logs=[]
 for i,im,w,M in views:
  fitresult=fit(anchor[1],im,(anchor[2]>0)&(w>0)) if i!=anchor[0] else None
  if fitresult:
   A,stat=fitresult
   M=M@np.vstack([A,[0,0,1]])
   im=cv2.warpPerspective(load(i)[0],M,w.shape[::-1],flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
   w=cv2.warpAffine(w,A,w.shape[::-1],flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
   logs.append(dict(frame=i,**stat))
  ims.append(im);weights.append(w);mats.append(M)
 np.savez(cache/f'{key}.npz',ims=ims,weights=weights,mats=mats,frames=[v[0] for v in views])
 return dict(key=key,views=len(views),reference=anchor[0],accepted=logs)
if __name__=='__main__':
 rows=[align(r) for r in read(site/'predictions.json')]
 save(site/'alignment.json',rows)
 print(sum(len(r['accepted']) for r in rows),sum(r['views'] for r in rows))
