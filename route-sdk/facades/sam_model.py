import numpy as np, cv2, json, os
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project,sdk,models,package
cfg=json.loads(Path(os.getenv("JOB",Path(__file__).with_name("sam.json"))).read_text())
import onnxruntime as ort,hashlib
weights=models/'sam2'
class Segmenter:
 def __init__(self):
  opts=ort.SessionOptions();opts.intra_op_num_threads=4;opts.inter_op_num_threads=1
  def session(name):return ort.InferenceSession(str(weights/(name+'.onnx')),opts,providers=['CPUExecutionProvider'])
  self.enc=session('vision_encoder');self.dec=session('prompt_encoder_mask_decoder')
  self.version=hashlib.sha256(b''.join(hashlib.sha256(p.read_bytes()).digest() for p in sorted(weights.glob('*.onnx*')))).hexdigest()
  self.dir=root/'work/sam-instance-cache';self.dir.mkdir(exist_ok=True)
 def image(self,im):
  self.im=im;self.h,self.w=im.shape[:2];self.feats=None
  self.key=hashlib.sha256(im.tobytes()+self.version.encode()).hexdigest()
 def predict(self,box,point):
  k=hashlib.sha256((self.key+str([box,point])).encode()).hexdigest()
  path=self.dir/(k+'.npz')
  if path.exists():
   with np.load(path) as a:return a['scores'],a['masks']
  if self.feats is None:
   rgb=cv2.resize(self.im,(1024,1024))[:,:,::-1].astype('f')/255
   x=((rgb-np.float32([.485,.456,.406]))/np.float32([.229,.224,.225])).transpose(2,0,1)[None]
   self.feats=self.enc.run(None,{'pixel_values':x})
  scale=np.float32([1024/self.w,1024/self.h])
  feed={'input_points':np.float32([[ [point] ]])*scale,'input_labels':np.ones((1,1,1),dtype='int64'),'input_boxes':np.float32([[box]])*np.tile(scale,2)}
  for i,t in enumerate(self.feats):feed['image_embeddings.'+str(i)]=t
  score,mask,logit=self.dec.run(None,feed)
  scores=score[0,0];masks=mask[0,0].astype('float16')
  np.savez_compressed(path,scores=scores,masks=masks)
  return scores,masks
if __name__=='__main__':
 from geo import *
 s=Segmenter()
 for z in [s.enc]:
  print([(a.name,a.shape) for a in z.get_inputs()+z.get_outputs()])
 r=read(site/'predictions.json')[0];s.image(cv2.imread(str(rec/('all/%03d.jpg'%r['frame']))))
 x,y,u,v=r['rect'];a,b=s.predict([x,y,u,v],[(x+u)/2,(y+v)/2]);print(a,b.shape)
