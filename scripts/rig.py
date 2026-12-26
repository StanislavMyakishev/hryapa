"""python3 scripts/rig.py pig-light.glb (Grab3D CC0). Requires numpy."""
import numpy as np, json, struct,sys
src=open(sys.argv[1],'rb').read()
n=struct.unpack_from('<I',src,12)[0]
g=json.loads(src[20:20+n])
def view(i):
 a=g['bufferViews'][i];o=28+n+a['byteOffset'];return src[o:o+a['byteLength']]
v=np.frombuffer(view(0),'<f').reshape(-1,3)
uv=np.frombuffer(view(2),'<f').reshape(-1,2)
tri=np.frombuffer(view(3),'<I').reshape(-1,3)
x,y,z=v.T
x,z=.87*x-.493*z-.05,.493*x+.87*z
# Replace snout with the game's sculpted face. Preserve shoulders and forelegs.
tri=tri[(z[tri].mean(1)<.29)&~((z[tri].mean(1)>.09)&(y[tri].mean(1)>.71))]
xyz=np.array([x*9.5,y*7.42,z*7.15+.81]).T
# Collapse small grid cells while protecting UV seams.
key=np.round(np.hstack((xyz/.089,uv*14)))
_,keep,ix=np.unique(key,axis=0,return_index=True,return_inverse=True)
t=ix.ravel()[tri]
t=t[(t[:,0]!=t[:,1])&(t[:,0]!=t[:,2])&(t[:,1]!=t[:,2])]
used,t=np.unique(t,return_inverse=True);t=t.reshape(-1,3)
keep=keep[used];# Average all positions in each cell before splitting UVs, keeping seams closed.
_,cells=np.unique(key[:,:3],axis=0,return_inverse=True)
cells=cells.ravel()
centers=np.stack([np.bincount(cells,weights=a)/np.bincount(cells) for a in xyz.T],axis=1)
p=centers[cells[keep]].astype('f');uv=uv[keep]
norm=np.zeros_like(p)
a,b,c=p[t].transpose(1,0,2);cross=np.cross(b-a,c-a)
for j in range(3):np.add.at(norm,t[:,j],cross)
norm/=np.maximum(1e-8,np.linalg.norm(norm,axis=1)[:,None])
nodes=[];absolute=[]
def joint(name,where,parent=None):
 i=len(nodes);absolute.append(np.array(where))
 loc=absolute[i].copy()
 if parent!=None:
  nodes[parent].setdefault('children',[]).append(i);loc-=absolute[parent]
 nodes.append(dict(name=name,translation=loc.tolist()));return i
base=joint('pelvis',[0.,3.55,-2.8]);spine=joint('spine',[0.,3.55,.55],base)
neck=joint('neck',[0.,3.64,1.97],spine)
weights=np.zeros((len(p),11))
x,y,z=p.T
smooth=lambda t:np.clip(t,0,1)
front=smooth((z+2.6)/3.2)
weights[:,0]=1-front;weights[:,1]=front
for k in range(4):
 f=k%2;s=1 if k>=2 else -1
 center=[1.27*s,3.54,1.67 if f else -2.91]
 upper=joint('upper'+str(k),center,spine if f else base)
 lower=joint('lower'+str(k),[center[0],1.45,center[2]+(-.21 if f else .16)],upper)
 mask=smooth((3.76-y)/1.94)*smooth((1.91-abs(z-center[2]))/.98)*smooth((x*s+.03)/.73)
 bend=smooth((1.93-y)/.89)
 weights*=1-mask[:,None]
 weights[:,upper]=mask*(1-bend);weights[:,lower]=mask*bend
head=smooth((z-1.6)/1.5)*smooth((y-1.8)/1.4)
weights*=1-head[:,None];weights[:,2]=head
joints=np.argsort(-weights,axis=1)[:,:4]
weights=np.take_along_axis(weights,joints,axis=1)
weights/=weights.sum(axis=1)[:,None]
inv=np.tile(np.eye(4),(len(nodes),1,1));inv[:,3,:3]=-np.array(absolute)
data=bytearray();views=[];acc=[]
def store(raw):
 views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(raw)))
 data.extend(raw);data.extend(bytes(-len(data)%4));return len(views)-1
def add(arr,kind,typ=5126):
 i=store(arr.astype({5126:'<f',5123:'<H',5121:'B'}[typ]).tobytes())
 acc.append(dict(bufferView=i,type=kind,componentType=typ,count=len(arr)))
 if kind in ['VEC3','SCALAR']:acc[-1].update(min=arr.min(0).reshape(-1).tolist(),max=arr.max(0).reshape(-1).tolist())
 return len(acc)-1
attrs=dict(POSITION=add(p,'VEC3'),NORMAL=add(norm,'VEC3'),TEXCOORD_0=add(uv,'VEC2'),JOINTS_0=add(joints,'VEC4',5121),WEIGHTS_0=add(weights,'VEC4'))
prim=dict(attributes=attrs,indices=add(t.flatten(),'SCALAR',5123),material=0)
skin=dict(inverseBindMatrices=add(inv,'MAT4'),joints=list(range(11)),skeleton=0)
nodes.append(dict(name='hog',mesh=0,skin=0))
# Walking cycle sampled in local joint space. Game samples by distance.
times=np.linspace(0,1,25);clock=add(times,'SCALAR')
anim=dict(name='Walk',channels=[],samplers=[])
for k in range(4):
 phase=times*2*np.pi+[0,2.4,np.pi,np.pi+2.4][k]
 for j,angle in enumerate([.21*np.sin(phase),(.42 if k%2 else -.42)*np.maximum(0,np.cos(phase))]):
  q=np.zeros((25,4));q[:,0]=np.sin(angle/2);q[:,3]=np.cos(angle/2)
  anim['channels'].append(dict(sampler=2*k+j,target=dict(node=3+2*k+j,path='rotation')))
  anim['samplers'].append(dict(input=clock,output=add(q,'VEC4')))
out=dict(asset=dict(version="2.0",copyright='Grab3D CC0, adapted for Triple Trouble'),nodes=nodes,meshes=[dict(primitives=[prim])],skins=[skin],animations=[anim],scene=0,scenes=[dict(nodes=[0,11])],images=[dict(bufferView=store(view(4)),mimeType='image/jpeg')],textures=[dict(source=0)],materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.72))],bufferViews=views,accessors=acc,buffers=[dict(byteLength=len(data))])
desc=json.dumps(out).encode();desc+=b' '*(-len(desc)%4)
open('src/assets/models/hog.glb','wb').write(struct.pack('<4sIII4s',b'glTF',2,28+len(desc)+len(data),len(desc),b'JSON')+desc+struct.pack('<I4s',len(data),b'BIN\0')+data)
print(len(p),len(t),len(data))
