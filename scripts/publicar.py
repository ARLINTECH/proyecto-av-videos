"""Publica en Instagram los videos aprobados cuya hora ya llegó.

Un video se publica solo si su publicar.json tiene "aprobado": true, la hora "publicar_en" ya pasó,
ya tiene enlace público (estado.json) y todavía no se publicó.
python scripts/publicar.py            -> publica lo que toque
python scripts/publicar.py --ver      -> solo muestra qué publicaría
"""
import glob, hashlib, json, os, shutil, sys, tempfile, time, urllib.request
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))


def responde(url, tipo):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as r:
            return r.status == 200 and tipo in r.headers.get("Content-Type", "")
    except Exception:
        return False


def portada(nombre, espera=300):
    """Sube portadas/<nombre>.jpg a GitHub Pages y devuelve su enlace. Sin portada (o si falla), None: el Reel sale igual."""
    jpg = os.path.join(RAIZ, "portadas", nombre + ".jpg")
    if not os.path.exists(jpg):
        print(f"[{nombre}] sin portada en portadas/")
        return None
    try:
        from enlace_publico import enlace
        # la huella en el nombre evita que Pages entregue una versión vieja
        h = hashlib.sha256(open(jpg, "rb").read()).hexdigest()[:8]
        copia = os.path.join(tempfile.mkdtemp(), f"portada_{nombre}_{h}.jpg")
        shutil.copy(jpg, copia)
        url = enlace(copia)
        fin = time.time() + espera
        while not responde(url, "image/jpeg"):
            if time.time() > fin:
                print(f"[{nombre}] la portada {url} no respondió a tiempo; se publica sin ella")
                return None
            time.sleep(10)
        return url
    except Exception as e:
        print(f"[{nombre}] no se pudo subir la portada ({e}); se publica sin ella")
        return None


def main():
    solo_ver = "--ver" in sys.argv
    ahora = datetime.now(timezone.utc)
    hechos = 0
    for carpeta in sorted(glob.glob(os.path.join(RAIZ, "videos", "*"))):
        n = os.path.basename(carpeta)
        pp, ep = os.path.join(carpeta, "publicar.json"), os.path.join(carpeta, "estado.json")
        if not os.path.exists(pp):
            continue
        pub = json.load(open(pp, encoding="utf-8"))
        est = json.load(open(ep, encoding="utf-8")) if os.path.exists(ep) else {}
        if est.get("publicado") or not pub.get("aprobado"):
            continue
        cuando = datetime.fromisoformat(pub.get("publicar_en", "2000-01-01T00:00:00+00:00"))
        if cuando.tzinfo is None:
            cuando = cuando.replace(tzinfo=timezone.utc)
        if cuando > ahora:
            print(f"[{n}] aprobado, se publica el {cuando.isoformat()}")
            continue
        url = est.get("video_url")
        if not url:
            print(f"[{n}] aprobado pero aún sin video publicado en GitHub Pages")
            pendiente = os.environ.get("GITHUB_OUTPUT")
            if pendiente:
                open(pendiente, "a").write("producir=1\n")
            continue
        if not responde(url, "video"):
            print(f"[{n}] el enlace {url} todavía no responde (¿Pages activado y repo público?)")
            continue
        if solo_ver:
            print(f"[{n}] SE PUBLICARÍA AHORA: {url}")
            continue
        from windsor import publicar_reel
        if hechos:  # un Reel por corrida, para no saturar la cuenta
            print(f"[{n}] queda para la próxima corrida")
            continue
        tapa = portada(n)
        est["publicado"] = ahora.isoformat(timespec="seconds")  # se marca antes por si algo falla después
        json.dump(est, open(ep, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        r = publicar_reel(url, pub["caption"], pub.get("hashtags"), tapa)
        est.update({"portada_url": tapa, "publicado": ahora.isoformat(timespec="seconds"), "media_id": r.get("media_id"),
                    "permalink": r.get("permalink"), "respuesta_windsor": r.get("respuesta")})
        json.dump(est, open(ep, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(f"[{n}] PUBLICADO. media_id={r.get('media_id')} {r.get('permalink') or ''}")
        hechos += 1


if __name__ == "__main__":
    main()
