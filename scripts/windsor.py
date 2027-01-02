"""Publica en Instagram con Windsor.ai (su servidor MCP, con la clave WINDSOR_API_KEY).

python scripts/windsor.py probar          -> solo comprueba la conexión (no publica nada)
"""
import asyncio, json, os, re, sys

URL = os.environ.get("WINDSOR_MCP_URL", "https://mcp.windsor.ai/")
CUENTA_IG = os.environ.get("IG_ACCOUNT_ID", "17841479811735130")  # @proyecto_av


async def _llamar(fn):
    from mcp import ClientSession
    import mcp.client.streamable_http as sh
    key = os.environ.get("WINDSOR_API_KEY", "").strip()
    if not key:
        sys.exit("Falta el secreto WINDSOR_API_KEY en GitHub.")
    headers = {"Authorization": f"Bearer {key}"}
    if hasattr(sh, "streamable_http_client"):  # mcp >= 2
        cliente = sh.create_mcp_http_client(headers=headers)
        async with cliente, sh.streamable_http_client(URL, http_client=cliente) as streams:
            async with ClientSession(streams[0], streams[1]) as s:
                await s.initialize()
                herramientas = {t.name: t for t in (await s.list_tools()).tools}
                return await fn(s, herramientas)
    async with sh.streamablehttp_client(URL, headers=headers, timeout=120, sse_read_timeout=600) as streams:
        async with ClientSession(streams[0], streams[1]) as s:
            await s.initialize()
            herramientas = {t.name: t for t in (await s.list_tools()).tools}
            return await fn(s, herramientas)


def _texto(res):
    partes = [c.text for c in res.content if getattr(c, "text", None)]
    sc = getattr(res, "structured_content", None) or getattr(res, "structuredContent", None)
    if sc:
        partes.insert(0, json.dumps(sc))
    return "\n".join(partes)


def _herramienta(herramientas, nombre):
    for n in herramientas:
        if n == nombre or n.endswith("__" + nombre) or n.endswith("_" + nombre):
            return n
    sys.exit(f"Windsor no ofrece '{nombre}'. Herramientas: {sorted(herramientas)}")


def accion(action, params):
    async def fn(s, hs):
        res = await s.call_tool(_herramienta(hs, "execute_action"),
                                {"connector": "instagram", "account": CUENTA_IG, "action": action, "params": params})
        txt = _texto(res)
        if getattr(res, "is_error", None) or getattr(res, "isError", None):
            sys.exit(f"Windsor devolvió un error en {action}: {txt}")
        return txt
    return asyncio.run(_llamar(fn))


def buscar_id(txt):
    for clave in ("media_id", "id"):
        m = re.search(rf'"{clave}"\s*:\s*"?(\d{{6,}})', txt) or re.search(r'[Mm]edia[ _]?id\W{0,3}(\d{6,})', txt)
        if m:
            return m.group(1)
    return None


def publicar_reel(video_url, caption, hashtags=None, portada_url=None):
    params = {"video_url": video_url, "caption": caption, "is_ai_generated": True, "share_to_feed": True}
    if portada_url:
        params["cover_url"] = portada_url
    txt = accion("create_video_post", params)
    media_id = buscar_id(txt)
    out = {"respuesta": txt[:2000], "media_id": media_id}
    m = re.search(r'https://www\.instagram\.com/reel/[\w-]+/?', txt)
    if m:
        out["permalink"] = m.group(0)
    if hashtags and media_id:
        out["comentario"] = accion("create_comment", {"media_id": media_id, "message": hashtags})[:500]
    return out


def probar():
    async def fn(s, hs):
        print("Conectado a Windsor. Herramientas:", ", ".join(sorted(hs)))
        res = await s.call_tool(_herramienta(hs, "list_actions"), {"connector": "instagram"})
        ok = "create_video_post" in _texto(res)
        print("create_video_post disponible:", ok)
        return ok
    if not asyncio.run(_llamar(fn)):
        sys.exit(1)


if __name__ == "__main__":
    if sys.argv[1:] == ["probar"]:
        probar()
    else:
        print(__doc__)
