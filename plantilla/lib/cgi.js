// Estudio CGI motion de @proyecto_av (Three.js): luz de estudio, materiales brillantes, piezas, subtítulos y cámara.
// Uso en index.html: <script src="three.min.js"> <script src="words.js"> <script src="cgi.js"> y luego
//   const ALL=[…objetos]; iniciar(ALL, ['S2','S3',…], t=>{ show(…); bg('#…'); light(…); look(…); placeS(…) });
(function(){document.head.insertAdjacentHTML('beforeend',`<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:#10131c;font-family:Inter,-apple-system,'Helvetica Neue',sans-serif}
#gl{position:absolute;left:0;top:0;width:1080px;height:1920px}
#topg{position:absolute;left:0;top:0;width:1080px;height:560px;background:linear-gradient(#05070cc0,#05070c60 50%,transparent)}
#botg{position:absolute;left:0;bottom:0;width:1080px;height:380px;background:linear-gradient(transparent,#05070c90)}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse 80% 65% at 50% 52%,transparent 55%,#00000066 100%)}
#flash{position:absolute;inset:0;background:#fff;opacity:0}
#cap{position:absolute;top:170px;left:60px;width:960px;text-align:center;font-weight:800;font-size:80px;line-height:1.1;color:#fff;letter-spacing:-1px;
 text-shadow:0 4px 0 #00000040,0 6px 26px #000000a0,0 0 4px #0008}
#cap b{color:#ff7a45;font-weight:900}
#labels{position:absolute;inset:0}
.pill{position:absolute;left:0;top:0;background:#262833ee;color:#fff;font-weight:800;font-size:46px;padding:18px 36px;border-radius:22px;white-space:nowrap;box-shadow:0 12px 30px #0006;opacity:0}
.pill.or{background:#ff7a45;color:#1d1a22}
.num{position:absolute;left:0;top:0;color:#fff;font-weight:900;font-size:215px;line-height:.9;letter-spacing:-10px;white-space:nowrap;text-align:center;text-shadow:0 12px 40px #000a;opacity:0}
.num small{display:block;font-size:54px;letter-spacing:0;font-weight:800;margin-top:22px;color:#ffffffe0}
.num b{color:#ff7a45}
#brand{position:absolute;bottom:70px;width:100%;text-align:center;font-family:'JetBrains Mono',Menlo,monospace;font-weight:700;font-size:28px;color:#fff;text-shadow:0 2px 8px #0009}
#brand b{color:#ff7a45}
#prog{position:absolute;bottom:40px;left:140px;width:800px;height:8px;border-radius:4px;background:#ffffff40}
#progf{height:8px;border-radius:4px;background:#ff7a45;width:0}
</style>`);
document.body.innerHTML=`<canvas id="gl" width="1080" height="1920"></canvas><div id="vig"></div><div id="topg"></div><div id="botg"></div><div id="labels"></div><div id="flash"></div><div id="cap"></div><div id="brand">@<b>proyecto</b>_av</div><div id="prog"><div id="progf"></div></div>`})();
const DUR=window.DUR||55;
const $=id=>document.getElementById(id);
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const p=(t,a,b)=>cl((t-a)/(b-a));
const eo=x=>1-Math.pow(1-x,3);
const eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const sm=x=>x*x*(3-2*x);
const back=x=>{const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const lerp=(a,b,x)=>a+(b-a)*x;
const S=k=>(window.MARKS&&MARKS[k]!=null)?MARKS[k]:0;
const PI=Math.PI;
// hora exacta en que la voz dice una palabra (n = cuál aparición)
const nrm=w=>w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const WA=(w,m)=>{const h=(window.WORDS||[]).find(x=>nrm(x[0])===nrm(w)&&x[1]/1000>=S(m)-.05);return h?h[1]/1000:S(m)+1};
const WT=(w,n=0)=>{const h=(window.WORDS||[]).filter(x=>nrm(x[0])===nrm(w));return h[n]?h[n][1]/1000:0};

// ---------------- motor ----------------
const renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(1080,1920,false);
renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
THREE.ColorManagement.legacyMode=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#10131c');scene.fog=new THREE.Fog('#10131c',14,42);
const cam=new THREE.PerspectiveCamera(36,1080/1920,0.05,300);

// estudio con paneles de luz: da los reflejos de la pintura y el metal
(function(){const e=new THREE.Scene();e.background=new THREE.Color('#3a4152');
 const pn=(w,h,x,y,z,c,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
 pn(3,14,0,9,0,'#ffffff',9);pn(2,12,-9,4,2,'#cfe0ff',6);pn(2,12,9,4,-2,'#ffd9bd',6);pn(10,1.4,0,3,10,'#ffffff',7);pn(10,1.4,0,4,-10,'#ffb48a',6);
 pn(30,30,0,-8,0,'#1a1d28',1);
 const g=new THREE.PMREMGenerator(renderer);scene.environment=g.fromScene(e,0.02).texture;})();
const sun=new THREE.DirectionalLight('#ffffff',2.2);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.radius=6;sun.shadow.bias=-0.0008;sun.shadow.normalBias=0.02;
{const c=sun.shadow.camera;c.left=-5;c.right=5;c.top=5;c.bottom=-5;c.near=1;c.far=30}
scene.add(sun);scene.add(sun.target);
const rim=new THREE.DirectionalLight('#ff8a55',1.6);scene.add(rim);scene.add(rim.target);

const std=(c,r,m,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,metalness:m,envMapIntensity:1},o));
const PAINT=new THREE.MeshPhysicalMaterial({color:'#ff3a06',roughness:0.35,metalness:0.1,clearcoat:1,clearcoatRoughness:0.06});
const DARK=new THREE.MeshPhysicalMaterial({color:'#141722',roughness:0.4,metalness:0.2,clearcoat:1,clearcoatRoughness:0.08});
const WHITE=new THREE.MeshPhysicalMaterial({color:'#f2f2ee',roughness:0.35,clearcoat:1,clearcoatRoughness:0.08});
const CARB=std('#16171b',0.45,0.4),RUB=std('#121214',0.75,0),CHR=std('#dfe3ea',0.14,1),STEEL=std('#c3c9d4',0.34,.8),GUN=std('#6d7484',0.4,0.75),
 GOLD=std('#ffbe3a',0.24,.88),COPPER=std('#d9713a',0.25,1),YEL=std('#ffd23a',0.5,0),BLACK=std('#050507',0.9,0),
 GLASS=std('#bcd6ff',0.05,0,{transparent:true,opacity:0.16,depthWrite:false,side:THREE.DoubleSide}),
 VIS=new THREE.MeshPhysicalMaterial({color:'#20120a',roughness:0.05,metalness:0.9,clearcoat:1});
const glowM=(c,o=1)=>new THREE.MeshBasicMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o>=1,toneMapped:false,fog:o>=1});
const me=(g,m,x=0,y=0,z=0,sh=true)=>{const a=new THREE.Mesh(g,m);a.position.set(x,y,z);a.castShadow=sh;a.receiveShadow=sh;return a};
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,n=28)=>new THREE.CylinderGeometry(a,b,h,n);
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function rbox(w,h,d,r){const s=new THREE.Shape(),x=w/2-r,y=h/2-r;s.absarc(x,y,r,0,PI/2);s.absarc(-x,y,r,PI/2,PI);s.absarc(-x,-y,r,PI,PI*1.5);s.absarc(x,-y,r,PI*1.5,PI*2);
 const g=new THREE.ExtrudeGeometry(s,{depth:d-r,bevelEnabled:true,bevelSize:r/2,bevelThickness:r/2,bevelSegments:3,curveSegments:6});g.translate(0,0,-(d-r)/2);return g}
function rod(a,b,r,m){const d=b.clone().sub(a),c=me(cyl(r,r,d.length(),10),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize());return c}
const tube=(pts,r,m,n=36)=>me(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n,r,12,false),m);
const lathe=(pts,m,n=48)=>me(new THREE.LatheGeometry(pts.map(a=>new THREE.Vector2(a[0],a[1])),n),m);
// cuerpo por secciones: [z, x, y, medio ancho, medio alto]; superelipse suave
function loft(sec,m,e=2.6,capM=null){const N=32,sub=7,cv=new THREE.CatmullRomCurve3(sec.map(s=>V3(s[1],s[2],s[0]))),cw=new THREE.CatmullRomCurve3(sec.map(s=>V3(s[3],s[4],0)));
 const K=(sec.length-1)*sub,pos=[],idx=[];
 for(let i=0;i<=K;i++){const c=cv.getPoint(i/K),w=cw.getPoint(i/K);for(let j=0;j<N;j++){const a=j/N*PI*2,ca=Math.cos(a),sa=Math.sin(a);
  pos.push(c.x+Math.sign(ca)*Math.pow(Math.abs(ca),2/e)*w.x,c.y+Math.sign(sa)*Math.pow(Math.abs(sa),2/e)*w.y,c.z)}}
 for(let i=0;i<K;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=a+N,d=b+N;idx.push(a,c,b,b,c,d)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const G=new THREE.Group(),mm=m.clone();mm.side=THREE.DoubleSide;G.add(me(g,mm));
 for(const [i,z] of [[0,1],[K,-1]]){const cp=[],ci=[],c=cv.getPoint(i/K);cp.push(c.x,c.y,c.z);for(let j=0;j<N;j++)cp.push(pos[(i*N+j)*3],pos[(i*N+j)*3+1],pos[(i*N+j)*3+2]);for(let j=0;j<N;j++)ci.push(0,1+j,1+(j+1)%N);
  const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));q.setIndex(ci);q.computeVertexNormals();const cm=((i===0&&capM)||m).clone();cm.side=THREE.DoubleSide;G.add(me(q,cm,0,0,0,false))}
 return G}
function textTex(txt,w,h,font,col,bg){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}g.fillStyle=col;g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,h/2+h*0.03);const x=new THREE.CanvasTexture(c);x.encoding=THREE.sRGBEncoding;x.anisotropy=8;return x}
const decal=(txt,w,h,cw,ch,font,col)=>new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:textTex(txt,cw,ch,font,col),transparent:true,roughness:.4,polygonOffset:true,polygonOffsetFactor:-2}));


function halo(){if(halo.t)return halo.t;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,4,64,64,64);r.addColorStop(0,'#ffffffcc');r.addColorStop(.35,'#ffffff40');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,128,128);return halo.t=new THREE.CanvasTexture(c)}
const FLOOR=new THREE.Group();const FM=new THREE.MeshBasicMaterial({color:'#10131c',transparent:true,opacity:.8});{const c=new THREE.CircleGeometry(80,48);const a=new THREE.Mesh(c,FM);a.rotation.x=-PI/2;a.renderOrder=1;FLOOR.add(a);const h=new THREE.Mesh(new THREE.PlaneGeometry(17,17),new THREE.MeshBasicMaterial({map:halo(),color:'#ffffff',transparent:true,opacity:.2,depthWrite:false,fog:false}));h.rotation.x=-PI/2;h.position.y=.003;h.renderOrder=2;FLOOR.add(h);const d=new THREE.Mesh(c,new THREE.ShadowMaterial({opacity:.5}));d.rotation.x=-PI/2;d.position.y=.006;d.receiveShadow=true;d.renderOrder=3;FLOOR.add(d);scene.add(FLOOR)}
function mk(cls,h){const d=document.createElement('div');d.className=cls;d.innerHTML=h;$('labels').appendChild(d);return d}
const placeS=(el,x,y,k)=>{el.style.opacity=cl(k*1.4);if(k>0)el.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%) scale(${Math.max(.001,back(cl(k)))})`};
const win=(t,a,b,fi=.35,fo=.2)=>t<a||t>b+fo?0:(t<a+fi?p(t,a,a+fi):1-p(t,b,b+fo));

// ---------------- subtítulos por frase ----------------
const W=(window.WORDS||[]).map(([w,s,e])=>({br:w.endsWith('|'),w:w.replace('|',''),s:s/1000,e:e/1000}));
const GR=[];let cur=[];W.forEach((x,i)=>{cur.push(i);if(x.br){GR.push(cur);cur=[]}});if(cur.length)GR.push(cur);
function capRender(t){let gi=-1;for(let i=0;i<GR.length;i++){if(W[GR[i][0]].s<=t+0.03)gi=i}
 if(gi<0||t>W[W.length-1].e+0.6){$('cap').style.opacity=0;return}
 const g=GR[gi],k=eo(p(t,W[g[0]].s-0.03,W[g[0]].s+0.18));$('cap').style.opacity=cl(k*1.3);$('cap').style.transform=`translateY(${(1-k)*18}px)`;
 $('cap').innerHTML=g.map(i=>KEYS.has(W[i].w)?`<b>${W[i].w}</b>`:W[i].w).join(' ')}


const orb=(c,r,a,y)=>V3(c.x+Math.sin(a)*r,y,c.z+Math.cos(a)*r);
function look(pos,at,fov=36,roll=0){cam.fov=fov;cam.updateProjectionMatrix();cam.up.set(Math.sin(roll),Math.cos(roll),0);cam.position.copy(pos);cam.lookAt(at);cam.updateMatrixWorld()}
const BG=new THREE.Color();function bg(c,near=14,far=42){BG.set(c);scene.background.copy(BG);if(scene.fog){scene.fog.color.copy(BG);scene.fog.near=near;scene.fog.far=far}FM.color.copy(BG)}

function light(x,y,z,a=2.2,b=1.6){sun.target.position.set(x,y,z);sun.position.set(x+4,y+9,z+5);sun.intensity=a;rim.target.position.set(x,y,z);rim.position.set(x-6,y+4,z-7);rim.intensity=b}
let ALL=[];const show=(...a)=>{ALL.forEach(o=>o.visible=false);a.forEach(o=>o.visible=true)};
const add=o=>(scene.add(o),ALL.push(o),o);ALL.push(FLOOR);
const G=(...a)=>{const g=new THREE.Group();a.forEach(x=>g.add(x));return g};
const at=(o,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{o.position.set(x,y,z);o.rotation.set(rx,ry,rz);return o};
const ball=(r,m,x=0,y=0,z=0,sh=true)=>me(new THREE.SphereGeometry(r,36,26),m,x,y,z,sh);
const torus=(r,q,m,seg=60)=>me(new THREE.TorusGeometry(r,q,14,seg),m);
const spr=(c,s,o=1)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:halo(),color:c,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false}));m.scale.setScalar(s);m.renderOrder=5;return m};
// azar fijo: mismo resultado siempre
const azar=(sd=7)=>()=>{sd=(sd*16807)%2147483647;return (sd-1)/2147483646};
function lienzo(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const x=new THREE.CanvasTexture(c);x.encoding=THREE.sRGBEncoding;x.anisotropy=8;return x}
function iniciar(cortes,dibujar){window.render=t=>{dibujar(t);let fl=0;cortes.forEach(k=>{const c=typeof k==='number'?k:S(k);fl=Math.max(fl,1-p(Math.abs(t-c),0,.14))});$('flash').style.opacity=fl*.3;
 if(typeof FX!=='undefined'&&FX.o.listo)FX.render(t,dibujar);else renderer.render(scene,cam);capRender(t);$('progf').style.width=(cl(t/DUR)*800)+'px'};render(0)}
