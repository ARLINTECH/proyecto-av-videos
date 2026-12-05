"""Produce los videos que cambiaron: voz -> words.js -> render -> Dropbox -> estado.json.

python scripts/producir.py                 -> todos los videos con cambios
python scripts/producir.py videos/05-x     -> solo ese
Variable SIN_DROPBOX=1 para probar sin subir.
"""
import glob, hashlib, json, os, subprocess, sys
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))


def firma(carpeta):
    h = hashlib.sha256()
    for f in sorted(os.listdir(carpeta)):
        if f in ("estado.json", "preview", "portada.jpg") or f.startswith("."):
            continue
        if f == "publicar.json":  # solo la duración afecta el render
            h.update(str(json.load(open(os.path.join(carpeta, f), encoding="utf-8")).get("duracion")).encode())
            continue
        p = os.path.join(carpeta, f)
        if os.path.isfile(p):
            h.update(f.encode()); h.update(open(p, "rb").read())
    return h.hexdigest()[:16]


def leer(p, defecto=None):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else (defecto if defecto is not None else {})


def producir(carpeta):
    nombre = os.path.basename(carpeta)
    if not os.path.exists(os.path.join(carpeta, "index.html")):
        print(f"[{nombre}] sin index.html todavía: solo genero la voz y los tiempos.")
        subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/voz.py"), carpeta], check=True)
        return
    subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/voz.py"), carpeta], check=True)
    est_p = os.path.join(carpeta, "estado.json")
    est = leer(est_p)
    f = firma(carpeta)
    hay_dropbox = all(os.environ.get(k, "").strip() for k in ("DROPBOX_APP_KEY", "DROPBOX_APP_SECRET", "DROPBOX_REFRESH_TOKEN"))
    if est.get("firma") == f and (est.get("dropbox_url") or not hay_dropbox) and os.environ.get("FORZAR") != "1":
        print(f"[{nombre}] sin cambios, no se vuelve a renderizar.")
        return
    mp4 = os.path.join(RAIZ, "salida", f"proyecto_av_{nombre}.mp4")
    subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/render.py"), carpeta, mp4], check=True)
    est.update({"firma": f, "renderizado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "mp4": os.path.basename(mp4)})
    # portada para ver el resultado directamente en GitHub
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "6", "-i", mp4, "-frames:v", "1",
                    "-vf", "scale=540:-1", "-q:v", "4", os.path.join(carpeta, "portada.jpg")], check=False)
    faltan = [k for k in ("DROPBOX_APP_KEY", "DROPBOX_APP_SECRET", "DROPBOX_REFRESH_TOKEN") if not os.environ.get(k, "").strip()]
    if os.environ.get("SIN_DROPBOX") == "1" or faltan:
        print(f"[{nombre}] AVISO: no se sube a Dropbox (faltan {', '.join(faltan) or 'nada, SIN_DROPBOX=1'}). "
              "El MP4 queda en Actions > videos-mp4.")
        est.pop("dropbox_url", None)
    else:
        from dropbox_api import enlace
        est["dropbox_url"] = enlace(mp4)
        print(f"[{nombre}] Dropbox: {est['dropbox_url']}")
    json.dump(est, open(est_p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


if __name__ == "__main__":
    carpetas = [a.rstrip("/") for a in sys.argv[1:]] or sorted(glob.glob(os.path.join(RAIZ, "videos", "*")))
    fallos = []
    for c in carpetas:
        if os.path.isdir(c):
            try:
                producir(c)
            except subprocess.CalledProcessError as e:
                print(f"[{os.path.basename(c)}] FALLÓ: {e}")
                fallos.append(c)
    if fallos:
        sys.exit(f"Fallaron: {fallos}")
