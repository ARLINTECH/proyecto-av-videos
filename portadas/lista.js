// Una entrada por portada. titulo: líneas (con * delante = palabra naranja grande). pill: frase corta.
// t = segundo del video que sirve de escena; zoom, x, y = encuadre; luz = brillo extra (1 = normal); rayos = [centro, medio, borde] o nada para dejar el fondo del video.
// base = video del que se toman las piezas (si no es el mismo) y escena = código propio con esas piezas.
const AZUL = ['#4aa8ff', '#1c4fd0', '#0a1548'], MORADO = ['#c46bff', '#6a22c8', '#1e0a4a'], ROJO = ['#ff8a4a', '#c8281c', '#3a0614'],
  VERDE = ['#4fe0a0', '#0f8a5c', '#04281f'], MAR = ['#4fd8f0', '#0e7fb0', '#04263f'], ROSA = ['#ff8ac0', '#c02a78', '#3a0830'];
// El muchacho de la gorra roja con las manos en la cabeza (piezas del video 24).
const ASUSTADO = (x, y, z, giro) => `at(YO.g,${x},${y},${z},0,${giro},0);YO.pose(MI.cI,MI.cD,{cab:[-.08,${-giro * .4},.06]});`;
module.exports = [
  {n: '03', titulo: ['¿Tu celular', '*se calienta?'], pill: 'Cuándo sí preocuparte', base: '24', rayos: ROJO, escena: `
    show(FLOOR,PHO,YO.g);bg('#8a1410');light(0,1,0,2.1,2.4);
    const g=pg,q=g.createLinearGradient(0,0,0,SH);q.addColorStop(0,'#ff7a1f');q.addColorStop(1,'#c00f1a');g.fillStyle=q;g.fillRect(0,0,SW,SH);isla(g);
    rr(g,270,240,180,760,90,'#fff');g.fillStyle='#fff';g.beginPath();g.arc(360,1020,165,0,7);g.fill();rr(g,310,330,100,700,50,'#ff2a1a');g.fillStyle='#ff2a1a';g.beginPath();g.arc(360,1020,122,0,7);g.fill();
    for(let i=0;i<6;i++)rr(g,480,330+i*95,i%2?60:100,16,8,'#fff');tx(g,'¡AY!',SW/2,1330,170,'#fff');PT.needsUpdate=true;
    at(PHO,.35,1.75,0,0,-.22,-.06);PHO.scale.setScalar(.95);${ASUSTADO(-.95, 0, .9, .35)}look(V3(0,2.1,8.8),V3(0,2.6,0),42);`},
  {n: '04', titulo: ['El primer', '*virus'], pill: 'Se burlaba de ti en 1971', base: '24', rayos: VERDE, escena: `
    const PC4=window.PC4??=(()=>{const g=G(),B=brillo('#e8dcc0',{roughness:.6,clearcoat:.2});g.add(me(rbox(2.7,2.1,1.5,.18),B,0,1.5,0),me(rbox(2.3,1.66,.1,.12),DARK,0,1.55,.76),me(rbox(3,.28,2.3,.1),B,0,.3,.35),me(rbox(.5,.12,.06,.03),NAR,.9,.6,.78));
      const s=plano(2.1,1.46,lienzo(1050,730,(c,w,h)=>{c.fillStyle='#04180d';c.fillRect(0,0,w,h);c.shadowColor='#3dff9a';c.shadowBlur=24;["I'M THE CREEPER:",'CATCH ME IF','YOU CAN!'].forEach((l,i)=>tx(c,l,60,190+i*160,104,'#5dffb0',800,'left',930))}),{emissive:'#fff',emissiveIntensity:1.1});s.material.emissiveMap=s.material.map;s.position.set(0,1.55,.83);g.add(s);
      for(let i=0;i<30;i++)g.add(me(rbox(.19,.09,.19,.03),i%7===3?NAR:WHITE,-1.1+(i%10)*.245,.47,.98+Math.floor(i/10)*.23));return add(g)})();
    const FA=window.FA??=(()=>{const g=G(),m=brillo('#25d977',{roughness:.25});const b=lathe([[.63,-.55],[.63,-.4],[.62,0],[.6,.5],[.52,.82],[.3,1.03],[0,1.1]],m);g.add(b);for(let i=0;i<9;i++){const a=i/9*6.283,c=me(cyl(.2,.06,.34,24),m,Math.cos(a)*.43,-.68,Math.sin(a)*.43);g.add(c)}
      for(const k of [-1,1]){const o=ball(.18,WHITE,k*.24,.45,.5);o.scale.set(1,1.25,.6);g.add(o,ball(.085,BLACK,k*.2,.42,.62))}const so=me(new THREE.TorusGeometry(.17,.035,10,24,Math.PI),BLACK,0,.12,.61);so.rotation.z=Math.PI;g.add(so);return add(g)})();
    show(FLOOR,PC4,FA);bg('#0a5c3c');light(0,1,0,2.1,2);at(PC4,.12,.1,-.3,0,-.2,0);at(FA,-.95,.75,1.9,0,.3,.14);FA.scale.setScalar(.85);look(V3(0,2.3,8.6),V3(0,2.2,0),42);`},
  {n: '05', titulo: ['¿Modo oscuro', '*ahorra batería?'], pill: 'Depende de tu pantalla', base: '24', rayos: MORADO, escena: `
    const BT=window.BT??=[['#22d982',1],['#ff3a2a',.25]].map(([c,k])=>{const g=G(me(cyl(.5,.5,.12,48),CHR,0,0,0),me(cyl(.5,.5,.12,48),CHR,0,1.8,0),me(cyl(.2,.2,.18,32),CHR,0,1.94,0),me(cyl(.47,.47,1.7,48),GLASS,0,.9,0,false));g.add(me(cyl(.42,.42,1.66*k,48),brillo(c,{emissive:c,emissiveIntensity:.5}),0,.07+.83*k,0));return add(g)});
    show(FLOOR,PHO,...BT);bg('#4a1a9a');light(0,1,0,2.1,2);const g=pg;g.fillStyle='#05060c';g.fillRect(0,0,SW/2,SH);g.fillStyle='#fff';g.fillRect(SW/2,0,SW/2,SH);isla(g);
    g.fillStyle='#ffd76a';g.beginPath();g.arc(185,640,115,0,7);g.fill();g.fillStyle='#05060c';g.beginPath();g.arc(235,600,100,0,7);g.fill();g.fillStyle='#ff8a1a';g.beginPath();g.arc(540,640,78,0,7);g.fill();for(let i=0;i<10;i++){g.save();g.translate(540,640);g.rotate(i*Math.PI/5);rr(g,-11,-142,22,44,11,'#ff8a1a');g.restore()}
    for(let i=0;i<4;i++){rr(g,60,930+i*95,240,44,22,'#2a2e40');rr(g,420,930+i*95,240,44,22,'#d5d9e4')}PT.needsUpdate=true;
    at(PHO,0,1.8,0,0,-.12,0);PHO.scale.setScalar(.95);at(BT[0],-1.12,0,1,0,0,.05);at(BT[1],1.12,0,1,0,0,-.05);BT.forEach(b=>b.scale.setScalar(.8));look(V3(0,2,8.8),V3(0,2.55,0),42);`},
  {n: '06', titulo: ['Esa no es', '*tu mamá'], pill: 'La IA copia una voz en 3 segundos', base: '24', rayos: ROSA, escena: `
    const RL=window.RL??=(()=>{const g=G(),m=brillo('#ff5fa8',{roughness:.5});for(const [x,y,z] of [[0,.3,.14],[-.2,.28,.12],[.2,.28,.12],[-.1,.36,-.04],[.1,.36,-.04],[-.3,.22,-.02],[.3,.22,-.02]]){const c=me(cyl(.085,.085,.19,20),m,x,y,z);c.rotation.z=Math.PI/2;g.add(c)}ROB.H.add(g);return g})();
    show(FLOOR,PHO,ROB.g);bg('#8a1a5a');light(0,1,0,2.1,2);const g=pg,q=g.createLinearGradient(0,0,0,SH);q.addColorStop(0,'#1a2040');q.addColorStop(1,'#3a1a5a');g.fillStyle=q;g.fillRect(0,0,SW,SH);isla(g);
    g.fillStyle='#ff8fc4';g.beginPath();g.arc(360,430,170,0,7);g.fill();tx(g,'M',360,440,210);tx(g,'Mamá',360,740,140);cora(g,360,870,44,'#ff3a5e');tx(g,'llamando…',360,1000,66,'#c9cde0',600);
    for(const [x,c] of [[190,'#ff3a4a'],[530,'#22d982']]){g.fillStyle=c;g.beginPath();g.arc(x,1260,100,0,7);g.fill()}tx(g,'✕',190,1268,100);tx(g,'✓',530,1268,100);PT.needsUpdate=true;
    at(PHO,-.62,1.7,-.2,0,.3,.05);at(ROB.g,.72,-.15,.9,0,-.25,0);ROB.g.scale.setScalar(1.2);PHO.scale.setScalar(.95);ROB.pose(V3(-.62,1.3,.25),V3(.36,1.75,.3),{cab:[0,-.1,.1],ojos:1});look(V3(0,2.1,8.6),V3(0,2.65,0),42);`},
  {n: '07', titulo: ['Tu internet', '*viene del mar'], pill: 'El 99 % viaja por cables', base: '20', rayos: MAR, escena: `
    const CB=window.CB??=(()=>{const P=(la,lo,r)=>{const f=(lo+180)/180*Math.PI,a=la*Math.PI/180;return V3(-Math.cos(f)*Math.cos(a)*r,Math.sin(a)*r,Math.sin(f)*Math.cos(a)*r)},g=G(),o=[18.5,-70];
      for(const d of [[25.8,-80],[40.5,-74],[43,-9],[-3.7,-38],[10.5,-75],[9,-80],[14.6,-17],[32,-64]]){const a=P(...o,1.21),b=P(...d,1.21),m=a.clone().add(b).normalize().multiplyScalar(1.21+.42*a.distanceTo(b));g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,m,b),40,.02,8,false),luz('#ff8a3a',2)));g.add(me(new THREE.SphereGeometry(.045,16,12),luz('#ffd23a',2),b.x,b.y,b.z,false))}
      const p=P(...o,1.23);g.add(me(new THREE.SphereGeometry(.075,20,16),luz('#ff3527',2.4),p.x,p.y,p.z,false));return add(g)})();
    show(GLO,CB);bg('#0b4a6a');light(0,1.5,0,2.6,2);for(const o of [GLO,CB]){at(o,0,1.45,0,.28,-.62,0);o.scale.setScalar(1.5)}look(V3(0,1.9,8.4),V3(0,2.2,0),42);`},
  {n: '08', titulo: ['La piedra', '*que solo hay', '*en RD'], pill: 'Se llama larimar', t: 36.2, y: 400, zoom: .9, rayos: MAR, arriba: 262, antes: 'scene.traverse(o=>{if(o.geometry&&o.geometry.type==="PlaneGeometry"&&o.material.type==="MeshLambertMaterial")o.visible=false})'},
  {n: '09', titulo: ['La crítica', '*la destrozó'], pill: 'Avengers: Doomsday', base: '20', rayos: ROJO, escena: `
    const CU=window.CU??=(()=>{const g=G(),t=lienzo(1600,800,(c,w,h)=>{for(let i=0;i<16;i++){c.fillStyle=i%2?'#fff6ea':'#e5201a';c.fillRect(i*100,0,100,h)}});const b=me(new THREE.CylinderGeometry(1.15,.82,2.2,64,1,true),new THREE.MeshStandardMaterial({map:t,roughness:.5,side:THREE.DoubleSide}),0,1.1,0);g.add(b);
      const r=azar(8),m=std('#ffe9a8',.8,0,{envMapIntensity:.5}),n=std('#ffc83a',.8,0,{envMapIntensity:.5});for(let i=0;i<150;i++){const a=r()*6.283,q=Math.sqrt(r()),R=q*1.1,y=2.15+(1-q*q)*.75*r()+.1;for(let j=0;j<3;j++)g.add(ball(.1+r()*.05,j?m:n,Math.cos(a)*R+(r()-.5)*.17,y+(r()-.5)*.17,Math.sin(a)*R+(r()-.5)*.17))}
      const e=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.95),new THREE.MeshBasicMaterial({transparent:true,toneMapped:false,color:'#e8e8e8',map:lienzo(900,570,(c,w,h)=>{rr(c,10,10,w-20,h-20,90,'#14161f');tx(c,'45 %',w/2,330,270,'#ff5a3a',900,'center');tx(c,'CRÍTICA',w/2,470,100,'#fff',900,'center')})}));e.position.set(0,1.1,1.16);e.rotation.x=.15;g.add(e);return add(g)})();
    const TM=window.TM??=[[-1.35,2.9,.6,1.7],[1.3,3.15,.3,1.5],[1.5,1.75,1,2],[-1.45,1.55,1.2,1.5],[-.95,.25,1.7,1.6],[1.05,.25,1.8,1.5]].map(([x,y,z,s],i)=>{const o=add(tomate());at(o,x,y,z,.5*i,i,.4*i);o.scale.setScalar(s);return o});
    show(FLOOR,CU,...TM);bg('#7a1410');light(0,1.2,0,2,1.8);at(CU,0,0,0,0,0,0);look(V3(0,2.3,8.2),V3(0,2.25,0),42);`},
  {n: '10', titulo: ['¿Por qué tu fila', '*es la lenta?'], pill: 'No es mala suerte', t: 26.6, y: 260},
  {n: '11', titulo: ['¿Una IA sabe', '*tu PIN?'], pill: 'Solo con verte teclear', t: 1.7, y: 330, zoom: .92},
  {n: '12', titulo: ['¿Quién entraba', '*al Valhalla?'], pill: 'Solo la mitad de los caídos', t: 8.2, css: '#shots{transform:translateY(130px) scale(1.15)}'},
  {n: '13', titulo: ['Un F1', '*de cabeza'], pill: 'En teoría, sí se puede', t: 62.3, y: 560, zoom: 1.25},
  {n: '14', titulo: ['La nave que', '*volvió a hablar'], pill: 'Voyager 1', t: 36, y: 330, rayos: AZUL},
  {n: '15', titulo: ['Lo más caro', '*del mundo'], pill: 'Iba en este camión', t: .6, y: 330, rayos: MORADO},
  {n: '16', titulo: ['¿Este iPhone', '*se quiebra?'], pill: 'Y cuesta 2.000 dólares', t: 30.6, y: 330, rayos: ROJO},
  {n: '17', titulo: ['El día se', '*hará noche'], pill: '2 de agosto de 2027', t: 28, y: 150},
  {n: '18', titulo: ['Explotó', '*bajo el mar'], pill: 'A 6.148 metros de profundidad', t: 3.3, y: 160},
  {n: '19', titulo: ['¿Por qué se llama', '*ojo de gato?'], pill: 'Se limpia solo desde 1934', rayos: VERDE, luz: 1.05, escena: `
const g=ALL.find(o=>o.userData.c);show(g);bg('#0a5c3c');light(0,.3,0,1.8,5);rim.color.set('#9dffcf');scene.fog=null;at(g,0,0,0,0,-.12,0);g.userData.c.rotation.set(.04,.08,.05);
    g.traverse(o=>{const m=o.material;if(!m)return;if(m.uniforms&&m.uniforms.pu){m.uniforms.k.value=.42;m.uniforms.pu.value=.34}else if(m.isSpriteMaterial)m.opacity=.1;else if(m.sheen){m.color.set('#17161f');m.sheen=.35}});
    look(V3(.1,.45,1.62),V3(0,.475,0),42);`},
  {n: '20', titulo: ['4 trucos', '*con Claude'], pill: 'El primero: cuando se cae el wifi', rayos: AZUL, escena: `
    show(FLOOR,PHO,RT.g,PLT,MAL);bg('#123a9a');light(0,1.4,0,2.4,2.2);pant('wifi',99,{t:1,d:.1});RT.set(true,.1);at(PHO,0,1.9,-.3,-.03,-.15,0);at(RT.g,-1.0,.4,1.3,.15,.35,0);RT.g.scale.setScalar(.52);at(MAL,1.15,.8,.9,0,-.35,0);MAL.scale.setScalar(.85);at(PLT,.35,.3,2.1,.35,0,0);PLT.scale.setScalar(.5);look(V3(0,2.5,9.2),V3(0,2.75,0),42);`},
  {n: '21', titulo: ['Cine en', '*tu cuarto'], pill: 'Con una caja y una lupa', t: 42.8, y: 200},
  {n: '22', titulo: ['Feliz', '*2027'], pill: 'Gracias por este viaje', t: 31, y: 230},
  {n: '24', titulo: ['Te regalaron', '*8.760 horas'], pill: '¿En qué las vas a gastar?', t: 2.3, y: 240, rayos: AZUL},
  {n: '25', titulo: ['Año nuevo', '*en el espacio'], pill: 'Lo grabó un astronauta', t: 13.6, y: 260},
];
