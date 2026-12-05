# proyecto-av-videos

Fábrica de Reels de **@proyecto_av** que corre en GitHub, sin necesidad de tener la Mac encendida.

```
guion.txt + index.html  ──►  [Producir videos]  ──►  voz Ask Mono (Speko) · subtítulos · animación · MP4 · Dropbox
publicar.json "aprobado": true  ──►  [Publicar en Instagram] (cada hora)  ──►  Reel + comentario con hashtags (Windsor.ai)
```

## Cada video es una carpeta en `videos/`
| Archivo | Quién lo hace | Para qué |
|---|---|---|
| `guion.txt` | Claude (lo apruebas tú) | Texto de la voz. `{S2}` marca escenas, `*palabra*` sale en naranja, `\|` corta el subtítulo |
| `index.html` | Claude | La animación (estilo nuevo: ver `plantilla/nuevo/` y `plantilla/estilo_nuevo_referencia.html`) |
| `publicar.json` | Claude / tú | Texto, hashtags, `aprobado` y fecha `publicar_en` |
| `voz.wav`, `words.js` | GitHub | Se generan solos con la voz Ask Mono |
| `estado.json` | GitHub | Enlace de Dropbox, cuándo se publicó y el id del Reel |

## Aprobar y programar un video
Edita `videos/NN-tema/publicar.json` (en GitHub, con el lápiz ✏️) y pon:
```json
"aprobado": true,
"publicar_en": "2026-12-06T19:00:00-04:00"
```
La hora va en hora de República Dominicana (`-04:00`). Nada se publica sin `"aprobado": true`.
El MP4 para revisarlo antes queda en Dropbox `/PROYECTO_AV/` y en la pestaña **Actions → Producir videos → videos-mp4**.

## Claves (Settings → Secrets and variables → Actions)
| Secreto | De dónde sale |
|---|---|
| `SPEKO_API_KEY` | https://platform.speko.dev/agents/keys |
| `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REFRESH_TOKEN` | Las mismas del Llavero de la Mac (abre `Copiar claves de Dropbox a GitHub.command`) |
| `WINDSOR_API_KEY` | Windsor.ai → Settings → API Access |

## Probar a mano
Actions → **Publicar en Instagram** → Run workflow → modo `probar` (solo revisa la conexión, no publica).
Actions → **Producir videos** → Run workflow (puedes poner una carpeta y marcar "forzar").
