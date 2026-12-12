import { useCallback, useRef, useState } from "react";
import { ArrowUpRight, Image, Play, RefreshCw } from "lucide-react";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import type { ProposalModuleVideo } from "@/lib/proposal/moduleVideos";
import { ProposalModuleArtwork, ProposalModuleResults } from "./ProposalOfferSections";
import { getModulePresentation, getOfferModuleIcon } from "./offerContent";

export function ProposalModuleVideoDialog({ name, videos, presentationKey, description, dark, onClose }: {
  name: string;
  videos: ProposalModuleVideo[];
  presentationKey?: string;
  description?: string;
  dark: boolean;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<"video" | "art">(() => videos.length ? "video" : "art");
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement | null>(null);

  const active = videos[index];
  const src = active?.video;
  const portrait = true;
  const presentation = getModulePresentation(index === 0 ? presentationKey ?? active?.slug ?? "" : active?.slug ?? presentationKey ?? "", name, description);

  // Libera o player ao alternar a mídia, fechar o modal ou trocar modal/drawer.
  const setPlayer = useCallback((player: HTMLVideoElement | null) => {
    const previous = ref.current;
    if (previous && previous !== player) {
      previous.pause();
      previous.removeAttribute("src");
      previous.load();
    }
    ref.current = player;
  }, []);
  const retry = () => { setFailed(false); setLoading(true); setAttempt(value => value + 1); };

  return <ResponsiveDialog open mobileFullHeight onOpenChange={open => { if (!open) onClose(); }}
    title={name}
    description="Conheça as possibilidades e veja um exemplo de uso."
    className={`dp-export-modal dp-module-demo-dialog offer-module-dialog ${dark ? "dark" : ""} text-foreground w-[calc(100vw-2rem)] sm:max-w-6xl`}
    drawerClassName={`dp-export-modal dp-module-demo-dialog offer-module-dialog ${dark ? "dark" : ""} text-foreground`}
    footer={<div className="flex justify-end"><Button type="button" variant="outline" onClick={onClose}>Voltar à proposta</Button></div>}
  >
    <div className="offer-module-layout">
      <div className="offer-module-media">
        <div className="offer-media-tabs" role="group" aria-label="Conteúdo do módulo">
          {videos.length > 0 && <button type="button" aria-pressed={view === "video"} onClick={() => { if (view !== "video") { setLoading(true); setFailed(false); } setView("video"); }}><Play aria-hidden />Vídeo demonstrativo</button>}
          <button type="button" aria-pressed={view === "art"} onClick={() => setView("art")}><Image aria-hidden />Visão geral</button>
        </div>
        {view === "video" && active ? <>
          <div className="dp-module-demo-player" data-portrait={portrait} data-vaul-no-drag>
            <video key={`${active.slug}-${src}-${attempt}`} ref={setPlayer} src={src} poster={active.poster}
              controls autoPlay playsInline preload="metadata" aria-label={`Demonstração de ${active.label}`}
              onCanPlay={() => setLoading(false)} onError={() => { setLoading(false); setFailed(true); }}>
              Seu navegador não conseguiu reproduzir este vídeo.
            </video>
          </div>
          {videos.length > 1 && <nav className="dp-module-demo-choices" aria-label="Demonstrações deste módulo">{videos.map((video, option) => <button key={video.slug} type="button" aria-pressed={index === option} onClick={() => { if (index === option) return; setIndex(option); setLoading(true); setFailed(false); }}><Play aria-hidden /><span>{video.label}</span></button>)}</nav>}
          {loading && !failed && <p role="status" className="dp-module-demo-status">Carregando demonstração…</p>}
          {failed && <div role="alert" className="dp-module-demo-error"><p>Não foi possível carregar o vídeo. Você pode tentar novamente ou explorar a visão geral.</p><Button type="button" variant="outline" size="sm" onClick={retry}><RefreshCw className="h-3.5 w-3.5" />Tentar novamente</Button></div>}
          <a className="dp-module-demo-source" href={`https://dominex.app/${active.slug}`} target="_blank" rel="noopener noreferrer">Conhecer a funcionalidade<ArrowUpRight aria-hidden /></a>
        </> : <><ProposalModuleArtwork name={name} presentation={presentation} icon={getOfferModuleIcon(presentationKey ?? active?.slug ?? "")} />{!videos.length && <p className="offer-no-video">Explore o fluxo e o exemplo de uso deste módulo. Ainda não há vídeo demonstrativo disponível.</p>}</>}
      </div>
      <ProposalModuleResults presentation={presentation} />
    </div>
  </ResponsiveDialog>;
}
