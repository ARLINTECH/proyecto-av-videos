"""Paso 3: fotogramas con Playwright + MP4 con ffmpeg.

Uso: python scripts/render.py videos/04-primer-virus [salida.mp4]
     python scripts/render.py videos/04-primer-virus --preview 1 5 12.5   (hojas de prueba .jpg)
     python scripts/render.py videos/04-primer-virus --parte 0/6 partes   (solo un tramo, sin sonido, para varias máquinas)
     python scripts/render.py videos/04-primer-virus --unir partes salida.mp4   (pega los tramos y pone la voz)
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


def con_voz(entrada, carpeta, dur, salida, video):
    """Une la imagen (fotogramas o tramos ya codificados) con la voz normalizada."""
    os.makedirs(os.path.dirname(salida) or ".", exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entrada, "-i", os.path.join(carpeta, "voz.wav"),
                    "-filter_complex", "[1:a]apad,loudnorm=I=-14:TP=-1.5[a]", "-map", "0:v", "-map", "[a]",
                    *video, "-c:a", "aac", "-b:a", "192k", "-t", f"{dur:.2f}", "-movflags", "+faststart", salida], check=True)


X264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18"]


MAX_MB = 90  # GitHub rechaza archivos de más de 100 MB


def unir(carpeta, partes, salida):
    tramos = sorted(f for f in os.listdir(partes) if f.endswith(".mp4"))
    info = [json.load(open(os.path.join(partes, f[:-4] + ".json"))) for f in tramos]
    if not info or len(info) != info[0]["de"] or sum(i["cuadros"] for i in info) != info[0]["total"]:
        sys.exit(f"Faltan tramos de {carpeta}: {tramos}")
    lista = os.path.join(partes, "lista.txt")
    with open(lista, "w") as f:
        f.writelines(f"file '{t}'\n" for t in tramos)
    entrada, dur = ["-f", "concat", "-safe", "0", "-i", lista], info[0]["total"] / FPS
    con_voz(entrada, carpeta, dur, salida, ["-c:v", "copy"])
    if os.path.getsize(salida) > MAX_MB * 1e6:
        k = int((MAX_MB - 15) * 8000 / dur) - 192  # kbit/s de imagen para quedar en unos 75 MB
        print(f"Pesa {os.path.getsize(salida) / 1e6:.0f} MB: se comprime a {k} kbit/s", flush=True)
        con_voz(entrada, carpeta, dur, salida, ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-b:v", f"{k}k",
                                               "-maxrate", f"{k * 3 // 2}k", "-bufsize", f"{k * 2}k"])
    print("Listo:", salida)


def main():
    carpeta = sys.argv[1].rstrip("/")
    if len(sys.argv) > 4 and sys.argv[2] == "--unir":
        return unir(carpeta, sys.argv[3], sys.argv[4])
    parte = None
    if len(sys.argv) > 4 and sys.argv[2] == "--parte":
        parte = tuple(map(int, sys.argv[3].split("/")))
    with sync_playwright() as pw:
        b, pg, errs = abrir(pw, carpeta)
        if len(sys.argv) > 2 and sys.argv[2] == "--preview":
            os.makedirs(os.path.join(carpeta, "preview"), exist_ok=True)
            for t in map(float, sys.argv[3:]):
                pg.evaluate("t=>render(t)", t)
                pg.screenshot(path=f"{carpeta}/preview/p_{t:05.1f}.jpg", type="jpeg", quality=75)
            print("errores:", errs); b.close(); return
        salida = None if parte else sys.argv[2] if len(sys.argv) > 2 else os.path.join("salida", f"proyecto_av_{os.path.basename(carpeta)}.mp4")
        dur = duracion(pg, carpeta)
        n = int(round(dur * FPS))
        tmp = tempfile.mkdtemp()
        a, z = (n * parte[0] // parte[1], n * (parte[0] + 1) // parte[1]) if parte else (0, n)
        print(f"Renderizando fotogramas {a}–{z} de {n} ({dur:.1f} s)…", flush=True)
        for i in range(a, z):
            pg.evaluate("t=>render(t)", i / FPS)
            pg.screenshot(path=f"{tmp}/{i - a:05d}.jpg", type="jpeg", quality=93)
            if i % 300 == 0:
                print("  fotograma", i, flush=True)
        b.close()
        if errs:
            print("ERRORES en la página:", errs)
            sys.exit(1)
    cuadros = ["-framerate", str(FPS), "-i", f"{tmp}/%05d.jpg"]
    if parte:
        os.makedirs(sys.argv[4], exist_ok=True)
        salida = os.path.join(sys.argv[4], f"{parte[0]:02d}.mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *cuadros, *X264, salida], check=True)
        json.dump({"de": parte[1], "cuadros": z - a, "total": n}, open(salida[:-4] + ".json", "w"))
    else:
        con_voz(cuadros, carpeta, dur, salida, X264)
    shutil.rmtree(tmp)
    print("Listo:", salida)


if __name__ == "__main__":
    main()
