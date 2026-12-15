"""Publica el MP4 en GitHub Pages (rama 'publico') y devuelve su enlace directo.

El repo debe ser público y tener Pages activado desde la rama 'publico' (carpeta /).
Uso: python scripts/enlace_publico.py salida/video.mp4
"""
import os, shutil, subprocess, sys, tempfile

RAMA = "publico"


def sh(*a, cwd=None):
    return subprocess.run(a, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def url_base():
    repo = os.environ.get("GITHUB_REPOSITORY", "ARLINTECH/proyecto-av-videos")
    owner, name = repo.split("/")
    return f"https://{owner.lower()}.github.io/{name}"


def enlace(mp4):
    raiz = sh("git", "rev-parse", "--show-toplevel")
    tmp = tempfile.mkdtemp()
    existe = subprocess.run(["git", "ls-remote", "--exit-code", "--heads", "origin", RAMA], cwd=raiz,
                            capture_output=True).returncode == 0
    if existe:
        sh("git", "fetch", "-q", "--depth", "1", "origin", RAMA, cwd=raiz)
        sh("git", "worktree", "add", "-f", tmp, f"origin/{RAMA}", cwd=raiz)
        sh("git", "checkout", "-q", "-B", RAMA, cwd=tmp)
    else:
        sh("git", "worktree", "add", "-f", "--detach", tmp, cwd=raiz)
        sh("git", "checkout", "-q", "--orphan", RAMA, cwd=tmp)
        sh("git", "rm", "-rqf", ".", cwd=tmp)
    os.makedirs(os.path.join(tmp, "videos"), exist_ok=True)
    open(os.path.join(tmp, ".nojekyll"), "w").close()
    nombre = os.path.basename(mp4)
    shutil.copy(mp4, os.path.join(tmp, "videos", nombre))
    sh("git", "add", "-A", cwd=tmp)
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=tmp).returncode != 0:
        sh("git", "commit", "-qm", f"Video {nombre} [bot]", cwd=tmp)
        sh("git", "push", "-q", "origin", f"{RAMA}:{RAMA}", cwd=tmp)
    sh("git", "worktree", "remove", "--force", tmp, cwd=raiz)
    return f"{url_base()}/videos/{nombre}"


if __name__ == "__main__":
    print(enlace(sys.argv[1]))
