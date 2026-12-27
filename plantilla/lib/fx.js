// Efectos de cine para el estudio CGI (se carga DESPUÉS de cgi.js). Todo es determinista: el mismo t da el mismo fotograma.
//   FX.iniciar({bloom:.5, blur:4})      -> brillo en luces (emissive bloom) + desenfoque de movimiento + suavizado de bordes
//   FX.cielo({alto:.06, giro:.4})       -> dispersión atmosférica: color del cielo, reflejos y neblina según la altura del sol
//   FX.nubes({y0:26, y1:40, cubre:.5})  -> nubes volumétricas · FX.humo({...}) -> columna de humo volumétrica
//   FX.mar({ola:1})                     -> mar con olas de Gerstner y espuma
//   FX.chispas(n,{...}) · FX.llama(r,l) -> partículas calculadas en la GPU y fuego con brillo real
//   FX.pbr('panel'|'metal'|'concreto')  -> texturas PBR (color, relieve y rugosidad) para MeshStandard/PhysicalMaterial
//   FX.oclusion({radio:.5, fuerza:1})   -> oclusión ambiental: oscurece rincones y contactos
//   FX.suave(.5)                        -> sombras suaves: el sol se mueve un poco en cada subfotograma (gratis con blur>=4)
//   FX.espejo({y:0, brillo:1, rugoso:.2}) -> piso con reflejo real de la escena; esconder FLOOR. Dibuja la escena una vez más
//   FX.piel(material,{color,fuerza})    -> dispersión bajo la superficie: piel, cera, goma, jade, hojas
//   FX.rayos({fuerza:1})                -> luz volumétrica: rayos que respetan las sombras del sol
//   FX.nube(1|2,{x,y,z,k,calor})        -> nube volcánica volumétrica: 1 = columna que sube, 2 = avalancha ardiente; k = avance, calor = brillo
//   FX.color({contraste,saturacion,sombras,luces}) -> corrección de color de cine
const FX=(()=>{
 const AN=1080,AL=1920,HF=THREE.HalfFloatType,V2=(x,y)=>new THREE.Vector2(x,y);
 const o={bloom:.5,umbral:1.0,blur:4,obturador:.5,exposicion:1.05,grano:.018,tinte:[1,1,1],niebla:0,volumen:4,ao:0,aoRadio:.5,suave:0,rayos:0,contraste:1,saturacion:1,sombras:[0,0,0],luces:[1,1,1]};
 const rt=(w,h,x={})=>new THREE.WebGLRenderTarget(w,h,Object.assign({type:HF,depthBuffer:false,magFilter:THREE.LinearFilter,minFilter:THREE.LinearFilter},x));
 const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const qs=new THREE.Scene(),qm=new THREE.Mesh(tri);qm.frustumCulled=false;qs.add(qm);const qc=new THREE.Camera();
 const paso=(fs,u,x={})=>new THREE.ShaderMaterial(Object.assign({uniforms:u,vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;precision highp sampler3D;varying vec2 v;\n'+fs,depthTest:false,depthWrite:false,toneMapped:false},x));
 const pasar=(m,dst)=>{qm.material=m;renderer.setRenderTarget(dst);renderer.render(qs,qc)};

 // ---- cielo (Rayleigh + Mie, un rebote) guardado en un mapa 512×256 ----
 const SOL=new THREE.Vector3(0,.1,-1),CIELO=rt(512,256,{wrapS:THREE.RepeatWrapping});let hayCielo=false;const CIEL0=rt(512,256,{wrapS:THREE.RepeatWrapping});
 const EQ=`vec2 eq(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}`;
 const mCielo=paso(`uniform vec3 sol;const float R=6360e3,A=6420e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);const vec3 bO=vec3(.65e-6,1.881e-6,.085e-6)*2.2;const float bM=7e-6;float oz(float h){return max(0.,1.-abs(h-25000.)/15000.);}
 float sal(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,q=b*b-c;return q<0.?-1.:-b+sqrt(q);}
 void main(){float a=(v.x-.5)*6.2831853,e=(v.y-.5)*3.1415927;e=max(e,.028);vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));vec3 o=vec3(0.,R+300.,0.);
  float L=sal(o,d,A),s=L/20.;vec2 od=vec2(0.);float oo=0.;vec3 sr=vec3(0.),sm=vec3(0.);
  for(int i=0;i<20;i++){vec3 p=o+d*s*(float(i)+.5);float h=length(p)-R;vec2 q=exp(-h/vec2(8000.,1200.))*s;od+=q;oo+=oz(h)*s;float l=sal(p,sol,A),z=l/8.;vec2 ol=vec2(0.);float ox=0.;
   for(int j=0;j<8;j++){float k=length(p+sol*z*(float(j)+.5))-R;ol+=exp(-max(k,0.)/vec2(8000.,1200.))*z;ox+=oz(k)*z;}
   vec3 at=exp(-(bR*(od.x+ol.x)+bM*1.1*(od.y+ol.y)+bO*(oo+ox)));sr+=at*q.x;sm+=at*q.y;}
  float m=dot(d,sol),g=.76;float fr=.0596831*(1.+m*m),fm=.1193662*(1.-g*g)*(1.+m*m)/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5));
  gl_FragColor=vec4(20.*(sr*bR*fr+sm*bM*min(fm,2.2)),1.);}`,{sol:{value:SOL}});
 // eclipse: k=0 día normal, k=1 totalidad (cielo azul noche y resplandor naranja en todo el horizonte)
 const uE={a:{value:CIEL0.texture},k:{value:0}},mE=paso(`uniform sampler2D a;uniform float k;void main(){vec3 c=texture2D(a,v).rgb;float y=max(v.y-.5,0.)*3.1415927;vec3 n=vec3(.010,.017,.042)*(1.-.35*y)+vec3(.62,.23,.07)*exp(-y*9.)*.55+vec3(.16,.12,.16)*exp(-y*3.2)*.35;gl_FragColor=vec4(c*pow(1.-k,1.15)+n*smoothstep(.55,1.,k),1.);}`,uE);let ecl=0;
 function eclipse(k){ecl=k;uE.k.value=k;pasar(mE,CIELO);renderer.setRenderTarget(null)}
 // color del sol visto desde el suelo, atravesando el aire
 const colorSol=()=>{const y=Math.max(SOL.y,.01),m=1/(y+.15*Math.pow(93.885-Math.acos(y)*180/PI,-1.253));return new THREE.Color(Math.exp(-.046*m-.012*m),Math.exp(-.108*m-.05*m),Math.exp(-.265*m-.012*m))};
 function cielo({alto=.08,giro=0,niebla=.012,luz=5,ambiente=1}={}){hayCielo=true;SOL.set(Math.sin(giro)*Math.cos(alto),Math.sin(alto),-Math.cos(giro)*Math.cos(alto)).normalize();o.niebla=niebla;pasar(mCielo,CIEL0);eclipse(0);renderer.setRenderTarget(null);
  CIELO.texture.mapping=THREE.EquirectangularReflectionMapping;const g=new THREE.PMREMGenerator(renderer);scene.environment=g.fromEquirectangular(CIELO.texture).texture;g.dispose();
  o.sol=colorSol();o.luz=luz;scene.traverse(x=>{const m=x.material;if(m&&'envMapIntensity' in m&&!m.userData.env){m.envMapIntensity*=ambiente;m.userData.env=1}});rim.intensity=0;scene.fog=null;return SOL}
 // luz del sol siguiendo un punto (para las sombras)
 const luzSol=(x,y,z)=>{sun.color.copy(o.sol);sun.intensity=o.luz*(1-ecl);sun.target.position.set(x,y,z);sun.position.copy(SOL).multiplyScalar(14).add(sun.target.position);rim.intensity=0};

 // ---- ruido 3D repetible (Worley + valor) para nubes y humo ----
 let N3=null;function ruido3(){if(N3)return N3;const n=48,d=new Uint8Array(n*n*n*2),r=azar(31);
  const cel=f=>{const P=new Float32Array(f*f*f*3);for(let i=0;i<P.length;i++)P[i]=r();return (x,y,z)=>{x*=f;y*=f;z*=f;const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let m=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const i=(((X+a+f)%f)+((Y+b+f)%f)*f+((Z+c+f)%f)*f*f)*3,u=X+a+P[i]-x,v=Y+b+P[i+1]-y,w=Z+c+P[i+2]-z,q=u*u+v*v+w*w;if(q<m)m=q}return 1-Math.min(1,Math.sqrt(m))}};
  const val=f=>{const P=new Float32Array(f*f*f);for(let i=0;i<P.length;i++)P[i]=r();const g=(a,b,c)=>P[(a%f)+(b%f)*f+(c%f)*f*f];return (x,y,z)=>{x*=f;y*=f;z*=f;const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=sm(x-X),v=sm(y-Y),w=sm(z-Z);return lerp(lerp(lerp(g(X,Y,Z),g(X+1,Y,Z),u),lerp(g(X,Y+1,Z),g(X+1,Y+1,Z),u),v),lerp(lerp(g(X,Y,Z+1),g(X+1,Y,Z+1),u),lerp(g(X,Y+1,Z+1),g(X+1,Y+1,Z+1),u),v),w)}};
  const w3=cel(3),w6=cel(6),w12=cel(12),v4=val(4),v8=val(8);let i=0;for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=x/n,b=y/n,c=z/n,k6=w6(a,b,c),k12=w12(a,b,c);d[i++]=255*cl(.42*w3(a,b,c)+.2*k6+.24*v4(a,b,c)+.14*v8(a,b,c));d[i++]=255*cl(.6*k6+.4*k12)}
  N3=new THREE.Data3DTexture(d,n,n,n);N3.format=THREE.RGFormat;N3.type=THREE.UnsignedByteType;N3.minFilter=N3.magFilter=THREE.LinearFilter;N3.wrapS=N3.wrapT=N3.wrapR=THREE.RepeatWrapping;N3.unpackAlignment=1;N3.needsUpdate=true;return N3}

 // ---- volúmenes: nubes en capa y columna de humo; se calculan a baja resolución ----
 const VO=o.volumen,VOL=rt(AN/VO,AL/VO),U={n3:{value:null},prof:{value:null},cie:{value:CIELO.texture},ip:{value:new THREE.Matrix4()},iv:{value:new THREE.Matrix4()},ojo:{value:V3(0,0,0)},sol:{value:SOL},cs:{value:new THREE.Color()},t:{value:0},
  nub:{value:new THREE.Vector4(0,0,0,0)},nesc:{value:.02},hum:{value:new THREE.Vector4(0,0,0,0)},hur:{value:new THREE.Vector4(.5,.2,3,0)},fue:{value:V3(0,0,0)},cfu:{value:V3(0,0,0)}};let vol=false;
 const mVol=paso(`uniform sampler3D n3;uniform sampler2D prof,cie;uniform mat4 ip,iv;uniform vec3 ojo,sol,cs,fue,cfu;uniform float t,nesc;uniform vec4 nub,hum,hur;${EQ}
 float hg(float c,float g){return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
 float dn(vec3 p,bool f){float h=(p.y-nub.x)/(nub.y-nub.x);if(h<0.||h>1.)return 0.;vec3 q=p*nesc+vec3(t*.004,0.,t*.002);vec2 a=texture(n3,q).rg;float forma=smoothstep(0.,.18,h)*smoothstep(1.,.45,h);float d=a.r-(1.-nub.z)-(1.-forma)*.35;if(f&&d>0.)d-=(1.-texture(n3,q*4.3).g)*.13;return clamp(d*4.,0.,1.);}
 // humo: columna desde hum.y (boca) hasta el suelo hur.z, que se abre al bajar y forma un anillo en el piso
 float dh(vec3 p,bool f){float b=hum.y-p.y;if(b<0.)return 0.;float s=p.y-hur.z;if(s<-.3)return 0.;float r=length(p.xz-hum.xz);float R=hur.x+hur.y*b*.55;float an=hum.w*exp(-max(s,0.)*.62);R=max(R,an);
  vec3 q=vec3(p.x,p.y+t*2.2,p.z)*.11;q.xz+=(p.xz-hum.xz)*(-.03*min(t,3.));vec2 a=texture(n3,q).rg;float d=1.-r/R;d+=(a.r-.5)*2.0;if(f)d-=(1.-texture(n3,q*2.7).g)*.5*smoothstep(1.3,.2,d);return clamp(d*3.,0.,1.)*smoothstep(0.,.5,b)*hur.w;}
 void main(){vec4 z=ip*vec4(v*2.-1.,1.,1.);vec3 d=normalize((iv*vec4(normalize(z.xyz/z.w),0.)).xyz);float pr=texture2D(prof,v).r;vec4 q=ip*vec4(v*2.-1.,pr*2.-1.,1.);float mx=pr>=1.?1e6:length(q.xyz/q.w);
  float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float c=dot(d,sol);vec3 cup=texture2D(cie,vec2(.25,.92)).rgb,hor=texture2D(cie,eq(normalize(vec3(d.x,.05,d.z)))).rgb;vec3 L=vec3(0.);float T=1.;
  float fa=mix(hg(c,.72),hg(c,-.2),.45)*1.5+.09;
  if(hur.w>0.){vec2 e=d.xz,f=ojo.xz-hum.xz;float RR=max(hur.x+hur.y*(hum.y-hur.z)*.55,hum.w)*1.35,A=dot(e,e),B=dot(e,f),C=dot(f,f)-RR*RR,D=B*B-A*C;if(D>0.){D=sqrt(D);float a=max((-B-D)/A,0.),b=min((-B+D)/A,mx);
   float y0=(hur.z-.3-ojo.y)/d.y,y1=(hum.y-ojo.y)/d.y;a=max(a,min(y0,y1));b=min(b,max(y0,y1));if(b>a){float s=(b-a)/38.;for(int i=0;i<38;i++){vec3 p=ojo+d*(a+s*(float(i)+ru));float k=dh(p,true);if(k>.01){float l=0.;for(int j=1;j<4;j++)l+=dh(p+sol*float(j)*.42,false);
     float so=exp(-l*1.5)+.12*exp(-l*.3);float df=length(p-fue);vec3 luz=cs*so*(.32+fa)+(cup*.55+hor*.4)*.75+cfu*.3/(1.+df*df*1.3);float ab=1.-exp(-k*s*3.4);L+=T*ab*luz*.92;T*=1.-ab;if(T<.02)break;}}}}}
  if(nub.w>0.&&T>.02){float a=(nub.x-ojo.y)/d.y,b=(nub.y-ojo.y)/d.y;float n=max(min(a,b),0.),m=min(max(a,b),min(mx,420.));if(ojo.y>nub.x&&ojo.y<nub.y)n=0.;if(m>n){m=min(m,n+130.);float s=(m-n)/44.;vec3 S=vec3(0.);float TT=1.,dist=0.,pes=0.;for(int i=0;i<44;i++){float x=n+s*(float(i)+ru);vec3 p=ojo+d*x;float k=dn(p,true)*nub.w;if(k>.01){float l=0.;for(int j=1;j<5;j++)l+=dn(p+sol*float(j)*1.7,false);
     float so=exp(-l*1.1)+.25*exp(-l*.28);float h=(p.y-nub.x)/(nub.y-nub.x);vec3 luz=cs*so*fa*2.1+mix(hor,cup,.4+.6*h)*(.45+.4*h);float df=length(p-fue);luz+=cfu/(1.+df*df*.5);float ab=1.-exp(-k*s*.42);S+=TT*ab*luz;dist+=TT*ab*x;pes+=TT*ab;TT*=1.-ab;if(TT<.02)break;}}
    if(pes>0.){float ne=1.-exp(-dist/pes*.006);S=mix(S,hor*(1.-TT),ne);}L+=T*S;T*=TT;}}
  gl_FragColor=vec4(L,T);}`,U);
 // nube volcánica: columna (1) o avalancha (2) con brasas por dentro; se compone encima de las demás
 const uN={prof:U.prof,ip:U.ip,iv:U.iv,ojo:U.ojo,n3:U.n3,t:U.t,o:{value:V3(0,0,0)},k:{value:0},cal:{value:1},mo:{value:0},am:{value:new THREE.Color('#1b2a3c')},pe:{value:.18},fo:{value:new THREE.Color(0,0,0)},ni:{value:.03}};
 const mN=paso(`uniform sampler3D n3;uniform sampler2D prof;uniform mat4 ip,iv;uniform vec3 ojo,o,am,fo;uniform float t,k,cal,mo,pe,ni;
 float f(vec3 p){return texture(n3,p).r*.55+texture(n3,p*2.3).g*.3+texture(n3,p*5.3).g*.15;}
 // x = densidad, y = calor
 vec2 dn(vec3 w){vec3 p=w-o;if(mo<1.5){float top=k*7.5;float y=p.y;if(y<-.3||y>top+2.6)return vec2(0.);float r=length(p.xz);vec3 q=vec3(p.x,p.y-t*1.5,p.z)*.085;float n=f(q+f(q*1.6)*.12);
   float R=.35+y*.24;float c=(1.-r/R)*smoothstep(top+.4,top-.8,y);vec3 e=p-vec3(0.,top,0.);e.y*=1.35;float RR=.7+k*2.3;float h=1.-length(e)/RR;float a=max(c,h)*1.1+(n-.52)*2.5;float d=clamp(a*2.6,0.,1.)*smoothstep(-.3,.15,y);
   return vec2(d,(exp(-max(y,0.)*.42)*1.5+.16)*smoothstep(.62,.40,n+.1*r));}
  float g=-pe*p.z,x=k-p.z+(texture(n3,vec3(w.x*.07,.3,t*.02)).r-.5)*3.;if(x<0.||p.y<g-.4)return vec2(0.);float y=p.y-g;vec3 q=vec3(p.x,p.y-t*.55,p.z-t*2.6)*.075;float n=f(q+f(q*1.7+.3)*.14);
  float H=5.2*sqrt(min(x/4.,1.))*(.8+.05*min(x,8.));float a=(1.-y/H)*1.25*smoothstep(10.,5.,abs(p.x))+(n-.55)*2.7;return vec2(clamp(a*2.4,0.,1.),(exp(-y*1.05)*exp(-x*.10)*1.55+.09)*smoothstep(.57,.36,n));}
 void main(){vec4 z=ip*vec4(v*2.-1.,1.,1.);vec3 d=normalize((iv*vec4(normalize(z.xyz/z.w),0.)).xyz);float pr=texture2D(prof,v).r;vec4 q=ip*vec4(v*2.-1.,pr*2.-1.,1.);float mx=pr>=1.?1e4:length(q.xyz/q.w);
  vec3 lo=mo<1.5?o+vec3(-4.6,-.3,-4.6):o+vec3(-10.,-pe*(k+2.)-.5,-14.),hi=mo<1.5?o+vec3(4.6,k*7.5+3.,4.6):o+vec3(10.,9.,k+2.);vec3 a=(lo-ojo)/d,b=(hi-ojo)/d,m=min(a,b),M=max(a,b);float n=max(max(m.x,max(m.y,m.z)),0.),f_=min(min(M.x,min(M.y,M.z)),mx);if(f_<=n){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=(f_-n)/64.;vec3 L=vec3(0.);float T=1.;for(int i=0;i<64;i++){float x=n+s*(float(i)+ru);vec3 p=ojo+d*x;vec2 e=dn(p);if(e.x>.01){float up=dn(p+vec3(.25,.75,.2)).x,dw=dn(p-vec3(0.,.9,0.)).y;
   vec3 c=am*(1.15-.85*up)+vec3(1.,.30,.055)*cal*dw*.5;c+=mix(vec3(1.,.16,.02),vec3(1.,.62,.22),smoothstep(.5,1.5,e.y))*e.y*e.y*cal*4.2;float ab=1.-exp(-e.x*s*2.6);float nb=exp(-x*ni);L+=T*ab*mix(fo,c,nb);T*=1.-ab;if(T<.02)break;}}
  gl_FragColor=vec4(L,T);}`,uN,{transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.SrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.SrcAlphaFactor});
 const nube=(modo,{x=0,y=0,z=0,k=0,calor=1,ambiente,fondo,niebla=.03,pendiente=.18}={})=>{uN.mo.value=modo;if(!modo)return;vol=true;U.n3.value=ruido3();uN.o.value.set(x,y,z);uN.k.value=k;uN.cal.value=calor;uN.pe.value=pendiente;uN.ni.value=niebla;if(ambiente)uN.am.value.set(ambiente);if(fondo)uN.fo.value.set(fondo)};
 const nubes=({y0=26,y1=40,cubre=.5,escala=.02,densidad=1}={})=>{vol=true;U.nub.value.set(y0,y1,cubre,densidad);U.nesc.value=escala};
 const humo=({x=0,y=0,z=0,radio=.5,abre=.2,suelo=0,anillo=0,densidad=1}={})=>{if(densidad>0)vol=true;U.hum.value.set(x,y,z,anillo);U.hur.value.set(radio,abre,suelo,densidad)};
 // luz del fuego: ilumina humo, nubes y mar
 const fuego=(x,y,z,i=0,c='#ff9a4a')=>{const k=new THREE.Color(c);U.fue.value.set(x,y,z);U.cfu.value.set(k.r*i,k.g*i,k.b*i)};

 // ---- mar: olas de Gerstner + rizado fino + espuma ----
 function mar({ola=1,color='#06303c',claro='#1f8f8c'}={}){const nr=230,na=260,ps=[],id=[];for(let i=0;i<=nr;i++){const r=.25*Math.pow(1.0405,i)-.25+i*.035;for(let j=0;j<na;j++){const a=j/na*PI*2;ps.push(Math.cos(a)*r,0,Math.sin(a)*r)}}for(let i=0;i<nr;i++)for(let j=0;j<na;j++){const a=i*na+j,b=i*na+(j+1)%na;id.push(a,b,a+na,b,b+na,a+na)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setIndex(id);
  const W=[[14,.32,.2],[9,.2,.9],[6.1,.13,-.5],[4.2,.085,1.5],[2.9,.055,-1.1],[1.9,.034,.5],[1.25,.02,2.1],[.8,.012,-1.8]].map(([l,a,d])=>`g(p,${(PI*2/l).toFixed(5)},${(a*ola).toFixed(5)},vec2(${Math.cos(d-1.2).toFixed(5)},${Math.sin(d-1.2).toFixed(5)}),q,n,J,lej);`).join('\n');
  const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,uniforms:{t:U.t,cie:U.cie,n3:U.n3,sol:U.sol,cs:U.cs,ojo:U.ojo,fue:U.fue,cfu:U.cfu,hondo:{value:new THREE.Color(color)},claro:{value:new THREE.Color(claro)}},
  vertexShader:`uniform float t;uniform vec3 ojo;varying vec3 P,N;varying float J0,H;
   void g(vec2 p,float k,float a,vec2 d,inout vec3 q,inout vec3 n,inout float J,float lej){a*=exp(-lej*lej*k*k*.0007);float f=k*dot(d,p)-sqrt(9.8*k)*t*.62,s=sin(f),c=cos(f);q+=vec3(-d.x*a*.95*s,a*c,-d.y*a*.95*s);n+=vec3(d.x*k*a*s,-k*a*c*.95,d.y*k*a*s);J-=k*a*c*.95;}
   void main(){vec2 p=position.xz+floor(ojo.xz/2.)*2.;float lej=length(p-ojo.xz);vec3 q=vec3(p.x,0.,p.y),n=vec3(0.,1.,0.);float J=1.;${W}
   P=q;N=n;J0=J;H=q.y;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
  fragmentShader:`precision highp float;precision highp sampler3D;uniform sampler3D n3;uniform sampler2D cie;uniform vec3 sol,cs,ojo,hondo,claro,fue,cfu;uniform float t;varying vec3 P,N;varying float J0,H;${EQ}
   float al(vec2 p){return texture(n3,vec3(p*.31+t*.03,t*.05)).g+.6*texture(n3,vec3(p*.83-t*.05,.4+t*.07)).r;}
   void main(){vec3 V=ojo-P;float L=length(V);V/=L;vec3 n=normalize(N);float e=.05+L*.004,k=.34/(1.+L*.035);float a0=al(P.xz);n=normalize(n+vec3(a0-al(P.xz+vec2(e,0.)),0.,a0-al(P.xz+vec2(0.,e)))*k*(.06/e+.4)*1.6);
    n=dot(n,V)<.03?normalize(n+V*(.03-dot(n,V))):n;float F=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);r.y=abs(r.y)+.015;vec3 c=texture2D(cie,eq(normalize(r))).rgb*F;
    float ss=pow(max(dot(-V,sol)*.5+.5,0.),3.)*smoothstep(-.1,.7,H);vec3 cup=texture2D(cie,vec2(.25,.85)).rgb;c+=(1.-F)*(hondo*(cup*.8+cs*max(sol.y,.05)*.5)+claro*cs*ss*.22);
    vec3 h=normalize(V+sol);float ro=.012+L*.00035;float D=ro/(3.14*pow(pow(max(dot(n,h),0.),2.)*(ro-1.)+1.,2.));c+=cs*min(D*.05,14.)*F*3.;
    vec3 lf=fue-P;float d2=dot(lf,lf);lf=normalize(lf);vec3 hf=normalize(V+lf);c+=cfu/(1.+d2*.05)*(pow(max(dot(n,hf),0.),90.)*1.6+.012);
    float es=smoothstep(.52,.1,J0)*smoothstep(.42,.75,texture(n3,vec3(P.xz*.22,.2+t*.02)).g+.25*texture(n3,vec3(P.xz*.9,.6)).g);c=mix(c,(cs*(.25+max(dot(n,sol),0.))+cup*.9)*.75,es*.85/(1.+L*.012));gl_FragColor=vec4(c,1.);}`});
  U.n3.value=ruido3();const s=new THREE.Mesh(g,m);s.frustumCulled=false;return s}

 // ---- partículas en la GPU: posición calculada en el sombreador a partir de t ----
 function chispas(n=5000,{color='#ff8a3a',brillo=9,vida=.9,abre=.55,caida=2.4,vel=5,tam=.03}={}){const r=azar(77),a=new Float32Array(n*4),b=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*4]=r();const f=r()*PI*2,q=Math.sqrt(r());a[i*4+1]=Math.cos(f)*q;a[i*4+2]=Math.sin(f)*q;a[i*4+3]=r()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(b,3));g.setAttribute('s',new THREE.BufferAttribute(a,4));const c=new THREE.Color(color);
  const u={t:U.t,o:{value:V3(0,0,0)},ve:{value:V3(0,0,0)},k:{value:1},piso:{value:-1e4},col:{value:V3(c.r*brillo,c.g*brillo,c.b*brillo)}};
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,vertexShader:`uniform float t,k,piso;uniform vec3 o,ve;attribute vec4 s;varying float a;
   void main(){float w=${vida.toFixed(2)}*(.4+.6*s.w),e=fract(t/w+s.x)*w,l=e/w;vec3 q=o-ve*e+vec3(s.y,0.,s.z)*(.12+e*${(abre*vel).toFixed(2)}*(.3+.7*s.w));q.y-=e*${vel.toFixed(2)}*(.4+.6*s.x)+e*e*${caida.toFixed(2)};q.x+=sin(e*9.+s.x*40.)*.09*e;q.z+=cos(e*8.+s.w*50.)*.09*e;if(q.y<piso){float h=piso-q.y;q.xz+=normalize(s.yz+.001)*h*1.3;q.y=piso+.05+h*.12*s.w;}a=(1.-l)*(1.-l)*step(s.x*.999,k);
   vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.5,${(tam*1920).toFixed(1)}*(.5+s.w)/-p.z);}`,fragmentShader:`uniform vec3 col;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col*mix(vec3(1.,.45,.2),vec3(1.),a),a*smoothstep(1.,.2,d));}`});
  const s=new THREE.Points(g,m);s.frustumCulled=false;s.userData=u;return s}
 // ---- fuego de motor ----
 function llama(r=.3,l=3,brillo=7){U.n3.value=ruido3();const k={value:1},m=new THREE.ShaderMaterial({uniforms:{t:U.t,n3:U.n3,k},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false,vertexShader:`varying vec2 u;varying vec3 N,Q;void main(){u=uv;Q=position;N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`precision highp float;precision highp sampler3D;uniform sampler3D n3;uniform float t,k;varying vec2 u;varying vec3 N,Q;void main(){float y=u.y,n=texture(n3,vec3(Q.xz*.35,Q.y*.16+t*2.1)).r;float f=pow(abs(N.z),1.6);float d=.75+.25*cos(y*34.)*(1.-y);float a=f*pow(1.-y,1.25)*smoothstep(.0,.02,y)*mix(1.,n*1.9,smoothstep(.05,.7,y))*d*k;vec3 c=mix(vec3(1.,.82,.55),vec3(1.,.27,.05),smoothstep(0.,.42,y+(1.-f)*.4));gl_FragColor=vec4(c*${brillo.toFixed(1)}*a,1.);}`});
  const pts=[];for(let i=0;i<=30;i++){const y=i/30;pts.push(new THREE.Vector2(r*(1+.55*Math.sin(y*PI*.9))*(1-.72*y*y)+.004,-y*l))}const s=new THREE.Mesh(new THREE.LatheGeometry(pts,36),m);s.userData.k=k;s.renderOrder=4;return s}

 // ---- texturas PBR hechas por código: color + relieve + rugosidad ----
 const memo={};function pbr(tipo='panel',rx=1,ry=1){const key=tipo+rx+'_'+ry;if(memo[key])return memo[key];const n=1024,r=azar(tipo.length*97+5),H=new Float32Array(n*n),R=new Float32Array(n*n),C=new Float32Array(n*n).fill(1);
  const gr=(f)=>{const P=new Float32Array(f*f);for(let i=0;i<P.length;i++)P[i]=r();return (x,y)=>{x=x/n*f;y=y/n*f;const X=Math.floor(x),Y=Math.floor(y),u=sm(x-X),v=sm(y-Y),g=(a,b)=>P[(a%f)+(b%f)*f];return lerp(lerp(g(X,Y),g(X+1,Y),u),lerp(g(X,Y+1),g(X+1,Y+1),u),v)}};
  const a=gr(6),b=gr(23),c=gr(90),d=gr(300),est=gr(180);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,f=a(x,y)*.5+b(x,y)*.3+c(x,y)*.2;let h=0,ro=.4,co=1;
   if(tipo==='panel'){const px=x%256,py=(y+((x>>8)&1)*96)%340,lin=Math.min(px,256-px,py,340-py);h=lin<3?-1:0;const tx=((x+12)%256),ty=((py+12)%340),ri=(tx<26&&(y%28)<28)?Math.hypot(tx-14,(y%28)-14):99;if(ri<4)h=.55*(1-ri/4);h+=(d(x,y)-.5)*.05;ro=.3+f*.32+(lin<3?.3:0);const ch=est(x,40)*.5+est(x,400)*.5;co=1-.1*f-(lin<3?.45:0)-Math.max(0,ch-.62)*.5*b(x,y)}
   else if(tipo==='metal'){const s=est(y,x*.02)*.6+d(y,x*.05)*.4;h=(s-.5)*.16;ro=.2+f*.3+s*.12;co=.9+.1*s-.12*f}
   else{h=(f-.5)*.9+(d(x,y)-.5)*.35-(c(x,y)>.86?.5:0);ro=.75+.2*b(x,y);co=.72+.34*f-(c(x,y)>.86?.2:0)}
   H[i]=h;R[i]=cl(ro,.06,1);C[i]=cl(co)}
  const tx=(fn,srgb)=>{const k=document.createElement('canvas');k.width=k.height=n;const g=k.getContext('2d'),im=g.createImageData(n,n);for(let i=0;i<n*n;i++){const q=fn(i);im.data[i*4]=q[0];im.data[i*4+1]=q[1];im.data[i*4+2]=q[2];im.data[i*4+3]=255}g.putImageData(im,0,0);const T=new THREE.CanvasTexture(k);T.wrapS=T.wrapT=THREE.RepeatWrapping;T.repeat.set(rx,ry);T.anisotropy=8;if(srgb)T.encoding=THREE.sRGBEncoding;return T};
  const N=i=>{const x=i%n,y=(i/n)|0,e=H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n],f=H[((y+1)%n)*n+x]-H[((y+n-1)%n)*n+x],l=1/Math.hypot(e*1.6,f*1.6,1);return [127.5+127.5*-e*1.6*l,127.5+127.5*f*1.6*l,127.5+127.5*l]};
  return memo[key]={map:tx(i=>{const q=C[i]*255;return [q,q*.995,q*.98]},true),normalMap:tx(N),roughnessMap:tx(i=>{const q=R[i]*255;return [q,q,q]}),roughness:1}}

 // ---- oclusión ambiental: 12 muestras alrededor de cada punto usando la profundidad, a media resolución ----
 const AOT=rt(AN/2,AL/2),AOB=rt(AN/2,AL/2),uO={prof:U.prof,ip:U.ip,pr:{value:new THREE.Matrix4()},R:{value:.5}};
 const mO=paso(`uniform sampler2D prof;uniform mat4 ip,pr;uniform float R;vec3 vp(vec2 u){vec4 q=ip*vec4(u*2.-1.,texture2D(prof,u).r*2.-1.,1.);return q.xyz/q.w;}
 void main(){if(texture2D(prof,v).r>=1.){gl_FragColor=vec4(1.);return;}vec3 P=vp(v);vec2 e=vec2(1./${AN}.,1./${AL}.);vec3 a=vp(v+vec2(e.x,0.))-P,b=P-vp(v-vec2(e.x,0.)),c=vp(v+vec2(0.,e.y))-P,d=P-vp(v-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float g=fract(52.9829189*fract(dot(mod(gl_FragCoord.xy,4.),vec2(.7548777,.5698403))+.13)),rp=R*pr[1][1]*.5/-P.z;rp=min(rp,.16);float s=0.;
  for(int i=0;i<12;i++){float k=(float(i)+g)/12.,f=float(i)*2.399963+g*6.2831853;vec3 q=vp(v+vec2(cos(f)*${(AL/AN).toFixed(4)},sin(f))*rp*k)-P;float l=dot(q,q);s+=max(0.,dot(q,n)-.02*R+P.z*.0012)/(l+.0025*R*R+1e-5)*sqrt(l)*pow(max(0.,1.-l/(R*R)),2.);}
  gl_FragColor=vec4(pow(clamp(1.-s*.17,0.,1.),1.4));}`,uO);
 const uOB={a:{value:null},prof:U.prof,nf:{value:V2(.1,2500)}};
 const mOB=paso(`uniform sampler2D a,prof;uniform vec2 nf;float z(vec2 u){float d=texture2D(prof,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}void main(){float c=z(v),s=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 u=v+(vec2(float(i),float(j))-1.5)*vec2(${(2/AN).toFixed(7)},${(2/AL).toFixed(7)});float k=1./(.02+abs(z(u)-c)/c*8.);s+=texture2D(a,u).r*k;w+=k;}gl_FragColor=vec4(s/w);}`,uOB);
 const oclusion=({radio=.5,fuerza=1}={})=>{o.ao=fuerza;o.aoRadio=radio};const suave=(k=.5)=>{o.suave=k};
 // ---- luz volumétrica: recorre el aire y pregunta al mapa de sombras del sol si ese punto está iluminado ----
 const RAY=rt(AN/4,AL/4),uR={prof:U.prof,ip:U.ip,iv:U.iv,ojo:U.ojo,n3:U.n3,t:U.t,sm_:{value:null},mx:{value:new THREE.Matrix4()},L:{value:V3(0,1,0)},c:{value:new THREE.Color()},largo:{value:16}};
 const mR=paso(`uniform sampler2D prof,sm_;uniform sampler3D n3;uniform mat4 ip,iv,mx;uniform vec3 ojo,L,c;uniform float t,largo;float dep(vec4 k){return dot(k,vec4(255./256.)/vec4(16777216.,65536.,256.,1.));}
 void main(){vec4 z=ip*vec4(v*2.-1.,1.,1.);vec3 d=normalize((iv*vec4(normalize(z.xyz/z.w),0.)).xyz);float pr=texture2D(prof,v).r;vec4 q=ip*vec4(v*2.-1.,pr*2.-1.,1.);float m=pr>=1.?largo:min(largo,length(q.xyz/q.w)),s=m/40.,ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),r=0.;
  for(int i=0;i<40;i++){vec3 p=ojo+d*s*(float(i)+ru);vec4 w=mx*vec4(p,1.);vec3 u=w.xyz/w.w;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||u.z>1.)continue;float l=step(u.z-.002,dep(texture2D(sm_,u.xy)));r+=l*(.55+.9*texture(n3,p*.13+vec3(t*.02,-t*.012,0.)).r);}
  float k=dot(d,L),f=.35+1.5*pow(max(k*.5+.5,0.),5.);gl_FragColor=vec4(c*r*s*f*.05,1.);}`,uR);
 const rayos=({fuerza=1,largo=16}={})=>{o.rayos=fuerza;uR.largo.value=largo;U.n3.value=ruido3()};
 // ---- piso espejo: la escena se dibuja desde una cámara reflejada y se difumina según la rugosidad ----
 let ESP=null;const cEs=new THREE.PerspectiveCamera(),uE2={re:{value:null},mt:{value:new THREE.Matrix4()},fo:{value:new THREE.Color()},br:{value:1},ru:{value:.2}};
 function espejo({y=0,brillo=1,rugoso=.2,color='#1a1d26',radio=60,mapa=null}={}){const T=new THREE.WebGLRenderTarget(AN/2,AL/2,{type:HF,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});uE2.re.value=T.texture;uE2.br.value=brillo;uE2.ru.value=rugoso;
  const m=new THREE.MeshStandardMaterial(Object.assign({color,roughness:.45,metalness:0,envMapIntensity:.25},mapa||{}));m.onBeforeCompile=s=>{Object.assign(s.uniforms,uE2);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec4 vRe;uniform mat4 mt;').replace('#include <fog_vertex>','#include <fog_vertex>\nvRe=mt*modelMatrix*vec4(position,1.);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vRe;uniform sampler2D re;uniform vec3 fo;uniform float br,ru;').replace('#include <output_fragment>',`{vec2 e=vRe.xy/vRe.w+(normal.xy-normalize(vNormal).xy)*.06;float ro=ru*roughnessFactor/.45;float lo=ro*7.;vec4 q=vec4(0.);for(int i=0;i<5;i++){float a=float(i)*2.4;q+=textureLod(re,e+vec2(cos(a),sin(a)*.5625)*float(i)*.0011*exp2(lo*.6),lo);}q/=5.;float F=.06+.94*pow(1.-saturate(dot(normalize(vViewPosition),normalize(vNormal))),4.);outgoingLight+=(q.rgb+fo*(1.-q.a))*F*br*(1.-ro*.5);}\n#include <output_fragment>`)};
  const g=me(new THREE.CircleGeometry(radio,64),m,0,y,0);g.rotation.x=-PI/2;g.castShadow=false;ESP={g,T,y,pl:new THREE.Plane(V3(0,1,0),-y+.001)};return g}
 function reflejar(){if(!ESP||!ESP.g.visible||!uE2.br.value)return;const y=ESP.y,q=cam.position,d=V3(0,0,-1).applyQuaternion(cam.quaternion),u=V3(0,1,0).applyQuaternion(cam.quaternion);cEs.position.set(q.x,2*y-q.y,q.z);cEs.up.set(-u.x,u.y,-u.z);cEs.lookAt(q.x+d.x,2*y-(q.y+d.y),q.z+d.z);cEs.projectionMatrix.copy(cam.projectionMatrix);cEs.projectionMatrixInverse.copy(cam.projectionMatrixInverse);cEs.updateMatrixWorld();
  uE2.mt.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cEs.projectionMatrix).multiply(cEs.matrixWorldInverse);uE2.fo.value.copy(scene.background||new THREE.Color(0,0,0));const b=scene.background,v=FLOOR.visible;scene.background=null;FLOOR.visible=false;ESP.g.visible=false;renderer.clippingPlanes=[ESP.pl];renderer.setRenderTarget(ESP.T);renderer.clear();renderer.render(scene,cEs);renderer.clippingPlanes=[];ESP.g.visible=true;FLOOR.visible=v;scene.background=b}
 // ---- dispersión bajo la superficie: la luz rodea la forma y atraviesa los bordes finos ----
 function piel(m,{color='#ff5a2a',fuerza=1,envuelve=.5}={}){const u=m.userData.piel={sc:{value:new THREE.Color(color)},sf:{value:fuerza},sw:{value:envuelve}};m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 sc;uniform float sf,sw;').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   #if NUM_DIR_LIGHTS>0
   for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 l=directionalLights[i].direction,c=directionalLights[i].color;float nl=dot(geometry.normal,l),en=max(0.,(nl+sw)/((1.+sw)*(1.+sw)))-max(nl,0.)/(1.+sw);float fino=pow(1.-saturate(dot(geometry.normal,geometry.viewDir)),1.6);float at=pow(saturate(dot(geometry.viewDir,-normalize(l+geometry.normal*.35))),2.5);reflectedLight.directDiffuse+=c*sc*sf*RECIPROCAL_PI*(max(en,0.)*.9+at*(.35+1.5*fino)+fino*.12*(1.-max(nl,0.)));}
   #endif`)};m.needsUpdate=true;return m}
 const color=x=>Object.assign(o,x);

 // ---- tubería final: fotograma HDR → acumular (desenfoque + bordes) → volúmenes → brillo → tono de cine ----
 let S0,AC,B;const uA={im:{value:null},prof:U.prof,cie:U.cie,ip:U.ip,iv:U.iv,ojo:U.ojo,sol:U.sol,cs:U.cs,fondo:{value:new THREE.Color()},hay:{value:0},ne:{value:0},w:{value:1},disco:{value:1}};
 const mA=paso(`uniform sampler2D im,prof,cie;uniform mat4 ip,iv;uniform vec3 fondo,sol,cs,ojo;uniform float hay,ne,w,disco;${EQ}
 void main(){vec4 c=texture2D(im,v);float p=texture2D(prof,v).r;vec4 q=ip*vec4(v*2.-1.,p*2.-1.,1.);vec3 vp=q.xyz/q.w;vec3 d=normalize((iv*vec4(normalize(vp),0.)).xyz);
  if(hay>.5){vec3 s=texture2D(cie,eq(vec3(d.x,max(d.y,.004),d.z))).rgb;if(p>=1.)c.rgb+=s*max(1.-c.a,0.)+cs*22.*disco*smoothstep(.99985,.99993,dot(d,sol));else{float L=length(vp),f=1.-exp(-L*ne*exp(-max(ojo.y+d.y*L*.5,0.)*.035)-max(L-120.,0.)*.0035);c.rgb=mix(c.rgb,texture2D(cie,eq(normalize(vec3(d.x,max(d.y,.004),d.z)))).rgb,f);}}
  else if(p>=1.)c.rgb+=fondo*max(1.-c.a,0.);
  gl_FragColor=vec4(min(c.rgb,vec3(24.))*w,w);}`,uA,{blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});
 const uM={a:{value:null},vo:{value:null},hv:{value:0},oc:{value:null},ka:{value:0},ra:{value:null},kr:{value:0},px:{value:V2(VO/AN,VO/AL)}};
 const mM=paso(`uniform sampler2D a,vo,oc,ra;uniform float hv,ka,kr;uniform vec2 px;void main(){vec3 c=texture2D(a,v).rgb;if(ka>0.){float l=max(c.r,max(c.g,c.b));float k=1.-(1.-texture2D(oc,v).r)*ka*(1.-smoothstep(1.2,4.,l));c*=mix(vec3(k),pow(vec3(k),vec3(.8,1.,1.08)),.6);}if(kr>0.){vec3 r=texture2D(ra,v).rgb*.25;for(int i=0;i<4;i++){float s=i<2?-1.:1.,q=(i==0||i==2)?-1.:1.;r+=texture2D(ra,v+px*vec2(s,q)).rgb*.0625+texture2D(ra,v+px*(q>0.?vec2(s,0.):vec2(0.,s))).rgb*.125;}c+=r*kr;}if(hv>.5){vec4 q=texture2D(vo,v)*.25;for(int i=0;i<4;i++){float s=i<2?-1.:1.,r=(i==0||i==2)?-1.:1.;q+=(texture2D(vo,v+px*vec2(s,r))*.0625+texture2D(vo,v+px*(r>0.?vec2(s,0.):vec2(0.,s)))*.125);}c=c*q.a+q.rgb;}gl_FragColor=vec4(c,1.);}`,uM);
 const uD={a:{value:null},px:{value:V2(0,0)},um:{value:0}};const mD=paso(`uniform sampler2D a;uniform vec2 px;uniform float um;void main(){vec3 c=texture2D(a,v).rgb*.5;for(int i=0;i<4;i++)c+=texture2D(a,v+px*vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)).rgb*.125;if(um>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(um*.8,um*2.2,l);}gl_FragColor=vec4(c,1.);}`,uD);
 const uU={a:{value:null},b:{value:null},px:{value:V2(0,0)}};const mU=paso(`uniform sampler2D a,b;uniform vec2 px;void main(){vec3 c=texture2D(a,v).rgb*.25;for(int i=0;i<4;i++){float s=i<2?-1.:1.,r=(i==0||i==2)?-1.:1.;c+=texture2D(a,v+px*vec2(s,r)).rgb*.0625+texture2D(a,v+px*(r>0.?vec2(s,0.):vec2(0.,s))).rgb*.125;}gl_FragColor=vec4(texture2D(b,v).rgb+c,1.);}`,uU);
 const uF={a:{value:null},b:{value:null},k:{value:0},ex:{value:1},ti:{value:V3(1,1,1)},gr:{value:0},t:U.t,co:{value:1},sa:{value:1},so:{value:V3(0,0,0)},lu:{value:V3(1,1,1)}};
 const mF=paso(`uniform sampler2D a,b;uniform float k,ex,gr,t,co,sa;uniform vec3 ti,so,lu;vec3 rrt(vec3 x){return (x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);}
 void main(){vec3 c=(texture2D(a,v).rgb+texture2D(b,v).rgb*k)*ti*ex/.6;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=rrt(c);c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(.41666))-.055,step(.0031308,c));float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,sa);c=mix(c,c*c*(3.-2.*c),co-1.);c=c*mix(vec3(1.),lu,smoothstep(.25,.9,y))+so*(1.-smoothstep(0.,.55,y));float n=fract(sin(dot(gl_FragCoord.xy+fract(t*7.13)*91.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(n-.5)*gr,1.);}`,uF);

 function iniciarFX(x={}){Object.assign(o,x);renderer.toneMapping=THREE.NoToneMapping;S0=rt(AN,AL,{depthBuffer:true});S0.depthTexture=new THREE.DepthTexture(AN,AL,THREE.UnsignedIntType);U.prof.value=S0.depthTexture;AC=rt(AN,AL);
  B=[];for(let i=1,w=AN,h=AL;i<=6;i++){w>>=1;h>>=1;B.push([rt(w,h),rt(w,h)])}cam.far=2500;cam.near=.1;cam.updateProjectionMatrix();renderer.setClearColor(0,0);o.listo=true;MX=rt(AN,AL)}
 let MX;const HAL=[[.5,.333],[.25,.667],[.75,.111],[.125,.444],[.625,.778],[.375,.222],[.875,.556],[.0625,.889]];
 let arre=false;const arreglar=()=>{arre=true;scene.traverse(x=>{const m=x.material;if(m&&m.blending===THREE.AdditiveBlending){m.blending=THREE.CustomBlending;m.blendSrc=THREE.SrcAlphaFactor;m.blendDst=THREE.OneFactor;m.blendSrcAlpha=THREE.ZeroFactor;m.blendDstAlpha=THREE.OneFactor;m.needsUpdate=true}})};
 function render(t,dibujar){if(!arre)arreglar();dibujar(t);const n=Math.max(1,o.blur),b0=scene.background;U.cs.value.copy(o.sol||new THREE.Color(0,0,0)).multiplyScalar((o.luz||0)*(1-ecl)*(1-ecl*.0));if(vol&&!U.n3.value)U.n3.value=ruido3();
  const pose=()=>{cam.updateMatrixWorld();U.ip.value.copy(cam.projectionMatrixInverse);U.iv.value.copy(cam.matrixWorld);U.ojo.value.copy(cam.position)};
  if(ESP){cam.updateMatrixWorld();reflejar()}renderer.setRenderTarget(AC);renderer.clear();
  for(let i=0;i<n;i++){const tt=Math.max(0,t+((i+.5)/n-.5)*o.obturador/30);U.t.value=tt;dibujar(tt);if(o.suave){const a=(i+.5)*2.399963,r=o.suave*Math.sqrt((i+.5)/n),d=sun.position.clone().sub(sun.target.position),x=V3(0,1,0).cross(d).normalize(),y=d.clone().cross(x).normalize();sun.position.addScaledVector(x,Math.cos(a)*r).addScaledVector(y,Math.sin(a)*r)}cam.setViewOffset(AN,AL,HAL[i%8][0]-.5,HAL[i%8][1]-.5,AN,AL);pose();
   uA.fondo.value.copy(scene.background||b0);const bb=scene.background;scene.background=null;renderer.setRenderTarget(S0);renderer.clear();renderer.render(scene,cam);scene.background=bb;
   uA.im.value=S0.texture;uA.hay.value=hayCielo&&!o.sinCielo?1:0;uA.ne.value=o.niebla;uA.w.value=1/n;uA.disco.value=o.disco===0?0:1;const ac=renderer.autoClear;renderer.autoClear=false;pasar(mA,AC);renderer.autoClear=ac}
  dibujar(t);U.t.value=t;cam.clearViewOffset();pose();
  if(o.ao){uO.pr.value.copy(cam.projectionMatrix);uO.R.value=o.aoRadio;uOB.nf.value.set(cam.near,cam.far);pasar(mO,AOT);uOB.a.value=AOT.texture;pasar(mOB,AOB)}
  if(o.rayos&&sun.shadow.map){uR.sm_.value=sun.shadow.map.texture;uR.mx.value.copy(sun.shadow.matrix);uR.L.value.copy(sun.position).sub(sun.target.position).normalize();uR.c.value.copy(sun.color).multiplyScalar(sun.intensity);pasar(mR,RAY)}
  uM.oc.value=AOB.texture;uM.ka.value=o.ao;uM.ra.value=RAY.texture;uM.kr.value=sun.shadow.map?o.rayos:0;
  if(vol)pasar(mVol,VOL);if(vol&&uN.mo.value){const ac=renderer.autoClear;renderer.autoClear=false;pasar(mN,VOL);renderer.autoClear=ac}uM.a.value=AC.texture;uM.vo.value=VOL.texture;uM.hv.value=vol?1:0;pasar(mM,MX);
  let s=MX,w=AN,h=AL;B.forEach(([d],i)=>{uD.a.value=s.texture;uD.px.value.set(1/s.width,1/s.height);uD.um.value=i?0:o.umbral;pasar(mD,d);s=d});
  for(let i=B.length-2;i>=0;i--){uU.a.value=s.texture;uU.b.value=B[i][0].texture;uU.px.value.set(1/s.width,1/s.height);pasar(mU,B[i][1]);s=B[i][1]}
  uF.a.value=MX.texture;uF.b.value=s.texture;uF.k.value=o.bloom*.35;uF.ex.value=o.exposicion;uF.gr.value=o.grano;uF.ti.value.set(...o.tinte);uF.co.value=o.contraste;uF.sa.value=o.saturacion;uF.so.value.set(...o.sombras);uF.lu.value.set(...o.luces);pasar(mF,null)}
 return {o,iniciar:iniciarFX,render,cielo,eclipse,ruido3,U,luzSol,nube,nubes,humo,fuego,mar,chispas,llama,pbr,oclusion,suave,espejo,piel,rayos,color,uEspejo:uE2,SOL,sinVolumen:()=>{vol=false;uN.mo.value=0;U.nub.value.w=0;U.hur.value.w=0}}})();
