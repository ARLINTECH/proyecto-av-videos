"""Sube un MP4 a Dropbox /PROYECTO_AV/ y devuelve un enlace público directo (raw=1).

Claves (GitHub Secrets): DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN.
Uso: python scripts/dropbox_api.py salida/video.mp4
"""
import base64, json, os, sys, urllib.parse, urllib.request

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


def subir(tok, ruta, destino):
    tam = os.path.getsize(ruta)
    h = {"Authorization": f"Bearer {tok}", "Content-Type": "application/octet-stream"}
    with open(ruta, "rb") as f:
        if tam <= 140 * 1024 * 1024:
            r = post("https://content.dropboxapi.com/2/files/upload", raw=f.read(),
                     headers={**h, "Dropbox-API-Arg": json.dumps({"path": destino, "mode": "overwrite", "mute": True})})
            if "_error" in r:
                sys.exit(f"Error al subir a Dropbox: {r}")
            return
        trozo = 100 * 1024 * 1024
        r = post("https://content.dropboxapi.com/2/files/upload_session/start", raw=f.read(trozo),
                 headers={**h, "Dropbox-API-Arg": json.dumps({"close": False})})
        sid, off = r["session_id"], trozo
        while True:
            data = f.read(trozo)
            if off + len(data) >= tam:
                post("https://content.dropboxapi.com/2/files/upload_session/finish", raw=data,
                     headers={**h, "Dropbox-API-Arg": json.dumps({"cursor": {"session_id": sid, "offset": off},
                              "commit": {"path": destino, "mode": "overwrite", "mute": True}})})
                return
            post("https://content.dropboxapi.com/2/files/upload_session/append_v2", raw=data,
                 headers={**h, "Dropbox-API-Arg": json.dumps({"cursor": {"session_id": sid, "offset": off}})})
            off += len(data)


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
