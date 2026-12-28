"""Produce los videos que cambiaron: voz -> words.js -> render -> enlace público (GitHub Pages) -> estado.json.

python scripts/producir.py                 -> todos los videos con cambios
python scripts/producir.py videos/05-x     -> solo ese
python scripts/producir.py --plan [video]  -> hace las voces y dice qué hay que renderizar (para repartirlo en GitHub)
python scripts/producir.py --unir video partes/  -> pega los tramos ya renderizados y publica el enlace
Variable SIN_SUBIR=1 para probar sin subir.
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


PARTES = 12  # máquinas de GitHub por video (los de más de un minuto no caben en 6)


def producir(carpeta, modo=None, partes=None):
    """modo None: todo aquí mismo · "plan": solo voz, devuelve True si falta render · "unir": usa los tramos ya hechos."""
    nombre = os.path.basename(carpeta)
    necesita_voz = os.path.exists(os.path.join(carpeta, "guion.txt")) and not os.path.exists(os.path.join(carpeta, "voz.wav"))
    if necesita_voz and not os.environ.get("SPEKO_API_KEY", "").strip():
        print(f"[{nombre}] AVISO: falta el secreto SPEKO_API_KEY para hacer la voz; se salta por ahora.")
        return
    if not os.path.exists(os.path.join(carpeta, "index.html")):
        print(f"[{nombre}] sin index.html todavía: solo genero la voz y los tiempos.")
        subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/voz.py"), carpeta], check=True)
        return
    if modo != "unir":
        subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/voz.py"), carpeta], check=True)
    est_p = os.path.join(carpeta, "estado.json")
    est = leer(est_p)
    f = firma(carpeta)
    if est.get("firma") == f and est.get("video_url") and os.environ.get("FORZAR") != "1":
        print(f"[{nombre}] sin cambios, no se vuelve a renderizar.")
        return
    if modo == "plan":
        return True
    mp4 = os.path.join(RAIZ, "salida", f"proyecto_av_{nombre}.mp4")
    extra = ["--unir", partes, mp4] if modo == "unir" else [mp4]
    subprocess.run([sys.executable, os.path.join(RAIZ, "scripts/render.py"), carpeta, *extra], check=True)
    est.update({"firma": f, "renderizado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "mp4": os.path.basename(mp4)})
    # portada para ver el resultado directamente en GitHub
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "6", "-i", mp4, "-frames:v", "1",
                    "-vf", "scale=540:-1", "-q:v", "4", os.path.join(carpeta, "portada.jpg")], check=False)
    if os.environ.get("SIN_SUBIR") == "1":
        est.pop("video_url", None)
    else:
        from enlace_publico import enlace
        est["video_url"] = enlace(mp4)
        print(f"[{nombre}] Enlace público: {est['video_url']}")
    est.pop("dropbox_url", None)
    json.dump(est, open(est_p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--unir"]:
        producir(sys.argv[2].rstrip("/"), "unir", sys.argv[3])
        sys.exit()
    plan = sys.argv[1:2] == ["--plan"]
    if plan:
        sys.argv.pop(1)
    pendientes = []
    carpetas = [a.rstrip("/") for a in sys.argv[1:]] or sorted(glob.glob(os.path.join(RAIZ, "videos", "*")))
    fallos = []
    for c in carpetas:
        if os.path.isdir(c):
            try:
                if producir(c, "plan" if plan else None):
                    pendientes.append(os.path.relpath(c, RAIZ))
            except subprocess.CalledProcessError as e:
                print(f"[{os.path.basename(c)}] FALLÓ: {e}")
                fallos.append(c)
    if plan and os.environ.get("GITHUB_OUTPUT"):
        tramos = [{"video": v, "nombre": os.path.basename(v), "parte": i, "de": PARTES} for v in pendientes for i in range(PARTES)]
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"videos={json.dumps(pendientes)}\ntramos={json.dumps(tramos)}\n")
    if fallos:
        sys.exit(f"Fallaron: {fallos}")
