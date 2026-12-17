"""Compare mask propagation in target image coordinates, on identical pairs.
Inputs for mask discovery come from the geometry pipeline. Propagation itself uses only RGB."""
from register import *
from collections import defaultdict
import csv
@lru_cache(32)
def gray(i):return cv2.imread(str(rec/f'all/{i:03}.jpg'),0)
def readmask(o):
 a=np.load(cache/(o['name']+'.npz'))['logit'].astype('f')
 return np.uint8(cv2.resize(a,gray(o['frame']).shape[::-1])>0)
def iou(a,b):return (a&b).sum()/max(1,(a|b).sum())
def flow(a,b,m):
 pad=cv2.dilate(m,np.ones((13,13),'uint8'))
 p=cv2.goodFeaturesToTrack(a,180,.005,4,mask=pad)
 if p is None or len(p)<4:return None
 def lk(a,b,p):return cv2.calcOpticalFlowPyrLK(a,b,p,None,winSize=(21,21),maxLevel=3)
 q,u,_=lk(a,b,p);r,v,_=lk(b,a,q)
 good=((u*v).ravel()>0)&(np.linalg.norm((r-p).reshape(-1,2),axis=1)<1.5)
 if good.sum()<4:return None
 A,ok=cv2.estimateAffinePartial2D(p[good],q[good],ransacReprojThreshold=2)
 if A is None or ok.sum()<4:return None
 return cv2.warpAffine(m,A,a.shape[::-1],flags=cv2.INTER_NEAREST)
@lru_cache(10)
def dis(i):
 return cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(gray(i+1),gray(i),None)
def dense(i,j,m):
 # track backwards through every available input frame; sample source mask once
 h,w=m.shape
 xy=np.indices((h,w),dtype='f')[::-1].transpose(1,2,0).copy()
 for t in range(j-1,i-1,-1):
  xy+=cv2.remap(dis(t),xy,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
 return cv2.remap(m,xy,None,cv2.INTER_NEAREST)
def compare():
 d=defaultdict(list)
 for o in read(site/'instances.json'):d[o['key'],o['instance']].append(o)
 votes={(r['key'],r['idx']):r['result'].get('object') for r in read(site/'votes.json')}
 rows=[]
 for (k,idx),pair in d.items():
  if len(pair)!=2:continue
  a,b=sorted(pair,key=lambda o:o['frame']);i,j=a['frame'],b['frame']
  m,n=map(readmask,[a,b]);w=flow(gray(i),gray(j),m)
  with np.load(cache/f'{k}.npz') as z:
   maps=dict(zip(z['frames'],z['mats']))
  proj=cv2.warpPerspective(m,maps[j]@np.linalg.inv(maps[i]),m.shape[::-1],flags=cv2.INTER_NEAREST)
  rows.append([k,idx,i,j,votes.get((k,idx),'unverified'),iou(m,n),iou(proj,n),iou(w,n) if w is not None else None,iou(dense(i,j,m),n)])
 with open(site.parent/'flow-vs-plane.csv','w') as f:
  writer=csv.writer(f);writer.writerow(['layer','instance','from','to','vote','no_motion','plane','sparse_lk','dense_dis']);writer.writerows(rows)
 for name,collection in [('all',rows),('layers',[r for r in rows if r[1]<0]),('detail',[r for r in rows if r[1]>=0]),('window',[r for r in rows if r[4]=='glazed_window']),('gap>2',[r for r in rows if r[3]-r[2]>2])]:
  v=np.array([r[-4:] for r in collection if r[-2] is not None])
  full=np.array([[r[5],r[6],r[8]] for r in collection]);print(name,"all DIS",len(full),np.median(full,0).round(3),np.mean(full,0).round(3),int(sum(full[:,2]>full[:,1])))
  if len(v):print(name,len(collection),len(v),np.median(v,0).round(3),np.mean(v,0).round(3),int(sum(v[:,2]>v[:,1])))
if __name__=='__main__':compare()
