"""Paso 1 y 2: voz con Speko (Diego a 1.25x) y tiempos por palabra (words.js).

Uso: python scripts/voz.py videos/05-modo-oscuro

Lee guion.txt de la carpeta. Formato del guion:
  - Líneas que empiezan con # son comentarios.
  - [excited], [whispers]… son etiquetas de tono para la voz (no salen en subtítulos).
  - {S2} marca el inicio de la escena S2 (no se lee). En index.html: MARKS.S2 = segundo exacto.
  - *palabra* sale resaltada en naranja en el subtítulo.
  - | al final de una palabra corta el subtítulo ahí.
  - "…" crea una pausa de suspenso.
Genera voz.wav y words.js (WORDS, KEYS, MARKS, DUR). Si voz.wav ya existe, no gasta créditos:
solo rehace words.js cuando hace falta.
"""
import difflib, hashlib, json, os, re, subprocess, sys, unicodedata

MIZAEL = "HRUUrQrYM9LfgDbWoMXS"  # narrador mexicano: voz de los videos anteriores al 16 y del 17
ALEXANDER_WAY = "MtJGX7LEQor5mNwuTiSy"  # voz copiada en Speko con permiso, elegida por Arlin el 27-dic-2026
DIEGO = "hLWSpwRIXvafYWP2GPET"  # "Diego - Neutral & Conversacional" (ElevenLabs), elegida por Arlin el 1-ene-2027
DESDE_DIEGO = 24  # primer video con Diego
DESDE = 16  # primer video con Alexander Way (el 17 ya se publicó con Mizael)

VOZ = {
    "speed": float(os.environ.get("SPEKO_SPEED", "1.25")),  # se aplica con ffmpeg (atempo, sin cambiar el tono)
    "model": os.environ.get("SPEKO_MODEL", "eleven_v3_conversational"),
    "provider": os.environ.get("SPEKO_PROVIDER", "elevenlabs"),
    "language": "es",
}


def voz_de(carpeta):
    """Diego desde el video 24; del 16 al 23, Alexander Way; los anteriores conservan Mizael."""
    if os.environ.get("SPEKO_VOICE"):
        return os.environ["SPEKO_VOICE"]
    n = re.match(r"\d+", os.path.basename(carpeta.rstrip("/")))
    if not n or int(n.group()) < DESDE:
        return MIZAEL
    return DIEGO if int(n.group()) >= DESDE_DIEGO else ALEXANDER_WAY


def leer_guion(carpeta):
    with open(os.path.join(carpeta, "guion.txt"), encoding="utf-8") as f:
        lineas = [l.strip() for l in f if l.strip() and not l.strip().startswith("#")]
    return " ".join(lineas)


def texto_para_voz(g):
    t = re.sub(r"\{[^}]*\}", " ", g).replace("*", "").replace("|", "")
    if not t.lstrip().startswith("["):
        t = "[excited] " + t
    return re.sub(r"\s+", " ", t).strip()


def palabras_del_guion(g):
    """Devuelve [(palabra_para_subtitulo, es_clave, corte)], marcas {S2: indice_palabra}."""
    g = re.sub(r"\[[^\]]*\]", " ", g)  # quitar etiquetas de tono
    out, marcas, pendientes = [], {}, []
    for tok in g.split():
        for m in re.findall(r"\{([^}]*)\}", tok):
            pendientes.append(m.strip())
        tok = re.sub(r"\{[^}]*\}", "", tok)
        if not tok or not re.search(r"\w", tok):
            if tok and out:  # puntuación suelta ("…", "—"): pegarla a la palabra anterior
                w, k, c = out[-1]
                out[-1] = (w + tok.replace("|", ""), k, c or "|" in tok)
            continue
        for m in pendientes:
            marcas[m] = len(out)
        pendientes = []
        corte = "|" in tok
        clave = "*" in tok
        out.append((tok.replace("|", "").replace("*", ""), clave, corte))
    for m in pendientes:
        marcas[m] = max(len(out) - 1, 0)
    return out, marcas


def norm(w):
    w = unicodedata.normalize("NFKD", w.lower())
    return "".join(c for c in w if c.isalnum())


def sintetizar(texto, destino, voz):
    from spekoai import Speko
    key = os.environ.get("SPEKO_API_KEY", "").strip()
    if not key:
        sys.exit("Falta el secreto SPEKO_API_KEY en GitHub (Settings > Secrets and variables > Actions).")
    with Speko(api_key=key, timeout=300) as sp:
        r = sp.synthesize(texto, language=VOZ["language"], voice=voz, model=VOZ["model"],
                          constraints={"allowed_providers": {"tts": [VOZ["provider"]]}})
    print(f"Voz generada con {r.provider}/{r.model} ({r.content_type}, {len(r.audio)} bytes)")
    crudo = destino + ".crudo"
    with open(crudo, "wb") as f:
        f.write(r.audio)
    fmt = []
    if "pcm" in r.content_type:
        rate = re.search(r"rate=(\d+)", r.content_type)
        fmt = ["-f", "s16le", "-ar", rate.group(1) if rate else "24000", "-ac", "1"]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *fmt, "-i", crudo, "-af", f"atempo={VOZ['speed']}", "-ar", "44100", "-ac", "1", destino], check=True)
    os.remove(crudo)


def duracion(wav):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def tiempos_whisper(wav):
    from faster_whisper import WhisperModel
    m = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
    segs, _ = m.transcribe(wav, language="es", word_timestamps=True, vad_filter=False)
    return [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]


def alinear(guion, oidas, total):
    """Pone a cada palabra del guion el tiempo de la palabra oída que le corresponde."""
    a = [norm(w) for w, _, _ in guion]
    b = [norm(w) for w, _, _ in oidas]
    t = [None] * len(a)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal" or (op == "replace" and i2 - i1 == j2 - j1):
            for k in range(i2 - i1):
                t[i1 + k] = [oidas[j1 + k][1], oidas[j1 + k][2]]
        elif op == "replace" and j2 > j1:  # repartir el tramo oído entre las palabras del guion
            s, e = oidas[j1][1], oidas[j2 - 1][2]
            n = i2 - i1
            for k in range(n):
                t[i1 + k] = [s + (e - s) * k / n, s + (e - s) * (k + 1) / n]
    # rellenar huecos por interpolación
    conocidos = [i for i, x in enumerate(t) if x]
    if not conocidos:
        paso = total / max(len(t), 1)
        return [[i * paso, (i + 1) * paso] for i in range(len(t))]
    for i, x in enumerate(t):
        if x:
            continue
        prev = max([k for k in conocidos if k < i], default=None)
        nxt = min([k for k in conocidos if k > i], default=None)
        s = t[prev][1] if prev is not None else 0.0
        e = t[nxt][0] if nxt is not None else total
        lo = prev if prev is not None else -1
        hi = nxt if nxt is not None else len(t)
        n = hi - lo - 1
        k = i - lo - 1
        t[i] = [s + (e - s) * k / n, s + (e - s) * (k + 1) / n]
    return t


def escribir_words(carpeta, guion, marcas, tiempos, dur, firma):
    filas, claves = [], []
    for (w, clave, corte), (s, e) in zip(guion, tiempos):
        filas.append(json.dumps([w + ("|" if corte else ""), int(s * 1000), int(e * 1000)], ensure_ascii=False))
        if clave:
            claves.append(w)
    marks = {m: round(tiempos[i][0], 2) for m, i in marcas.items() if i < len(tiempos)}
    js = (f"// firma:{firma} — generado por scripts/voz.py, no editar a mano\n"
          "// [palabra, inicio_ms, fin_ms]; \"|\" = corte de subtítulo\n"
          "window.WORDS=[\n" + ",\n".join(filas) + "];\n"
          f"window.KEYS=new Set({json.dumps(claves, ensure_ascii=False)});\n"
          f"window.MARKS={json.dumps(marks)};\n"
          f"window.DUR={round(dur + 0.6, 2)};\n")
    with open(os.path.join(carpeta, "words.js"), "w", encoding="utf-8") as f:
        f.write(js)


def main(carpeta):
    if not os.path.exists(os.path.join(carpeta, "guion.txt")):
        print(f"{carpeta}: sin guion.txt, uso la voz y words.js que ya tiene.")
        return
    g = leer_guion(carpeta)
    wav = os.path.join(carpeta, "voz.wav")
    firma = os.path.join(carpeta, ".guion_de_la_voz.txt")
    viejo = open(firma, encoding="utf-8").read() if os.path.exists(firma) else None
    if not os.path.exists(wav) or (viejo is not None and viejo != g):
        sintetizar(texto_para_voz(g), wav, voz_de(carpeta))
        with open(firma, "w", encoding="utf-8") as f:
            f.write(g)
    elif viejo is None:
        with open(firma, "w", encoding="utf-8") as f:
            f.write(g)
    words = os.path.join(carpeta, "words.js")
    h = hashlib.sha256(g.encode() + open(wav, "rb").read()).hexdigest()[:16]
    if os.path.exists(words) and f"firma:{h}" in open(words, encoding="utf-8").readline() and \
            os.environ.get("FORZAR_TIEMPOS") != "1":
        print("words.js ya está al día.")
        return
    guion, marcas = palabras_del_guion(g)
    dur = duracion(wav)
    oidas = tiempos_whisper(wav)
    tiempos = alinear([(w, 0, 0) for w, _, _ in guion], oidas, dur)
    escribir_words(carpeta, guion, marcas, tiempos, dur, h)
    print(f"words.js: {len(guion)} palabras, marcas {sorted(marcas)}, {dur:.1f} s")


if __name__ == "__main__":
    main(sys.argv[1].rstrip("/"))
