const colors=[['#564587','#ffc49a','#584650'],['#5367a4','#ffd4b4','#6b725a'],['#66b5ca','#ffe1a0','#849950'],['#188ec3','#ffffd3','#eac996'],['#102042','#48ccaf','#d9eafa'],['#060720','#222759','#686986'],['#388cc7','#fff3c8','#a6ba5d'],['#333174','#ff9485','#536043']]
const stage=$("stage")
const T=THREE,cam=new T.PerspectiveCamera(53,1,.05,230),v3=T.Vector3
let ren,scene,actors=[],flow=[],seed,train,mats={},base,worldTime=0
try{ren=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});ren.setPixelRatio(Math.min(1.6,devicePixelRatio));stage.prepend(ren.domElement)}catch(e){ren=canvasScene();stage.prepend(ren.domElement)}
let cube=new T.BoxGeometry(),orb=new T.IcosahedronGeometry(1,0),round=new T.IcosahedronGeometry(1,1),tube=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,7)
function rnd(){return(seed=seed*16807%2147483647)/2147483647}
// Only active synchronously during a remote outfit update. Keep rig objects and
// geometry buffers; animated accessories added later are not in these pools.
let peerBuild97=null
function peerNode97(kind,geo,material){
 const b=peerBuild97, index=b[kind+'Index']++
 let node=b[kind][index]
 if(!node){
 node=b[kind][index]=kind==='groups'?new T.Group():new T.Mesh(geo,material)
 }else{
 node.clear();node.visible=true;node.userData={};node.scale.set(1,1,1)
 node.rotation.set(0,0,0,'XYZ');node.renderOrder=0
 if(geo){node.geometry=geo;node.material=material}
 }
 return node
}
function peerBody97(p,model){
 const b=model?.pool97||{groups:[],meshes:[]}
 b.groupsIndex=b.meshesIndex=0
 const root=model?.o
 if(root){
 root.clear()
 // Detach old members before reusing them in a potentially different tree.
 for(const g of b.groups)g.clear()
 }
 peerBuild97=b
 try{
 const next=body(p,true,p.piano,root)
 b.groups.length=b.groupsIndex;b.meshes.length=b.meshesIndex
 next.pool97=b
 if(!model)return next
 next.phase=model.phase
 for(const k in model)delete model[k]
 return Object.assign(model,next)
 }finally{peerBuild97=null}
}
function group(parent,x=0,y=0,z=0){let o=peerBuild97?peerNode97('groups'):new T.Group();parent.add(o);o.position.set(x,y,z);return o}
function mat(c){if(!mats[c])mats[c]=c[0]==='!'?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c,flatShading:true,roughness:.91});return mats[c]}
function mesh(parent,geo,x,y,z,w,h,d,c){let m=peerBuild97?peerNode97('meshes',geo,mat(c)):new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m}
function box(...a){return mesh(a.shift(),cube,...a)}
function ball(...a){return mesh(a.shift(),round,...a)}
function cyl(...a){return mesh(a.shift(),tube,...a)}
function link(o,a,b,r,c){let p=new v3(...a),q=new v3(...b),u=q.clone().sub(p),m=cyl(o,0,0,0,r,u.length(),r,c);m.position.copy(p.add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new v3(0,1,0),u.normalize());return m}
const dark='#252332',ivory='#fff0cd',gold='#d99842'
function tree(x,y,z,r,palm=false){obstacles.push([x,z,.54,4])
 let o=group(base,x,y,z);o.scale.setScalar(r);link(o,[0,0,0],[.22,3,0],.13,'#694133')
 if(palm){for(let i=0;i<10;i++){let b=group(o,.22,3,0);b.rotation.y=i*.632;for(let j=0;j<4;j++){let m=mesh(b,orb,j*.44+.22,.25+j*.23-j*j*.123+i%2*.24,0,.45,.096,.31,j%2?'#42844e':'#2e6a53');m.rotation.z=.61-.47*j}}}
 else for(let j=0;j<7;j++)mesh(o,orb,rnd()*1.7-.74,2.7+rnd(),rnd()-.5,1.07,.94,1,['#2b6252','#49774e','#60864a'][j%3])
}
// Build static camera blockers once per local district, independent of world wrapping.
const cameraWalls=new WeakMap(),unitWall=new T.Box3(new v3(-.5,-.5,-.5),new v3(.5,.5,.5))
const eyeRay=new T.Ray(),localEye=new T.Ray(),eyeHit=new v3(),eyeAim=new v3()
let armLength=Infinity,armRoom=null
function indexWall(root,m){
 if(m.geometry!==cube||m.material.transparent)return
 const box=unitWall.clone().applyMatrix4(m.matrixWorld)
 const width=box.max.x-box.min.x,depth=box.max.z-box.min.z
 if(box.max.y<.65||box.max.y-box.min.y<.32||Math.max(width,depth)<.64)return
 if(!cameraWalls.has(root))cameraWalls.set(root,[])
 cameraWalls.get(root).push({box,inverse:m.matrixWorld.clone().invert(),matrix:m.matrixWorld.clone()})
}
function wallDistance(root,eye,goal){
 eyeRay.origin.copy(eye)
 eyeRay.direction.subVectors(goal,eye)
 let range=eyeRay.direction.length()
 eyeRay.direction.normalize()
 for(const w of cameraWalls.get(root)||[]){
 if(w.box.distanceToPoint(eye)>range+.2||!eyeRay.intersectsBox(w.box))continue
 localEye.copy(eyeRay).applyMatrix4(w.inverse)
 if(unitWall.containsPoint(localEye.origin)||!localEye.intersectBox(unitWall,eyeHit))continue
 range=Math.min(range,Math.max(.06,eyeHit.applyMatrix4(w.matrix).distanceTo(eye)-.21))
 }
 return range
}
function orbitTilt87(){return clamp(.14+pitch,-1.19,1.43)}
function followView(camera,root,x,y,z,dt,view){
 const angle=view?view.angle:yaw
 let reach=((camera.aspect<.86?2.95:3.12)+(ride?.84:0))*Math.max(1,.8/magnification[0])
 if(place===14&&arena88?.active)reach=clamp(2.14/camera.aspect,3.2,6.8)*Math.max(1,.60/magnification[0])
 const tilt=view?view.tilt:orbitTilt87()
 const focus=1.32
 const span=reach*Math.cos(tilt)
 eyeAim.set(x,y+focus,z)
 camera.position.set(x+span*Math.sin(angle),y+focus+reach*Math.sin(tilt),z+span*Math.cos(angle))
 if(place===14&&arena88?.active){
  const side=new v3(Math.cos(angle),0,-Math.sin(angle))
  const offset=Math.min(1.02,reach*camera.aspect*Math.tan(camera.fov*Math.PI/360)*.58/camera.zoom)
  const target=eyeAim.clone().addScaledVector(side,offset)
  const shift=wallDistance(root,eyeAim,target)
  camera.position.addScaledVector(side,shift);eyeAim.addScaledVector(side,shift)
  camera.position.y+=.29;eyeAim.y+=.29
  arena88.close89=shift<.48||shift*camera.zoom>reach*camera.aspect*Math.tan(camera.fov*Math.PI/360)*.9
 }
 let limit=wallDistance(root,eyeAim,camera.position)
 // Shorten the boom when looking up, instead of stopping the rotation at ground level.
 if(tilt<0)limit=Math.min(limit,(focus-.23+Math.max(0,jumpY))/-Math.sin(tilt))
 if(armRoom!==root){armRoom=root;armLength=limit}
 armLength=limit<armLength?limit:armLength+(limit-armLength)*(1-Math.exp(-dt*6))
 camera.position.lerpVectors(eyeAim,camera.position,armLength/reach)
 // Lift the framing toward the face at close range.
 const close=clamp((2.25-armLength)/1.65,0,1)
 camera.position.y+=close*.24
 eyeAim.y+=close*.24
 camera.lookAt(eyeAim)
}
function optimize(o,target=scene){
 let map=new Map(),dummy=new T.Matrix4();o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh)return;if(o===base)indexWall(target,m);let k=m.geometry.uuid+m.material.uuid;if(!map.has(k))map.set(k,[]);map.get(k).push(m)})
 for(let a of map.values()){let b=new T.InstancedMesh(a[0].geometry,a[0].material,a.length);a.forEach((m,i)=>b.setMatrixAt(i,m.matrixWorld));if(a[0].userData.temp)b.userData.temp=true;target.add(b)}target.remove(o)
}
let hero,pet,model,signs=[],walkers=[],spots=[],players=[],animal=[],fish,fishTime=0,views=[],jan,camTarget=new v3(),yaw=0,pitch=.14,stick=[0,0],keysDown={},previous=0,ambientVoice
const clampX=x=>area84()?clamp(x,-99,99):place===14?clamp(x,-97,97):clamp(x,-43,43),clampZ=z=>area84()?clamp(z,-91,91):place===14?clamp(z,-89,89):clamp(z,-18,12)
function build(i){document.body.classList.toggle('r1Plaza',i===14);arena88=null;cam.near=i===15?.32:.05;cam.updateProjectionMatrix();invalidate83();continent=null;obstacles=[];wild=[];lightsFX=[];
 if(!ren)return
 if(model)studio.remove(model.o)
 if(scene?.background?.isTexture)scene.background.dispose()
 if(scene&&wallsReady())parkGuests97()
 if(scene)scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.temp){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})
 $('tags').replaceChildren();scene=new T.Scene();base=group(scene);actors=[];flow=[];train=null;seed=835+i;signs=[];walkers=[];spots=[];players=[];animal=[];fish=null;views=[];model=null;hero=null;pet=null
 let [sky,haze,land]=skyAt(i)
 scene.fog=new T.FogExp2(haze,i===3?.001:.009)
 let dome=new T.Mesh(new T.SphereGeometry(166,40,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{hi:{value:new T.Color(sky)},low:{value:new T.Color(haze)}},vertexShader:'varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 pos; uniform vec3 hi,low;void main(){float y=normalize(pos).y;gl_FragColor=vec4(mix(low,hi,smoothstep(-.09,.46,y)),1.);\n#include <colorspace_fragment>\n}'}));dome.userData.temp=true;scene.add(dome)
 let night=i===0||[4,8,9].includes(i)
 scene.add(new T.HemisphereLight(night?0xffc9de:0xfff3dd,0x9c90ac,night?1.22:1.94))
 let sun=new T.DirectionalLight(night?0xffb473:0xffdfad,night?1.93:2.21);sun.position.set(-4,7,3);scene.add(sun)
 if(away84(i))return build84(dome)
 if(i===14)return build78(dome)
 if(live&&onLand(i)){buildLand(dome,sun);resize3();return}
 drawDistrict(i,land,night)
}
function drawDistrict(i,land,night){
 if(i===13){museum73();return}
 if(i===11){if(house80())interior80();else{streetSolids(i);clubInterior()}optimize(base);resize3();return}
 streetSolids(i)
 road(i);if(cuts[i])salonFacade(i);if([1,2].includes(i))for(let [x,name] of (i===1?[[30,'REN    CUSTOM LAB']]:[[14,'MALI   /   SPRAY SUPPLY'],[20,'PLOY   STUDIO']])){box(base,x,1.4,12.03,5.9,2.8,.34,'#35443e');sign(x,2.62,11.78,name,4.8,.64,false)}
 if(i>=4){if(i!==5)box(base,0,-.22,-3.5,onLand(i)?86:93,.43,34,land);region(i);optimize(base);resize3();return}
 if(i===3)box(base,0,-.22,4,18,.43,14,land);else box(base,0,-.22,-3.5,onLand(i)?86:93,.43,34,land)
 if(i===3||night)for(let j=0;j<(i===3?3800:1200);j++){let r=rnd()*.085+.023;mesh(base,orb,rnd()*160-80,rnd()*(i===3?160:83)-(i===3?80:6),rnd()*160-80,r,r,r,'!#fffafa')}
 if(i===3){
 for(let [x,y,z,r,c] of [[-37,12,-38,7,'#ff9556'],[32,18,-24,4,'#af7cec'],[5,22,52,11,'#5feaca'],[46,9,21,3,'#ffbccc']]){
 planetMesh(worlds.findIndex(w=>w[2]===x))
 if(x<0||z>40)mesh(base,new T.RingGeometry(1.14,1.76,56),x,y,z,r,r,r,'!#f3bd86').rotation.set(1.28,.28,.4)}
 planetMesh(0)
 for(let k=-4;k<=4;k++)box(base,k*2,0,4,.025,.02,14,'!#71d9f5')
 for(let k=-1;k<=5;k++)box(base,0,0,k*2,18,.02,.022,'!#8cbaca')
 }else{
 ball(base,12,16,-75,5,5,5,'!#fff2bd')
 box(base,0,.006,3,86,.03,4,i===2?'#c89768':'#847373')
 for(let j=-21;j<22;j++){box(base,j*2,.024,3,.035,.01,4,'#534e53');if(i!==2&&j%4===0)box(base,j*2,.023,4.85,1,.01,.05,'#ffd789')}
 for(let x of [-36,-24,-12,0,12,24,36]){box(base,x,.014,2,3,.018,18,'#9a8276');cyl(base,x,.024,-1,2.2,.02,2.2,'#b38d77')}
 let far=base.children.length
 if(i!==1){
 box(base,0,-.34,-37,200,.56,60,i===2?'#438b89':'#233964')
 for(let j=0;j<720;j++){let x=rnd()*125-62;box(base,x,-.051,-7.8-rnd()*33,.13+rnd()*1.6,.02,.067,j%3?'!#f6b682':'!#92acae')}
 }
 if(i===2){
 for(let j=0;j<70;j++)mesh(base,cone,rnd()*160-80,0,-46-rnd()*32,14,9+rnd()*27,14,['#28685b','#507868','#26585b'][j%3])
 for(let j=-38;j<39;j++){tree(j*1.1,0,14+rnd()*9,1.2+rnd()*1.2,j%3===0);if(j%2===0)tree(j*1.1,-.04,-40-rnd()*5,1.5+rnd(),true)}
 for(let j=0;j<1050;j++){let x=rnd()*90-45,z=rnd()*18-6;if(Math.abs(z-3)<2.2||Math.abs(x%12)<2)continue;mesh(base,cone,x,.1,z,.076,.32,.076,'#598342');if(j%7===0)ball(base,x,.27,z,.095,.09,.09,'#ffcd74')}
 }else{
 for(let j=-14;j<=14;j++){
 let h=5+rnd()*(night?21:12),x=j*3,z=night?-46-rnd()*12:-18-rnd()*12
 box(base,x,h*.5-2,z,3,h,5,night?['#181934','#272546','#3a385a'][j%2?0:1]:['#9ca4a6','#c1bab4','#698094'][Math.abs(j)%3])
 for(let k=1;k<h-2;k+=1.17)for(let a of [-.83,0,.83])if(rnd()>.48)box(base,x+a,k,z+2.52,.45,.46,.05,night?'!#ffce8d':'#3e657c')
 if(j%4===0)cyl(base,x,h-.45,z,.063,4,.063,dark)}
 if(night){
 for(let x of [-14,16]){for(let z of [-29,-26])box(base,x,5,z,1.3,12,1,'#a47155');box(base,x,10,-27.5,1.7,1.1,5,'#d39b79')}
 box(base,0,3,-27,138,.68,5,dark)
 for(let j=-44;j<44;j++){let y=4.6+5.4*((j-1)/15)**2;if(j<-14)y=10-(j*-1-14)*.18;if(j>16)y=10-(j-16)*.18
 ball(base,j,y,-26,.13,.13,.13,'!#ffd985');cyl(base,j,(y+3)/2,-26,.021,Math.max(.1,y-3),.021,'#aa8c77')}
 }else{
 box(base,0,3,-11,120,.6,3,dark);train=group(scene,0,4.15,-24)
 for(let j=0;j<8;j++){box(train,j*6,0,0,5.87,1.7,1.7,ivory);box(train,j*6,-.39,.86,5.87,.2,.03,'#59b47a');for(let k=0;k<6;k++)box(train,j*6+k-2.5,.15,.86,.7,.66,.02,'#384557')}
 for(let j=-5;j<6;j++){box(base,j*8,1.5,-11,.64,3,.64,'#afb0ad');building(j*8,-16,8,8+rnd()*8,j,true)}
 for(let j of [-2,0,2])for(let k=-3;k<=3;k++)box(base,j*12+.37*k,.041,3,.2,.015,4,'#fff7ed')
 }}
 for(let o of base.children.slice(far))if(o.position.z< -7.4)o.position.z-=13
 box(base,0,-.53,21,86,1,19,land)
 if(i===1)box(base,0,-.54,-45,180,1.05,51,land)
 if(i===2)box(base,0,-.55,-64,160,1.05,28,land)
 box(base,0,.006,-16.8,86,.02,4,i===2?'#ba9267':'#736872')
 for(let x=-36;x<=36;x+=12)box(base,x,.007,-10,3,.016,12,i===2?'#ba9267':'#736872')
 for(let j=-10;j<=10;j++){
 let x=j*4
 cyl(base,x,1.22,-19.5,.055,2.52,.055,dark)
 ball(base,x,2.55,-19.5,.17,.29,.17,'!#ffdb9b')
 if(i!==1&&Math.abs(x+26)>3)box(base,x,.88,-19.5,4,.07,.07,gold)
 if((i===2||i===0&&x>8)&&(x>23||x< -31))tree(x,-.05,-9-rnd()*3,.85+rnd()*.55,i===2)

 }
 if(i===1)for(let j=0;j<4;j++)cyl(base,0,.023+j*.005,-4,2.2-j*.49,.006,2.2-j*.49,[dark,gold,dark,'#b5524f'][j])
 if(night)for(let j=-4;j<=4;j++){let h=2.2+Math.cos(j*1.7);box(base,-32+j*.76,h/2,-14,.65,h,.55,dark);box(base,-32+j*.76,h,-14,.64,.08,.56,'!#ff9372')}
 for(let x=-42;x<=42;x+=12){
 if(Math.abs(x)>39)continue
 if(i!==2||Math.abs(x)<16)building(x,15,11.75,i===2?(x===doorX?4.65:3.1):5+rnd()*10,x,false)
 if(i!==1&&x>0)tree(x,-.05,-6.4,.93+rnd()*.4,i===2)
 if(x!==doorX&&x!==-6&&x!==cuts[i]?.[0]&&!(i===2&&[18,30].includes(x)))tree(x,-.05,9.8,.87+rnd()*.45,i===2)
 cyl(base,x,.93,.5,.045,2.3,.045,dark);ball(base,x,2.19,.5,.185,.27,.185,'!#ffda8a')
 if(night){for(let j=1;j<=3;j++)cyl(base,x,.01,.5,j*.52,.013,j*.52,['#bf8460','#935f49','#674d45'][j-1]);glow(x,2.19,.5)}
 if(x<-10)continue;let bx=x+1.2;obstacles.push(Object.assign([bx,-4,.92,.75],{half:[.85,.26]}));box(base,bx,.41,-4,1.7,.11,.49,'#ab6743');box(base,bx,.69,-4.22,1.7,.36,.07,'#aa6c48');for(let k of [-.6,.6])box(base,bx+k,.23,-4,.07,.44,.3,dark)
 }
 for(let j=-2;j<=2;j++){let x=j*18;if(i===2&&j===1)building(x,15,11.75,4,x,false)}
 sign(-6,2.53,11.74,'SOSA   /   LP SHOP',7,.94,false)
 box(base,-6,1,12.36,7,2,.18,'#502829')
 for(let n of [-1,1]){
 let x=-6+n*2.2
 box(base,x,1.1,12.22,2.4,1.6,.12,'!#ffad61')
 for(let j=-1;j<=1;j++)for(let h=0;h<2;h++){
 let d=x+j*.74,y=.77+h*.7
 box(base,d,y,12.1,.64,.64,.1,['#aa5142','#5c8272','#be83a1'][j+1])
 cyl(base,d,y,12.03,.27,.06,.27,dark).rotation.x=Math.PI/2
 cyl(base,d,y,11.99,.09,.05,.09,'!#ffcf8b').rotation.x=Math.PI/2}}
 box(base,-6,.95,12.19,1.6,1.9,.1,'#2c2932')
 sign(-6,1.45,12.08,'OPEN',1.22,.34,false)
 if(i===2)pawFacade();storefront(i)
 }
 optimize(base);resize3()
}
const doorX=6,doorZ=11.92
function storefront(city){
 const x=doorX,light='!#ffdf92',black='#222237',trim=['#aa5637','#d44048','#467664'][city]
 box(base,x,1.34,12.28,8.16,2.68,.29,black)
 box(base,x,2.52,11.95,8.38,.18,.91,trim)
 box(base,x,2.41,11.47,8.35,.042,.045,light)
 sign(x,2.86,11.58,'JJ:AM   /   STORE',5.1,.76,false)
 box(base,x,.025,11.35,2.9,.045,1.55,trim)
 for(let d of [-1,1]){
 box(base,x+d*.507,1.13,12.06,.97,2.22,.08,'#305061')
 box(base,x+d*.115,1.04,11.98,.039,.52,.08,light)
 box(base,x+d*1.06,1.16,12.01,.065,2.32,.13,light)
 let bay=x+d*2.55
 box(base,bay,1.27,12.08,2.62,1.93,.075,'!#ffc07b')
 box(base,bay,.294,11.98,2.66,.18,.24,trim)
 box(base,bay,2.15,11.96,2.65,.044,.14,light)
 if(d===1){
 box(base,bay,1.08,11.96,2.1,.53,.12,black)
 for(let k=0;k<14;k++){
 let u=bay+.91-k*.14
 box(base,u,1.08,11.88,.129,.38,.06,ivory)
 if(![2,6].includes(k%7))box(base,u-.071,1.154,11.83,.068,.217,.05,dark)
 }
 for(let a of [-1,1])link(base,[bay+a*.65,.36,11.94],[bay-a*.65,.83,11.94],.038,black)
 }else{
 for(let k=-1;k<=1;k++){
 let u=bay+k*.78,col=['#cc4845','#463e72','#35716b'][k+1]
 box(base,u,1.27,11.95,.5,.78,.16,col)
 for(let a of [-1,1])box(base,u+a*.263,1.41,11.95,.185,.41,.15,col).rotation.z=a*.34
 box(base,u,1.43,11.86,.19,.068,.02,ivory)
 ball(base,u,1.69,11.97,.135,.08,.135,black)
 }}
 }
 box(base,x,2.32,12.01,2.18,.067,.1,light)
 sign(x,1.73,11.95,'OPEN',1.15,.34,false)
}
function toStore(){
 if(!live||place===3)return
 const s=spots.find(a=>a.type==='shop')
 if(!s)return
 if(place===14)return doorRoute(s)
 navigate(s.x,s.z-.75,s.n)
 path.shop=true;path.via=Math.abs(px-s.x)>5;path.startYaw=yaw;path.startPitch=pitch
}
function storeBeacon(){
 const b=$('storePin'),s=spots.find(a=>a.type==='shop')
 if(place===14&&path&&path.label!==s?.n||path?.label==="SOSA · LP"||!s||playing||(!path?.shop&&distance(s)>16)){b.hidden=true;return}
 const v=new v3(s.x,3.49,s.z-.4).project(cam),inside=v.z<1&&v.z>0&&Math.abs(v.x)<.82
 let dir=Math.sign((s.x-px)*Math.cos(yaw)-(s.z-pz)*Math.sin(yaw))||1
 b.hidden=false
 b.style.left=inside?'clamp(66px,'+50*(1+v.x)+'%,calc(100% - 66px))':dir<0?'72px':'calc(100% - 72px)'
 b.style.top=inside?'max(85px,'+50*(1-v.y)+'%)':'36%'
 b.textContent=(inside?'▼ ':dir<0?'◀ ':'▶ ')+tr('상점','Store')+' · '+Math.round(distance(s))+'m'
}
function glow(x,y,z){let c=document.createElement('canvas');c.width=c.height=96;let g=c.getContext('2d'),a=g.createRadialGradient(48,48,0,48,48,48);a.addColorStop(0,'#ffdc95aa');a.addColorStop(.28,'#ffb36f55');a.addColorStop(1,'#ffc85900');g.fillStyle=a;g.fillRect(0,0,96,96);let m=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.scale.setScalar(3);m.position.set(x,y,z);scene.add(m);m.userData.temp=true}
function sign(x,y,z,s,w,h,fwd=true){let c=document.createElement('canvas');c.width=512;c.height=92;let g=c.getContext('2d');g.fillStyle='#251e30';g.fillRect(0,0,512,92);g.fillStyle='#ffd790';g.font='bold 52px sans-serif';g.textAlign='center';g.fillText(s,256,65,490);let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));m.position.set(x,y,z);if(!fwd)m.rotation.y=Math.PI;m.userData.temp=true;scene.add(m)}
function building(x,z,w,h,j,fwd){
 let m=group(base,x,0,z);if(!fwd)m.rotation.y=Math.PI
 box(m,0,h/2,0,w,h,5,place===0?'#743f43':place===2?'#ac7146':'#bbb0ab')
 for(let k=-1;k<=1;k++)box(m,k*2.55,1.09,2.54,2.24,1.9,.07,place===0?'!#ffaa61':'#405a61')
 for(let y=3;y<h-.8;y+=1.5)for(let k=-2;k<=2;k++)box(m,k*1.48,y+.42,2.54,.96,.94,.05,place===0&&rnd()<.35?'!#ffcb83':'#374252')
 box(m,0,2.6,2.8,w,.22,1,place===1?'#e64a52':dark)
 if(place===2)mesh(m,cone,0,h+.64,0,8.1,2,4.2,'#783d31').rotation.y=.45
 if(place===1&&fwd)sign(x,6,-26.37,['SHIBUYA','MUSIC','TOKYO','CAFE','SYNTH'][Math.abs(j)%5],4.9,1.6)
}
const hairDyes=['#201d2b','#502f2a','#964936','#e3aa64','#f9e5bd','#c7ccd7','#a6334a','#f599af','#9583db','#46579a','#418f88','#dd6125']
const taper=new T.CylinderGeometry(.77,1,1,12)
const specFrame=new T.TorusGeometry(1,.105,5,18)
const hatColors=['transparent','#24232c','#f3e6c8','#b83832','#454047','#da952d','#496288','#b46c78','#9ad43c','#745446','#315fa3','#faf4da']
const gemGeo=new T.OctahedronGeometry(1),gemColors=['#a9ccff','#fcce5a','#c4a2ff','#ff9cb7','#ceffad','#febd73','#91cfff','#ecfdff','#93efff']
const jacketForm=new T.LatheGeometry([[.95,-.5],[1,-.43],[.925,-.34],[.90,-.1],[.965,.22],[1,.34],[.86,.43],[.4,.5],[0,.5]].map(p=>new T.Vector2(...p)),16)
const soleForm=new T.LatheGeometry([[0,-.5],[.87,-.5],[1,-.32],[1,.24],[.91,.48],[0,.5]].map(p=>new T.Vector2(...p)),16)
function couture(top,w,p,col,trim){
 const accent=clothing[(p.shirt+2)%clothing.length]
 for(let k=0;k<4;k++)box(top,(k-1.5)*.041,.392,.253,.024,.062+.074*Math.sin(k),.012,trim).rotation.z=-.16
 for(let d of [-1,1])link(top,[d*.1,.55,.20],[d*.26,.478,.151],.018,accent)
 if(p.shirt>=21)for(let d of [-1,1])link(top,[d*.098,.62,.125],[0,.44,.245],.012,gold)
}
function flarePack(pack,id){
 const color=gearColor[id],stars=pack.userData.stars
 let crown=group(pack,0,0,.06)
 for(let d of [-1,1]){
 for(let n=0;n<2+id-21;n++){
 let shard=mesh(crown,gemGeo,d*(.269+n*.053),.26-n*.112,0,.059,.245-.012*n,.055,n%2?'!'+color:'!#fff5d3')
 shard.rotation.z=-d*(.34+n*.105)
 }
 if(id>=23){
 let star=group(crown,.49*d,-.21,0)
 for(let k=0;k<2;k++)mesh(star,gemGeo,0,0,0,.031,.139,.026,'!#fffed6').rotation.z=k*Math.PI/2
 stars.push(star)
 }
 }
}
function keyboardPack(torso,id,visible){
 let pack=group(torso,0,.245,-.335),accent=id>=13?gearColor[id]:id>=4?gemColors[id-4]:palette[id]
 pack.userData.equipped=!!visible;pack.userData.skin=id;pack.visible=visible
 if(!visible)return pack
 pack.rotation.z=.45
 link(torso,[-.265,.59,-.11],[-.18,.55,-.364],.042,dark)
 link(torso,[-.265,.59,-.11],[-.247,.604,.144],.04,dark)
 if(id===12){
 pack.rotation.z=.74;pack.position.set(.05,.245,-.413)
 const gems=['#67ccff','#f6faff','#968df9','#9afaf6'],stars=pack.userData.stars=[]
 for(let d of [-1,1]){
 ball(pack,d*.114,-.324,0,.207,.262,.105,'#457bb2')
 ball(pack,d*.15,-.104,0,.118,.168,.092,'#71a5d4')
 for(let i=0;i<13;i++){
 let y=-.535+i*.047,x=d*(.182+.092*Math.cos((i-4)*.39)+.08*Math.max(0,i-9)/3)
 mesh(pack,gemGeo,x,y,-.082,.066,.066,.056,gems[(i+(d+1))%4]).rotation.z=i*.36
 if(i%4===0){let star=group(pack,x,y,-.151);stars.push(star)
 for(let angle of [0,1.57])mesh(star,gemGeo,0,0,0,.014,.11,.01,'!#ffffff').rotation.z=angle}
 }
 }
 box(pack,0,-.255,-.057,.268,.427,.127,'#9de6ff')
 box(pack,0,.256,-.036,.116,.964,.133,'#182644')
 box(pack,0,.81,-.02,.164,.23,.121,'#77d6ff')
 for(let j=0;j<3;j++){
 box(pack,0,-.376+j*.117,-.127,.226,.055,.022,j?'#273758':'#ebbc72')
 box(pack,0,.746+j*.06,-.03,.239,.029,.04,ivory)
 }
 for(let j=0;j<13;j++)box(pack,0,.015+j*.054,-.106,.121,.01,.015,ivory)
 for(let j=0;j<5;j++)box(pack,(j-2)*.021,.22,-.148,.005,1.22,.006,'!#faffff')
 mesh(pack,gemGeo,0,.812,-.099,.08,.106,.056,'!#d7ffff')
 return pack
 }
 box(pack,0,0,0,.403,1.08,.154,id===11?'#5982b4':gearColor[id])
 box(pack,0,0,-.08,.337,.797,.029,dark)
 if(keys85[id-30]){signature85(pack,id);return pack}
 if(id===25)for(let d of [-1,1])for(let s of [-1,1])cyl(pack,d*.21,s*.37,.09,.091,.08,.091,ivory).rotation.z=Math.PI/2;
 if(id===26)for(let d of [-1,1])for(let j=0;j<7;j++)ball(pack,d*.23,.14*j-.42,0,.084,.065,.09,ivory);
 for(let j=0;j<11;j++){
 box(pack,0,j*.069-.345,-.098,.291,.064,.032,ivory)
 if(![2,6,9,10].includes(j))box(pack,.075,j*.069-.312,-.124,.141,.032,.031,dark)
 }
 for(let d of [-1,1]){
 box(pack,0,d*.467,-.082,.336,.095,.029,id>=4?accent:'#505569')
 for(let i=-1;i<=1;i++)box(pack,i*.092,d*.467,-.104,.047,.032,.021,i===0?'!#ffb685':dark)
 }
 if(id>=13&&id<21){
 pack.userData.stars=[];for(let d of [-1,1]){let star=group(pack,d*.18,d*.31,-.137);pack.userData.stars.push(star);for(let k=0;k<2;k++)mesh(star,gemGeo,0,0,0,.012,.06,.012,"!#fffee0").rotation.z=k*1.57}
 for(let d of [-1,1])for(let j=0;j<(id%4)+1;j++)box(pack,d*.18,j*.106-.16,-.088,.031,.06,.022,ivory)
 return pack
 }
 if(id<4)return pack
 const stars=pack.userData.stars=[];if(id>=21&&id<=24)flarePack(pack,id)
 for(let d of [-1,1]){
 box(pack,d*.194,0,-.071,.043,1.064,.056,'!'+accent)
 if(id<6){let star=group(pack,d*.19,d*.36,-.14);stars.push(star);for(let k=0;k<2;k++)mesh(star,gemGeo,0,0,0,.014,.065,.012,"!#ffffff").rotation.z=k*1.57;continue}
 let count=id>=10?13:id>=8?9:5
 for(let j=0;j<count;j++){
 let y=(j/(count-1)-.5)*.98,x=d*.198
 let jewel=mesh(pack,gemGeo,x,y,-.111,.048,.058,.041,id===11?['#91caff','#ffffff','#94f8ff','#e6caff'][j%4]:accent)
 jewel.rotation.y=.43*j
 if(j%3===0){
 let glint=group(pack,x,y,-.165)
 for(let a of [0,Math.PI/2])mesh(glint,gemGeo,0,0,0,.012,.088,.01,'!#ffffff').rotation.z=a
 stars.push(glint)
 }
 }
 if(id>=9)mesh(pack,gemGeo,0,d*.48,-.126,.085,.081,.068,id===11?'#8ef4ff':accent)
 }
 return pack
}
const footShadow=new T.MeshBasicMaterial({color:0x0b0a18,transparent:true,opacity:.56,depthWrite:false})
const footRingGeo=new T.RingGeometry(.82,1,36)
const footRingMat=new T.MeshBasicMaterial({color:0x74f4e4,transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide})
function body(p,walk=true,gear=walk,root97=null){
 const design=safeStyle(p.design)
 const base83=design?.base83,customTop=!!design?.fit&&design.fit<40
 if(design)p={...p,...(design.fit===40?{hat:base83??1}:design.fit===41?{shoe:base83??12}:design.fit===0?{pants:base83??12}:{shirt:base83??design.fit})}
 let o=root97||new T.Group();if(!root97)scene.add(o)
 let torso=group(o,0,.83,0),legs=[],arms=[],face=group(torso,0,.89,0),hair=p.hair,col=design?.fit&&design.fit<40?design.color:clothing[p.shirt],sk=skin[p.skin],hat=palette[(p.shirt+3)%12]
 const f=!!p.sex,hc=hairColor(p),basic=p.shirt>=12&&p.shirt<17,fit=customTop&&base83==null&&design.fit===1?5:topCut83(p.shirt),pc=design?.fit===0?design.color:clothing[p.pants],sc=design?.fit===41?design.color:clothing[p.shoe],trim=p.shirt===11?dark:ivory
 const buildX=p.build83===1?.87:p.build83===2?1.135:1,buildZ=p.build83===1?.91:p.build83===2?1.09:1
 let w=f?.256:.292,hem=basic?(f?.071:.008):f?.19:.025
 const low=!!p.low83&&!(f&&[28,29].includes(p.pants))
 const bottom=p.shirt>=48&&p.shirt<56?.214+(p.shirt%3)*.035:fit===2?(f?.12:-.042):Math.min(hem,.14)
 const belt=low?Math.min(-.087,bottom-.116):.093
 cyl(torso,0,.62,0,.132,.23,.125,sk)
 ball(torso,0,.15,0,f?.239:.29,.26,.165,sk)
 ball(torso,0,low?belt-.081:.022,0,f?.289:.295,low?.142:.158,.186,pc)
 if(low){
 const band=validDye(p.bandTint85)?p.bandTint85:bands83[p.band83]||bands83[0]
 const start=belt+.03,end=bottom+.018,bw=f?.258:.278
 cyl(torso,0,(start+end)/2,0,bw,end-start,.176,'#343344')
 cyl(torso,0,start+.03,0,bw+.004,.061,.182,band)
 for(const edge of [.008,.052])cyl(torso,0,start+edge,0,bw+.006,.003,.184,ivory)
 box(torso,0,start+.03,.185,.044,.022,.006,ivory)
 }
 cyl(torso,0,belt,0,f?.278:.298,.061,.188,dark)
 box(torso,0,belt,.191,.074,.045,.014,gold)
 let top=group(torso,0,0,0)

 mesh(top,jacketForm,0,(bottom+.57)/2,0,w+.032,.61-bottom,.224,col)
 ball(top,0,.51,0,w+.042,.138,.226,col)
 cyl(top,0,bottom+.015,0,w+.034,.048,.232,fit===1||fit===2?trim:col)
 cyl(top,0,.638,0,.166,.053,.146,basic||fit===5?col:trim)
 if(fit===2){
 ball(top,0,.596,-.165,.31,.18,.17,col)
 for(const d of [-1,1])link(top,[d*.085,.63,.15],[d*.068,.39,.241],.012,trim)
 box(top,0,bottom+.114,.208,.31,.112,.04,col)
 }
 if(fit===1||fit===3||fit===4){
 for(const d of [-1,1]){
 let side=ball(top,d*w*.67,(bottom+.593)/2,0,w*.49,(.606-bottom)*.52,.183,col)
 side.rotation.z=-d*.053
 }
 cyl(top,0,.6,0,.196,.108,.173,col)
 }
 top83(top,p,w,fit,col,trim,bottom,customTop)
 if(!customTop){
 if(!basic&&fit===0)for(let j=0;j<3;j++)box(top,-.068+j*.068,.427,.222,.042,.092,.017,trim).rotation.z=-.32
 if(fit===1)box(top,.191,.475,.192,.079,.071,.022,trim).rotation.z=.16
 if(p.shirt>=17&&p.shirt<24)couture(top,w,p,col,trim)
 if(p.shirt<40)localPatch(top,p)
 }
 torso.scale.set((f?.772:.806)*buildX,.98,.88*buildZ)
 face.position.y=.893
 features83(face,p,hc)
 face.scale.x/=buildX;face.scale.z/=buildZ
 mesh(face,p.face===5?jaw88:round,0,0,0,f?.245:.264,.278,.242,sk)
 if(hair<15||hair>=17){
 ball(face,0,.144,-.052,.281,.197,.272,hc)
 ball(face,0,.025,-.134,.264,.26,.168,hc)
 }else{
 let scalp=hair===16?'#'+new T.Color(sk).lerp(new T.Color(hc),.53).getHexString():sk
 ball(face,0,.073,-.027,f?.249:.269,.229,.249,scalp)
 if(hair===16)ball(face,0,.017,-.123,f?.219:.231,.208,.156,scalp)
 }
 hairShape83(face,p,hc)
 if(p.hat){
 let c=design?.fit===40?design.color:hatColors[p.hat],bucket=[6,9,11].includes(p.hat),knit=[4,5,7].includes(p.hat)
 cyl(face,0,.183,0,.326,.123,.322,c);ball(face,0,.246,0,.319,.16,.32,c)
 if(bucket)cyl(face,0,.129,0,.396,.044,.398,c)
 else if(knit)cyl(face,0,.172,0,.342,.112,.338,c)
 else ball(face,0,.13,.286,.265,.024,.209,c)
 if(design?.fit!==40)box(face,0,.20,.333,.093,.055,.018,[2,11].includes(p.hat)?dark:ivory)

 }
 if(hair===0&&!p.hat)for(let j=-2;j<=2;j++){let tuft=ball(face,j*.087,.166+.019*Math.sin(j*4),.171-.018*j*j,.086,.099,.076,hc);tuft.rotation.z=.45}
 if(hair===1&&!p.hat)ball(face,-.07,.166,.16,.214,.094,.115,hc).rotation.z=.34
 if(!p.hat&&(hair===2||hair===11))for(let j=0;j<10;j++)ball(face,.215*Math.cos(j*.628),.19,.202*Math.sin(j*.628),.127,.152,.131,hc)
 if([3,6,8,10,11].includes(hair))ball(face,0,hair===6?-.034:-.128,-.17,.298,hair===6?.262:.411,.172,hc)
 if(p.hat&&(hair===7||hair===9)){ball(face,0,.011,-.314,.139,.13,.142,hc);if(hair===7)ball(face,0,-.208,-.349,.106,.226,.118,hc)}else if(hair===7||hair===9){ball(face,0,.25,-.22,.161,.146,.138,hat);ball(face,0,.32,-.26,.183,.158,.17,hc);if(hair===7)ball(face,0,.016,-.337,.148,.366,.135,hc).rotation.x=.21}
 for(let d of [-1,1]){
 if(hair===5)ball(face,d*.235,p.hat?.017:.243,p.hat?-.204:-.059,.155,.167,.154,hc)
 if([3,6,8,10,11].includes(hair)){
 let length=hair===6?.187:hair===8?.29:.361
 ball(face,d*.242,.121-length,.03,.086,length+.07,.158,hc).rotation.z=d*.082
 if(hair===10||hair===11)for(let j=0;j<4;j++)ball(face,d*(.27+.04*Math.sin(j*2)),.03-j*.152,.122,.083,.139,.098,hc)
 }
 if(hair===12||hair===13){
 for(let j=0;j<6;j++)ball(face,d*(.247+.036*Math.sin(j*.76)),.143-j*.112,.065+j*.023,.061,.089,.074,j===4?gold:hc)
 if(hair===13)ball(face,d*.246,.134,-.218,.14,.225,.176,hc)
 }
 if(hair===14)ball(face,d*.29,.02,-.129,.131,.36,.149,hc).rotation.z=d*.23
 if(!p.hat&&hair<15&&hair>=3&&hair!==4&&hair!==6&&hair!==11)ball(face,d*.145,.187,.176,.154,.079,.072,hc).rotation.z=-d*.49
 if(!p.hat&&(hair===6||hair===8))box(face,d*.105,.174,.205,.205,.118,.074,hc).rotation.z=hair===8?-.24:0

 if(f){box(face,d*.14,-.049,.196,.065,.019,.027,'#db846f')}
 }
 mouth88(face,p,f?'#9b4649':'#6d3e38')
 if(p.face===3){
 let beard=['#251e22','#492d26','#663d30'][p.dye]||'#36292a'
 ball(face,0,-.21,.11,.141,.076,.092,beard)
 for(let d of [-1,1]){
 link(face,[d*.01,-.052,.242],[d*.088,-.074,.22],.018,beard)
 link(face,[d*.099,-.195,.154],[d*.186,-.137,.119],.041,beard)
 link(face,[d*.186,-.137,.119],[d*.236,-.043,.07],.027,beard)
 }}
 for(let d of [-1,1]){
 const glasses=p.eyes||0
 if(glasses){
 let tint=lenses[glasses]
 if(glasses===2)mesh(face,specFrame,d*.101,.009,.261,.084,.079,.078,tint)
 else{box(face,d*.104,.012,.253,.178,.092,.031,tint);box(face,d*.104,.034,.271,.102,.009,.004,'#abb3ca')}
 link(face,[d*.185,.029,.248],[d*.251,.018,.007],.011,tint)
 if(d===1)box(face,0,.026,.26,.06,.016,.016,tint)
 }
 let leg=group(o,d*.119,.844,0),shin=group(leg,0,-.365,0)
 const plain=p.pants>=12&&p.pants<17
 const shorts=[2,6,9,18].includes(p.pants),jog=[3,7,19].includes(p.pants),flare=f&&[1,5,22].includes(p.pants),boot=[1,2,6,9,19,21,23,40,42,44,46].includes(p.shoe)
 const wide=[41,43,45,47].includes(p.pants)?.148:plain?(f?.115:.129):flare?.122:jog?.133:f?.139:.145
 let cut=boot?.207:p.shoe===11||p.shoe>=21?.26:.296
 const drop85=low?.034-belt:0
 let ankle=p.pants===43?.182:low?.156:boot?.121:jog?.109:plain?.128:flare?.184:.153
 if(shorts)cyl(leg,0,-.182-drop85/2,0,.104,.405-drop85,.107,sk)
 {const th=mesh(leg,shorts?tube:taper,0,(shorts&&f?-.121:-.18)-drop85/2,0,wide,(shorts&&f?.29:.401)-drop85,.142,pc);if(!shorts)th.rotation.z=Math.PI}
 if(shorts){
 cyl(shin,0,-.083,0,.094,.19,.101,sk)
 cyl(shin,0,-(.138+cut)/2,0,.101,cut-.12,.109,ivory)
 cyl(shin,0,-.15,0,.102,.024,.112,sc)
 }else{
 let cloth=mesh(shin,plain?tube:taper,0,-(cut-.02)/2,0,boot?.138:ankle,cut+.02,boot?.152:ankle*1.04,pc)
 if(jog||boot)cloth.rotation.z=Math.PI
 cyl(shin,0,-cut+.008,0,ankle+.006,.034,ankle*1.1+.01,jog?dark:pc)
 if(p.pants===11||p.pants>=20&&p.pants<40)box(shin,d*ankle*.89,-cut/2,0,.019,cut-.04,.041,p.pants===11?dark:trim)
 }
 if([1,2,4,6,7,17,20,23].includes(p.pants)&&!flare){box(leg,d*.142,-.178,.042,.067,.142,.163,pc);box(leg,d*.149,-.121,.043,.074,.027,.17,dark)}
 else if(!shorts&&!plain&&p.pants<40)box(leg,d*wide,-.186-drop85/2,0,.013,.343-drop85,.041,p.pants===11?dark:trim)
 denim83(p,d,leg,shin,cut,ankle,pc,shorts)
 let foot=group(shin,0,-.39,0),shoeRoot=group(foot,0,.39,0)
 const basicShoe=p.shoe>=12&&p.shoe<17,sole=basicShoe?.045:p.shoe===11||p.shoe>=21?.081:.058
 let sx=f?.134:.145
 cyl(shin,0,-(cut+.397)/2,0,sx*.88,.405-cut,.142,sc)
 if(boot){cyl(shin,0,-cut-.021,0,sx,.045,.152,sc);box(shin,0,-.257,.149,.116,.028,.017,dark)}
 ball(shoeRoot,0,-.382,.056,sx,.088,.219,sc)
 mesh(shoeRoot,soleForm,0,-.478+sole/2,.066,sx+.006,sole,.224,p.shoe===2?dark:ivory)
 for(let h=0;h<3;h++)box(shoeRoot,0,-.301-h*.01,.126+h*.03,.126,.013,.019,basicShoe?sc:trim)
 sneaker83(p,d,shoeRoot,sx,boot)
 if(!basicShoe&&p.shoe<40)box(shoeRoot,d*sx*.94,-.367,.045,.013,.033,.145,p.shoe>=21?'!#9afaff':ivory).rotation.x=.25
 if(design?.fit===0)labBadge(leg,design);if(design?.fit===41)labBadge(shoeRoot,design);legs.push({leg,shin,foot})
 leg.scale.x=.80*Math.sqrt(buildX);leg.scale.z=.93*Math.sqrt(buildZ)
 foot.scale.x=1/Math.sqrt(buildX);foot.scale.z=1/Math.sqrt(buildZ)
 let arm=group(torso,d*(w+.014),.545,0),elbow=group(arm,d*.043,-.31,0),sleeve=customTop?design.sleeve:fit===1?trim:col
 arm.scale.set(.84,1.045,.84);if(fit===4)box(arm,d*.118,-.136,0,.026,.318,.05,dark)
 ball(arm,0,-.01,0,.112,.116,.136,sleeve)
 {const up=mesh(arm,taper,.023*d,-.14,0,.122,.318,.138,sleeve);up.rotation.z=Math.PI}
 cyl(arm,.023*d,-.256,0,.124,.036,.142,basic||fit===2?col:fit===1?col:trim)
 {const fo=mesh(elbow,taper,0,-.15,0,fit?.104:.072,.317,fit?.118:.078,fit?sleeve:sk);fo.rotation.z=Math.PI}
 if(fit===6){
 for(const y of [-.07,-.213])cyl(arm,.018*d,y,0,.143,.133,.154,col)
 for(const y of [-.048,-.184])cyl(elbow,0,y,0,.13,.124,.14,col)
 }
 if(p.shirt>=40){
 const accent=accent83(p.shirt,trim)
 cyl(arm,.021*d,-.17,0,fit===6?.146:.126,.046,fit===6?.158:.146,accent)
 }
 if(!basic)cyl(elbow,0,-.264,0,fit?.104:.08,.051,fit?.118:.081,fit?col:dark)
 ball(elbow,0,-.323,0,.081,.093,.09,sk);arms.push({arm,elbow})
 }
 if(!customTop)detail83(top,arms,legs,p,w,col,trim,fit,bottom,pc)
 if(design?.fit===40)labBadge(face,design);else if(design?.fit&&design.fit<40)labBadge(top,design)
 style88(p,torso,top,legs,col,pc,w,bottom);jewelLook(customTop?{...p,shirt:12}:p,face,top,arms);let pack=keyboardPack(torso,p.case,walk&&gear)
 pack.scale.x/=buildX;pack.scale.z/=buildZ
 let shadow=ball(o,0,.065,0,.38,.005,.255,dark)
 shadow.material=footShadow
 let ring=null
 if(walk){ring=new T.Mesh(footRingGeo,footRingMat);ring.rotation.x=-Math.PI/2;ring.position.set(0,.04,0);ring.scale.set(.43,.34,1);ring.visible=true;o.add(ring)}
 skipHidden81(o)
 return {o,torso,face,arms,legs,pack,shadow,ring,phase:0}
}
function shineGear(pack,t){
 const {skin,stars}=pack.userData
 if(!stars)return
 stars.forEach((g,i)=>{
 let phase=t*(2.8+skin%5*.45)+i*2.4
 g.scale.setScalar(.18+1.45*((1+Math.sin(phase))*.5)**4)
 g.rotation.z=t*.94+i
 })
}
function animate(a,speed,time,action=0){
 if(a.bite94){a.arms[1].arm.rotation.set(0,0,0);a.arms[1].elbow.rotation.set(0,0,0);a.bite94=false}
 if(a.pack.visible)shineGear(a.pack,time)

 let w=Math.min(1,speed/2.6);a.phase+=(speed>5.1?Math.min(17,speed*2.4):speed*4.9)*delta;let f=Math.sin(a.phase)*w
 a.torso.position.y=.83+.037*w*Math.abs(f)+.009*Math.sin(time*2)+.035*action
 a.torso.rotation.y=.14*f;a.torso.rotation.x=.1*w+.095*action;a.face.rotation.x=.095*action
 for(let i=0;i<2;i++){let u=a.legs[i],m=i?1:-1;u.leg.rotation.x=f*m*.55;u.shin.rotation.x=.08+Math.max(0,-m*Math.cos(a.phase))*.68*w
 let h=a.arms[i];h.arm.rotation.x=-f*m*.45-(action?.67+.31*action*m:.07);h.elbow.rotation.x=action?-1.14:-.21}
}
function pedestrian(a,meters,t,action){
 const stride=.60
 a.phase=(a.phase+meters/(2*stride))%1
 const motion=Math.min(1,meters/(delta||.016)/.68)
 const hip=.844-motion*(.011+.066*(Math.cos(a.phase*2*Math.PI)**2))
 a.torso.position.y=hip-.014+.008*Math.sin(t*2)+action*.035
 a.torso.rotation.y=.12*Math.cos(a.phase*Math.PI*2)*motion
 a.torso.rotation.x=.047*motion+.08*action
 for(let i=0;i<2;i++){
 const {leg,shin,foot}=a.legs[i],arm=a.arms[i]
 let cycle=(a.phase*2+i)%2,swing=cycle>=1,s=cycle%1
 let z=stride*(swing?s*s*(3-2*s)-.5:.5-s)*motion
 let y=hip-.09-(swing?.115*Math.sin(Math.PI*s)*motion:0)
 let dist=clamp(Math.hypot(z,y),.05,.75499)
 let knee=Math.acos(clamp((dist*dist-.365**2-.39**2)/(2*.365*.39),-1,1))
 leg.position.y=hip
 leg.rotation.x=-Math.atan2(z,y)-Math.atan2(.39*Math.sin(knee),.365+.39*Math.cos(knee))
 shin.rotation.x=knee
 foot.rotation.x=-leg.rotation.x-knee
 arm.arm.rotation.x=z*1.21-.07-action*.66
 arm.elbow.rotation.x=-.19-action*.9
 }
}
function stroll(a,j,attend,t){
 let o=a.o,c=o.position,host={x:px,z:pz,y:yaw}
 let best=attend?Math.hypot(c.x-px,c.z-pz):Infinity
 for(let p of peers.values())if(p.aud>j&&p.m.o.parent===scene){let range=Math.hypot(c.x-p.x,c.z-p.z);if(range<best){host={x:p.x,z:p.z,y:p.yaw-Math.PI};best=range;attend=true}}
 if(!a.route)a.route={dir:j%2?-1:1,lane:2.15+(j%4)*.83,pace:1.08+.115*(j%5),rest:0}
 let r=a.route,angle=(j%4-1.5)*.48+host.y,len=j<4?3.3:4.6
 if(!attend&&c.x*r.dir>(place===5?25.7:39.7)){r.rest=t+1.3+.21*j;r.dir*=-1}
 let tx=attend?clampX(host.x-Math.sin(angle)*len):(place===5?26:40)*r.dir,tz=attend?clampZ(host.z-Math.cos(angle)*len):r.lane
 if(!attend&&place<3&&j===1&&Math.floor(t/28)%2===0){
 if(!r.bench)r.bench=obstacles.filter(b=>b[3]===.75).sort((a,b)=>Math.abs(a[0]-c.x)-Math.abs(b[0]-c.x))[0]
 if(r.bench){tx=r.bench[0];tz=-3.87}
 }else r.bench=null
 if(!attend&&!r.bench){walkSchedule(a,j,t,r,c);tx=r.dest;tz=r.lane}if(place===5)tx=clamp(tx,-26,26)
 let dx=tx-c.x,dz=tz-c.z,d=Math.hypot(dx,dz),listen=attend&&d<.16
 let target=listen?Math.atan2(host.x-c.x,host.z-c.z):Math.atan2(dx,dz)
 let diff=Math.atan2(Math.sin(target-o.rotation.y),Math.cos(target-o.rotation.y))
 if(attend||t>r.rest-.64)o.rotation.y+=clamp(diff,-delta*5,delta*5)
 let goal=listen||(!attend&&t<r.rest)?0:Math.min(attend?1.85:r.pace,d*3.2)*Math.max(0,Math.cos(diff))
 r.speed=(r.speed||0)+clamp(goal-(r.speed||0),-delta*5,delta*3)
 let step=Math.min(d,r.speed*delta)
 c.x+=step*Math.sin(o.rotation.y);c.z+=step*Math.cos(o.rotation.y)
 // Keep pedestrian materials opaque. Steer clear instead of hiding at contact.
 function avoid(x,z,radius){
  let dx=c.x-x,dz=c.z-z,d=Math.hypot(dx,dz)
  if(d>=radius)return
  if(d<.001){dx=0;dz=j%2?.001:-.001;d=.001}
  const push=Math.min(delta*4.6,radius-d+.001)
  c.x=clampX(c.x+push*dx/d);c.z=clampZ(c.z+push*dz/d)
 }
 for(let other of walkers)if(other!==a)avoid(other.o.position.x,other.o.position.z,.78)
 for(let p of players)avoid(p.x,p.z,1.02)
 avoid(px,pz,playing?1.85:1.04)
 const vx=Math.sin(heading),vz=Math.cos(heading),ahead=(c.x-px)*vx+(c.z-pz)*vz,side=(c.x-px)*vz-(c.z-pz)*vx
 if(ride&&boardSpeed>4&&ahead>0&&ahead<3.6&&Math.abs(side)<1&&!r.dodge){r.dodge=t+.57;r.side=Math.sign(side)||1;r.vx=vz;r.vz=-vx}
 if(r.dodge){
 const u=clamp(1-(r.dodge-t)/.57,0,1),s=Math.sin(pi*u)
 c.x=clampX(c.x+s*r.side*r.vx*delta*3.7);c.z=clampZ(c.z+s*r.side*r.vz*delta*3.7)
 a.torso.rotation.z=-s*.22*r.side;a.arms[0].arm.rotation.z=-s*1.4
 if(u>=1)r.dodge=0
 }
 let range=Math.hypot(c.x-px,c.z-pz)
 o.visible=range<15
 a.arms[1].arm.rotation.z=0;pedestrian(a,step,t,0)
 if(o.visible&&range<5&&r.resident)tag(c.x,2.12,c.z,r.resident,'#ffe6b9');if(a.dog){a.dog.visible=o.visible;a.dog.position.set(c.x+.73*Math.cos(o.rotation.y),.025,c.z-.73*Math.sin(o.rotation.y));a.dog.rotation.y=o.rotation.y;petMotion(a.dog,t,r.speed)}
 if(r.hello>t&&!attend){o.rotation.y=Math.atan2(px-c.x,pz-c.z);a.arms[1].arm.rotation.z=2.41+.18*Math.sin(t*7)}
 if(r.bench&&d<.2){o.rotation.y=0;a.torso.position.y=.55;for(let l of a.legs){l.leg.position.y=.55;l.leg.rotation.x=-1.42;l.shin.rotation.x=1.52}}

 const beat=(running?(ac.currentTime-origin)*tempo/60:linked?jamNow()*tempo/60000:t*tempo/60)*Math.PI*2+j*.13
 const feel=r.feel=(r.feel||0)+(Number(listen)-(r.feel||0))*Math.min(1,delta*6)
 let dip=(1+Math.cos(beat))*.5*feel
 a.face.rotation.x=.128*dip
 a.torso.rotation.z=.042*Math.sin(beat*.5)*feel;if(r.dodge){let s=Math.sin(pi*clamp((r.dodge-t)/.57,0,1));a.torso.rotation.z=-s*.27*r.side;a.arms[0].arm.rotation.z=-s*1.55}else a.arms[0].arm.rotation.z=0
 a.torso.position.y-=.026*dip
 for(let arm of a.arms)arm.elbow.rotation.x-=.095*dip
}
function animalModel(i){let o=group(scene),cat=[3,4,5,9,11].includes(i),bunny=i===6||i===7,c=['#d8954f','#f8f4eb','#784833','#e99847','#282535','#d3bca7','#fff3eb','#b2673e','#edb76c','#758698','#34343e','#fff4de'][i],e=i===5?'#382933':c
 o.userData.ears=[];o.userData.paws=[];ball(o,0,.26,0,.195,.191,.307,c);ball(o,0,.438,.242,.22,.211,.217,e)
 for(let d of [-1,1]){if(!bunny)mesh(o,i===2||i===1?round:cone,d*.15,i===2||i===1?.42:.627,.223,.09,.17,.089,i===1?dark:e);ball(o,d*.091,.46,.426,.031,.032,.023,i===4?'#ffee80':dark)
 for(let a of [-1,1])o.userData.paws.push(cyl(o,d*.1,.13,a*.16,.056,.21,.056,c))}
 ball(o,0,.36,.43,.084,.059,.063,ivory);ball(o,0,.38,.488,.027,.021,.018,dark)
 if(i===1)for(let j=0;j<4;j++)ball(o,Math.sin(j*2)*.14,.39,j*.09-.2,.064,.061,.062,dark)
 if(i===2)for(let k=0;k<5;k++)ball(o,.14*Math.cos(k*1.25),.58,.241+.1*Math.sin(k*1.25),.09,.09,.09,c)
 if(bunny)for(let d of [-1,1]){
 const ear=group(o,d*.092,.572,.23);ear.rotation.z=d*(i===6?-.16:-.49)
 ball(ear,0,.183,0,.073,.222,.065,c);ball(ear,0,.18,.044,.041,.173,.03,'#f7acb4');o.userData.ears.push(ear)
 ball(o,d*.12,.18,-.15,.12,.14,.14,c)
 }
 if(cat||bunny){
 for(let d of [-1,1]){
 for(let j=-1;j<=1;j++)link(o,[d*.061,.37,.46],[d*(bunny?.215:.29),.38+j*.044,.472],.0045,'#fcf4dc')
 ball(o,d*.091,.46,.443,.015,.027,.011,cat?'#99ded2':'#392537')
 if(cat)mesh(o,cone,d*.15,.635,.273,.049,.114,.035,'#edaa9b')
 }
 ball(o,0,.388,.497,.021,.016,.015,'#e68a94')
 if(i===3||i===11)for(let j=-1;j<=1;j++)ball(o,j*.063,.586,.371,.023,.063,.022,i===3?'#b95623':j?'#262530':'#dc8338')
 }else{
 ball(o,0,.36,.462,.12,.082,.096,ivory);ball(o,0,.397,.541,.049,.034,.03,dark)
 ball(o,0,.302,.525,.033,.04,.019,'#ed8097')
 if(i===10||i===8)ball(o,0,.48,.441,.046,.13,.023,ivory)
 }
 const tail=o.userData.tail=group(o,0,.29,-.24)
 if(bunny)ball(tail,0,.04,-.084,.111,.11,.11,ivory)
 else if(cat){link(tail,[0,0,0],[.1,.29,-.21],.038,e);link(tail,[.1,.29,-.21],[.14,.52,-.15],.033,e);ball(tail,.14,.52,-.15,.042,.044,.04,ivory)}
 else{link(tail,[0,0,0],[.09,.18,-.22],.065,c);ball(tail,.09,.18,-.22,.081,.075,.084,ivory)}
 return o}

// JJ:AM Remaster: 2-head chibi puppies & kittens gathered around Gangmul in Chiang Mai.
function babyAnimalModel(i){
 const o=group(scene),cat=[3,4,5,9,11].includes(i),bunny=i===6||i===7
 const c=['#d8954f','#f8f4eb','#784833','#e99847','#2b2838','#d3bca7','#fff3eb','#b2673e','#edb76c','#758698','#34343e','#fff4de'][i]||'#d8954f'
 const darkc=shade83(c,.72),lightc=i===1?'#ffffff':'#f5e6cf'
 o.userData.ears=[];o.userData.paws=[]
 // Round baby body + big head (head is ~half the total height)
 ball(o,0,.172,0,.152,.138,.176,c)
 ball(o,0,.186,.085,.112,.1,.1,lightc)
 // Little paws: petMotion pins their y to .13, so keep that anchor
 for(let d of [-1,1])for(let a of [-1,1])o.userData.paws.push(cyl(o,d*.086,.13,a*.115,.045,.17,.045,d===a?c:darkc))
 ball(o,0,.425,.012,.216,.203,.196,c)
 // Muzzle & big glossy eyes
 ball(o,0,.375,.178,.092,.068,.07,cat?lightc:lightc)
 ball(o,0,.398,.236,.025,.02,.018,'#2a1c26')
 for(let d of [-1,1]){
  ball(o,d*.086,.45,.183,.037,.045,.027,'#1b1726')
  ball(o,d*.076,.468,.204,.012,.014,.01,'#ffffff')
  ball(o,d*.096,.432,.202,.012,.01,.008,'#fff3de')
  if(cat){const ear=mesh(o,cone,d*.128,.59,.03,.064,.12,.052,c);ear.rotation.z=-d*.2;mesh(o,cone,d*.128,.582,.064,.034,.072,.026,'#f3a4aa').rotation.z=-d*.2;o.userData.ears.push(ear)}
  else{const ear=ball(o,d*.176,.5,.02,.072,.135,.066,d===1&&i===2?darkc:c);ear.rotation.z=d*.34;o.userData.ears.push(ear)}
 }
 if(i===1)for(let k=0;k<3;k++)ball(o,Math.sin(k*2.2)*.115,.49+k*.03,-.13,.055,.05,.05,darkc)
 if(i===2){ball(o,0,.545,0,.115,.085,.11,c);ball(o,0,.5,.08,.15,.11,.13,c);ball(o,-.12,.48,.03,.075,.075,.075,c);ball(o,.12,.48,.03,.075,.075,.075,c)}
 if(i===3)for(let k=-1;k<=1;k++)ball(o,k*.07,.59,.02,.024,.07,.022,shade83(c,.72))
 if(i===4){ball(o,0,.36,.19,.07,.05,.055,'#f4efe6');ball(o,0,.445,.017,.217,.19,.195,'#2b2838')}
 if(i===5){for(let d of [-1,1])ball(o,d*.11,.42,.12,.11,.13,.1,'#8a7568')}
 const tail=o.userData.tail=group(o,0,.17,-.15)
 if(cat){link(tail,[0,0,0],[.07,.2,-.15],.03,darkc);link(tail,[.07,.2,-.15],[.12,.36,-.1],.027,darkc);ball(tail,.12,.36,-.1,.036,.038,.034,lightc)}
 else{link(tail,[0,0,0],[.08,.12,-.14],.045,darkc);ball(tail,.08,.12,-.14,.06,.055,.06,lightc)}
 return o
}
function petMotion(o,t,speed=0){
 const w=Math.min(1,speed*.35)
 o.userData.tail.rotation.y=.79*Math.sin(t*6)
 o.rotation.z=.04*Math.sin(t*3)+w*.075*Math.cos(t*12)
 o.userData.paws.forEach((p,j)=>{let f=Math.sin(t*13)*(j===1||j===2?1:-1)*w;p.rotation.x=.66*f;p.position.y=.13+Math.max(0,f)*.065})
}
const routes=[[-36,-12],[-24,9],[-12,-13],[0,-1],[12,9],[24,-2],[36,8]]
const bandNames=[['Blue','Moses','June','Kilo','Ivy','Dusty','Sol'],['Haru','Ren','Yuki','Rin','Sora','Mio','Sho'],['Nok','Mai','Dao','Pim','Niran','강물이','Lek']]
let delta=.02,activeBus=null,streetClock=0,streetStep=0,streetGain=null,stageName='',recoveryTime=0,localAmbient
function profileAt(j){return {...npcLook83(j,place),case:j%12,skin:(j+place)%5,sex:j%2,hair:(j*7+place)%15,dye:(j*5+place)%12,fit:j%4,face:j%2?j%3:(j+1)%4}}
let turnLook=0,studio=new T.Scene(),lens=new T.PerspectiveCamera(38,1,.05,20)
// Character custom camera presets: [focus height on the model, visible height in metres]
let lookViews={all:[1.02,2.79],head:[1.80,.95],top:[1.18,1.24],bottom:[.52,1.02],shoes:[.22,.82]},lookAnim=null
let lamp=new T.DirectionalLight(0xfff1dd,1.12);lamp.position.set(3,5,6)
studio.add(lamp,new T.HemisphereLight(0xfffaff,0xe6bdad,1.16))
let showroom
function makeBoutique(){
 const root=group(studio),room=group(root),wood='#975d42',steel='#292733',brass='#cb9359',light='!#ffe4a4',wall='#443536'
 box(room,0,2,-1.65,34,9,.15,wall)
 for(let j=-30;j<=30;j++){
 box(room,j*.32,-.06,0,.313,.1,12,[wood,'#85543d','#99684d','#89533b'][Math.abs(j)%4])
 box(room,j*.34,1.85,-1.548,.33,4,.05,j%2?'#493537':'#503939')
 }
 for(let h of [.12,2.54,3.05])box(room,0,h,-1.45,22,.11,.14,steel)
 box(room,0,2.49,-1.39,22,.022,.036,light)
 for(let d of [-1,1]){
 box(room,d*.77,1.32,-1.4,.069,2.53,.2,wood)
 box(room,d*.73,1.32,-1.27,.018,2.37,.03,light)
 }
 box(room,0,1.3,-1.45,1.38,2.46,.1,'#292637')
 for(let j=-4;j<=4;j++)box(room,j*.15,1.27,-1.39,.018,2.34,.043,'#62423c')
 for(let j=0;j<3;j++)cyl(room,0,j*.018,0,1.06-j*.035,.02,.88-j*.025,[steel,brass,'#393340'][j])
 // Rail, hangers and folded cuffs.
 for(let x of [-3.59,-.86])cyl(room,x,1.23,-.94,.029,2.46,.029,brass)
 box(room,-2.23,2.26,-.94,2.78,.049,.05,brass)
 for(let j=0;j<6;j++){
 let x=-1.17-j*.42,z=-.93-j*.04,c=['#ca5935','#ede1c4','#346c6f','#303447','#df9f43','#874354'][j]
 let hanger=group(room,x,2.26,z);hanger.rotation.y=-.64
 link(hanger,[0,0,0],[0,-.11,0],.013,ivory)
 for(let d of [-1,1]){
 link(hanger,[0,-.1,0],[d*.29,-.26,0],.022,wood)
 let sl=box(hanger,d*.264,-.44,0,.155,.46,.17,c);sl.rotation.z=d*.21
 box(hanger,d*.31,-.654,0,.15,.044,.173,ivory)
 }
 box(hanger,0,-.58,0,.453,.78,.19,c)
 ball(hanger,0,-.203,0,.106,.056,.111,steel)
 box(hanger,0,-.46,.102,.17,.053,.009,j===1?steel:ivory)
 }
 for(let h of [.21,.58,.95])box(room,-2.25,h,-1.06,2.84,.066,.69,wood)
 for(let j=0;j<5;j++)for(let row=0;row<2;row++){
 let x=-1.2-j*.51,y=.29+row*.37
 let shoe=group(room,x,y,-.86);shoe.rotation.y=.38
 box(shoe,0,0,0,.39,.054,.175,ivory)
 ball(shoe,.004,.063,0,.205,.083,.091,palette[(j+2+row*3)%12])
 box(shoe,.09,.103,0,.139,.119,.171,palette[(j+2+row*3)%12])
 }
 // A wall of instruments and vinyl.
 for(let j=0;j<3;j++){
 let g=group(room,1.08+j*.53,1.26,-1.18),c=['#d68d44','#c64538','#3a9c93'][j];g.rotation.z=-.09
 for(let d of [-1,1]){ball(g,d*.08,0,0,.142,.183,.069,c);ball(g,d*.058,.197,0,.116,.122,.063,c)}
 box(g,0,.55,0,.075,.71,.065,steel);box(g,0,.96,0,.11,.205,.07,c)
 ball(g,0,.1,.067,.073,.073,.014,steel)
 for(let k=0;k<7;k++)box(g,0,.32+k*.073,.039,.079,.009,.012,brass)
 for(let d of [-1,1])link(g,[d*.017,-.062,.085],[d*.017,.91,.055],.004,ivory)
 box(g,0,-.067,.08,.131,.03,.025,steel)
 }
 for(let row=0;row<2;row++){
 let keys=group(room,1.6,.35+row*.424,-1.07);keys.rotation.x=-.28
 box(keys,0,0,0,1.62,.35,.16,row?'#923f34':steel)
 for(let j=0;j<18;j++){let x=-.686+j*.08;box(keys,x,-.039,.094,.073,.2,.031,ivory)
 if(![2,6].includes(j%7))box(keys,x+.04,.007,.124,.042,.112,.033,dark)}
 box(room,1.6,.147+row*.424,-1.1,1.76,.047,.58,wood)
 }
 for(let d of [-1,1])for(let j=0;j<3;j++)for(let k=0;k<3;k++){
 let x=d*(3.99+j*.76),y=.65+k*.74
 box(room,x,y,-1.31,.68,.68,.043,palette[(j+4*k)%12])
 for(let n=0;n<2;n++)cyl(room,x,y,-1.263+n*.024,n?.085:.274,.025,n?.085:.274,n?brass:steel).rotation.x=1.57
 }
 for(let x of [-2.63,-1.16,1.2,2.6]){
 cyl(room,x,2.95,-.63,.012,.77,.012,steel)
 mesh(room,taper,x,2.62,-.63,.154,.166,.154,steel)
 cyl(room,x,2.529,-.63,.143,.025,.143,light)
 }
 let c=document.createElement('canvas');c.width=768;c.height=152
 let ctx=c.getContext('2d');ctx.fillStyle='#211a20';ctx.fillRect(0,0,768,152);ctx.textAlign='center';ctx.fillStyle='#ffda86';ctx.font='900 italic 118px Arial';ctx.shadowColor='#ff7d32';ctx.shadowBlur=19;ctx.fillText('JJ:AM',384,118)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 let badge=new T.Mesh(new T.PlaneGeometry(1.66,.33),new T.MeshBasicMaterial({map}));badge.position.set(0,2.74,-1.13);root.add(badge)
 optimize(room,root)
 return root
}
function showModel(p){if(model)studio.remove(model.o);model=body(p,true,unlocked('piano')||p.case!==me.case);studio.add(model.o);model.o.position.set(0,0,5);resize3()}
function refreshPet(){
 const old=pet
 pet=me.pet&&!me.hidePet?dressAnimal(animalModel(me.pet.type),me.pet.wear):null
 if(old){if(pet)pet.position.copy(old.position);old.removeFromParent()}
 else if(pet)pet.position.set(px+.6,0,pz)
}
function replaceHero(){if(hero)scene.remove(hero.o);hero=body(me,true,unlocked('piano'));hero.pack.visible=unlocked('piano');refreshPet();document.documentElement.style.setProperty('--edgeSkin',me.case>=13?gearColor[me.case]:me.case>=4?gemColors[me.case-4]:palette[me.case]);document.documentElement.style.setProperty('--glintTime',(4.8-(me.case%6)*.37)+'s');document.body.dataset.jewel=me.case>=4?'yes':'no'}
function addSpot(x,z,n,type){let v={x,z,n,type};spots.push(v);return v}
function loadCity(){
 resetMove();build(place);replaceHero();quietBand();ambientLoop();caveAudio();startWeather();if(place===13)return;if(place===11)return clubSpots();if((place===8||place===9||place===11))return indoors()
}
function populate(){if(place===14)venues78();else storySpots();if(place===10)clubStreet();
 if(place===5)roomSpot(0,-15,"Echo Cave",()=>enter(9));if(place!==14&&cuts[place])salonSpot();if(place===6)addSpot(doorX,doorZ,'Bondi · '+tr('옷 상점','Store'),'shop');if(place<5){
 const clerk=addSpot(-6,11.58,'SOSA · LP','lp')
 clerk.a=body({...profileAt(3),hat:2,eyes:3,shirt:46,pants:40},false);clerk.a.o.position.set(-7.2,0,11.14);clerk.a.o.rotation.y=Math.PI;clerk.bpm=78
 addSpot(doorX,doorZ,tr('악기 · 옷 상점','Store'),'shop')}
 ;(place===14?routes78:routes).forEach(([x,z],j)=>{if(place===10){if(j!==2&&j!==3)return;x=j===2?-12:24;z=j===2?-13:8}if(place===5){if(j===0||j===6)return;if(j===3)z=-5}
 let a=body(place===2&&bandNames[place][j]==='강물이'?gangmulLook83():place===10?{...profileAt(j),shirt:0,pants:0}:profileAt(j),false),kind=place===5?2+j%2:[0,1,2,3,4,5,6][(j+place*2)%7],name=bandNames[place][j],o=a.o
 o.position.set(x,.026,z);if(place===14)o.rotation.y=Math.atan2(-x,-z);else if(z>5)o.rotation.y=Math.PI
 let set=group(o,0,0,.51),timbre=([0,10,29,133,165,157,4])[kind]
 if(place===10){kind=1;cyl(set,.29,1.45,-.19,.04,.35,.04,dark);ball(set,.29,1.65,-.19,.074,.083,.074,ivory)}
 else if(place===5){for(let n=-4;n<=4;n++)cyl(set,n*.104,.94,0,.049,.32+.04*n,.049,n%2?'#d78a42':'#f3d485').rotation.x=.85}
 else if(kind===0){for(let d of [-1,1]){cyl(set,d*.35,.724,0,.22,.29,.22,'#ac4940');cyl(set,d*.35,.88,0,.226,.024,.226,ivory);cyl(set,d*.66,.6,.1,.02,1.2,.02,dark);cyl(set,d*.66,1.2,.1,.254,.034,.254,gold);link(a.arms[(d+1)/2].elbow,[0,-.29,0],[0,-.63,.12],.016,ivory)}
 cyl(set,0,.379,.19,.37,.38,.37,dark).rotation.x=1.57;cyl(set,0,.379,.39,.36,.03,.36,ivory).rotation.x=1.57}
 else if(kind===3||kind===4){let neck=group(set,0,.935,-.17);neck.rotation.z=.37;ball(neck,-.24,0,0,.315,.309,.12,kind===3?'#bd6733':'#486f86');box(neck,.29,0,0,1,.106,.077,dark);box(neck,.84,0,0,.17,.144,.08,ivory);for(let k=0;k<4;k++)box(neck,.21,k*.019-.027,.128,1.12,.007,.008,ivory)}
 else{box(set,0,.872,0,1.15,.119,.418,palette[j+3]);for(let d of [-1,1])link(set,[d*.42,0,0],[-d*.42,.85,0],.029,dark)
 if(kind===1){for(let k=0;k<16;k++)box(set,(k%4-1.5)*.12,.947,(Math.floor(k/4)-1.5)*.092,.111,.03,.08,k%3?'#ef995f':ivory)}
 else for(let k=0;k<13;k++)box(set,(k-6)*.078,.955,0,.07,.049,.29,kind===5?gold:ivory)}
 let sp=addSpot(x,z,name,'npc');Object.assign(sp,{a,kind,timbre,j,bpm:[88,94,79,100,74,85,96][j]+place,ref:0});streetAt(sp,Date.now()/1000);players.push(sp)
 })
 for(let j=0;j<(place===5?3:10);j++){let a=body(profileAt(7+j),false);a.o.position.set((place===5?.65:1)*(-36+8*j),0,2.15+j%4*.83);a.o.rotation.y=(j%2?-1:1)*Math.PI/2;districtCostume(a,j);walkers.push(a)}
 if(place===2){
 roomSpot(30,11.3,'🐾 PAW CLUB · '+tr('펫샵','Pet shop'),()=>pawPanel(true))
 let cs=addSpot(-26,-18,'cos','fish');cs.a=body(profileAt(11),false);cs.a.o.position.set(-26,0,-18.1);cs.a.o.rotation.y=Math.PI
 link(cs.a.o,[.4,.84,.25],[.4,2.1,2.5],.028,'#633b22');link(cs.a.o,[.4,2.1,2.5],[.4,-.09,2.8],.005,ivory)
 fish=group(scene,-25.8,0,-20.9);ball(fish,0,0,0,.3,.15,.12,'#ffad41');mesh(fish,cone,.29,0,0,.16,.22,.11,'#ffd56d').rotation.z=1.57
 for(let k=0;k<6;k++){let a=babyAnimalModel(k);a.position.set(24+Math.cos(k*.57+ .18)*1.58,0,-1.2+Math.sin(k*.57+.18)*1.14);a.rotation.y=Math.PI+.35*Math.sin(k*1.9);a.scale.setScalar(.92+((k*7)%3)*.045);animal.push(a)}
 }
}
function quietBand(){busBars=[];lastBusLabel="";$("busGuide").hidden=true;if(streetGain){streetGain.gain.cancelScheduledValues(ac.currentTime);streetGain.gain.setTargetAtTime(0,ac.currentTime,.009);let old=streetGain;setTimeout(()=>old.disconnect(),45)}streetGain=activeBus=null}
function ambientLoop(){localAmbient?.stop();if(place===3||place===11||!ac)return
 let b=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate),a=b.getChannelData(0),p=0;for(let j=0;j<a.length;j++){let t=j/ac.sampleRate;p=p*.971+(Math.random()-.5)*.025;a[j]=p*(.46+.23*Math.sin(t*pi*.4))+(place===2?.05*Math.sin(16300*t+17*Math.sin(103*t))*Math.max(0,Math.sin(t*pi*.6))**80:0)}
 localAmbient=ac.createBufferSource();localAmbient.buffer=b;localAmbient.loop=true;let v=ac.createGain();v.gain.value=prefs.env;localAmbient.connect(v).connect(monitor74(ac));localAmbient.start();localAmbient.bus=v}
const distance=a=>Math.hypot(px-a.x,pz-a.z)
// Each arrangement lasts two complete eight-bar passes.
const streetCharts=[
 [[0,0],[-3,1],[-7,0],[-5,7],[0,0],[-3,1],[2,1],[-5,7]],
 [[0,1],[-5,7],[-9,0],[-2,7],[0,1],[3,0],[-4,0],[-5,7]],
 [[-7,0],[-5,7],[-8,1],[-3,1],[-7,0],[-5,7],[0,0],[0,0]],
 [[-3,1],[-7,0],[0,0],[-5,7],[-3,1],[-8,1],[-7,0],[-5,7]],
 [[2,1],[-5,7],[0,0],[-3,1],[2,1],[-5,7],[-8,1],[-3,7]],
 [[0,1],[-2,0],[-4,0],[-5,7],[0,1],[3,0],[-2,0],[-5,7]]
]
const timbrePool=[[1,2,4,7,0,6],[10,11,101,103,105,109],[0,30,1,34,3,38],[135,133,134,136,139,138],[165,5,169,77,175,81],[159,157,158,161,162,163],[41,4,47,50,7,52]]
// Parts 0–5 belong to older saved loops. A new side lasts 48 three-minute slots.
const streetPeriod=180,streetCount=48
const grooveSteps=[
 [0,3,6,10,12],[0,4,7,11,14],[0,2,5,8,13],[0,6,8,10,15],
 [0,3,7,9,14],[0,4,8,12,14],[0,2,6,11,13],[0,5,8,11,15]
]
const hooks=[[0,2,1,3,2],[3,2,0,1,2],[0,1,2,1,0],[2,0,3,1,0],[1,3,2,0,2],[0,2,3,2,1],[3,1,0,2,1],[2,1,3,0,1]]
const sideNames=['Velvet','Static','Slow','Midnight','Paper','Amber','Blue','Last']
const sideEnds=['Transit','Bloom','Radio','Drift','Weather','Echo']
function sideIndex(a){return (a.part-6+(a.city??place)*7+a.j*13)%48}
function sideTitle(a){if(a.part<6)return '';let u=sideIndex(a);return sideNames[u%8]+' '+sideEnds[Math.floor(u/8)]+' · '}
function sideChart(a){
 const v=(a.part+a.city*2+a.j)%6
 if(a.part<6)return streetCharts[v]
 const u=sideIndex(a),s=Math.floor(u/6)
 return streetCharts[v].map((_,b)=>{
 let [r,c]=streetCharts[v][(b+s)%8]
 if(a.kind===1&&a.timbre>=101&&a.city!==10)c=a.timbre-101
 else if((s+b)%3===1)c=c===0?2:c===1?3:c
 return [r,c]
 })
}
function streetSet(a,part){
 a.city??=place
 const v=(part+a.city*2+a.j)%6
 a.part=part
 const u=sideIndex(a),s=Math.floor(u/6)
 a.timbre=a.city===5?127+u%2:timbrePool[a.kind][(v+2*s)%6]
 a.chart=sideChart(a)
 a.transpose=[0,-2,2,-3,1,-1][(v+a.city+s)%6]
 a.bpm=(a.city===10?[84,97,88,101,81,93]:[[86,110,76,100,82,95],[98,116,88,106,92,120],[76,94,82,102,72,89]][a.city%3])[v]+(s*3+a.j)%7-3
}
function streetAt(a,now){
 const slot=Math.floor(now/streetPeriod)
 if(a.slot===slot)return
 a.slot=slot;streetSet(a,6+slot%streetCount)
}
function groove(a,b){
 if(a.part<6)return grooveSteps[0]
 return grooveSteps[(sideIndex(a)+(b===7?3:b%4===3?1:0))%8]
}
function playSide(a,b,k,root,notes,hit,t,collect){
 const u=sideIndex(a),g=u%8,section=Math.floor(u/8),steps=groove(a,b),i=steps.indexOf(k)
 const mc=a.city===10&&a.kind===1
 const alt=b%2,fill=b===7,breakBar=b===3&&k>=12
 const tone=a.timbre
 if(mc||a.kind===0){
 const kit=patterns[mc?[0,1,4,6][g%4]:tone]
 const swing=k%4===2?kit[6]:0
 const kick=[0,steps[1+alt],steps[3],steps[4]]
 if(!breakBar&&kick.includes(k)&&!(k===steps[4]&&!alt))hit(kit[3],0,2,.81,0,1,swing)
 if((g%3===0?k===8:k===4||k===12)||fill&&k===14)hit(kit[4],0,2,.63)
 if(!breakBar&&(k%(g%2?4:2)===(g%2?2:0)||fill&&k>=13||k===steps[1]))hit(kit[5],0,1,k%4?.29:.19,0,1,swing)
 if(k===((section+b)%8)*2+1&&alt)hit(kit[4],0,1,.19)
 if(!mc)return
 if(!collect&&k===0)liveLine(a,b,t)
 if(k===0||k===steps[3])hit(5,root-12,k?3:5,.53)
 if(k===steps[1]||k===steps[4]&&!alt)for(let p of notes)hit([1,3,30,0][g%4],root+p,2,.21)
 return
 }
 if(i<0)return
 const gap=(steps[i+1]??16)-k
 const index=hooks[(section+(b>=4?2:0)+g)%8][(i+(alt?2:0))%5]
 const p=notes[index],lift=(g%2&&i===3?12:0)
 if(a.kind===1){
 const q=(b*3+k+a.part)%8
 hit(tone,root,Math.min(3,gap),.55,q/8,(q+1)/8)
 }else if(a.kind===2||a.kind===6){
 if(i===0||i===2+g%2||i===4&&alt){
 const len=i===0?steps[2]:Math.min(16-k,g%2?2:6)
 notes.forEach((n,x)=>hit(tone,root+n+(x<g%3?12:0),len,.33))
 }else if(a.kind===6||fill)hit(a.kind===6?2:tone,root+p+12,gap,.31)
 }else if(a.kind===4){
 if(i!==1||alt)hit(tone,root+(i===0?0:[0,7,12,0][index]),Math.min(gap,g%2?2:5),.74)
 }else{
 hit(tone,root+p+lift,Math.min(gap,a.kind===3?2:4),i===0?.73:.53)
 if(g%2===0&&gap>=4)hit(tone,root+notes[(index+1)%4],1,.34,0,1,2)
 }
}
function streetTick(a,j,t,collect){
 const k=j%16,b=j>>4,d=15/a.bpm,[base,ch]=a.chart[b],root=base+a.transpose,notes=intervals[ch],tone=a.timbre
 function hit(i,p,length,g=.6,l=0,h=1,offset=0){if(collect)return collect([i,p,l,h,(j+offset)/4,Math.min(length,128-j-offset)/4,1,g]);sound([i,p,l,h],t+offset*d,ac,streetGain,g,Math.min(length,128-j-offset)*d,true)}
 if(a.part>=6)return playSide(a,b,k,root,notes,hit,t,collect)
 if((a.city??place)===10&&a.kind===1){
 if([[0,7,10,14],[0,3,9,11],[0,6,10],[0,2,7,13],[0,7,11,15],[0,5,10,13]][a.part%6].includes(k))hit(13,0,2,.78)
 if(!collect&&k===0)liveLine(a,b,t)
 if(k===4||k===12)hit(14,0,2,.55)
 if(k%2===0)hit(15,0,1,.24)
 if(k===0||k===10)hit(0,root-12,5,.6)
 if(k===2||k===13)for(let p of notes)hit(1+a.part%4,root+p,3,.26)
 }else if(a.kind===0){for(let e of beatEvents(tone,j))hit(e[0],0,3,.82,0,1,(e[4]-j/4)*4)}
 else if(a.kind===1){
 if([0,3,6,10,12].includes(k)){let q=(b*3+k+a.part)%8;hit(tone,root,2,.58,q/8,(q+1)/8)}
 if(k%4===0)hit(k%8?14:13,0,2,.54)
 }else if(a.kind===2){
 if(k===0||k===[10,7,11][a.part%3])for(let p of notes)hit(tone,root+p,6,.4)
 }else if(a.kind===3){
 if(k%2===0){let p=[0,2,1,3,2,1,3,1][k/2];hit(tone,root+notes[p],3)}
 }else if(a.kind===4){
 if([0,6,8,11,14].includes(k))hit(tone,root+(k===11?7:k===14&&b%2?12:0),k?2:5,.88)
 }else if(a.kind===5){
 if(k%3===0)hit(tone,root+[0,notes[1],7,notes[3],12,7][k/3],4)
 }else if(k===0||k===8){
 for(let p of [0,notes[1],7])hit(tone,root+p,8,.4)
 hit(2,root+(k?12:notes[3]),4,.4)
 }
}
function busker(){
 if(place===13||!streetOn||questActive()||!live||!ac||place===3||lpOpen()||editing||document.hidden||!prefs.street||(running&&layers.some(l=>l.street&&enabled(l)))){if(activeBus)quietBand();return}
 if(listening||djRoom){if(activeBus)quietBand();return}
 let a=players.find(s=>distance(s)<6.8&&!(place===10&&Math.abs(px)<9))
 if(a!==activeBus){
 quietBand();if(!a)return
 streetAt(a,Date.now()/1000)
 if(place===10)loadMC();activeBus=a;streetClock=ac.currentTime+.06;streetStep=0
 streetGain=ac.createGain();streetGain.gain.value=0;streetGain.connect(monitor74(ac))
 }
 if(!a)return
 streetGain.gain.setTargetAtTime(prefs.street*.5*clamp((6.8-distance(a))/4,0,1),ac.currentTime,.13)
 while(streetClock<ac.currentTime+.12){
 if(streetStep===128){
 const prev=a.part;streetAt(a,Date.now()/1000);streetStep=0
 if(prev!==a.part)say("♫ "+a.n+" · "+sideTitle(a)+a.bpm+" BPM")
 }
 if((a.kind===1&&a.timbre<=11&&a.city!==10)?groove(a,streetStep>>4).includes(streetStep%16):streetStep%16===0)scheduleGuide(a,streetStep,streetClock)
 if(streetClock>=ac.currentTime-.02)streetTick(a,streetStep%128,streetClock)
 streetClock+=15/a.bpm;streetStep++
 }
}
setInterval(()=>{if(live)busker()},38)
function talk(){
 let a=near;if(!a)return
 if(a.type==='drop81')return musicMenu81()
 if(questGiver(a)&&!questActive())return showQuestOffer(a)
 if(a.type==='npc'&&place===10)return rapRoom(a)
 if(a.type==='npc'&&storyTalk(a))return
 if(isDoor(a)){lastDoor=a;path=null;resetMove();boardSpeed=0;say('')}
 if(a.action)return a.action();if(a.type==='lp'){returnCity=place;enter(8);return}
 if(a.type==='shop')return shop()
 if(a.type==='fish'){popup('cos',tr('좀 도와줄래?','Can you help me?')+'<p><button onclick="catchFish()">'+tr('낚싯대 던지기','Cast line')+'</button></p>');return}
 if(atGangmul()&&a.n==='강물이'&&me.petPass&&!me.pet)return popup(a.n,offerLoop(a)+'<button onclick="adopt()">'+tr('입양','Adopt')+'</button><button onclick="duet(false)">'+tr('같이 연주','Jam')+'</button>')
 let quest=a.n==='강물이'&&!me.pet&&!me.petPass
 popup(a.n,(quest?tr('samsosa의 친구구나! 같이 연주하자. 동물들에게 잠깐 들려줄래?','A friend of samsosa! Play a little tune with me?'):tr('같이 연주하지 않을래?','Want to jam?'))+'<p><button class=accent onclick="duet('+quest+')">'+tr('처음부터 같이 연주','Play from the top')+'</button></p>'+offerLoop(a))}
function duet(q){if(!unlocked('piano'))return journal();if(near?.n==='Nina')goal('jam');closeBox();wake();if(!playing)instrument();if(q&&atGangmul()&&!me.pet){petQuest=performance.now();presses=[];say(tr('3초 이상, 네 번 이상 연주해 봐','Play 4 notes over at least 3 seconds'))}quietBand();busker()}
function catchFish(){closeBox();fishTime=performance.now();toast(tr('cos　어?! 던지자마자 잡았어?!','cos　Wait! On the first cast?!'));if(!me.secrets.includes('fish')){me.secrets.push('fish');keep();redeem('fishBonus');ding()}}
let direct={},pid,x0,y0,deltaWalk=0,stickPid=null
function resetStick(){stickPid=null;stick=[0,0];$('stick').firstChild.style.transform='none'}
function resetMove(){thrust84=false;holdJump=null;vertical=0;brake=false;keysDown={};stickPid=null;stick=[0,0];$('stick').firstChild.style.transform='none';pid=null;cameraFingers.clear();tapAt=0}
$('stick').onpointerdown=e=>{e.preventDefault&&e.preventDefault();stickPid=e.pointerId;try{$('stick').setPointerCapture(e.pointerId)}catch{};moveStick(e)}
$('stick').onpointermove=e=>{if(e.pointerId===stickPid)moveStick(e)}
function moveStick(e){let b=$('stick').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,d=Math.max(34,Math.hypot(x,y));stick=[x/d,y/d];$('stick').firstChild.style.transform='translate('+stick[0]*32+'px,'+stick[1]*32+'px)'}
// Only the joystick is released here — the other hand may still be steering the camera.
$('stick').onpointerup=$('stick').onpointercancel=$('stick').onlostpointercapture=resetStick
const cameraFingers=new Map(),magnification=[1,1]
let tapAt=0,tapX=0,tapY=0,zoomTimer
function changeZoom(value){
 const i=+playing
 magnification[i]=clamp(value,.25,2.5)
 const label=$('zoomReadout')
 label.textContent=magnification[i].toFixed(2)+'×'
 label.hidden=false
 clearTimeout(zoomTimer);zoomTimer=setTimeout(()=>label.hidden=true,800)
}
function fingerGap(){
 const [a,b]=cameraFingers.values()
 return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))
}
stage.onpointerdown=e=>{
 if(inspection)return
 if(spray48&&e.pointerType==='mouse')return
 if(!live||editing||e.button!==0||cameraFingers.size>=2)return
 try{stage.setPointerCapture(e.pointerId)}catch{}
 cameraFingers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,start:performance.now(),tap:true})
 if(cameraFingers.size===2){tapAt=0;for(let a of cameraFingers.values())a.tap=false}
}
stage.onpointermove=e=>{
 const a=cameraFingers.get(e.pointerId)
 if(!a)return
 const gap=cameraFingers.size===2?fingerGap():0,dx=e.clientX-a.x,dy=e.clientY-a.y
 a.x=e.clientX;a.y=e.clientY
 if(Math.hypot(a.x-a.sx,a.y-a.sy)>7)a.tap=false
 if(gap){changeZoom(magnification[+playing]*fingerGap()/gap);return}
 if(slide&&place===15)slide.manual89=performance.now()+1900
 const sense=e.pointerType==='mouse'?(prefs.mouse79??1):prefs.sens;yaw+=dx*.006*sense;pitch=clamp(pitch-dy*.003*sense,spray48?-1.25:place===3?-1.24:playing?-.29:-1.33,spray48?1.38:place===3?1.13:playing?.53:1.29)
}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
 if(spray48&&e.pointerType==='mouse'&&e.type!=='lostpointercapture'&&(e.type==='pointercancel'||!(e.buttons&1)))spray48.endMouse()
 const a=cameraFingers.get(e.pointerId)
 if(!a)return
 cameraFingers.delete(e.pointerId)
 let now=performance.now()
 if(e.type==='pointerup'&&a.tap&&now-a.start<260){
 if(tapAt&&now-tapAt<330&&Math.hypot(a.x-tapX,a.y-tapY)<30){changeZoom(1);tapAt=0}
 else{tapAt=now;tapX=a.x;tapY=a.y}
 }
}
stage.addEventListener('wheel',e=>{
 if(spray48||!live||editing||$('modal').open)return
 e.preventDefault()
 changeZoom(magnification[+playing]*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-220,220)*.0018))
},{passive:false})
onblur=resetMove
function navigate(x,z,label){if(playing)instrument();closeBox();path={x,z,label};say(tr('이동 중 · ','Walking to ')+label)}
function mapView(){if(area84())return travel84();if(place===3)return flightPanel();
 popup(places[place],'<canvas id=map width=860 height=300></canvas><p>'+tr('지도를 좌우로 밀기 · 핀을 눌러 이동 · 직접 조작 시 취소','Swipe map · tap to move · steer to cancel')+'</p><div id=pins class=row></div>')
 if(place===14)return map78();if(onLand(place))return r1CityMap();roadMap();let c=$('map'),g=c.getContext('2d'),X=x=>430+x*9,Y=z=>164+z*8.2
 g.fillStyle='#28433c';g.fillRect(0,0,860,300);g.fillStyle='#4189ad';g.fillRect(0,0,860,11);g.fillStyle='#9a8872';g.fillRect(0,Y(1),860,33)
 for(let s of [...spots,{x:px,z:pz,n:me.name,type:'me'}]){
 let x=X(s.x),y=Y(s.z);g.fillStyle=s.type==='shop'?'#ffac4c':s.type==='me'?'#77fffa':'#ffefcf';g.beginPath();g.arc(x,y,11,0,pi);g.fill();g.font='bold 18px Arial';g.textAlign='center';g.fillText(s.n,x,y<48?y+32:y-18)
 if(s.type!=='me'){let b=document.createElement('button');b.textContent=s.n;if(s.type==='shop'||s.type==='lp')b.className='accent';b.onclick=()=>isDoor(s)?doorRoute(s):s.type==='shop'?toStore():s.type==='lp'?toLP():navigate(s.x,s.z+(s.z>6?-1.9:1.9),s.n);$('pins').append(b)}}
 c.onclick=e=>{let r=c.getBoundingClientRect(),x=(e.clientX-r.left)*860/r.width,y=(e.clientY-r.top)*300/r.height;let s=spots.find(a=>Math.hypot(X(a.x)-x,Y(a.z)-y)<38);if(s&&isDoor(s))doorRoute(s);else if(s?.type==='shop')toStore();else if(s?.type==='lp')toLP();else if(s)navigate(s.x,s.z+(s.z>6?-1.9:1.9),s.n);else navigate(clampX((x-430)/9),clampZ((y-164)/8.2),places[place])}
}

function move(dt){
 if(playing||$('modal').open)return 0
 if(down88()||seated83&&!ride&&!jet84)return 0
 let k=n=>keysDown[n]?1:0,x=stick[0]+k('d')-k('a')+k('arrowright')-k('arrowleft'),z=stick[1]+k('s')-k('w')+k('arrowdown')-k('arrowup')
 if(place===3)return fly(dt,x,z)
 let guideDistance=Infinity,u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw)
 if(cast84)return 0
 if(slide)return slideMove(dt,u,v)
 if(pushOff){if(place===14||area84()||wallPush80[0]){u=wallPush80[0]*pushOff/8;v=wallPush80[1]*pushOff/8}else v=pushOff/8+v*clamp(1-noHook*3,0,1);pushOff*=Math.exp(-dt*3);if(noHook<=0||Math.abs(pushOff)<.1)pushOff=0}
 let coastGrav=false
 // 41 · ramp slide-back: after stalling uphill, gravity carries you back down (facing preserved) unless you push downhill
 if(ride&&!jumpY&&!upV&&!braking48&&place!==3&&RAMP4.slideBack){
  const sgh=(ramp(px+.4,pz)-ramp(px-.4,pz))/.8,sgz=(ramp(px,pz+.4)-ramp(px,pz-.4))/.8,sgm=Math.hypot(sgh,sgz)
  if(sgm>.05){
   const ddx=-sgh/sgm,ddz=-sgz/sgm,inp=Math.hypot(u,v)
   const dotIn=Math.hypot(x,z)>.14?(u*ddx+v*ddz)/Math.max(.001,inp):-1
   if(Math.hypot(x,z)>.14&&dotIn>.35)RAMP4.slideBack=false
   else if(Math.hypot(x,z)>.14&&dotIn<-.35){RAMP4.forceCoast=true;u=ddx;v=ddz;RAMP4.dx=ddx;RAMP4.dz=ddz;RAMP4.gm=sgm}
   else{RAMP4.forceCoast=true;u=ddx;v=ddz;RAMP4.dx=ddx;RAMP4.dz=ddz;RAMP4.gm=sgm}
  } else RAMP4.slideBack=false
 }
 const forcedCoast=RAMP4.forceCoast;RAMP4.forceCoast=false
 if(!forcedCoast&&(Math.hypot(x,z)>.14||pushOff)){if(path)say('');path=null}
 else if(path&&!forcedCoast){
 if(path.via&&Math.abs(pz-4)<.25){path.via=false;path.road=true}
 if(path.road&&Math.abs(px-path.x)<.3)path.road=false
 u=path.x-px;v=(path.via||path.road?4:path.z)-pz;
 if(path.via&&Math.abs(u)>2)u=Math.sign(u)*1.4;
 if(path.detour){
 const [a,b]=path.detour.at(-1);u=a-px;v=b-pz
 if(Math.hypot(u,v)<.025){
 path.detour.pop()
 if(!path.detour.length){delete path.detour;if(Math.abs(path.x)<=43){path.x=px;path.z=pz}}
 return 0
 }
 }
 let h=guideDistance=Math.hypot(u,v);if(!path.detour&&h<.18){if(path.flow){heading=Math.PI/2;yaw=-Math.PI/2;pitch=.19;path=null;lineTip();return 0}
 if(path.shop){heading=0;if(path.startYaw===yaw&&path.startPitch===pitch){yaw=Math.PI;pitch=-.075}}path=null;say('');return 0}u/=h;v/=h}
 else {
  // 41 · quarter-pipe gravity: with no input, roll downhill naturally (or roll out & decay on flat)
  const gh=(ramp(px+.4,pz)-ramp(px-.4,pz))/.8,gz2=(ramp(px,pz+.4)-ramp(px,pz-.4))/.8,gm=Math.hypot(gh,gz2)
  if(ride&&!jumpY&&!upV&&!braking48&&place!==3&&gm>.05){u=-gh/gm;v=-gz2/gm;coastGrav=true;RAMP4.dx=u;RAMP4.dz=v;RAMP4.gm=gm}
  else if(ride&&!jumpY&&!upV&&!braking48&&place!==3&&(RAMP4.speed||0)>.45&&(RAMP4.dx||RAMP4.dz)){u=RAMP4.dx;v=RAMP4.dz;coastGrav=true;RAMP4.gm=0}
  else {grade84=0;boardSpeed=0;braking48=0;coast48=null;RAMP4.speed=0;RAMP4.slideBack=false;return 0}
  if(forcedCoast){u=RAMP4.dx;v=RAMP4.dz;coastGrav=true}
 }
 if(['seat','toprock','kickstep','headspin'].includes(gesture))gesture=''
 const manual=ride&&!path&&!jumpY&&!upV&&!pushOff
 if(!manual){coast48=null;braking48=0}
 const length=Math.hypot(u,v)||1
 if(manual&&coast48&&boardSpeed>1&&(coast48.x*u+coast48.z*v)/length<-.68&&!braking48)braking48=boardSpeed/29+.15
 if(braking48>0){
 braking48=Math.max(0,braking48-dt);boardSpeed=Math.max(0,boardSpeed-dt*29)
 u=coast48.x;v=coast48.z
 if(!boardSpeed){if(!braking48)coast48=null;return 0}
 }else if(coastGrav){
 if(manual)coast48={x:u/length,z:v/length}
 // gravity pulls down the slope; momentum builds on the way down and carries out on flat
 const gm=Math.max(RAMP4.gm||0,(ramp(px,pz)-ramp(px+.28*u,pz+.28*v))/.28)
 if(gm>.05)RAMP4.speed=clamp((RAMP4.speed||0)+Math.min(17,gm*11.5)*dt,0,14)
 else RAMP4.speed=Math.max(0,(RAMP4.speed||0)-dt*4.6)
 boardSpeed=Math.max(.001,RAMP4.speed)
 }else{
 if(manual)coast48={x:u/length,z:v/length}
 boardSpeed=ride?Math.min(11,Math.max(4.4,boardSpeed)+dt*9.4):running88()?6.9:4.1
 RAMP4.speed=0
 }
 let slope=ramp(px,pz)-ramp(px+.28*u,pz+.28*v)
 let sp=(boardSpeed+(ride&&!jumpY&&!braking48?(slope>0&&slope<.53&&holdJump!==null?clamp(slope*22,0,6):clamp(slope*12,0,4)):0))/Math.max(1,Math.hypot(u,v)),nx=px+u*dt*sp,nz=clampZ(pz+v*dt*sp)
 if(area84()||place===14||onLand(place)){
 let vel=boardSpeed
 if(jet84)vel=9;else if(swim84())vel=3.2;else if(ski84)vel=15
 else if(ride&&!jumpY&&!braking48){
  if(coastGrav){grade84*=Math.max(0,1-dt*4);vel=clamp(Math.max(0,boardSpeed)+Math.max(0,grade84)*.25,0,13.5)}
  else{
   const gVel=gradeSpeed84(dt,clamp(slope,-1.25,1.25))
   const rgh=(ramp(px+.4,pz)-ramp(px-.4,pz))/.8,rgz=(ramp(px,pz+.4)-ramp(px,pz-.4))/.8,rgm=Math.hypot(rgh,rgz)
   // uphill stall: gravity wins → slide back down the ramp while still facing uphill
   if(rgm>.06&&slope<-.1&&gVel<=.22&&place!==3){
    RAMP4.slideBack=true;RAMP4.forceCoast=true;RAMP4.speed=0;boardSpeed=.001;grade84=0;vel=0
   } else vel=Math.min(14.5,gVel)
  }
 }
 sp=vel/Math.max(1,Math.hypot(u,v));nx=px+u*dt*sp;nz=clampZ(pz+v*dt*sp)
 }
 if(!pushOff&&ride&&runLine.air&&runLine.air.turn&&Math.abs(x)>.6&&z<-.5){
 nx=px-Math.sin(yaw)*dt*boardSpeed;nz=clampZ(pz-Math.cos(yaw)*dt*boardSpeed)
 }
 if(path){
 const scale=Math.min(1,guideDistance/Math.max(.001,Math.hypot(nx-px,nz-pz)))
 nx=px+(nx-px)*scale;nz=pz+(nz-pz)*scale
 }
 if(area84()||place===14)nx=clampX(nx)
 ;[nx,nz]=contactStreet(nx,nz,dt)
 const wantedX=nx,wantedZ=nz
 ;[nx,nz]=streetMove(nx,nz)
 if(path&&(Math.abs(nx-wantedX)+Math.abs(nz-wantedZ)>.0001||players.some(a=>Math.hypot(nx-a.x,nz-a.z)<.91&&Math.hypot(nx-a.x,nz-a.z)<=distance(a)))){routeAround();return 0}
 if(area84()&&slide){px=nx;pz=nz;level84=elevation84(px,pz);return boardSpeed}
 let startH=ramp(px,pz),endH=ramp(nx,nz)
 if(place===14&&endH>8&&endH-startH>jumpY+.12)return 0
 if(!slide&&!(place===14&&ride&&bank78(nx,nz))&&endH-startH>(endH===2.18?.46:Math.max(.49,Math.hypot(nx-px,nz-pz)*1.36))+jumpY){if(path)routeAround();return 0}
 if(startH!==endH&&!slide){
 if(jumpY||upV){
 // Movement precedes gravity. Preserve takeoff clearance on rising ground.
 const launch=ride&&upV>0&&endH>startH&&runLine.air
 const rise=launch?Math.min(endH-startH,Math.max(0,1.85-(runLine.air.rise89||0))):0
 if(launch)runLine.air.rise89=(runLine.air.rise89||0)+rise
 jumpY=Math.max(.001,jumpY+startH-endH+rise)
 if(jumpY<=.001&&!launch)upV=0
 }
 else if(startH-endH>.55){
 if(ride){flowAir();if(runLine.air)runLine.air.drop84=true}jumpY=startH-endH
 upV=0
 }
 }
 if((place===13||place===8||place===9||place===11)){nx=clamp(nx,-18,18);nz=clamp(nz,-15,10)}
 if(!ride&&onLand(place)&&Math.abs(nx)>43&&nextZone(Math.sign(nx))===5&&Math.abs(nz-3)>2)return 0
 if(place===5&&!ride&&Math.abs(nx)>28)nz=clamp(nz,1,5)
 if(Math.abs(nx)>43&&onLand(place)){
 let speed=Math.hypot(nx-px,nz-pz)/Math.max(.001,dt)
 heading=document.pointerLockElement===stage?yaw+Math.PI:Math.atan2(u,v)
 crossLand(Math.sign(nx),nx,nz);return speed
 }
 let pushed=false
 if(!path&&!slide)for(let a of players)if(Math.hypot(nx-a.x,nz-a.z)<.93){pushed=true;let ang=Math.atan2(nz-a.z,nx-a.x);nx=a.x+Math.cos(ang)*.94;nz=a.z+Math.sin(ang)*.94}
 if(pushed)[nx,nz]=streetMove(nx,nz)
 let ox=px+0,oz=pz+0,velocity=Math.hypot(nx-px,nz-pz)/Math.max(dt,.001);px=nx;pz=nz;if(area84())level84=endH;flowPass(ox,oz);heading=slide?(place===14?heading:slide.dir*Math.PI/2):document.pointerLockElement===stage?yaw+Math.PI:(coastGrav?heading:Math.atan2(u,v));return velocity
}
let tagIndex=0
function tag(x,y,z,n,col='#fff1c8',bubble='',badge=''){
 if(Math.hypot(x-px,z-pz)>(badge?20:13))return
 let p=new v3(x,y,z).project(cam);if(p.z>1||p.z<0||Math.abs(p.x)>.99||Math.abs(p.y)>1)return
 let el=$('tags').children[tagIndex++];if(!el){el=document.createElement('span');$('tags').append(el)}
 el.className=badge?'giverTag '+badge:''
 el.style.left=badge?'clamp(68px,'+50*(1+p.x)+'%,calc(100% - 68px))':50*(1+p.x)+'%'
 el.style.top=badge?'max(72px,'+50*(1-p.y)+'%)':50*(1-p.y)+'%';el.style.color=col;el.style.display='block';let val=(badge?'<b>'+(badge==='available'?'! '+tr('메인 퀘스트','MAIN QUEST'):'◆ '+tr('의뢰인','QUEST GIVER'))+'</b>':'')+(bubble?'<em>'+esc(bubble)+'</em>':'')+esc(n);if(el.innerHTML!==val)el.innerHTML=val
}
function resize3(){if(!ren)return;let w=stage.clientWidth,h=stage.clientHeight||1;cam.aspect=w/h;cam.fov=cam.aspect<.9?72:54;cam.updateProjectionMatrix();ren.setPixelRatio(Math.min(devicePixelRatio,prefs.quality*1.45,typeof cap81==='number'?cap81:Infinity));ren.setSize(w,h,false)}
new ResizeObserver(resize3).observe(stage)
let ownBubble='',bubbleUntil=0,lastFrame=0
function paint(ms){
 requestAnimationFrame(paint);if(!ren||!scene||ms-previous<(live&&spray48?15:30))return;sample81(ms,ms-previous);delta=clamp((ms-previous)/1000,0,.06);previous=ms;let t=ms/1000
 if(train&&!continent)train.position.x=(t*6)%175-110
 if(!live||editing){
 cam.position.set(editing?0:Math.sin(t*.09)*14,editing?1.19:3.2,editing?7.64:6)
 cam.lookAt(editing?0:3,editing?.97:3,editing?5:-28)
 const inStore=editing&&$('modal').classList.contains('store')
 if(showroom)showroom.visible=inStore
 if(!inStore){
 const hide=editing?[hero?.o,pet,...walkers.map(a=>a.o),...spots.map(a=>a.a?.o),...[...peers.values()].flatMap(a=>[a.m.o,a.pet])].filter(a=>a?.visible):[]
 for(const o of hide)o.visible=false
 ren.render(scene,cam)
 for(const o of hide)o.visible=true
 }
 if(editing&&model){
 const rect=$('modal').getBoundingClientRect(),w=stage.clientWidth,h=stage.clientHeight,stack=rect.width>w*.72
 const x=inStore||stack?w/2:rect.left/2,y=stack?Math.max(65,rect.top/2):h/2,area=Math.max(100,Math.min(y*2-24,x*3))
 if(inStore&&!showroom)showroom=makeBoutique()
 lens.aspect=w/h;lens.setViewOffset(w,h,w/2-x,h/2-y,w,h)
 if(inStore){
 const available=stack?rect.top:Math.min(h,w*.92)
 lens.fov=2*Math.atan(.367*h/available)*180/Math.PI
 lens.position.set(0,1.53,4.55);lens.lookAt(0,1.22,0)
 }else{
 const v=lookViews[lookFocus]||lookViews.all
 if(!lookAnim)lookAnim={y:v[0],h:v[1]}
 const ease=1-Math.exp(-delta*9)
 lookAnim.y+=(v[0]-lookAnim.y)*ease;lookAnim.h+=(v[1]-lookAnim.h)*ease
 if(Math.abs(v[0]-lookAnim.y)<.0008)lookAnim.y=v[0]
 if(Math.abs(v[1]-lookAnim.h)<.0008)lookAnim.h=v[1]
 lens.fov=38
 const dist=lookAnim.h*h/(2*Math.tan(lens.fov*Math.PI/360)*area)
 lens.position.set(0,lookAnim.y,dist);lens.lookAt(0,lookAnim.y,0)
 }
 lens.updateProjectionMatrix()
 model.o.position.set(0,0,0);model.o.rotation.y=turnLook;animate(model,0,t)
 ren.autoClear=inStore;if(!inStore)ren.clearDepth();ren.render(studio,lens);ren.autoClear=true
 }
 return}
 const targetZoom=place===14&&arena88?.active?Math.max(.60,magnification[0]):(playing||place===3?magnification[+playing]*(playing?1.23:1):Math.max(.8,magnification[0]))*(calmFX.matches||!ride||playing?1:1-.115*runLine.boost-.045*runLine.flash)
 if(cam.zoom!==targetZoom){
 cam.zoom+=(targetZoom-cam.zoom)*(1-Math.exp(-delta*18))
 if(Math.abs(cam.zoom-targetZoom)<.001)cam.zoom=targetZoom
 cam.updateProjectionMatrix()
 }
 let speed=move(delta);if(ride||jumpY||playing||jet84)seated83=false;if(portal84())return;if(speed&&takePassage())return;if(!spray48&&approachDoor(speed))return;advanceWorld(t);motion84(t);landFrame(t);boardSound(speed);if(place===3&&ground>=0&&target<0)pitch=Math.max(-.48,pitch);let forward=Math.sin(yaw),back=Math.cos(yaw),r=playing?0:cam.aspect<.86?3.22:3.85
 let flying=place===3&&ground<0,lift=place===3?altitude:ramp(px,pz)+(playing?0:jumpY+(ride?(slide?.kind==='rail'?.55:hoverLift(t)):0))
 if(ride&&!playing&&place!==3)r+=.98; if(place===3&&!playing)r*=Math.cos(pitch)
 if(swim84()||ski84)lift=terrain84.sea+(ski84?.24+jumpY:-1.21-dive84);let origin3=new v3(px,lift,pz)
 cam.position.set(px+r*forward,lift+(playing?1.48:seated83?.91:place===3?2.1+3.1*Math.sin(pitch):2.1+(ride?.44:0)+pitch*1.6),pz+r*back)
 cam.rotation.order='YXZ';cam.rotation.set(-(playing?pitch-.04:pitch+.12+.056*Math.max(0,cam.zoom-1)),yaw,0,'YXZ')
 const following=place!==3&&!playing&&(!spray48||inspection)
 if(following)followView(cam,continent?.parts.get(place)?.root||scene,px,lift,pz,delta,inspection)
 else{
 armRoom=null
 if(inspection)inspectView(cam,px,lift,pz)
 else if(spray48)cam.position.set(px,lift+(seated83?.9:1.45),pz)
 if(place===3)inFrame(cam,origin3)
 }
  if(swim84()&&dive84>.26)cam.position.set(px,terrain84.sea-.16-dive84*.58,pz);cam.updateMatrixWorld();if(spray48){$('sprayBar').hidden=!!inspection;if(!inspection)spray48.update()};tagIndex=0;storeBeacon();drawBusGuide()
 hero.breakOffset=0;hero.o.rotation.z=0;hero.o.position.set(px,lift,pz);hero.o.rotation.set(0,spray48?yaw+Math.PI:heading,0,"YXZ");hero.o.visible=!(place===14&&arena88?.active&&(arena88.close89||armLength<1.2))&&!playing&&(!spray48||!!inspection)&&(!following||armLength>.44);animate(hero,flying||ride||jet84&&jumpY>0?0:speed,t);poseBody(hero,ride&&!playing,gesture,slide?0:jumpY,spinY,t,me.case)
 stride93(hero,speed>5.1&&running88()&&!jumpY,flight93(),!gesture&&place!==3&&!ride&&!jet84&&!swim84()&&!playing&&!seated83&&!spray48)
 wearCan(hero,canState(),t);showHeld83(hero,held83,t);sit83(hero,seated83&&!ride&&!playing);flipPose(hero,spray48?yaw+Math.PI:heading,flipAngle());if(ride)hero.shadow.visible=false;if(hero.ring)hero.ring.visible=!ride;hero.pack.visible=!hero.breaking&&!ride&&unlocked('piano');if(slide)slidePose(hero,slide.kind,slide.side,t)
 vehicle84(hero,mode84(),t,me.case);snowFrame88()
 if(place===3){
 if(flying&&!ride){hero.o.position.y+=.09*Math.sin(t*1.65);floatPose(hero,t,thrust,bank)}
 else{hero.shadow.visible=!ride;hero.legs.forEach(({foot},j)=>{foot.rotation.x=0;hero.arms[j].arm.rotation.z=0})}
 inFrame(hero.o,origin3)
 }
 if(!playing)tag(...new v3(0,2.19,0).applyQuaternion(frame).add(origin3).toArray(),(mic?localSpeaker+' ':'')+me.name+score88(arena88),'#81ffe8',ms<bubbleUntil?ownBubble:'')
 animal.forEach((o,i)=>petMotion(o,t+i));if(pet){petMotion(pet,t,speed);let cat=[3,4,5,9,11].includes(me.pet.type),head=cat&&!playing&&!speed&&Math.sin(t*.54)>.54
 pet.position.lerp(new v3(head?px:px+(playing?.78:.56)*back-(playing?1.4:0)*forward,lift+(head?2:.04),head?pz:pz-.63*forward-(playing?1.4:0)*back),1-Math.exp(-delta*6));pet.rotation.set(0,playing?yaw:heading,0);if(place===3){pet.position.copy(new v3(head?0:.7,head?2:.05,playing?-1.5:0).applyQuaternion(frame).add(origin3));pet.quaternion.premultiply(frame)}pet.scale.y=playing?.62:1;if(!head)tag(pet.position.x,pet.position.y+.86,pet.position.z,me.pet.name,'#ffbf9a')}
 near=place===14&&lift>4?null:spots.filter(a=>distance(a)<=3.4).sort((a,b)=>Number(questGiver(b))-Number(questGiver(a))||distance(a)-distance(b))[0]
 musicFrame81(t)
 if(!near)wanderTalk()
 const action=$('interact'),musician=near?.type==='npc'||questGiver(near)
 action.hidden=near?.type!=='drop81'&&((radioTaken&&near?.n==='JAM DJ')|| ((place===11||place===13||place===14||area84())?!near||!!spray48:!!spray48||currentStep()==='spray'||!near||questActive()&&(!questGiver(near)||!['gift','board','drums','pet','jam','spray','art','custom','decks','cave'].includes(currentStep()))));action.classList.toggle('talkPrompt',musician)
 if(near){
 const caption=musician?(questGiver(near)&&!questActive()?tr('퀘스트 보기','Quest'):tr('말 걸기','Talk'))+' · '+near.n:near.n+' ›'
 if(action.textContent!==caption)action.textContent=caption
 }
 for(let a of spots){let dist=distance(a)
 if(a.a){a.a.o.visible=dist<20;if(dist>20)continue;let q=a.type==='fish'?0:Math.sin(t*pi*a.bpm/60);animate(a.a,0,t,a.type==='lp'?0:.57+q*.49)
 if(a.type==='room'&&a.n.startsWith('Felix')){a.a.arms.forEach(({arm,elbow},j)=>{arm.rotation.x=-1.08+.15*Math.sin(t*3+j);elbow.rotation.x=-.48+.21*Math.sin(t*5+j)})}
 if(a.type==='fish'){let sec=fishTime?(ms-fishTime)/1000:9;fish.visible=sec<2.8;fish.position.y=sec<2.8?.3+1.86*Math.abs(Math.sin(sec*3)):0;fish.rotation.z=t*6;a.a.o.position.y=sec<1?Math.abs(Math.sin(sec*12))*.38:0}}
 if(questGiver(a)){
 const pos=a.a?.o.position
 tag(pos?.x??a.x,2.34,pos?.z??a.z,chapters[me.story.at][2]+(a===activeBus&&busBars.length?' · '+guideNow().bpm+' BPM · '+guideNow().n.label:''),'#fff8db','',questActive()?'accepted':'available')
 }else if(place===10&&a.type==='npc'&&a===activeBus)tag(a.x,2.23,a.z,a.n,'#ffa699',verse(a,Math.floor(streetStep/16)%8));else if(a.type!=='shop'&&!(place===14&&isDoor(a)&&a.n!=='JAM DJ'))tag(a.x,a.labelY??2.23,a.z,a===activeBus&&busBars.length?a.n+' · '+guideNow().bpm+' BPM · '+guideNow().n.label:a.n)}
 for(let j=0;j<walkers.length;j++)stroll(walkers[j],j,j<guestCount,t)
 if(ms-lastPress>24000&&presses.length)endShow()
 renderPeers(t)
 if(place===14)react94(arena88,ms)
 for(let j=tagIndex;j<$('tags').children.length;j++)$('tags').children[j].style.display='none'
 storyFrame(speed,t);if(typeof stage3Frame==='function')stage3Frame(t,speed);ren.render(scene,cam);spray48?.lens?.capture(ren.domElement);renderHand(canState(),t);captureFrame83();flowFrame(speed,t)
}

let spinDrag=null
const dressing=$('modal')
dressing.addEventListener('pointerdown',e=>{
 if(!editing||!e.isPrimary||e.target!==dressing)return
 let r=dressing.getBoundingClientRect()
 if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return
 e.preventDefault();dressing.setPointerCapture(e.pointerId)
 spinDrag={id:e.pointerId,x:e.clientX,start:turnLook}
})
dressing.addEventListener('pointermove',e=>{
 if(editing&&spinDrag?.id===e.pointerId)turnLook=spinDrag.start+(e.clientX-spinDrag.x)*Math.PI/Math.max(145,innerWidth*.26)
})
dressing.addEventListener('lostpointercapture',()=>spinDrag=null)
dressing.addEventListener('touchstart',e=>{
 if(editing&&spinDrag&&e.cancelable)e.preventDefault()
},{passive:false})

let historyLoops=[]
function pastShows(a){
 historyLoops=Array.from({length:48},(_,i)=>{
 const r={city:a.city,j:a.j,kind:a.kind}
 streetSet(r,6+(a.part-6+48-i)%48)
 delete r.chart
 return r
 })
 return '<details class=showList><summary>♫ '+tr('연주 기록 · 최근 48곡','Last 48 performances')+'</summary>'+historyLoops.map((r,i)=>{
 const saved=me.loops?.some(v=>loopKey(v)===loopKey(r))
 const time=new Date((a.slot-i)*streetPeriod*1000).toTimeString().slice(0,5)
 return '<div class=showRow><div><b>'+sideTitle(r).slice(0,-3)+'</b><small>'+(i?time:'LIVE')+' · '+r.bpm+' BPM</small></div><button onclick="playShow('+i+',this)" aria-label="'+tr('듣기','Listen')+' '+time+'">▶</button><button onclick="collectLoop(historyLoops['+i+'],this)" '+(saved?'disabled>✓':'>♡ '+tr('저장','Save'))+'</button></div>'
 }).join('')+'</details>'
}
function playShow(i,b){
 const r=historyLoops[i]
 if(r.city===10)return mcTape(r,b,false)
 listenLoop(i,b,r)
}
let offeredLoop
function offerLoop(a){
 if(activeBus!==a)streetAt(a,Date.now()/1000)
 offeredLoop={city:place,j:a.j,kind:a.kind,part:a.part,bpm:a.bpm,timbre:a.timbre,transpose:a.transpose}
 return chartView(a)+'<button id=collect onclick="collectLoop()">♡ '+tr('이 루프 저장','Save loop')+' · 8 '+tr('마디','bars')+'</button>'+pastShows(a)
}
function loopKey(r){return [r.city,r.j,r.part].join('-')}
function collectLoop(a=offeredLoop,btn=$('collect')){
 if(!a||!btn)return
 me.loops??=[]
 if(!me.loops.some(v=>loopKey(v)===loopKey(a))){
 me.loops.unshift(a)
 try{keep()}catch{me.loops.shift();btn.textContent=tr('저장 공간 부족','Storage full');return}
 ding()
 }
 btn.textContent=btn.id!=='collect'?'✓':tr('✓ 저장됨 · 저장 → NPC 루프','✓ Saved · Tapes → NPC loops')
 btn.disabled=true
}
function loopTitle(a){return bandNames[a.city][a.j]+' · '+sideTitle(a)+places[a.city]+' · '+(a.kind===0?genres[a.timbre]:names[a.timbre])+' · '+a.bpm+' BPM'}
function loopShelf(){
 popup(tr('내 샘플','Samples'),'<div class=row><button onclick="samples79()">LP</button><button class=on>★ NPC</button><button onclick="tapes()">'+tr('테이프','Tapes')+'</button></div><p>'+tr('▶ 원래 BPM으로 8마디 재생　＋ 현재 BPM으로 트랙 추가','▶ Original tempo · 8 bars　＋ Add at project tempo')+'</p>'+((me.loops||[]).map((a,i)=>'<div class=row><small class=space>'+esc(loopTitle(a))+'</small>'+(a.city===10?'<button onclick="mcTape(me.loops['+i+'],this,false)">▶ MC</button><button onclick="mcTape(me.loops['+i+'],this,2)">↓ MC WAV</button>':'')+'<button onclick="listenLoop('+i+',this)">▶</button><button onclick="exportLoop('+i+',this)">↓ WAV</button><button onclick="useLoop('+i+',true)">＋</button><button onclick="useLoop('+i+',true,true)">＋ Chord</button></div>').join('')||tr('거리 연주자에게 말을 걸어 루프를 저장해 봐.','Talk to a street musician to save a loop.'))+'<p><button onclick="tapes()">← '+tr('내 테이프','Tapes')+'</button></p>')
}
function loopLayer(a,offset=0){
 const r={...a,chart:sideChart(a)}
 const l=blank(a.kind===0?13:a.timbre)
 if(a.kind===0)l.dr=bandNames[a.city][a.j]+' ♫';l.vol=.82;l.street=true
 for(let j=0;j<128;j++)streetTick(r,j,0,e=>{e[4]+=offset;l.a.push(e)})
 return l
}
function useLoop(i,add,asChords=false){
 let a=me.loops[i]
 if(!add)return
 wake();finish();snapshot()
 let from=Math.min(barStart,32)
 if(add){barStart=from;barEnd=Math.max(barEnd,from+8);for(let l of layers)l.solo=false}
 if(asChords){let l=blank(0);sideChart(a).forEach(([root,ch],j)=>{for(let n of intervals[ch])l.a.push([0,root+a.transpose+n,0,1,from*4+j*4,3.9,1,.46])});layers.push(l)}else layers.push(loopLayer(a,from*4));sel=layers.length-1;ni=0;armed=-1
 quietBand();closeBox();if(!playing)instrument();start()
 if(add)tracks()
}

let busBars=[],lastBusLabel=''
function scheduleGuide(a,step,when){
 const bar=step>>4
 let index=bar,beat=(step%16)>>2
 if(a.city!==10&&a.kind===1&&(a.timbre===10||a.timbre===11))index=bar*5+groove(a,bar).indexOf(step%16)
 const n=busChord(a,index),next=busChord(a,index+1)
 busBars.push({when,n,next,bar,beat,bpm:a.bpm,step})
}
function busChord(a,index){
 if(a.kind===0)return {label:genres[a.timbre],keys:[]}
 let sliced=a.kind===1&&a.timbre<=11&&a.city!==10,bar=(sliced?Math.floor(index/5):index)%8
 let [base,ch]=a.chart[bar],root=base+a.transpose,tail=chords[ch],degrees=intervals[ch]
 if(a.kind===1&&!(a.city===10&&a.part>=6)){
 if(sliced){
 const q=(bar*3+groove(a,bar)[index%5]+a.part)%8
 root+=[0,-3,-5,-7][Math.floor(q/2)]
 tail=a.timbre===10?'m':'';degrees=a.timbre===10?[0,3,7]:[0]
 }else{tail=chords[a.timbre-101];degrees=intervals[a.timbre-101]}
 }
 return {label:notes[wrap(root,12)]+tail,keys:degrees.map(d=>notes[wrap(root+d,12)])}
}
function guideNow(){
 while(busBars.length>1&&busBars[1].when<=ac.currentTime)busBars.shift()
 return busBars[0]
}
function drawBusGuide(){
 const panel=$('busGuide'),a=activeBus
 if(!a||!busBars.length){panel.hidden=true;return}
 let row=guideNow(),elapsed=Math.max(0,ac.currentTime-row.when)
 let beat=Math.min(3,Math.floor((row.step%16)/4+elapsed*row.bpm/60))
 const label=[a.n,row.bar,beat,row.n.label,row.next.label,row.bpm,en].join('|')
 panel.hidden=false
 if(lastBusLabel===label)return
 lastBusLabel=label
 panel.innerHTML='<div><b>'+esc(a.n)+'</b>　'+row.bpm+' BPM　'+(row.bar+1)+'/8</div><div><strong>'+row.n.label+'</strong>'+(a.kind===0?' · 4/4':' → '+row.next.label)+'</div><div class=pulse4>'+[0,1,2,3].map(i=>'<i class="'+(beat===i?'lit':'')+'"></i>').join('')+'</div>'+(row.n.keys.length?'<small>'+row.n.keys.join('　')+'</small>':'')
}
function chartView(a){
 let sliced=a.kind===1&&a.timbre<=11&&a.city!==10
 return '<div class=chordInfo><b>'+sideTitle(a)+a.bpm+' BPM · 4/4</b>　'+esc(a.kind===0?genres[a.timbre]:names[a.timbre])+
 (a.kind===0?'<p>'+tr('드럼 솔로 · 코드 없음','Drum solo · no chords')+'</p>':'<small> · '+tr(sliced?'마디별 찹 순서':a.kind===4?'베이스에 어울리는 코드':'코드 진행',sliced?'Slices by bar':a.kind===4?'Suggested harmony':'Chord progression')+'</small><div class="changes '+(sliced?'chopped':'')+'">'+Array.from({length:8},(_,i)=>'<span><small>'+(i+1)+'</small> '+(sliced?Array.from({length:5},(_,j)=>busChord(a,i*5+j).label).join(' '):busChord(a,i).label)+'</span>').join('')+'</div>')+'</div>'
}
