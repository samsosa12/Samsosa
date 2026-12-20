// Low-resolution CPU renderer for devices without a WebGL context.
function canvasScene(alpha=false){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
 const view=new T.Matrix4(),m=new T.Matrix4(),inst=new T.Matrix4(),world=new T.Matrix4()
 const geom=new WeakMap(),textures=new WeakMap(),lite=new T.IcosahedronGeometry(1,0)
 let w,h,image,depth,stamp=0
 function setSize(x,y){
 const f=Math.min(1,(alpha?450:480)/Math.max(x,y))
 w=canvas.width=Math.max(1,Math.round(x*f));h=canvas.height=Math.max(1,Math.round(y*f))
 image=g.createImageData(w,h);depth=new Float32Array(w*h)
 }
 function raster(mesh,matrix){
 const material=mesh.material
 if(!material?.color||!material.visible)return
 m.multiplyMatrices(view,matrix)
 const a=m.elements,z=a[15],r=Math.abs(a[3])+Math.abs(a[7])+Math.abs(a[11])
 if(z+r<.06||z>85||Math.abs(a[12])>z+r+Math.abs(a[0])+Math.abs(a[4])+Math.abs(a[8])||Math.abs(a[13])>z+r+Math.abs(a[1])+Math.abs(a[5])+Math.abs(a[9]))return
 let shape=mesh.geometry
 if(!alpha&&shape===round&&z>6)shape=lite
 if(!alpha&&z>14&&r<.09&&Math.abs(a[0])+Math.abs(a[5])<.12)return
 const tex=material.map?.image,uv=shape.attributes.uv
 let ink
 if(tex?.getContext&&uv){
 ink=textures.get(tex)
 if(!ink||ink.version!==material.map.version){
 ink={data:tex.getContext('2d').getImageData(0,0,tex.width,tex.height).data,version:material.map.version}
 textures.set(tex,ink)
 }
 }
 let p=shape.attributes.position,ind=shape.index?.array
 let pts=geom.get(shape)
 if(!pts){pts=new Float32Array(p.count*3);geom.set(shape,pts)}
 for(let j=0;j<p.count;j++){
 const x=p.getX(j),y=p.getY(j),b=p.getZ(j),d=a[3]*x+a[7]*y+a[11]*b+z
 pts[j*3]=(1+(a[0]*x+a[4]*y+a[8]*b+a[12])/d)*w*.5
 pts[j*3+1]=(1-(a[1]*x+a[5]*y+a[9]*b+a[13])/d)*h*.5
 pts[j*3+2]=1/d
 }
 const c=material.color.getHex(),data=image.data
 for(let j=0;j<(ind?.length||p.count);j+=3){
 let u=(ind?ind[j]:j)*3,v=(ind?ind[j+1]:j+1)*3,q=(ind?ind[j+2]:j+2)*3
 const x=pts[u],y=pts[u+1],b=pts[v],d=pts[v+1],s=pts[q],t=pts[q+1],D=(d-t)*(x-s)+(s-b)*(y-t)
 if(D>-.12||pts[u+2]<=0||pts[v+2]<=0||pts[q+2]<=0)continue
 const lo=Math.max(0,Math.floor(Math.min(x,b,s))),hi=Math.min(w-1,Math.ceil(Math.max(x,b,s)))
 const top=Math.max(0,Math.floor(Math.min(y,d,t))),bottom=Math.min(h-1,Math.ceil(Math.max(y,d,t)))
 const light=material.isMeshBasicMaterial?1:.76+.23*Math.abs((d-y)/(Math.hypot(d-y,b-x)||1))
 for(let Y=top;Y<=bottom;Y++)for(let X=lo;X<=hi;X++){
 const A=((d-t)*(X-s)+(s-b)*(Y-t))/D,B=((t-y)*(X-s)+(x-s)*(Y-t))/D
 if(A<0||B<0||A+B>1)continue
 const inv=A*pts[u+2]+B*pts[v+2]+(1-A-B)*pts[q+2],k=Y*w+X
 if(depth[k]>=inv)continue
 if(ink){
 const tx=A*uv.getX(u/3)+B*uv.getX(v/3)+(1-A-B)*uv.getX(q/3)
 const ty=A*uv.getY(u/3)+B*uv.getY(v/3)+(1-A-B)*uv.getY(q/3)
 const i=(Math.floor((1-ty)*(tex.height-1))*tex.width+Math.floor(tx*(tex.width-1)))*4
 if(ink.data[i+3]<64)continue
 depth[k]=inv;for(let ch=0;ch<4;ch++)data[4*k+ch]=ink.data[i+ch];continue
 }
 depth[k]=inv;data[4*k]=(c>>16)*light;data[4*k+1]=(c>>8&255)*light;data[4*k+2]=(c&255)*light;data[4*k+3]=255
 }
 }
 }
 return {domElement:canvas,software:true,autoClear:true,setPixelRatio(){},clearDepth(){},setSize,render(root,camera){
 if(!image)setSize(innerWidth,innerHeight)
 const now=performance.now()
 if(!alpha&&this.autoClear&&now-stamp<70)return
 if(this.autoClear)stamp=now;depth.fill(0)
 if(this.autoClear){
 if(alpha)image.data.fill(0)
 else{const sky=skyAt(place),bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,sky[0]);bg.addColorStop(.52,sky[1]);bg.addColorStop(.53,sky[2]);bg.addColorStop(1,sky[2]);g.fillStyle=bg;g.fillRect(0,0,w,h);image=g.getImageData(0,0,w,h)}
 }
 root.updateMatrixWorld();camera.updateMatrixWorld();view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 root.traverseVisible(o=>{if(!o.isMesh)return
 if(!o.isInstancedMesh)return raster(o,o.matrixWorld)
 for(let j=0;j<o.count;j++){o.getMatrixAt(j,inst);world.multiplyMatrices(o.matrixWorld,inst);raster(o,world)}
 })
 g.putImageData(image,0,0)
 }}
}
