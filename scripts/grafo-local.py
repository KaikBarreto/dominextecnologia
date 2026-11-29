#!/usr/bin/env python3
"""Graphify AST offline, por checkout, sem hooks, LLM ou contexto global."""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_cache = Path(subprocess.check_output(
    ["git", "-C", str(ROOT), "rev-parse", "--git-path", "agent-context/graphify"],
    text=True).strip())
OUT = _cache if _cache.is_absolute() else ROOT / _cache
STAMP = OUT / "checkout.json"
EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".sql", ".py",
              ".json", ".go", ".rs", ".java", ".rb", ".sh", ".toml", ".vue", ".svelte"}
SKIP = {".context", ".claude", ".agents", "node_modules", "vendor", "dist", "dist-ssg", "graphify-out", ".worktrees"}


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])


def fingerprint():
    digest = hashlib.sha256()
    names = git("ls-files", "--cached", "--others", "--exclude-standard", "-z").split(b"\0")
    for raw in sorted(set(names)):
        if not raw:
            continue
        name = os.fsdecode(raw)
        path = ROOT / name
        if (path.suffix not in EXTENSIONS or any(p in SKIP for p in Path(name).parts)
                or path.name.startswith(".env") or not path.is_file() or path.is_symlink()):
            continue
        digest.update(raw + b"\0" + path.read_bytes() + b"\0")
    ignore = ROOT / ".graphifyignore"
    if ignore.exists():
        digest.update(ignore.read_bytes())
    return {"head": git("rev-parse", "HEAD").decode().strip(),
            "codigo_sha256": digest.hexdigest(), "root": str(ROOT)}


def status():
    if not (OUT / "graph.json").is_file() or not STAMP.is_file():
        return "ausente", None
    try:
        saved = json.loads(STAMP.read_text())
    except (ValueError, OSError):
        return "desatualizado", None
    current = fingerprint()
    # Commit só de docs não invalida AST; HEAD é proveniência, conteúdo é validade.
    matches = all(saved.get(key) == current[key] for key in ("codigo_sha256", "root"))
    return ("atual" if matches else "desatualizado"), saved


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("status")
    sub.add_parser("atualizar", help="Extrair código com Graphify update --no-cluster; sem LLM.")
    for command in ["consultar", "afetados"]:
        cmd = sub.add_parser(command)
        cmd.add_argument("tema")
        cmd.add_argument("--budget", type=int, default=1000)
        if command == "afetados":
            cmd.add_argument("--depth", type=int, choices=(1, 2), default=1)
    args = parser.parse_args()
    if args.command == "status":
        state, _ = status()
        print(f"GRAFO {state}: {OUT}")
        return 0
    executable = shutil.which("graphify")
    local = Path.home() / ".local/bin/graphify"
    if executable is None and local.is_file():
        executable = str(local)
    if executable is None:
        print("Graphify indisponível; use rg/grep restrito ao domínio. Não instalar nem bloquear tarefa automaticamente.")
        return 2
    env = dict(os.environ, GRAPHIFY_OUT=str(OUT), GRAPHIFY_BACKEND="none",
               GRAPHIFY_QUERY_LOG_DISABLE="1")
    if args.command == "atualizar":
        before = fingerprint()
        OUT.mkdir(parents=True, exist_ok=True)
        if STAMP.exists():
            STAMP.unlink()  # Falha/interrupção não pode certificar um índice parcial.
        log = OUT / "atualizacao.log"
        with log.open("w") as stream:
            run = subprocess.run([executable, "update", str(ROOT), "--no-cluster"],
                                 cwd=ROOT, env=env, stdout=stream, stderr=subprocess.STDOUT)
        if run.returncode or not (OUT / "graph.json").is_file():
            print(log.read_text(errors="replace")[-3000:])
            print(f"Falha no índice; log: {log}")
            return run.returncode or 2
        after = fingerprint()
        if before != after:
            print("Código mudou durante a extração; índice não certificado. Use busca no código atual.")
            return 2
        temporary = STAMP.with_suffix(".tmp")
        temporary.write_text(json.dumps(after, indent=2) + "\n")
        os.replace(temporary, STAMP)
        graph = json.loads((OUT / "graph.json").read_text())
        print(f"GRAFO atualizado: {len(graph.get('nodes', []))} nós; {len(graph.get('edges', graph.get('links', [])))} relações. Extração AST local, sem LLM.")
        return 0
    if not 100 <= args.budget <= 4000:
        parser.error("--budget deve estar entre 100 e 4000")
    state, _ = status()
    if state != "atual":
        print(f"GRAFO {state}; use busca no código atual ou atualize explicitamente se compensar. Não atualizar por toda tarefa.")
        return 2
    # query tem budget próprio; affected tem saída delimitada abaixo.
    command = [executable, "query" if args.command == "consultar" else "affected", args.tema,
               "--graph", str(OUT / "graph.json")]
    if args.command == "consultar":
        command += ["--budget", str(args.budget)]
    else:
        command += ["--depth", str(args.depth)]
    run = subprocess.run(command, cwd=ROOT, env=env, text=True, capture_output=True)
    text = run.stdout + run.stderr
    ceiling = args.budget * 4  # Limite adicional por caracteres; não é tokenização exata.
    print(text[:ceiling])
    if len(text) > ceiling:
        print("[SAÍDA PARCIAL: refinar símbolo/tema ou ampliar --budget; não conclua ausência de relações.]")
    print("AST é mapa auxiliar; confirmar chamadores, strings/RPCs dinâmicas e autorização no código atual.")
    return run.returncode


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
