"""Publica en Instagram los videos aprobados cuya hora ya llegó.

Un video se publica solo si su publicar.json tiene "aprobado": true, la hora "publicar_en" ya pasó,
ya tiene enlace de Dropbox (estado.json) y todavía no se publicó.
python scripts/publicar.py            -> publica lo que toque
python scripts/publicar.py --ver      -> solo muestra qué publicaría
"""
import glob, json, os, sys
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))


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
        if not est.get("dropbox_url"):
            print(f"[{n}] aprobado pero aún sin video en Dropbox")
            pendiente = os.environ.get("GITHUB_OUTPUT")
            if pendiente:
                open(pendiente, "a").write("producir=1\n")
            continue
        if solo_ver:
            print(f"[{n}] SE PUBLICARÍA AHORA: {est['dropbox_url']}")
            continue
        from windsor import publicar_reel
        if hechos:  # un Reel por corrida, para no saturar la cuenta
            print(f"[{n}] queda para la próxima corrida")
            continue
        r = publicar_reel(est["dropbox_url"], pub["caption"], pub.get("hashtags"))
        est.update({"publicado": ahora.isoformat(timespec="seconds"), "media_id": r.get("media_id"),
                    "permalink": r.get("permalink"), "respuesta_windsor": r.get("respuesta")})
        json.dump(est, open(ep, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(f"[{n}] PUBLICADO. media_id={r.get('media_id')} {r.get('permalink') or ''}")
        hechos += 1


if __name__ == "__main__":
    main()
