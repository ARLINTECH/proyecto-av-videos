# Instrucciones para Claude — proyecto-av-videos

Arlin escribe en español: responde en español. Marca @proyecto_av (tecnología, IA y curiosidades).

## Flujo
1. Guion aprobado por Arlin → crea `videos/NN-tema/` copiando `plantilla/nuevo/` (guion.txt, index.html, publicar.json).
2. `guion.txt`: 35–70 s, gancho en el primer segundo, frases cortas con "…" para suspenso, datos verificables, cierre con pregunta. Marca escenas con `{S1}`, `{S2}`…, palabras clave con `*palabra*`, cortes de subtítulo con `|`. Empieza con `[excited]`.
3. `index.html`: **solo 3 estilos (Arlin, 2026-12-19): CGI motion, cine 3D y explicativo.** Elige uno por video según el tema y dilo en `publicar.json` (`"estilo"`).
   - **Explicativo**: maqueta 3D, etiquetas que señalan, cámara que guía (ej. videos 10 y 11).
   - **Cine 3D**: luz dramática, contraluz, desenfoque de lente, movimientos lentos tipo dron/grúa, ambientes ricos, casi sin etiquetas.
   - **CGI motion**: objetos 3D brillantes (productos, chips, piezas) que giran, se arman y se transforman, fondos limpios, ritmo rápido.
   Nunca todo desde arriba: cámara fluida, primeros planos, detalles creíbles (manos con dedos, brazos conectados).
   Efectos de cine (opcional): `plantilla/lib/fx.js` después de `cgi.js` da cielo atmosférico, nubes y humo volumétricos, mar con olas, partículas, fuego, brillo, desenfoque de movimiento y texturas PBR; ejemplo en `plantilla/prueba_efectos/`. Tarda ~4 veces más por fotograma: usarlo en las escenas estrella. También hay oclusión ambiental (`FX.oclusion`), sombras suaves (`FX.suave`), piso con reflejo (`FX.espejo`), luz bajo la superficie para piel/cera/goma (`FX.piel`), rayos de luz (`FX.rayos`) y corrección de color (`FX.color`); ejemplo en `plantilla/prueba_efectos_2/`. Oclusión, sombras suaves y color casi no cuestan: usarlas siempre. Reflejo y rayos suman ~30-50 %: solo en escenas clave.
   Base técnica: Parte de `plantilla/estilo_3d_referencia.html` (video 10): Three.js (`../../plantilla/lib/three.min.js`), mundo de maqueta con luz suave y sombras, personajes sencillos sin cara, cámara que viaja (vista cenital → acercamiento → otros ángulos), etiquetas oscuras/naranjas ancladas a la escena, desenfoque arriba y abajo, subtítulos grandes arriba con palabra naranja. Llama `cam.updateMatrixWorld()` antes de proyectar etiquetas. El estilo plano viejo (`plantilla/estilo_nuevo_referencia.html`) solo si Arlin lo pide. Usa `M('S2')` (= `MARKS.S2`) para los tiempos, nunca segundos fijos, así cuadra con la voz que genere GitHub. `render(t)` debe ser determinista.
4. Push a `main` → el workflow **Producir videos** genera voz (Speko, `eleven_v3_conversational`, acelerada a 1.25x; **en el 16 y desde el 18, la misma voz en todos: Alexander Way** `MtJGX7LEQor5mNwuTiSy`, elegida por Arlin el 2026-12-27; los anteriores al 16 y el 17 usan Mizael `HRUUrQrYM9LfgDbWoMXS`; no cambiarla sin que Arlin lo pida), `words.js` (faster-whisper alineado con el guion), renderiza (Playwright + ffmpeg), sube el MP4 a la rama `publico` (GitHub Pages, repo público) y escribe `estado.json`.
5. **Portada (póster), siempre** (Arlin, 2027-01-02): añade una entrada en `portadas/lista.js` (título de 2 líneas con la palabra naranja, frase corta, segundo del video `t`, encuadre y rayos de color) y corre `node portadas/hacer.js NN` → `portadas/NN-tema.jpg`. Muéstrasela a Arlin junto con el video. Al publicar sale como portada del Reel. En Reels ya publicados la API no deja cambiarla: se hace a mano en la app.
6. Publicar solo cuando Arlin lo apruebe: `publicar.json` → `"aprobado": true` y `"publicar_en"`. El workflow **Publicar en Instagram** corre cada hora (un Reel por corrida, `is_ai_generated: true`, hashtags en comentario).

## Reglas
- Nunca pongas `"aprobado": true` sin que Arlin lo diga.
- Nunca escribas claves en archivos; van en GitHub Secrets.
- Vista previa local: `python scripts/render.py videos/NN-tema --preview 1 10 20` (necesita voz.wav y words.js; tras el primer push GitHub los crea).
- Los videos 03 y 04 vienen de la Mac con su propia voz y tiempos (sin guion.txt); no se regeneran.
