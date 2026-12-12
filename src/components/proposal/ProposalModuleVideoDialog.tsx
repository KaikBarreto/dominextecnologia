import { useCallback, useRef, useState } from "react";
import { ArrowUpRight, Play, RefreshCw } from "lucide-react";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import type { ProposalModuleVideo } from "@/lib/proposal/moduleVideos";

export function ProposalModuleVideoDialog({ name, videos, dark, onClose }: {
  name: string;
  videos: ProposalModuleVideo[];
  dark: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement | null>(null);

  const active = videos[index];
  const src = active.video;
  const portrait = true;

  // O callback acompanha também as remontagens entre modal e drawer.
  const setPlayer = useCallback((player: HTMLVideoElement | null) => {
    const previous = ref.current;
    if (previous && previous !== player) {
      previous.pause();
      previous.removeAttribute("src");
      previous.load();
    }
    ref.current = player;
  }, []);

  function retry() {
    setFailed(false);
    setLoading(true);
    setAttempt(value => value + 1);
  }

  return <ResponsiveDialog open mobileFullHeight onOpenChange={open => { if (!open) onClose(); }}
    title={`Demonstração: ${name}`}
    description="Veja a funcionalidade na prática."
    className={`dp-export-modal dp-module-demo-dialog ${dark ? "dark" : ""} text-foreground w-[calc(100vw-2rem)] sm:max-w-3xl`}
    drawerClassName={`dp-export-modal dp-module-demo-dialog ${dark ? "dark" : ""} text-foreground`}
    footer={<div className="flex justify-end"><Button type="button" variant="outline" className="hover:border-red-600 hover:bg-red-600 hover:text-white dark:hover:border-red-600 dark:hover:bg-red-600 dark:hover:text-white" onClick={onClose}>Voltar à proposta</Button></div>}
  >
    <div className="dp-module-demo-layout" data-portrait={portrait}>
      <div className="dp-module-demo-player" data-portrait={portrait} data-vaul-no-drag>
        <video key={`${active.slug}-${src}-${attempt}`} ref={setPlayer} src={src} poster={active.poster}
          controls autoPlay playsInline preload="metadata" aria-label={`Demonstração de ${active.label}`}
          onCanPlay={() => setLoading(false)}
          onError={() => { setLoading(false); setFailed(true); }}>
          Seu navegador não conseguiu reproduzir este vídeo.
        </video>
      </div>
      <div className="dp-module-demo-info">
        {videos.length > 1 && <nav className="dp-module-demo-choices" aria-label="Demonstrações deste módulo">
          {videos.map((video, option) => <button key={video.slug} type="button"
            aria-pressed={index === option}
            onClick={() => { if (index === option) return; setIndex(option); setLoading(true); setFailed(false); }}>
            <Play aria-hidden /><span>{video.label}</span>
          </button>)}
        </nav>}
        <h3>{active.label} na prática.</h3>

        {loading && !failed && <p role="status" className="dp-module-demo-status">Carregando demonstração…</p>}
        {failed && <div role="alert" className="dp-module-demo-error">
          <p>Não foi possível carregar o vídeo. Tente novamente ou veja a demonstração no site.</p>
          <Button type="button" variant="outline" size="sm" onClick={retry}><RefreshCw className="h-3.5 w-3.5" />Tentar novamente</Button>
        </div>}
        <a className="dp-module-demo-source" href={`https://dominex.app/${active.slug}`} target="_blank" rel="noopener noreferrer">Conhecer a funcionalidade<ArrowUpRight aria-hidden /></a>
      </div>
    </div>
  </ResponsiveDialog>;
}
