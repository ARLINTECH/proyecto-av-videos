# Instrucciones para Claude — proyecto-av-videos

Arlin escribe en español: responde en español. Marca @proyecto_av (tecnología, IA y curiosidades).

## Flujo
1. Guion aprobado por Arlin → crea `videos/NN-tema/` copiando `plantilla/nuevo/` (guion.txt, index.html, publicar.json).
2. `guion.txt`: 35–70 s, gancho en el primer segundo, frases cortas con "…" para suspenso, datos verificables, cierre con pregunta. Marca escenas con `{S1}`, `{S2}`…, palabras clave con `*palabra*`, cortes de subtítulo con `|`. Empieza con `[excited]`.
3. `index.html`: **desde 2026-12-18 todos los videos van en estilo 3D** (Arlin lo eligió). Parte de `plantilla/estilo_3d_referencia.html` (video 10): Three.js (`../../plantilla/lib/three.min.js`), mundo de maqueta con luz suave y sombras, personajes sencillos sin cara, cámara que viaja (vista cenital → acercamiento → otros ángulos), etiquetas oscuras/naranjas ancladas a la escena, desenfoque arriba y abajo, subtítulos grandes arriba con palabra naranja. Llama `cam.updateMatrixWorld()` antes de proyectar etiquetas. El estilo plano viejo (`plantilla/estilo_nuevo_referencia.html`) solo si Arlin lo pide. Usa `M('S2')` (= `MARKS.S2`) para los tiempos, nunca segundos fijos, así cuadra con la voz que genere GitHub. `render(t)` debe ser determinista.
4. Push a `main` → el workflow **Producir videos** genera voz (Speko, Christian `vLPGsiE8zYNfci2LFqMi` acelerada a 1.25x, `eleven_v3_conversational`; **la misma voz en todos los videos**, no cambiarla sin que Arlin lo pida), `words.js` (faster-whisper alineado con el guion), renderiza (Playwright + ffmpeg), sube el MP4 a la rama `publico` (GitHub Pages, repo público) y escribe `estado.json`.
5. Publicar solo cuando Arlin lo apruebe: `publicar.json` → `"aprobado": true` y `"publicar_en"`. El workflow **Publicar en Instagram** corre cada hora (un Reel por corrida, `is_ai_generated: true`, hashtags en comentario).

## Reglas
- Nunca pongas `"aprobado": true` sin que Arlin lo diga.
- Nunca escribas claves en archivos; van en GitHub Secrets.
- Vista previa local: `python scripts/render.py videos/NN-tema --preview 1 10 20` (necesita voz.wav y words.js; tras el primer push GitHub los crea).
- Los videos 03 y 04 vienen de la Mac con su propia voz y tiempos (sin guion.txt); no se regeneran.
