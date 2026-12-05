"""Sube un MP4 a Dropbox /PROYECTO_AV/ y devuelve un enlace público directo (raw=1).

Claves (GitHub Secrets): DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN.
Uso: python scripts/dropbox_api.py salida/video.mp4
"""
import base64, json, os, sys, time, urllib.parse, urllib.request

CARPETA = os.environ.get("DROPBOX_CARPETA", "/PROYECTO_AV")


def post(url, data=None, headers=None, raw=None):
    body = raw if raw is not None else (json.dumps(data).encode() if data is not None else None)
    req = urllib.request.Request(url, data=body, headers=headers or {}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return {"_error": e.code, "_body": e.read().decode(errors="replace")}


def access_token():
    nombres = ("DROPBOX_APP_KEY", "DROPBOX_APP_SECRET", "DROPBOX_REFRESH_TOKEN")
    faltan = [k for k in nombres if not os.environ.get(k, "").strip()]
    if faltan:
        sys.exit(f"Faltan los secretos {', '.join(faltan)} en GitHub.")
    key, secret, refresh = (os.environ[k].strip() for k in nombres)
    auth = base64.b64encode(f"{key}:{secret}".encode()).decode()
    r = post("https://api.dropboxapi.com/oauth2/token",
             raw=urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": refresh}).encode(),
             headers={"Authorization": f"Basic {auth}", "Content-Type": "application/x-www-form-urlencoded"})
    if "access_token" not in r:
        sys.exit(f"Dropbox rechazó las claves: {r.get('_body', r)}")
    return r["access_token"]


def _post_reintentos(url, raw, headers, intentos=4):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, data=raw, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            cuerpo = e.read().decode(errors="replace")
            if e.code < 500 and e.code != 429:
                sys.exit(f"Error de Dropbox ({e.code}): {cuerpo}")
        except (urllib.error.URLError, ConnectionError, TimeoutError) as e:
            cuerpo = str(e)
        print(f"  Dropbox falló ({cuerpo[:120]}), reintento {i + 1}…", flush=True)
        time.sleep(5 * (i + 1))
    sys.exit("Dropbox no respondió después de varios intentos.")


def subir(tok, ruta, destino):
    """Sube por trozos de 4 MB (más estable que un solo envío grande)."""
    tam = os.path.getsize(ruta)
    trozo = 4 * 1024 * 1024
    h = {"Authorization": f"Bearer {tok}", "Content-Type": "application/octet-stream"}
    with open(ruta, "rb") as f:
        r = _post_reintentos("https://content.dropboxapi.com/2/files/upload_session/start", f.read(trozo),
                             {**h, "Dropbox-API-Arg": json.dumps({"close": False})})
        sid, off = r["session_id"], min(trozo, tam)
        while off < tam:
            data = f.read(trozo)
            _post_reintentos("https://content.dropboxapi.com/2/files/upload_session/append_v2", data,
                             {**h, "Dropbox-API-Arg": json.dumps({"cursor": {"session_id": sid, "offset": off}})})
            off += len(data)
        _post_reintentos("https://content.dropboxapi.com/2/files/upload_session/finish", b"",
                         {**h, "Dropbox-API-Arg": json.dumps({"cursor": {"session_id": sid, "offset": off},
                          "commit": {"path": destino, "mode": "overwrite", "mute": True}})})
    print(f"  Subido a Dropbox: {destino} ({tam // 1024} KB)")


def enlace(ruta):
    tok = access_token()
    destino = f"{CARPETA}/{os.path.basename(ruta)}"
    h = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}
    subir(tok, ruta, destino)
    r = post("https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings",
             {"path": destino, "settings": {"requested_visibility": "public", "audience": "public", "access": "viewer"}}, h)
    if "_error" in r:
        if "shared_link_already_exists" in r["_body"]:
            r = post("https://api.dropboxapi.com/2/sharing/list_shared_links", {"path": destino, "direct_only": True}, h)["links"][0]
        else:
            sys.exit(f"Error al crear el enlace: {r}")
    u = urllib.parse.urlsplit(r["url"])
    q = [(k, v) for k, v in urllib.parse.parse_qsl(u.query) if k not in ("dl", "raw")] + [("raw", "1")]
    return urllib.parse.urlunsplit(u._replace(query=urllib.parse.urlencode(q)))


if __name__ == "__main__":
    print(enlace(sys.argv[1]))
