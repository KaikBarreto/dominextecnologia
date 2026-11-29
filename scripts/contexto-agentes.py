#!/usr/bin/env python3
"""Consulta limitada das orientações locais, sem modelo, rede ou dependências."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AREAS = ("docs/team", ".claude/agents", ".agents/skills")


def normalize(text):
    return "".join(c for c in unicodedata.normalize("NFKD", text.casefold())
                   if not unicodedata.combining(c))


def files():
    seen = set()
    for area in AREAS:
        for path in sorted((ROOT / area).rglob("*.md")):
            if any(p in {"node_modules", "worktrees", "TMP", ".context"}
                   for p in path.relative_to(ROOT).parts):
                continue
            actual = path.resolve()
            if actual not in seen:
                seen.add(actual)
                yield path


def sections(path):
    lines = path.read_text(encoding="utf-8").splitlines()
    starts = []
    fence = None
    for i, line in enumerate(lines):
        marker = re.match(r"^\s*(`{3,}|~{3,})", line)
        if marker:
            if fence is None:
                fence = marker[1][0]
            elif marker[1][0] == fence:
                fence = None
            continue
        if fence is None and re.match(r"^#{1,6} ", line):
            starts.append(i)
    if not starts or starts[0] != 0:
        starts.insert(0, 0)
    for pos, start in enumerate(starts):
        end = starts[pos + 1] if pos + 1 < len(starts) else len(lines)
        yield start + 1, end, lines[start] if lines else "", "\n".join(lines[start:end])


def safe_path(value):
    path = ROOT / value
    allowed = {p.resolve() for p in files()}
    allowed.update((ROOT / n).resolve() for n in ("AGENTS.md", "CLAUDE.md"))
    if path.resolve() not in allowed or not path.is_file():
        raise ValueError("Use somente um Markdown de orientação listado por buscar/indice.")
    return path


def limited(text, budget):
    if len(text) <= budget:
        print(text)
        return False
    print(text[:budget])
    print("\n[SAÍDA PARCIAL: amplie --max-chars ou use ler com as linhas indicadas.]")
    return True


def audit_result():
    limits = {"AGENTS.md": 7000, "CLAUDE.md": 1500,
              "docs/team/processo/preferencias-usuario.md": 4500,
              "docs/team/processo/stack-overview.md": 4500,
              "docs/team/arquitetura/tech-lead.md": 7000}
    rows = []
    for name, limit in limits.items():
        path = ROOT / name
        size = path.stat().st_size if path.is_file() else None
        rows.append({"arquivo": name, "bytes": size, "limite_bytes": limit,
                     "ok": size is not None and size <= limit})
    agents = []
    for path in sorted((ROOT / ".claude/agents").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        front = text.split("---", 2)[1] if text.startswith("---\n") else ""
        model = re.search(r"^model:\s*(\S+)", front, re.M)
        agents.append({"arquivo": path.name, "modelo": model[1] if model else None,
                       "bytes": path.stat().st_size})
    adapter = ROOT / "CLAUDE.md"
    imported = adapter.is_file() and bool(re.search(r"^@AGENTS\.md\s*$", adapter.read_text(), re.M))
    ok = (all(r["ok"] for r in rows) and bool(agents) and imported
          and all(a["modelo"] in {"haiku", "sonnet", "opus"} for a in agents))
    return {"ok": ok, "orientacoes": rows, "devs": agents, "import_compartilhado": imported,
              "nota": "Bytes medem tamanho das instruções; não medem cota semanal nem tokens faturados."}


def audit(as_json):
    result = audit_result()
    if as_json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        for row in result["orientacoes"]:
            print(f"{'OK' if row['ok'] else 'REVISAR'} {row['arquivo']}: {row['bytes']}/{row['limite_bytes']} bytes")
        agents = result["devs"]
        print(f"DEVS {len(agents)}; modelos explícitos: {sum(a['modelo'] is not None for a in agents)}")
        print(f"IMPORT CLAUDE -> AGENTS: {'OK' if result['import_compartilhado'] else 'REVISAR'}")
        print(result["nota"])
    return 0 if result["ok"] else 1


def maintain(quiet):
    """Só mede; nunca reescreve conhecimento, decide modelo ou chama IA."""
    folder = ROOT / ".context/contexto-agentes"
    state = folder / "estado.json"
    report = folder / "relatorio.json"
    paths = set(files()) | {ROOT / "AGENTS.md", ROOT / "CLAUDE.md", Path(__file__)}
    current = {}
    for path in sorted(paths):
        if path.is_file():
            data = path.read_bytes()
            current[str(path.relative_to(ROOT))] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    previous = json.loads(state.read_text()) if state.exists() else {}
    if previous.get("atual") == current and report.exists():
        if not quiet:
            print(f"CONTEXTO sem mudanças; relatório local: {report}")
        return 0
    baseline = previous.get("base", current)
    warnings = []
    for name, info in current.items():
        old = baseline.get(name, {}).get("bytes", 0)
        if info["bytes"] > max(old * 1.2, old + 1000):
            warnings.append({"arquivo": name, "antes_bytes": old, "agora_bytes": info["bytes"]})
    result = audit_result()
    result["crescimento_desde_base"] = warnings
    result["acao"] = "Revisar só os arquivos sinalizados; atualizar regra existente, mover detalhe por tema e preservar invariantes. Nada é apagado automaticamente."
    folder.mkdir(parents=True, exist_ok=True)
    for target, value in [(report, result), (state, {"base": baseline, "atual": current})]:
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
        os.replace(temporary, target)
    if not result["ok"] or warnings:
        print(f"[contexto] Revisar orçamento/modelos ou crescimento em {len(warnings)} arquivo(s). Detalhes: {report}")
    elif not quiet:
        print(f"CONTEXTO OK; {len(current)} arquivos medidos localmente, sem IA. Relatório: {report}")
    return 0


def install_hook():
    name = subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "--git-path", "hooks/pre-commit"], text=True).strip()
    path = Path(name)
    if not path.is_absolute():
        path = ROOT / path
    marker = "# contexto-agentes: auditoria local sem IA"
    if path.exists():
        if marker in path.read_text():
            print("Hook de contexto já instalado.")
            return 0
        print("Hook existente preservado; usar manter ao alterar orientações.")
        return 0
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('#!/bin/sh\n' + marker + '\n'
                    'raiz_contexto="$(git rev-parse --show-toplevel)" || exit 0\n'
                    'if [ -f "$raiz_contexto/scripts/contexto-agentes.py" ] && command -v python3 >/dev/null 2>&1; then\n'
                    '  python3 "$raiz_contexto/scripts/contexto-agentes.py" manter --quiet || '
                    'printf "%s\\n" "[contexto] Auditoria indisponível; revisar localmente."\n'
                    'fi\nexit 0\n')
    path.chmod(0o755)
    print("Hook de contexto instalado; preserva outros hooks e não bloqueia commits.")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    search = sub.add_parser("buscar", help="Buscar temas; retorna trechos e linhas, nunca todos os arquivos.")
    search.add_argument("termos", nargs="+")
    search.add_argument("--limit", type=int, default=6)
    search.add_argument("--max-chars", type=int, default=6000)
    index = sub.add_parser("indice", help="Listar títulos de um documento sem carregar seu conteúdo.")
    index.add_argument("arquivo")
    index.add_argument("--max-chars", type=int, default=6000)
    read = sub.add_parser("ler", help="Ler um intervalo; ampliar quando uma regra ficar incompleta.")
    read.add_argument("arquivo")
    read.add_argument("--linha", type=int, default=1)
    read.add_argument("--linhas", type=int, default=100)
    read.add_argument("--max-chars", type=int, default=10000)
    check = sub.add_parser("auditar", help="Verificar orçamento dos pontos de entrada e modelos dos Devs.")
    check.add_argument("--json", action="store_true")
    upkeep = sub.add_parser("manter", help="Medir só quando orientações mudarem; registrar alertas locais sem IA.")
    upkeep.add_argument("--quiet", action="store_true")
    sub.add_parser("instalar-hook", help="Instalar aviso pre-commit somente se não existir outro hook.")
    args = parser.parse_args()
    if args.command == "auditar":
        return audit(args.json)
    if args.command == "manter":
        return maintain(args.quiet)
    if args.command == "instalar-hook":
        return install_hook()
    if args.max_chars < 200:
        parser.error("--max-chars deve ser pelo menos 200")
    if args.command == "buscar":
        if not 1 <= args.limit <= 30:
            parser.error("--limit deve estar entre 1 e 30")
        terms = normalize(" ".join(args.termos)).split()
        hits = []
        for path in files():
            for start, end, title, body in sections(path):
                haystack = normalize(body)
                matched = sum(term in haystack for term in terms)
                if matched:
                    score = matched * 10 + sum(3 for term in terms if term in normalize(title))
                    hits.append((score, str(path.relative_to(ROOT)), start, end, body))
        hits.sort(key=lambda h: (-h[0], h[1], h[2]))
        chunks = []
        for _, name, start, end, body in hits[:args.limit]:
            excerpt = body[:1600]
            if len(body) > 1600:
                excerpt += "\n[SEÇÃO PARCIAL: leia o intervalo completo antes de aplicar a regra.]"
            chunks.append(f"{name}:{start}-{end}\n{excerpt}")
        limited("\n\n".join(chunks) or "Nenhuma seção encontrada; amplie os termos ou consulte o índice.", args.max_chars)
        print(f"\n{len(hits)} seções candidatas; {min(len(hits), args.limit)} selecionadas. Busca textual não prova ausência de uma regra.")
    elif args.command == "indice":
        path = safe_path(args.arquivo)
        limited("\n".join(f"{start}-{end}: {title}" for start, end, title, _ in sections(path)), args.max_chars)
    else:
        if args.linha < 1 or args.linhas < 1:
            parser.error("--linha e --linhas devem ser positivos")
        path = safe_path(args.arquivo)
        lines = path.read_text(encoding="utf-8").splitlines()
        selected = lines[args.linha - 1: args.linha - 1 + args.linhas]
        limited("\n".join(f"{i}: {line}" for i, line in enumerate(selected, args.linha)), args.max_chars)
        print(f"\nIntervalo {args.linha}-{args.linha + len(selected) - 1} de {len(lines)} linhas.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
