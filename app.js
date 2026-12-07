const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const R=(a,b)=>a+Math.random()*(b-a),sl=ms=>new Promise(r=>setTimeout(r,ms)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const f=(n,d=0)=>Number(n).toLocaleString("es-MX",{maximumFractionDigits:d});
const nz=t=>t.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const ic=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =====================================================================
   ESCENA 3D DEL CAMPUS (three.js)
   ===================================================================== */
const Scene3D=(()=>{
const T=window.THREE;if(!T)return null;
try{
let renderer;try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance"})}catch(e){return null}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const cv=renderer.domElement;cv.setAttribute("role","img");cv.setAttribute("aria-label","Maqueta 3D del campus: cuatro edificios, estacionamiento y cubierta solar");
const BG=0x050a12,TEAL=0x3fd8bd,AMB=0xffb25b,RED=0xff5d5d,GRN=0xb6f7a5;
const scene=new T.Scene();scene.background=new T.Color(BG);scene.fog=new T.Fog(BG,85,185);
const camera=new T.PerspectiveCamera(38,1,.5,400);

/* utilidades */
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const tex=c=>{const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t};
const glow=(()=>{const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d"),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,"rgba(255,255,255,1)");r.addColorStop(.28,"rgba(255,255,255,.55)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
const mesh=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);return o};
const bx=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
const std=(o)=>new T.MeshStandardMaterial(o);

/* luces */
scene.add(new T.HemisphereLight(0x5b7fb0,0x05080d,.75));
const sun=new T.DirectionalLight(0xa9c4ee,.65);sun.position.set(-24,34,18);scene.add(sun);
const core=new T.PointLight(TEAL,1.4,38);core.position.set(0,5,0);scene.add(core);

/* suelo con cuadrícula */
const ground=(()=>{const c=document.createElement("canvas");c.width=c.height=1024;const g=c.getContext("2d");
  const bg=g.createRadialGradient(512,512,40,512,512,512);bg.addColorStop(0,"#0b1826");bg.addColorStop(1,"#060d15");g.fillStyle=bg;g.fillRect(0,0,1024,1024);
  const n=36,s=1024/n;for(let i=0;i<=n;i++){g.strokeStyle=i%4?"rgba(63,216,189,.05)":"rgba(63,216,189,.12)";g.lineWidth=i%4?1:1.5;g.beginPath();g.moveTo(i*s,0);g.lineTo(i*s,1024);g.stroke();g.beginPath();g.moveTo(0,i*s);g.lineTo(1024,i*s);g.stroke()}
  return tex(c)})();
const disc=mesh(new T.CircleGeometry(36.2,96),std({map:ground,roughness:.95,metalness:0}));disc.rotation.x=-Math.PI/2;scene.add(disc);
const rim=mesh(new T.CylinderGeometry(36.4,37.2,1.6,96),std({color:0x08121c,emissive:0x0b3a44,emissiveIntensity:.4,metalness:.5,roughness:.5}),0,-.82,0);scene.add(rim);
const ring=mesh(new T.RingGeometry(35.7,36.1,128),new T.MeshBasicMaterial({color:TEAL,transparent:true,opacity:.55,side:T.DoubleSide}),0,.03,0);ring.rotation.x=-Math.PI/2;scene.add(ring);

/* calles y plaza */
const roadM=std({color:0x0a141e,roughness:.9});
const r1=bx(66,.05,3.4,roadM,0,.03,0),r2=bx(3.4,.05,66,roadM,0,.031,0);scene.add(r1,r2);
const edgeM=new T.MeshBasicMaterial({color:0x6aaeff,transparent:true,opacity:.16});
[-1.7,1.7].forEach(o=>{scene.add(bx(66,.02,.05,edgeM,0,.07,o),bx(.05,.02,66,edgeM,o,.07,0))});
const plaza=mesh(new T.CircleGeometry(5.4,64),std({color:0x0b1a27,roughness:.8}),0,.045,0);plaza.rotation.x=-Math.PI/2;scene.add(plaza);
const pr=mesh(new T.RingGeometry(5,5.14,96),new T.MeshBasicMaterial({color:TEAL,transparent:true,opacity:.4,side:T.DoubleSide}),0,.06,0);pr.rotation.x=-Math.PI/2;scene.add(pr);

/* edificios */
const BD=[{x:-12,z:-6,w:11,d:7,h:7},{x:10,z:-8,w:9,d:9,h:11.5},{x:-11,z:10,w:10,d:8,h:6},{x:12,z:9,w:8,d:8,h:9}];
function facade(cols,rows,seed,lit){
  const P=26,w=cols*P,h=rows*P,m=document.createElement("canvas"),e=document.createElement("canvas");m.width=e.width=w;m.height=e.height=h;
  const a=m.getContext("2d"),b=e.getContext("2d"),r=rng(seed);
  a.fillStyle="#0d1824";a.fillRect(0,0,w,h);b.fillStyle="#000";b.fillRect(0,0,w,h);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const px=x*P+5,py=y*P+5,ww=P-10,hh=P-9;a.fillStyle="#17293c";a.fillRect(px,py,ww,hh);
    if(r()<lit){b.fillStyle=r()<.84?`hsl(${34+r()*10},95%,${60+r()*16}%)`:"hsl(205,80%,78%)";b.fillRect(px,py,ww,hh)}
  }
  a.fillStyle="#08111a";for(let y=0;y<=rows;y++)a.fillRect(0,y*P-1,w,2);
  return{map:tex(m),emi:tex(e)}}
const B=[],picks=[],acMats=[];
BD.forEach((b,i)=>{
  const fl=Math.max(2,Math.round(b.h/2.3));
  const fx=facade(Math.max(3,Math.round(b.d/1.4)),fl,i*17+3,.56),fz=facade(Math.max(3,Math.round(b.w/1.4)),fl,i*31+9,.56);
  const mk=q=>std({color:0xffffff,map:q.map,emissive:0xffffff,emissiveMap:q.emi,emissiveIntensity:1,roughness:.5,metalness:.3});
  const mx=mk(fx),mz=mk(fz),top=std({color:0x0b1520,roughness:.85});
  const body=new T.Mesh(new T.BoxGeometry(b.w,b.h,b.d),[mx,mx,top,top,mz,mz]);body.position.set(b.x,b.h/2+.3,b.z);body.userData.idx=i;scene.add(body);picks.push(body);
  const edgeMat=new T.LineBasicMaterial({color:TEAL,transparent:true,opacity:.3});body.add(new T.LineSegments(new T.EdgesGeometry(body.geometry),edgeMat));
  scene.add(bx(b.w+2.2,.3,b.d+2.2,std({color:0x0c1722,roughness:.8}),b.x,.15,b.z));
  const cap=std({color:0x0a1520,emissive:TEAL,emissiveIntensity:.9,roughness:.6});scene.add(bx(b.w+.4,.28,b.d+.4,cap,b.x,b.h+.44,b.z));
  const rr=rng(i*7+5);for(let k=0;k<3;k++){const am=std({color:0x13202e,emissive:TEAL,emissiveIntensity:.35,roughness:.6});acMats.push(am);
    scene.add(bx(1.4+rr()*1.2,.8,1.2+rr()*.8,am,b.x+(rr()-.5)*(b.w-3),b.h+.98,b.z+(rr()-.5)*(b.d-3)))}
  B.push({mats:[mx,mz],cap,edge:edgeMat,body,top:new T.Vector3(b.x,b.h+3,b.z),h:b.h,pos:new T.Vector3(b.x,b.h*.45,b.z),lvl:0,int:1,tint:1});
});

/* subestación central */
const sub=new T.Group();scene.add(sub);
sub.add(mesh(new T.CylinderGeometry(2.6,2.9,.5,48),std({color:0x0c1a26,roughness:.5,metalness:.5}),0,.28,0));
sub.add(bx(1.8,1.6,1.8,std({color:0x10222f,emissive:TEAL,emissiveIntensity:.25,roughness:.5,metalness:.4}),0,1.3,0));
const subRing=mesh(new T.TorusGeometry(2.3,.07,12,64),new T.MeshBasicMaterial({color:TEAL}),0,.7,0);subRing.rotation.x=Math.PI/2;sub.add(subRing);
const beamM=new T.MeshBasicMaterial({color:TEAL,transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false});
const beam=mesh(new T.CylinderGeometry(.18,.5,16,24,1,true),beamM,0,9,0);sub.add(beam);
const orb=new T.Sprite(new T.SpriteMaterial({map:glow,color:TEAL,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));orb.scale.set(4.5,4.5,1);orb.position.set(0,2.4,0);sub.add(orb);

/* estacionamiento con cargadores */
const lot=bx(17,.25,8.5,std({color:0x0b1722,roughness:.85}),0,.13,20);scene.add(lot);
const lineM=new T.MeshBasicMaterial({color:0x9db8d4,transparent:true,opacity:.35});
for(let k=0;k<=8;k++)scene.add(bx(.06,.02,3.4,lineM,-8+k*2,.28,21.3));
const chg=[];for(let k=0;k<4;k++){const cm=std({color:0x13222f,emissive:TEAL,emissiveIntensity:.7});chg.push(cm);scene.add(bx(.5,1.5,.5,cm,-6+k*4,1,17.8))}
const rc=rng(77);[[-7,21.4],[-3,21.4],[1,21.4],[5,21.4],[-5,18.8]].forEach(([x,z],k)=>{const col=[0x1c2c3d,0x24384d,0x172433][k%3];scene.add(bx(1.8,.6,.9,std({color:col,roughness:.4,metalness:.6}),x,.6,z),bx(.9,.4,.8,std({color:0x0e1a26,roughness:.3,metalness:.6}),x-.1,1.05,z),bx(.08,.12,.7,new T.MeshBasicMaterial({color:0xff4d4d}),x+.92,.62,z))});

/* cubierta solar */
const solM=std({color:0x10264a,emissive:0x0a2a55,emissiveIntensity:.55,metalness:.8,roughness:.25});
for(let rI=0;rI<2;rI++)for(let k=0;k<6;k++){const p=bx(2.5,.1,1.7,solM,-7.5+k*3,1.1,-20.5+rI*3.2);p.rotation.x=-.5;scene.add(p);scene.add(bx(.12,.9,.12,std({color:0x1a2a3a}),-7.5+k*3,.5,-20.2+rI*3.2))}

/* árboles */
(()=>{const r=rng(5),N=84,keep=(x,z)=>{if(Math.hypot(x,z)<7.5||Math.abs(x)<3.3||Math.abs(z)<3.3||Math.hypot(x,z)>32)return false;
  for(const b of BD)if(Math.abs(x-b.x)<b.w/2+3&&Math.abs(z-b.z)<b.d/2+3)return false;
  if(Math.abs(x)<11&&z>14&&z<27)return false;if(Math.abs(x)<11&&z<-14&&z>-27)return false;return true};
  const pts=[];let tries=0;while(pts.length<N&&tries++<4000){const x=(r()-.5)*66,z=(r()-.5)*66;if(keep(x,z))pts.push([x,z,.8+r()*.7])}
  const cone=new T.InstancedMesh(new T.ConeGeometry(1.1,3.2,7),std({color:0x0f3d36,emissive:0x062b25,emissiveIntensity:.5,roughness:1}),pts.length);
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.14,.18,1,6),std({color:0x1a1f26,roughness:1}),pts.length);
  const m=new T.Matrix4(),q=new T.Quaternion(),sc=new T.Vector3(),ps=new T.Vector3();
  pts.forEach((p,i)=>{sc.set(p[2],p[2],p[2]);ps.set(p[0],1+1.6*p[2],p[1]);m.compose(ps,q,sc);cone.setMatrixAt(i,m);ps.set(p[0],.5*p[2],p[1]);sc.set(1,p[2],1);m.compose(ps,q,sc);trunk.setMatrixAt(i,m)});
  scene.add(cone,trunk)})();

/* luces de calle */
(()=>{const p=[];for(let x=-30;x<=30;x+=4){p.push(x,.9,2.3,x,.9,-2.3)}for(let z=-30;z<=30;z+=4){p.push(2.3,.9,z,-2.3,.9,z)}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  scene.add(new T.Points(g,new T.PointsMaterial({size:1.7,map:glow,color:0xffd9a0,transparent:true,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true})))})();

/* partículas */
const dust=(()=>{const n=240,p=new Float32Array(n*3),r=rng(11);for(let i=0;i<n;i++){const a=r()*6.283,d=Math.sqrt(r())*40;p[i*3]=Math.cos(a)*d;p[i*3+1]=r()*26+1;p[i*3+2]=Math.sin(a)*d}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(p,3));
  const o=new T.Points(g,new T.PointsMaterial({size:.5,map:glow,color:0x8fc7e8,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending}));scene.add(o);return o})();

/* conductos de energía con pulsos */
const C=[];
function conduit(pts,color,kind,idx,dir=1,n=6){
  const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.5});const segs=[];let len=0;
  const g=new T.Group();scene.add(g);
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=a.distanceTo(b);segs.push({a,b,l});len+=l;
    const horiz=Math.abs(a.x-b.x)>1e-4;g.add(bx(horiz?l+.09:.09,.09,horiz?.09:l+.09,mat,(a.x+b.x)/2,a.y,(a.z+b.z)/2))}
  const sm=new T.SpriteMaterial({map:glow,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const sp=[];for(let i=0;i<n;i++){const s=new T.Sprite(sm);s.scale.set(1.5,1.5,1);g.add(s);sp.push(s)}
  const c={mat,sm,segs,len,sp,kind,idx,dir,speed:.1,g};C.push(c);return c}
const pt=(x,z)=>new T.Vector3(x,.12,z);
const at=(c,u)=>{let d=u*c.len;for(const s of c.segs){if(d<=s.l){return s.a.clone().lerp(s.b,s.l?d/s.l:0)}d-=s.l}return c.segs[c.segs.length-1].b.clone()};
conduit([pt(0,0),pt(-12,0),pt(-12,-2.6)],TEAL,"b",0);
conduit([pt(0,0),pt(10,0),pt(10,-3.6)],TEAL,"b",1);
conduit([pt(0,0),pt(-11,0),pt(-11,5.8)],TEAL,"b",2);
conduit([pt(0,0),pt(12,0),pt(12,4.8)],TEAL,"b",3);
conduit([pt(0,0),pt(0,15.8)],TEAL,"p",4,1,5);
conduit([pt(0,0),pt(0,-17.5)],GRN,"s",5,-1,5);

/* nodos ESP32 */
const NP=[[-15,-7.5,0],[-9,-4.5,0],[8,-10,1],[12.5,-6,1],[-14,8,2],[-8,12,2],[12,9,3],[0,19.6,4]];
const N=NP.map(([x,z,b],i)=>{const g=new T.Group();const top=b<4?BD[b].h+.9:2.6,base=b<4?BD[b].h+.6:1.4;
  const m=new T.MeshBasicMaterial({color:TEAL}),o=mesh(new T.OctahedronGeometry(.42),m,0,top+.8,0),sm=new T.SpriteMaterial({map:glow,color:TEAL,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),s=new T.Sprite(sm);s.scale.set(3,3,1);s.position.y=top+.8;
  const ln=bx(.04,top+.8-base,.04,new T.MeshBasicMaterial({color:TEAL,transparent:true,opacity:.5}),0,(top+.8+base)/2,0);
  g.add(o,s,ln);g.position.set(x,0,z);scene.add(g);return{g,m,sm,o,on:1,i}});

/* cámara orbital */
const cam={th:.7,ph:.98,r:58,tx:0,ty:2,tz:0};const goal={...cam};
let mode="hero",host=null,W=1,H=1,portrait=false,active=false,auto=true,idleUntil=0,sel=-1,hov=-1,layers={nodes:true,flow:true};
const API={onSelect:null,onHover:null,onFrame:null};
function defaults(){const p=W/H<1.1;portrait=p;
  if(mode==="hero"){goal.ph=.98;goal.r=p?88:60;goal.ty=2;goal.tx=0;goal.tz=0}
  else{goal.ph=1;goal.r=p?84:54;goal.ty=2;goal.tx=0;goal.tz=2}}
function resize(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;W=w;H=h;renderer.setSize(w,h,false);camera.aspect=w/h;
  if(mode==="hero"){if(w/h<1.1)camera.setViewOffset(w,h,0,-h*.2,w,h);else camera.setViewOffset(w,h,-w*.2,0,w,h)}else camera.clearViewOffset();
  camera.updateProjectionMatrix();if((w/h<1.1)!==portrait&&sel<0){defaults()}}
let ro=null;
function mount(el,m){mode=m;host=el;el.appendChild(cv);cv.style.cursor="grab";cv.style.touchAction=m==="map"?"none":"pan-y";auto=m==="hero"&&!RM;sel=-1;hov=-1;
  W=el.clientWidth||W;H=el.clientHeight||H;defaults();Object.assign(cam,goal);if(m==="hero"){cam.th=.7;goal.th=.7}
  if(ro)ro.disconnect();ro=new ResizeObserver(resize);ro.observe(el);resize()}
function reset(){sel=-1;API.onSelect&&API.onSelect(-1);defaults()}
function select(i){sel=i;API.onSelect&&API.onSelect(i);if(i>=0){const b=B[i];goal.tx=b.pos.x;goal.ty=b.h*.4;goal.tz=b.pos.z;goal.r=portrait?58:34;goal.ph=.95}else defaults()}

/* entrada */
const ray=new T.Raycaster(),ndc=new T.Vector2(),ptrs=new Map();let down=null,pinch0=0;
function pick(e){const r=cv.getBoundingClientRect();ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);const h=ray.intersectObjects(picks,false);return h.length?h[0].object.userData.idx:-1}
cv.addEventListener("pointerdown",e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});down={x:e.clientX,y:e.clientY,t:performance.now(),m:0};idleUntil=performance.now()+5000;cv.style.cursor="grabbing";
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y)}});
cv.addEventListener("pointermove",e=>{const p=ptrs.get(e.pointerId);
  if(p){const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;idleUntil=performance.now()+5000;
    if(ptrs.size===1){goal.th-=dx*.0055;goal.ph=clamp(goal.ph-dy*.004,.3,1.42);if(down)down.m+=Math.abs(dx)+Math.abs(dy)}
    else if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch0&&d)goal.r=clamp(goal.r*pinch0/d,22,110);pinch0=d;if(down)down.m+=99}}
  else if(mode==="map"&&e.pointerType==="mouse"){const i=pick(e);if(i!==hov){hov=i;cv.style.cursor=i>=0?"pointer":"grab";API.onHover&&API.onHover(i)}}});
const up=e=>{const had=ptrs.delete(e.pointerId);cv.style.cursor=hov>=0?"pointer":"grab";
  if(had&&down&&ptrs.size===0&&e.type==="pointerup"&&down.m<6&&performance.now()-down.t<600&&mode==="map"){const i=pick(e);if(i>=0)select(i);else if(sel>=0)reset()}
  if(ptrs.size===0)down=null};
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
cv.addEventListener("wheel",e=>{if(mode!=="map")return;e.preventDefault();goal.r=clamp(goal.r*(1+e.deltaY*.0012),22,110)},{passive:false});

/* sincronización con los datos */
function sync(S){
  S.ed.forEach((e,i)=>{const b=B[i],ratio=e.kw/e.u,lvl=ratio>1?2:ratio>.75?1:0,col=[TEAL,AMB,RED][lvl];b.lvl=lvl;b.cap.emissive.setHex(col);
    b.tint=S.sv[0].on?.5+.9*clamp(ratio,0,1):.05;
    const c=C[i];c.mat.color.setHex(col);c.sm.color.setHex(col);c.speed=.07+.14*clamp(ratio,0,1.3)});
  const ev=S.sv[5];C[4].speed=ev.on?.06+.12*clamp(ev.v/ev.hi,0,1):.0;C[4].sm.visible=ev.on;C[5].speed=.14;
  acMats.forEach(m=>m.emissiveIntensity=S.sv[1].on?.45:.03);chg.forEach(m=>m.emissiveIntensity=ev.on?.7:.05);
  S.nd.forEach((n,i)=>{N[i].on=n.on})}
function setLayer(k,v){layers[k]=v;if(k==="flow")C.forEach(c=>c.g.visible=v)}
function anchor(i){const v=(i<4?B[i].top:new T.Vector3(0,3.6,20)).clone().project(camera);return{x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H,v:v.z<1&&v.z>-1}}

/* bucle */
let last=performance.now(),time=0;
function loop(now){requestAnimationFrame(loop);if(!active||document.hidden){last=now;return}
  const dt=Math.min(.05,(now-last)/1000);last=now;if(!RM)time+=dt;
  if(auto&&now>idleUntil&&sel<0)goal.th+=dt*.09;
  const k=1-Math.exp(-6*dt);["th","ph","r","tx","ty","tz"].forEach(a=>cam[a]+=(goal[a]-cam[a])*k);
  const sp=Math.sin(cam.ph);camera.position.set(cam.tx+cam.r*sp*Math.sin(cam.th),cam.ty+cam.r*Math.cos(cam.ph),cam.tz+cam.r*sp*Math.cos(cam.th));camera.lookAt(cam.tx,cam.ty,cam.tz);
  B.forEach((b,i)=>{const t=b.tint*(i===sel?1.15:1);b.mats.forEach(m=>m.emissiveIntensity+=(t-m.emissiveIntensity)*Math.min(1,dt*3));
    b.edge.opacity=i===sel?.95:i===hov?.7:.3;b.cap.emissiveIntensity=.8+(i===sel&&!RM?.4*Math.sin(time*4):0)});
  C.forEach(c=>{c.sp.forEach((s,j)=>{let u=((time*c.speed+j/c.sp.length)%1);if(c.dir<0)u=1-u;s.position.copy(at(c,u))})});
  N.forEach(n=>{n.g.visible=layers.nodes;const off=!n.on,bl=off?(Math.sin(time*7)>0?1:.25):1;n.m.color.setHex(off?RED:TEAL);n.sm.color.setHex(off?RED:TEAL);n.sm.opacity=bl;n.o.rotation.y=time*1.5;n.o.position.y+=0});
  subRing.rotation.z=time*.8;beamM.opacity=.16+.08*Math.sin(time*2);orb.scale.setScalar(4+.5*Math.sin(time*2.2));
  dust.rotation.y=time*.012;dust.position.y=Math.sin(time*.3)*.6;
  renderer.render(scene,camera);API.onFrame&&API.onFrame()}
requestAnimationFrame(loop);
document.addEventListener("visibilitychange",()=>{last=performance.now()});

Object.assign(API,{mount,reset,select,sync,setLayer,anchor,resize,setActive:v=>{active=v},toggleRotate:()=>{auto=!auto;idleUntil=0;return auto},rotating:()=>auto});
return API;
}catch(err){console.error("Escena 3D no disponible:",err);return null}
})();
const sync3d=()=>{try{Scene3D&&Scene3D.sync(S)}catch(e){}};

/* =====================================================================
   DATOS SIMULADOS
   ===================================================================== */
const S={hoy:812,mes:18420,kw:Array.from({length:24},()=>R(190,240)),
 ed:[{n:"Aulas A",kw:64,u:110},{n:"Laboratorios",kw:96,u:130},{n:"Biblioteca",kw:48,u:90},{n:"Administración",kw:36,u:70}],
 sv:[["bulb","Iluminación","kW",42,20,70],["snow","Climatización","kW",88,50,130],["drop","Agua","L/min",120,60,200],["cpu","Cómputo","kW",31,15,50],["lift","Elevadores","kW",9,3,18],["plug","Estacionamiento EV","kW",12,4,20],["sprout","Riego","L/min",35,0,90],["cam","Seguridad","cámaras",62,58,64]].map(a=>({i:a[0],n:a[1],u:a[2],v:a[3],lo:a[4],hi:a[5],on:1})),
 al:[{id:1,t:"09:12",m:"Aula 204: luces encendidas sin presencia",ok:0}],tar:2.1};
let aid=1;
const MSG=["Laboratorios: consumo sobre el umbral","Nodo ESP32-07 sin conexión por 15 min","Climatización: temperatura fuera de rango","Biblioteca: consumo nocturno inusual"];
const hora=()=>new Date().toLocaleTimeString("es-MX",{hour:"2-digit",minute:"2-digit"});
const kwT=()=>S.ed.reduce((a,e)=>a+e.kw,0),abiertas=()=>S.al.filter(a=>!a.ok).length;
const lvlOf=e=>{const r=e.kw/e.u;return r>1?2:r>.75?1:0},LV=[["ok","Normal"],["warn","Elevado"],["crit","Crítico"]];
function alerta(m){S.al.unshift({id:++aid,t:hora(),m,ok:0})}
S.nd=["Aulas A","Aulas A","Laboratorios","Laboratorios","Biblioteca","Biblioteca","Administración","Estacionamiento"].map((z,i)=>({id:"ESP32-0"+(i+1),z,t:R(21,27),r:-R(45,75),b:R(60,100),on:1}));

function nodosTick(){S.nd.forEach(n=>{if(!n.on)return;n.t=clamp(n.t+R(-.4,.4),18,34);n.r=clamp(n.r+R(-3,3),-90,-40);n.b=Math.max(5,n.b-R(0,.15));
  if(Math.random()<.015){n.on=0;alerta("Nodo "+n.id+" ("+n.z+") sin conexión")}})}
function tick(){
  S.ed.forEach(e=>{e.kw=clamp(e.kw+R(-6,6)+(e.kw>e.u?-8:0),15,e.u+40)});
  S.sv.forEach(s=>{s.v=s.on?clamp(s.v+R(-.06,.06)*(s.hi-s.lo),s.lo,s.hi):0});
  const k=kwT();S.kw.push(k);S.kw.shift();S.hoy+=k*2.5/3600*30;S.mes+=k*2.5/3600*30;
  if(Math.random()<.04)alerta(MSG[Math.floor(R(0,MSG.length))]);
  S.ed.forEach(e=>{if(e.kw>e.u&&!e._a){e._a=1;alerta(e.n+": consumo sobre el umbral ("+Math.round(e.kw)+" kW)")}if(e.kw<=e.u)e._a=0});
  nodosTick();sync3d();refresh();
}
setInterval(tick,2500);

/* =====================================================================
   NAVEGACIÓN (inicio y vistas, con enlaces por # )
   ===================================================================== */
const V={dash:{t:"Resumen",s:"Estado general del campus",h:"resumen",i:"dash"},map:{t:"Campus 3D",s:"Maqueta interactiva del campus",h:"mapa",i:"cube"},mon:{t:"Monitoreo remoto",s:"Nodos ESP32 conectados",h:"monitoreo",i:"radio"},serv:{t:"Servicios",s:"Sensores y servicios del campus",h:"servicios",i:"layers"},alert:{t:"Alertas",s:"Eventos que requieren atención",h:"alertas",i:"bell"},demo:{t:"Simulador",s:"Prueba el flujo de datos de punta a punta",h:"simulador",i:"sliders"}};
const BYH=Object.fromEntries(Object.entries(V).map(([k,v])=>[v.h,k]));
const NAVL={dash:"Resumen",map:"Campus 3D",mon:"Monitoreo",serv:"Servicios",alert:"Alertas",demo:"Simulador"};
$("#nav").innerHTML=Object.keys(V).map(k=>`<button data-v="${k}">${ic(V[k].i)}<span>${NAVL[k]}</span>${k==="alert"?'<span class="badge" id="nb" hidden>0</span>':""}</button>`).join("");
$$("#nav button").forEach(b=>b.onclick=()=>go(b.dataset.v));

let cur=null,inApp=false,heroVis=true,greeted=false;
function updActive(){if(!Scene3D)return;Scene3D.setActive(inApp?cur==="map":heroVis)}
function go(v){const h="#"+V[v].h;if(location.hash!==h)location.hash=h;showApp(v)}
function showApp(v){
  if(inApp&&cur===v)return;
  inApp=true;cur=v;$("#home").hidden=true;$("#app").hidden=false;document.documentElement.classList.add("inapp");
  $$(".view").forEach(x=>x.hidden=x.id!=="v-"+v);
  $$("#nav button").forEach(b=>{if(b.dataset.v===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  $("#tit").textContent=V[v].t;$("#sub").textContent=V[v].s;
  if(v==="map")mountMap();
  render[v]&&render[v]();refresh();updActive();
  if(!greeted){greeted=true;setTimeout(()=>bot("Campus en línea. Pregúntame por consumo, alertas, nodos o servicios. Escribe «ayuda» para ver todo lo que sé."),700)}
}
function showHome(){
  inApp=false;cur=null;$("#app").hidden=true;$("#home").hidden=false;document.documentElement.classList.remove("inapp");
  if(Scene3D)Scene3D.mount($("#stageHome"),"hero");else $("#stageHome").classList.add("nogl");
  updActive()}
function route(){const v=BYH[location.hash.slice(1)];if(v)showApp(v);else if(inApp)showHome()}
addEventListener("hashchange",route);
$$("[data-enter]").forEach(b=>b.onclick=()=>go(b.dataset.enter));
$$("[data-anchor]").forEach(a=>a.onclick=e=>{e.preventDefault();const t=document.getElementById(a.dataset.anchor);t&&t.scrollIntoView({behavior:RM?"auto":"smooth"})});
$("#goHome").onclick=$("#brandHome").onclick=()=>{location.hash="";showHome()};
$("#tourBtn").onclick=()=>{go("dash");demo()};
$("#bDemo").onclick=demo;
$("#bChat").onclick=()=>toggleChat();
if("IntersectionObserver"in window)new IntersectionObserver(es=>{heroVis=es[0].isIntersecting;updActive()}).observe($(".hero"));

/* HUD de la portada y reloj */
setInterval(()=>{const o=S.nd.filter(n=>n.on).length;$("#h1").textContent=o+"/"+S.nd.length;$("#h2").innerHTML=Math.round(R(28,64))+"<small>ms</small>";$("#h3").innerHTML=f(kwT())+"<small>kW</small>";
  $("#clock").textContent=new Date().toLocaleTimeString("es-MX")},1000);

/* =====================================================================
   VISTAS
   ===================================================================== */
const render={},upd={};
function refresh(){if(!inApp)return;const nb=$("#nb"),n=abiertas();nb.textContent=n;nb.hidden=!n;upd[cur]&&upd[cur]();updLabels();updDetail()}

/* --- Resumen --- */
render.dash=()=>{$("#v-dash").innerHTML=`<div class="kpis" id="kp"></div>
<div class="g2"><div class="card"><div class="ch-h"><h3>Potencia del campus</h3><span class="sub2">Últimas 24 lecturas, en kW</span></div><canvas class="chart" id="cl" role="img" aria-label="Gráfica de la potencia del campus en las últimas lecturas"></canvas></div>
<div class="card"><div class="ch-h"><h3>Carga por edificio</h3><span class="sub2">kW</span></div><div id="eb"></div><p class="legend2"><u></u>Umbral de cada edificio</p></div></div>
<div class="card"><h3 style="margin-bottom:.8rem">Recomendaciones de ahorro</h3><ul class="reco"><li>${ic("check")}Apaga la iluminación tras 15 minutos sin presencia.</li><li>${ic("check")}Revisa el consumo nocturno de Biblioteca.</li><li>${ic("check")}Concentra los laboratorios en bloques de horario.</li></ul></div>`};
upd.dash=()=>{const k=kwT(),a=abiertas();
  $("#kp").innerHTML=[["Consumo hoy",f(S.hoy),"kWh","Cerca de 11 % menos que ayer",0],["Consumo del mes",f(S.mes),"kWh","Acumulado del mes",0],["Costo del mes","$"+f(S.mes*S.tar),"MXN","Tarifa de $"+S.tar.toFixed(2)+" por kWh",0],["Potencia actual",f(k),"kW","Suma de 4 edificios",0],["Alertas abiertas",a,"","sin atender",a>0],["CO₂ del mes",f(S.mes*.435/1000,1),"t","Factor de 0.435 kg por kWh",0]]
   .map(x=>`<div class="kpi ${x[4]?"alert":""}"><span>${x[0]}</span><b>${x[1]}${x[2]?`<small>${x[2]}</small>`:""}</b><em>${x[3]}</em></div>`).join("");
  $("#eb").innerHTML=S.ed.map(e=>{const mx=e.u+40,l=LV[lvlOf(e)][0];return`<div class="lb ${l}"><span class="n">${e.n}</span><div class="track"><i style="width:${Math.min(100,e.kw/mx*100)}%"></i><u style="left:${e.u/mx*100}%"></u></div><b>${f(e.kw)}<small>kW</small></b></div>`}).join("");
  chart($("#cl"),S.kw)};
function chart(c,a){const dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;c.width=w*dpr;c.height=h*dpr;const x=c.getContext("2d");x.setTransform(dpr,0,0,dpr,0,0);
  const pl=46,pr=14,pt=12,pb=26,mn=Math.floor((Math.min(...a)-6)/10)*10,st=Math.max(10,Math.ceil((Math.max(...a)+6-mn)/4/10)*10),mx=mn+st*4;
  const px=i=>pl+i/(a.length-1)*(w-pl-pr),py=v=>pt+(1-(v-mn)/(mx-mn))*(h-pt-pb);
  x.font='11px "JetBrains Mono",monospace';x.textBaseline="middle";
  for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4,y=py(v);x.strokeStyle="rgba(150,185,215,.12)";x.lineWidth=1;x.beginPath();x.moveTo(pl,y);x.lineTo(w-pr,y);x.stroke();x.fillStyle="#8498ab";x.textAlign="right";x.fillText(Math.round(v),pl-10,y)}
  x.textBaseline="alphabetic";x.fillStyle="#8498ab";x.textAlign="left";x.fillText("hace 60 s",pl,h-6);x.textAlign="right";x.fillText("ahora",w-pr,h-6);
  const g=x.createLinearGradient(0,pt,0,h-pb);g.addColorStop(0,"rgba(63,216,189,.30)");g.addColorStop(1,"rgba(63,216,189,0)");
  x.beginPath();a.forEach((v,i)=>i?x.lineTo(px(i),py(v)):x.moveTo(px(i),py(v)));x.lineTo(px(a.length-1),h-pb);x.lineTo(px(0),h-pb);x.closePath();x.fillStyle=g;x.fill();
  x.beginPath();a.forEach((v,i)=>i?x.lineTo(px(i),py(v)):x.moveTo(px(i),py(v)));x.strokeStyle="#3fd8bd";x.lineWidth=2.2;x.lineJoin="round";x.stroke();
  const ex=px(a.length-1),ey=py(a[a.length-1]);x.fillStyle="rgba(63,216,189,.25)";x.beginPath();x.arc(ex,ey,8,0,7);x.fill();x.fillStyle="#3fd8bd";x.beginPath();x.arc(ex,ey,4,0,7);x.fill()}
addEventListener("resize",()=>{if(inApp&&cur==="dash")upd.dash()});

/* --- Mapa 3D --- */
const lblEls=[];let selIdx=-1;
function mountMap(){
  if(!Scene3D){if(!$("#stageMap").firstChild){$("#stageMap").innerHTML='<div class="nogl-msg"><div><h3 style="color:var(--tx);font:600 1.1rem var(--f-d);margin-bottom:.5rem">El mapa 3D no está disponible</h3><p>Tu navegador no pudo iniciar los gráficos 3D (WebGL). Puedes seguir usando el resto del campus desde el menú.</p></div></div>'}return}
  Scene3D.mount($("#stageMap"),"map");
  Scene3D.onSelect=i=>{selIdx=i;buildDetail();updLabels(true)};
  Scene3D.onHover=()=>{};Scene3D.onFrame=updLabels;
  if(!lblEls.length){const names=["Aulas A","Laboratorios","Biblioteca","Administración","Estacionamiento EV"];names.forEach((n,i)=>{const d=document.createElement("div");d.className="lbl";d.innerHTML=`<span>${n}</span><b></b>`;$("#lbls").appendChild(d);lblEls.push(d)})}
  $("#mRot").setAttribute("aria-pressed",String(Scene3D.rotating()));
  selIdx=-1;buildDetail();sync3d()}
function updLabels(){if(!Scene3D||cur!=="map")return;lblEls.forEach((el,i)=>{const a=Scene3D.anchor(i);el.hidden=!a.v;if(!a.v)return;el.style.transform=`translate(${Math.round(a.x)}px,${Math.round(a.y)}px) translate(-50%,-115%)`;
  const lv=i<4?LV[lvlOf(S.ed[i])][0]:"ok",kw=i<4?S.ed[i].kw:S.sv[5].v;el.className="lbl "+(lv==="ok"?"":lv)+(i===selIdx?" sel":"");$("b",el).textContent=f(kw)+" kW"})}
function buildDetail(){const d=$("#detail");if(selIdx<0){d.hidden=true;d.innerHTML="";return}
  const e=S.ed[selIdx],ns=S.nd.map((n,i)=>({n,i})).filter(x=>x.n.z===e.n);
  d.hidden=false;d.innerHTML=`<div class="dh"><div><span class="eyebrow">Edificio</span><h3 class="t">${e.n}</h3></div><button class="x" id="dClose" aria-label="Cerrar detalle">${ic("x")}</button></div>
  <div class="dbig"><b id="dKw"></b><small>kW</small><span class="chip" id="dChip"></span></div>
  <div class="track" style="margin:.4rem 0 .2rem"><i id="dBar" style="width:0"></i><u id="dU"></u></div>
  <dl class="dl"><dt>Umbral</dt><dd>${e.u} kW</dd><dt>Carga sobre el umbral</dt><dd id="dLoad"></dd><dt>Nodos en línea</dt><dd id="dNd"></dd></dl>
  <ul class="dn">${ns.map(x=>`<li><span>${x.n.id}</span><span data-nd="${x.i}"></span></li>`).join("")}</ul>
  <button class="btn ghost sm" id="dSpike">Simular pico de consumo</button>`;
  $("#dClose").onclick=()=>Scene3D.reset();$("#dSpike").onclick=()=>{e.kw=e.u+35;tick()};updDetail()}
function updDetail(){if(selIdx<0||cur!=="map")return;const e=S.ed[selIdx],l=lvlOf(e),mx=e.u+40,ns=S.nd.filter(n=>n.z===e.n);
  $("#dKw").textContent=f(e.kw);const c=$("#dChip");c.className="chip "+LV[l][0];c.textContent=LV[l][1];
  $("#dBar").style.width=Math.min(100,e.kw/mx*100)+"%";$("#dBar").style.background=["var(--ac)","var(--am)","var(--rd)"][l];$("#dU").style.left=e.u/mx*100+"%";
  $("#dLoad").textContent=f(e.kw/e.u*100)+" %";$("#dNd").textContent=ns.filter(n=>n.on).length+"/"+ns.length;
  $$("[data-nd]").forEach(s=>{const n=S.nd[s.dataset.nd];s.textContent=n.on?"En línea · "+f(n.t,1)+" °C":"Sin conexión";s.style.color=n.on?"":"var(--rd)"})}
$("#mReset").onclick=()=>Scene3D&&Scene3D.reset();
$("#mRot").onclick=()=>{if(!Scene3D)return;$("#mRot").setAttribute("aria-pressed",String(Scene3D.toggleRotate()))};
const lay=(id,k)=>{$(id).onclick=()=>{const p=$(id).getAttribute("aria-pressed")!=="true";$(id).setAttribute("aria-pressed",String(p));Scene3D&&Scene3D.setLayer(k,p)}};lay("#mNodes","nodes");lay("#mFlow","flow");

/* --- Monitoreo --- */
render.mon=()=>{$("#v-mon").innerHTML=`<div class="card"><div class="hdr-c"><div><h3 id="monT"></h3><p class="sub2">Reinicia o reconecta nodos a distancia</p></div><div class="actions" style="margin:0"><button class="btn pri sm" id="mRep">${ic("down")}Copiar informe CSV</button><button class="btn ghost sm" id="mAll">${ic("refresh")}Reconectar caídos</button></div></div></div>
<div class="cards">${S.nd.map((n,i)=>`<article class="nd ${n.on?"":"off"}"><div class="nd-h"><h4>${n.id}</h4><span class="chip ${n.on?"ok":"crit"}">${n.on?"En línea":"Sin conexión"}</span></div><p class="zone">${n.z}</p>
<div class="met"><div><span>TEMP.</span><b id="nt${i}"></b></div><div><span>SEÑAL</span><b id="nr${i}"></b></div><div><span>BATERÍA</span><b id="nb${i}"></b></div></div>
<button class="btn ghost sm" data-i="${i}">${n.on?"Reiniciar":"Reconectar"}</button></article>`).join("")}</div>`;
  $$("#v-mon .nd button").forEach(b=>b.onclick=()=>reinicia(+b.dataset.i));$("#mAll").onclick=()=>S.nd.forEach((n,i)=>n.on||reinicia(i));$("#mRep").onclick=csv;monSig=sigMon()};
let monSig="";const sigMon=()=>S.nd.map(n=>n.on).join("");
upd.mon=()=>{if(sigMon()!==monSig){render.mon();}
  $("#monT").textContent=S.nd.filter(n=>n.on).length+" de "+S.nd.length+" nodos en línea";
  S.nd.forEach((n,i)=>{$("#nt"+i).textContent=f(n.t,1)+" °C";$("#nr"+i).textContent=f(n.r)+" dBm";$("#nb"+i).textContent=f(n.b)+" %"})};
function reinicia(i){const n=S.nd[i];log("Reiniciando "+n.id+" a distancia…");n.on=0;sync3d();refresh();if(cur==="mon")render.mon(),upd.mon();setTimeout(()=>{n.on=1;n.b=Math.max(n.b,60);log(n.id+" reconectado → 200 OK");sync3d();if(cur==="mon")render.mon(),upd.mon()},1800)}
function csv(){const r=["nodo,zona,temp_c,senal_dbm,bateria_pct,estado",...S.nd.map(n=>[n.id,n.z,f(n.t,1),f(n.r),f(n.b),n.on?"en linea":"caido"].join(","))].join("\n");
  const ok=()=>log("Informe CSV copiado al portapapeles ("+S.nd.length+" nodos)"),no=()=>log("Informe CSV de "+S.nd.length+" nodos:\n"+r);
  try{navigator.clipboard.writeText(r).then(ok,no)}catch(e){no()}}

/* --- Servicios --- */
render.serv=()=>{$("#v-serv").innerHTML=`<p class="muted">Cada tarjeta es un sensor o nodo. Usa el interruptor para apagar o encender el servicio; el cambio se ve también en el mapa 3D.</p><div class="cards">${S.sv.map((s,i)=>`<article class="svc ${s.on?"":"off"}"><div class="svc-h"><span class="ico">${ic(s.i)}</span><button class="sw" role="switch" aria-checked="${!!s.on}" aria-label="${s.n}" data-i="${i}"></button></div><h4>${s.n}</h4><p class="val"><b id="sv${i}"></b><small>${s.u}</small></p><p class="st">${s.on?"Activo":"Apagado"}</p></article>`).join("")}</div>`;
  $$("#v-serv .sw").forEach(b=>b.onclick=()=>{S.sv[b.dataset.i].on^=1;if(!S.sv[b.dataset.i].on)S.sv[b.dataset.i].v=0;sync3d();render.serv();upd.serv()})};
upd.serv=()=>S.sv.forEach((s,i)=>{const e=$("#sv"+i);if(e)e.textContent=f(s.v)});

/* --- Alertas --- */
let alSig="";const sigAl=()=>S.al.map(a=>a.id+":"+a.ok).join();
render.alert=()=>{const o=abiertas();alSig=sigAl();$("#v-alert").innerHTML=`<div class="card"><div class="hdr-c" style="margin-bottom:.4rem"><div><h3>Alertas</h3><p class="sub2">${o} abiertas de ${S.al.length}</p></div>${o?'<button class="btn ghost sm" id="aAll">Atender todas</button>':""}</div>
<ul class="alist">${S.al.length?S.al.map(a=>`<li class="${a.ok?"done":""}"><span class="sev"></span><time>${a.t}</time><span class="msg">${a.m}</span>${a.ok?'<span class="chip">Atendida</span>':`<button class="btn ghost sm" data-id="${a.id}">Atender</button>`}</li>`).join(""):'<li class="empty">Sin alertas</li>'}</ul></div>`;
  $$("#v-alert button[data-id]").forEach(b=>b.onclick=()=>{S.al.find(a=>a.id==b.dataset.id).ok=1;render.alert();refresh()});const aa=$("#aAll");if(aa)aa.onclick=()=>{S.al.forEach(a=>a.ok=1);render.alert();refresh()}};
upd.alert=()=>{if(sigAl()!==alSig)render.alert()};

/* --- Simulador --- */
const log=t=>{const l=$("#log");l.textContent=`[${new Date().toLocaleTimeString("es-MX")}] ${t}\n`+(l.textContent.startsWith("Esperando")?"":l.textContent)};
function nodo(){const e=S.ed[Math.floor(R(0,4))],v=Math.round(R(1,10))*10;log(`POST /ingest  {"nodo":"ESP32-0${Math.ceil(R(1,9))}","espacio":"${e.n}","kw":${f(e.kw,1)},"presencia":${Math.random()<.6?1:0},"temp":${f(R(21,27),1)}}\n   → 200 OK, lectura guardada`);tick()}
$("#bNodo").onclick=nodo;
$("#bPico").onclick=()=>{const e=S.ed[1];e.kw=e.u+35;log(`PICO simulado en ${e.n}: ${f(e.kw)} kW (umbral ${e.u})\n   → alerta creada`);tick()};
let au=0;$("#bAuto").onclick=()=>{if(au){clearInterval(au);au=0}else{nodo();au=setInterval(nodo,3000)}$("#bAuto").setAttribute("aria-pressed",String(!!au));$("#bAuto").textContent="Envío automático: "+(au?"encendido":"apagado")};

/* =====================================================================
   ASISTENTE (solo texto)
   ===================================================================== */
const prom=k=>S.nd.reduce((a,n)=>a+n[k],0)/S.nd.length;
function resp(t){
  const n=nz(t),h=(...w)=>w.some(x=>n.includes(x));
  const X=extra(n,h);if(X)return X;
  const sv=[["ilumin",0],["luz",0],["luces",0],["climat",1],["agua",2],["comput",3],["elevad",4],["estacion",5],["rieg",6],["segur",7]];
  if(h("apaga","desactiva","enciende","prende","activa")){const m=sv.find(x=>n.includes(x[0]));if(m){const s=S.sv[m[1]],on=h("enciende","prende")||(h("activa")&&!h("desactiva"));s.on=on?1:0;if(!on)s.v=0;sync3d();refresh();if(cur==="serv"){render.serv();upd.serv()}return `Listo, ${on?"encendí":"apagué"} ${s.n}.`}return "Dime qué servicio: iluminación, climatización, agua, cómputo, elevadores, estacionamiento, riego o seguridad."}
  if(h("hola","buenas"))return "Hola, soy el asistente del campus. Pregúntame por consumo, alertas, servicios o recomendaciones.";
  if(h("hoy"))return `Hoy el campus lleva ${f(S.hoy)} kilovatios hora, unos ${f(S.hoy*S.tar)} pesos.`;
  if(h("mes","mensual","costo"))return `En el mes van ${f(S.mes)} kilovatios hora, cerca de ${f(S.mes*S.tar)} pesos.`;
  if(h("edificio","laboratorio","aula","biblioteca","administracion")){const m=[...S.ed].sort((a,b)=>b.kw-a.kw);return `Ahora mismo ${m[0].n} consume más, con ${f(m[0].kw)} kilovatios. Le siguen ${m[1].n} con ${f(m[1].kw)} y ${m[2].n} con ${f(m[2].kw)}.`}
  if(h("alerta","falla","incidencia")){go("alert");const a=S.al.filter(x=>!x.ok);return a.length?`Hay ${a.length} alertas abiertas. La más reciente: ${a[0].m}.`:"No hay alertas abiertas."}
  if(h("servicio")){go("serv");return `Hay ${S.sv.filter(s=>s.on).length} de ${S.sv.length} servicios activos. Te los muestro.`}
  if(h("sensor","dispositivo","estado"))return `${S.nd.filter(x=>x.on).length} de ${S.nd.length} nodos ESP32 reportan en línea.`;
  if(h("recomend","ahorr"))return "Apaga la iluminación tras quince minutos sin presencia, revisa el consumo nocturno y agrupa los laboratorios por horario.";
  if(h("predic","manana","semana","pronostico"))return `Se esperan unos ${f(S.hoy*1.04+300)} kilovatios hora mañana, con un pico entre la una y las cuatro de la tarde.`;
  if(h("panel","inicio","resumen")){go("dash");return "Aquí está el resumen general."}
  if(h("demo","simul")){go("demo");return "Abro el simulador para que generes lecturas."}
  if(h("ayuda","puedes"))return "Prueba: consumo de hoy, consumo por edificio, alertas, estado de nodos, apaga la climatización, recomendaciones, predicción o muéstrame el mapa.";
  return "No lo entendí. Prueba con: estado de nodos, consumo de hoy, temperatura, alertas, apaga la iluminación o escribe ayuda.";
}
function extra(n,h){
  const nav={servicios:"serv",alertas:"alert",resumen:"dash",panel:"dash",monitoreo:"mon",demo:"demo",simulador:"demo",mapa:"map",campus:"map","3d":"map",maqueta:"map"};
  if(h("ve a","abre","muestrame","llevame","ir a")){const k=Object.keys(nav).find(x=>n.includes(x));if(k){go(nav[k]);return "Abriendo "+V[nav[k]].t+"."}}
  if(h("atiende todas","resuelve","limpia alertas","borra alertas")){const c=abiertas();S.al.forEach(a=>a.ok=1);refresh();if(cur==="alert")render.alert();return c?`Listo, atendí ${c} alertas.`:"No había alertas abiertas."}
  if(h("reinicia","reconecta")){const c=S.nd.map((x,i)=>x.on?-1:i).filter(i=>i>=0);if(!c.length)return "Todos los nodos están en línea, no hay nada que reconectar.";c.forEach(reinicia);return `Reconectando ${c.length} nodo${c.length>1?"s":""} a distancia.`}
  if(h("nodo","monitoreo","en linea","conectad")){const c=S.nd.filter(x=>!x.on);go("mon");return c.length?`${S.nd.length-c.length} de ${S.nd.length} nodos en línea. Sin conexión: ${c.map(x=>x.id).join(", ")}.`:`Los ${S.nd.length} nodos están en línea. Latencia promedio de unos 40 milisegundos.`}
  if(h("temperatura","calor","frio"))return `La temperatura promedio de los espacios es ${f(prom("t"),1)} grados. El punto más cálido es ${[...S.nd].sort((a,b)=>b.t-a.t)[0].z}.`;
  if(h("bateria"))return `Los nodos tienen ${f(prom("b"))}% de batería en promedio. La más baja es ${f(Math.min(...S.nd.map(x=>x.b)))}%.`;
  if(h("senal","wifi","rssi"))return `La señal promedio es de ${f(prom("r"))} decibeles, es una conexión estable.`;
  if(h("co2","carbono","huella","ambient"))return `Este mes el campus emitió cerca de ${f(S.mes*.435/1000,1)} toneladas de CO₂. Reducir un 10% de consumo evitaría ${f(S.mes*.435/10000,1)} toneladas.`;
  if(h("ayer","comparar","compara"))return `Hoy llevas ${f(S.hoy)} kilovatios hora; ayer cerraste en unos ${f(S.hoy*1.12)}. Vas aproximadamente 11% por debajo.`;
  if(h("cuanto puedo ahorrar","ahorro posible","potencial"))return `Con las recomendaciones activas podrías ahorrar cerca de ${f(S.mes*S.tar*.12)} pesos al mes, un 12% aproximado.`;
  if(h("agua")&&!h("apaga","enciende"))return `El consumo de agua es de ${f(S.sv[2].v)} litros por minuto.`;
  if(h("mayor consumo","que consume mas","servicio que mas")){const m=[...S.sv].filter(s=>s.u==="kW").sort((a,b)=>b.v-a.v)[0];return `El servicio que más energía usa es ${m.n}, con ${f(m.v)} kilovatios.`}
  if(h("pico","provoca"))return (()=>{const e=S.ed[1];e.kw=e.u+35;tick();return `Simulé un pico en ${e.n}; ya se generó la alerta.`})();
  if(h("informe","descarga","exporta","reporte")){csv();return "Copié el informe de nodos en formato CSV; también queda en el registro del simulador."}
  if(h("hora","fecha","dia es"))return "Son las "+hora()+" del "+new Date().toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long"})+".";
  if(h("quien eres","que eres","como te llamas"))return "Soy el asistente energético del campus. Monitoreo nodos, consumo y alertas, y respondo por chat.";
  if(h("que haces","que sabes","funciones"))return "Puedo informar consumo, alertas, nodos, temperatura, batería, CO₂, ahorro y predicción; apagar o encender servicios, reiniciar nodos, atender alertas, exportar informes y cambiar de pantalla.";
  if(h("gracias"))return "¡Con gusto! Aquí sigo monitoreando el campus.";
  if(h("adios","hasta luego","nos vemos"))return "Hasta luego. El campus queda bajo vigilancia.";
  if(h("chiste"))return "¿Por qué el sensor fue al psicólogo? Porque tenía demasiadas lecturas sin resolver.";
  return null}

const ms=$("#ms"),add=(t,c)=>{const d=document.createElement("div");d.className="m "+c;d.textContent=t;ms.appendChild(d);ms.scrollTop=ms.scrollHeight};
const bot=t=>add(t,"b");
function enviar(t){t=t.trim();if(!t)return;add(t,"u");$("#ct").value="";setTimeout(()=>bot(resp(t)),350)}
function toggleChat(v){const c=$("#chat");c.hidden=v===undefined?!c.hidden:!v;$("#bChat").setAttribute("aria-expanded",String(!c.hidden));if(!c.hidden)setTimeout(()=>{try{$("#ct").focus({preventScroll:true})}catch(e){}},50)}
$("#cX").onclick=()=>toggleChat(false);
$("#cf").onsubmit=e=>{e.preventDefault();enviar($("#ct").value)};
const sug=["Estado de nodos","Consumo de hoy","Alertas","Temperatura","¿Cuánto puedo ahorrar?","Muéstrame el mapa"];
$("#cc").innerHTML=sug.map(c=>`<button type="button">${c}</button>`).join("");$$("#cc button").forEach(b=>b.onclick=()=>enviar(b.textContent));
addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#voz").hidden)cerrarVoz();if(!$("#chat").hidden)toggleChat(false);tourId++;$("#tour").hidden=true}});


/* =====================================================================
   COMANDO DE VOZ (solo escucha; responde por texto, sin sonido)
   ===================================================================== */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const oc=$("#orb"),ox=oc.getContext("2d");let vmode="idle",amp=0,vrun=false,rec=null,ml=false,lastR="";
const CH=["¿Cuánto consumo hoy?","Estado de los nodos","Apaga la climatización","¿Cuánto puedo ahorrar?","Muéstrame el mapa","Repite"];
$("#chips").innerHTML=CH.map(c=>`<button type="button">${c}</button>`).join("");$$("#chips button").forEach(b=>b.onclick=()=>simVoz(b.textContent));
function orb(t){
  if(!vrun)return;const tg=vmode==="listen"?R(.35,1):vmode==="speak"?.45+.4*Math.abs(Math.sin(t/140)):.12+.06*Math.sin(t/600);amp+=(tg-amp)*.18;
  const w=640,c=w/2;ox.clearRect(0,0,w,w);const g=ox.createRadialGradient(c,c,20,c,c,200+amp*70);g.addColorStop(0,"#bff5e9");g.addColorStop(.5,"#3fd8bd");g.addColorStop(1,"rgba(63,216,189,0)");
  ox.fillStyle=g;ox.beginPath();ox.arc(c,c,120+amp*60,0,7);ox.fill();
  for(let i=0;i<72;i++){const a=i/72*Math.PI*2,l=14+amp*90*(.4+.6*Math.abs(Math.sin(i*1.7+t/220)));ox.strokeStyle=vmode==="speak"?"#ffb25b":"#9fe9da";ox.lineWidth=6;ox.lineCap="round";
    ox.beginPath();ox.moveTo(c+Math.cos(a)*215,c+Math.sin(a)*215);ox.lineTo(c+Math.cos(a)*(215+l),c+Math.sin(a)*(215+l));ox.stroke()}
  requestAnimationFrame(orb)}
function abrirVoz(){toggleChat(false);$("#voz").hidden=false;$("#tr").textContent="";$("#an").textContent="";$("#st").textContent="Toca la esfera para hablar";vmode="idle";if(!vrun){vrun=true;requestAnimationFrame(orb)}}
function cerrarVoz(){try{speechSynthesis.cancel()}catch(e){}$("#voz").hidden=true;vrun=false;vmode="idle";try{rec&&rec.abort()}catch(e){}}
$("#bVoz").onclick=()=>{abrirVoz();escuchar()};$("#vX").onclick=cerrarVoz;oc.onclick=escuchar;
$("#vMl").onclick=()=>{ml=!ml;$("#vMl").setAttribute("aria-pressed",String(ml));$("#vMl").textContent="Manos libres: "+(ml?"encendido":"apagado");if(ml&&vmode==="idle")escuchar()};
function escuchar(){try{speechSynthesis.cancel()}catch(e){}
  if(!SR){$("#st").textContent="Tu navegador no tiene reconocimiento de voz";$("#an").textContent="Usa Chrome o Edge, o toca uno de los comandos de abajo para ver cómo funciona.";return}
  try{rec=new SR();rec.lang="es-MX";rec.interimResults=true;rec.maxAlternatives=1;vmode="listen";$("#st").textContent="Escuchando…";$("#an").textContent="";
    rec.onresult=e=>{const r=e.results[e.results.length-1];$("#tr").textContent="“"+r[0].transcript+"”";if(r.isFinal)procesa(r[0].transcript)};
    rec.onerror=()=>{vmode="idle";$("#st").textContent="No pude escucharte. Toca la esfera o elige un comando."};
    rec.onend=()=>{if(vmode==="listen"){vmode="idle";if(ml&&vrun)setTimeout(escuchar,300)}};rec.start()}catch(e){}}
async function simVoz(t){abrirVoz();vmode="listen";$("#st").textContent="Escuchando (simulado)…";$("#an").textContent="";$("#tr").textContent="";
  let s="";for(const ch of t){s+=ch;$("#tr").textContent="“"+s+"”";await sl(55)}await sl(250);procesa(t)}
let hablaOn=true;
$("#vSp").onclick=()=>{hablaOn=!hablaOn;$("#vSp").setAttribute("aria-pressed",String(hablaOn));$("#vSp").textContent="Respuesta hablada: "+(hablaOn?"sí":"no");if(!hablaOn&&"speechSynthesis"in window)speechSynthesis.cancel()};
function hablar(t){return new Promise(res=>{
  const fin=()=>res(),est=Math.min(6000,1200+t.length*28);
  if(!hablaOn||!("speechSynthesis"in window)||typeof SpeechSynthesisUtterance==="undefined")return setTimeout(fin,est);
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="es-MX";u.rate=1;
    const v=speechSynthesis.getVoices().find(x=>x.lang==="es-MX")||speechSynthesis.getVoices().find(x=>x.lang.startsWith("es"));if(v)u.voice=v;
    let done=false;const end=()=>{if(!done){done=true;fin()}};u.onend=u.onerror=end;setTimeout(end,15000);speechSynthesis.speak(u)}catch(e){setTimeout(fin,est)}})}
if("speechSynthesis"in window)speechSynthesis.onvoiceschanged=()=>{};
async function procesa(t){t=t.replace(/^(oye|hey|hola)?\s*campus[,.\s]*/i,"");const n=nz(t);
  if(/^(para|silencio|callate|detente)/.test(n)){try{speechSynthesis.cancel()}catch(e){}vmode="idle";$("#st").textContent="Silencio";return}
  if(/^(cierra|salir|adios)/.test(n)){cerrarVoz();return}
  const r=/repite/.test(n)&&lastR?lastR:resp(t);lastR=r;add(t,"u");add(r,"b");
  vmode="speak";$("#st").textContent="Respondiendo…";$("#an").textContent=r;
  await hablar(r);vmode="idle";$("#st").textContent=ml?"Escuchando…":"Toca la esfera para hablar";if(ml&&vrun)setTimeout(escuchar,300)}

/* =====================================================================
   RECORRIDO GUIADO
   ===================================================================== */
let tourId=0;
$("#tourX").onclick=()=>{tourId++;$("#tour").hidden=true;S.sv[0].on=1;sync3d()};
async function demo(){
  const my=++tourId,live=()=>my===tourId;
  const say=async(n,x,ms=3400)=>{if(!live())return false;$("#tour").hidden=false;$("#tourN").textContent=n+" / 5";$("#tourTxt").textContent=x;await sl(ms);return live()};
  toggleChat(false);cerrarVoz();S.sv[0].on=1;
  go("dash");if(!await say(1,"El resumen se actualiza con las lecturas de los nodos."))return;
  go("map");await sl(300);Scene3D&&Scene3D.select(1);if(!await say(2,"En el mapa 3D cada edificio muestra su carga. Toca uno para ver el detalle.",4200))return;
  S.sv[0].on=0;sync3d();if(!await say(3,"Si apagas la iluminación, las ventanas del campus se oscurecen.",3600)){S.sv[0].on=1;sync3d();return}
  S.sv[0].on=1;sync3d();Scene3D&&Scene3D.reset();
  S.ed[1].kw=S.ed[1].u+30;tick();go("alert");if(!await say(4,"Un pico de consumo genera una alerta automática."))return;
  go("dash");$("#tourN").textContent="5 / 5";$("#tourTxt").textContent="Pregunta al asistente en lenguaje natural.";toggleChat(true);
  const q="¿cuánto consumo hoy?",i=$("#ct");i.value="";for(const ch of q){if(!live())return;i.value+=ch;await sl(45)}await sl(300);if(!live())return;enviar(q);
  await sl(3200);if(!live())return;toggleChat(false);$("#tour").hidden=true}

/* =====================================================================
   ARRANQUE
   ===================================================================== */
for(let i=0;i<3;i++)tick();
if(Scene3D){Scene3D.mount($("#stageHome"),"hero");Scene3D.sync(S)}else $("#stageHome").classList.add("nogl");
if(BYH[location.hash.slice(1)])showApp(BYH[location.hash.slice(1)]);else updActive();
