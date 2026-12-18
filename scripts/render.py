"""Paso 3: fotogramas con Playwright + MP4 con ffmpeg.

Uso: python scripts/render.py videos/04-primer-virus [salida.mp4]
     python scripts/render.py videos/04-primer-virus --preview 1 5 12.5   (hojas de prueba .jpg)
La duración sale de publicar.json ("duracion"), o de DUR/NEWDUR en index.html, o del audio.
"""
import json, os, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

FPS = 30


def dur_audio(wav):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def abrir(pw, carpeta):
    exe = os.environ.get("CHROME_PATH") or None
    b = pw.chromium.launch(executable_path=exe, args=["--force-color-profile=srgb", "--font-render-hinting=none",
                                                       "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1080, "height": 1920})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file://" + os.path.abspath(carpeta) + "/index.html")
    pg.evaluate("document.fonts.ready")
    return b, pg, errs


def duracion(pg, carpeta):
    meta = os.path.join(carpeta, "publicar.json")
    if os.path.exists(meta):
        d = json.load(open(meta, encoding="utf-8")).get("duracion")
        if d:
            return float(d)
    d = pg.evaluate("""() => { try { if (typeof NEWDUR !== 'undefined') return NEWDUR; } catch(e){}
                               try { if (typeof DUR !== 'undefined') return DUR; } catch(e){}
                               return window.DUR || null }""")
    return float(d) if d else dur_audio(os.path.join(carpeta, "voz.wav")) + 0.6


def main():
    carpeta = sys.argv[1].rstrip("/")
    with sync_playwright() as pw:
        b, pg, errs = abrir(pw, carpeta)
        if len(sys.argv) > 2 and sys.argv[2] == "--preview":
            os.makedirs(os.path.join(carpeta, "preview"), exist_ok=True)
            for t in map(float, sys.argv[3:]):
                pg.evaluate("t=>render(t)", t)
                pg.screenshot(path=f"{carpeta}/preview/p_{t:05.1f}.jpg", type="jpeg", quality=75)
            print("errores:", errs); b.close(); return
        salida = sys.argv[2] if len(sys.argv) > 2 else os.path.join("salida", f"proyecto_av_{os.path.basename(carpeta)}.mp4")
        os.makedirs(os.path.dirname(salida) or ".", exist_ok=True)
        dur = duracion(pg, carpeta)
        n = int(round(dur * FPS))
        tmp = tempfile.mkdtemp()
        print(f"Renderizando {n} fotogramas ({dur:.1f} s)…", flush=True)
        for i in range(n):
            pg.evaluate("t=>render(t)", i / FPS)
            pg.screenshot(path=f"{tmp}/{i:05d}.jpg", type="jpeg", quality=93)
            if i % 300 == 0:
                print("  fotograma", i, flush=True)
        b.close()
        if errs:
            print("ERRORES en la página:", errs)
            sys.exit(1)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/%05d.jpg",
                    "-i", os.path.join(carpeta, "voz.wav"),
                    "-filter_complex", "[1:a]apad,loudnorm=I=-14:TP=-1.5[a]", "-map", "0:v", "-map", "[a]",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-c:a", "aac", "-b:a", "192k",
                    "-t", f"{dur:.2f}", "-movflags", "+faststart", salida], check=True)
    shutil.rmtree(tmp)
    print("Listo:", salida)


if __name__ == "__main__":
    main()
