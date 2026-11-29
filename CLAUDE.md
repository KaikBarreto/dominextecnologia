# Claude Code — adaptação do time

@AGENTS.md

As instruções compartilhadas estão no arquivo acima; não reler `AGENTS.md` com ferramenta depois do import. A hierarquia CEO/PM/Tech Lead é de responsabilidade, não uma exigência de abrir agentes.

Nos subagentes usar `model: sonnet`, `haiku` ou `opus` conforme risco, e `.claude/agents/` como regras de domínio. Se o modelo principal não for adequado a uma tarefa crítica, selecionar Opus no cliente ou delegar uma análise delimitada; não simular troca de modelo por texto.

Conductor pode sobrepor defaults globais com a seleção do chat. Usar `/context` e `/usage` para conferir contexto e consumo quando o cliente oferecer os comandos. Grafo local e busca de memória: `scripts/contexto-agentes.py` e `scripts/grafo-local.py`.
