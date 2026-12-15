import { useEffect, useRef, useState } from "react";
const DAY = 24 * 60 * 60 * 1000;
// Definições do editor, sem respostas públicas. Sessão isolada por empresa/usuário.
export function useFormEditorDraft<T>(value: T, restore: (value: T) => void, key: string | null, revision: string, ready = true) {
  const current = JSON.stringify(value);
  const callbacks = useRef(restore); callbacks.current = restore;
  const [pending, setPending] = useState<T | null>(null);
  const [status, setStatus] = useState<"saved" | "failed" | "idle">("idle");
  const [canUndo, setCanUndo] = useState(false);
  const history = useRef<string[]>([]); const last = useRef(current); const loaded = useRef(false); const stopped = useRef(false);
  useEffect(() => {
    loaded.current = false; stopped.current = false; history.current = []; setCanUndo(false); setPending(null); setStatus("idle");
  }, [key, revision, ready]);
  useEffect(() => {
    if (!ready || !key || loaded.current) return;
    loaded.current = true; last.current = current;
    try { const raw = sessionStorage.getItem(key); if (raw) { const item = JSON.parse(raw); if (item.revision === revision && Date.now() - item.at < DAY && item.value !== current) setPending(JSON.parse(item.value)); else sessionStorage.removeItem(key); } }
    catch { setStatus("failed"); }
  }, [ready, key, revision, current]);
  useEffect(() => {
    if (!ready || !key || !loaded.current || stopped.current || pending || current === last.current) return;
    const timer = setTimeout(() => {
      history.current = [...history.current.slice(-29), last.current]; setCanUndo(true); last.current = current;
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), revision, value: current })); setStatus("saved"); } catch { setStatus("failed"); }
    }, 600);
    return () => clearTimeout(timer);
  }, [current, key, ready, pending, revision]);
  const clear = () => { stopped.current = true; if (key) try { sessionStorage.removeItem(key); } catch { /* armazenamento bloqueado */ } setPending(null); };
  return { pending, status, canUndo, clear,
    resume: () => { if (pending) { callbacks.current(pending); setPending(null); } },
    dismiss: () => { if (key) try { sessionStorage.removeItem(key); } catch { /* armazenamento bloqueado */ } setPending(null); },
    undo: () => { const previous = history.current.pop(); if (previous) { last.current = previous; callbacks.current(JSON.parse(previous)); setCanUndo(history.current.length > 0); try { if(key) sessionStorage.setItem(key, JSON.stringify({at:Date.now(),revision,value:previous})); } catch { setStatus("failed"); } } },
  };
}
