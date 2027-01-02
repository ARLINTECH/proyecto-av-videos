// Hace las portadas (pósters) de los Reels: escena 3D del propio video + rayos de color + título grande.
//   node portadas/hacer.js            -> todas
//   node portadas/hacer.js 24 25      -> solo esas
// Los textos y la escena de cada una están en portadas/lista.js. Salida: portadas/NN-tema.jpg (1080×1920).
const {chromium} = require('playwright'), path = require('path'), fs = require('fs');
const RAIZ = path.dirname(__dirname), LISTA = require('./lista.js');
const videos = fs.readdirSync(path.join(RAIZ, 'videos'));
const carpeta = n => videos.find(v => v.startsWith(n + '-'));

// ---- dentro de la página: cámara con zoom, rayos detrás y escena ----
const ESCENA = ({t, zoom = 1, x = 0, y = 0, rayos, centro = .58, luz = 1, css}) => {
  document.head.insertAdjacentHTML('beforeend', `<style>#cap,#labels,#brand,#prog,#flash,#topg,#botg,#vig,#mem,#big,#panel,#codes,#vids,#bar,#txt,#credit,#sn,#bt,#bb{display:none!important}${css || ''}</style>`);
  if (typeof cam !== 'undefined') {
    // zoom > 1 acerca; x, y mueven la imagen en píxeles (y > 0 = baja)
    const s = 1 / zoom, W = 1080, H = 1920, X = W * (1 - s) / 2 - x * s, Y = H * (1 - s) / 2 - y * s, poner = cam.setViewOffset.bind(cam);
    cam.setViewOffset = (a, b, dx, dy) => poner(W, H, X + dx * s, Y + dy * s, W * s, H * s);
    cam.clearViewOffset = () => poner(W, H, X, Y, W * s, H * s);
    cam.clearViewOffset();
    if (typeof FX !== 'undefined') { FX.o.obturador = 0; FX.o.blur = 8; FX.o.grano = 0; if (luz !== 1) Object.defineProperty(FX.o, 'exposicion', {value: 1.05 * luz, writable: false}); }
    if (rayos) {
      const [claro, medio, oscuro] = rayos, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), cy = H * centro, r = g.createRadialGradient(540, cy, 40, 540, cy, 1250);
      r.addColorStop(0, claro); r.addColorStop(.42, medio); r.addColorStop(1, oscuro); g.fillStyle = r; g.fillRect(0, 0, W, H);
      const q = g.createRadialGradient(540, cy, 60, 540, cy, 1300); q.addColorStop(0, '#ffffff00'); q.addColorStop(.25, '#ffffff30'); q.addColorStop(1, '#ffffff12'); g.fillStyle = q;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + .06; g.beginPath(); g.moveTo(540, cy); g.lineTo(540 + Math.cos(a) * 2200, cy + Math.sin(a) * 2200); g.lineTo(540 + Math.cos(a + .175) * 2200, cy + Math.sin(a + .175) * 2200); g.fill(); }
      const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: tx, fog: false, toneMapped: false})); m.renderOrder = -99; m.frustumCulled = false; scene.add(m);
      // siempre al fondo y exactamente del tamaño del cuadro, mire a donde mire la cámara
      const D = 60; m.onBeforeRender = (_, __, k) => {
        if (k !== cam) return; const h = 2 * D * Math.tan(cam.fov * Math.PI / 360), e = h * s, w = e * W / H;
        m.matrixWorld.compose(new THREE.Vector3((X + W * s / 2 - W / 2) / H * h, -(Y + H * s / 2 - H / 2) / H * h, -D), new THREE.Quaternion(), new THREE.Vector3(w * 1.01, e * 1.01, 1)).premultiply(cam.matrixWorld);
        m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld);
      };
      if (typeof FLOOR !== 'undefined') FLOOR.children.forEach((o, i) => { if (i < 2) o.visible = false; });
    }
  }
};

const TITULO = ({titulo, pill, acento = ['#ffc06a', '#ff5a1f', '#7c1f05'], arriba = 272}) => {
  document.head.insertAdjacentHTML('beforeend', `<style>
  #po{position:absolute;inset:0;z-index:50;font-family:"Inter Display",Inter,sans-serif;text-align:center}
  #po .s{position:absolute;left:0;top:0;width:1080px;height:960px;background:linear-gradient(#05070cd0,#05070c90 55%,transparent)}
  #po .b{position:absolute;left:0;bottom:0;width:1080px;height:420px;background:linear-gradient(transparent,#05070cb0)}
  #po .c{position:absolute;left:0;width:1080px;top:${arriba}px}
  #po .l{position:relative;display:block;width:max-content;margin:0 auto;font-weight:900;line-height:1.0;letter-spacing:-.022em;white-space:nowrap;text-transform:uppercase;padding:0 .06em}
  #po .l span{display:block;padding:.06em .04em 0}
  #po .l .f{position:absolute;inset:0;-webkit-background-clip:text;background-clip:text;color:transparent}
  #po .p{display:inline-block;margin-top:34px;background:#ff7a45;color:#1d1a22;font-weight:800;font-size:50px;letter-spacing:-.01em;padding:17px 36px 19px;border-radius:24px;box-shadow:0 12px 34px #000a;transform:rotate(-1.5deg);white-space:nowrap}</style>`);
  const grosor = (c, n) => Array.from({length: n}, (_, i) => `0 ${i + 1}px 0 ${c}`).join(',');
  const d = document.createElement('div'); d.id = 'po';
  d.innerHTML = `<div class="s"></div><div class="b"></div><div class="c">${titulo.map(l => { const o = l[0] === '*', x = o ? l.slice(1) : l; return `<div class="l" data-o="${o ? 1 : ''}"><span class="e">${x}</span><span class="f">${x}</span></div>`; }).join('')}${pill ? `<div class="p">${pill}</div>` : ''}</div>`;
  document.body.appendChild(d);
  d.querySelectorAll('.l').forEach(l => {
    const o = l.dataset.o; l.style.fontSize = '200px';
    const z = Math.min(o ? 236 : 176, 200 * 950 / l.offsetWidth); l.style.fontSize = z + 'px';
    const n = Math.round(z * .07), [e, f] = l.children;
    e.style.color = o ? acento[2] : '#b4431a';
    e.style.textShadow = grosor(o ? acento[2] : '#b4431a', n) + `,0 ${n + 8}px 26px #000c,0 0 50px #0009`;
    f.style.backgroundImage = o ? `linear-gradient(${acento[0]} 18%,${acento[1]} 88%)` : 'linear-gradient(#fff 35%,#ffdcc4 92%)';
  });
};

(async () => {
  const pedidos = process.argv.slice(2), lista = LISTA.filter(p => !pedidos.length || pedidos.includes(p.n));
  const cola = [...lista], b = await chromium.launch({args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']});
  const obrero = async () => {
    for (let p; (p = cola.shift());) {
      const pg = await b.newPage({viewport: {width: 1080, height: 1920}}), mal = []; pg.on('pageerror', e => mal.push(e.message)); pg.setDefaultTimeout(180000);
      try {
        await pg.goto('file://' + path.join(RAIZ, 'videos', carpeta(p.base || p.n), 'index.html')); await pg.evaluate('document.fonts.ready.then(()=>1)');
        await pg.evaluate(ESCENA, p);
        if (p.antes) await pg.evaluate(p.antes);
        // una escena propia usa las piezas del video base con la misma librería (show, look, light…)
        if (p.escena) await pg.evaluate(`iniciar([],t=>{${p.escena}})`);
        await pg.evaluate(t => { render(t); }, p.t || 0);
        await pg.evaluate(TITULO, p); await pg.evaluate('document.fonts.ready.then(()=>1)');
        await pg.screenshot({path: path.join(__dirname, carpeta(p.n) + '.jpg'), type: 'jpeg', quality: 92});
      } catch (e) { mal.push(e.message); }
      await pg.close(); console.log(p.n, mal.length ? 'ERROR ' + mal.join(' | ').slice(0, 400) : 'listo'); if (mal.length) process.exitCode = 1;
    }
  };
  await Promise.all([obrero(), obrero(), obrero(), obrero()]); await b.close();
})();
