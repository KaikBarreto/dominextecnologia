import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import type { GenerateProposalPdfInput } from "@/utils/proposalSimulatorPdf";

export function ProposalPdfPreview({
  input,
}: {
  input: GenerateProposalPdfInput;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(2);
  const [isBuilding, setIsBuilding] = useState(true);
  const [isRendering, setIsRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | undefined;
    setIsBuilding(true);
    setIsRendering(false);
    setError(null);
    setPdf(null);
    const timer = window.setTimeout(async () => {
      try {
        const [{ buildProposalSimulatorPdfDoc }, pdfjs, worker] =
          await Promise.all([
            import("@/utils/proposalSimulatorPdf"),
            import("pdfjs-dist/legacy/build/pdf.mjs"),
            import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
          ]);
        const built = await buildProposalSimulatorPdfDoc(input);
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        loadingTask = pdfjs.getDocument({
          data: built.doc.output("arraybuffer"),
        });
        const document = await loadingTask.promise;
        if (cancelled) return;
        setPdf(document);
        setPageNumber((current) => Math.min(current, document.numPages));
      } catch {
        if (!cancelled)
          setError(
            "Não foi possível carregar a prévia. Você ainda pode gerar o PDF.",
          );
      } finally {
        if (!cancelled) setIsBuilding(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      void loadingTask?.destroy().catch(() => undefined);
    };
  }, [input, retry]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas) return;
    let cancelled = false;
    let cancelRender: (() => void) | undefined;
    setIsRendering(true);
    setError(null);
    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 1.45 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas indisponível");
        const render = page.render({
          canvas,
          canvasContext: context,
          viewport,
          intent: "print",
        });
        cancelRender = () => render.cancel();
        await render.promise;
      } catch {
        if (!cancelled)
          setError(
            "Não foi possível exibir esta página. Tente carregar a prévia novamente.",
          );
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [pdf, pageNumber]);

  const busy = isBuilding || isRendering;
  return (
    <section
      className="proposal-pdf-preview min-w-0"
      aria-label="Prévia do PDF"
      aria-busy={busy}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="h-4 w-4 text-primary" aria-hidden />
          Prévia do documento
        </div>
        {pdf && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label={zoomed ? "Ajustar página à prévia" : "Ampliar prévia"}
              title={zoomed ? "Ajustar página" : "Ampliar prévia"}
              aria-pressed={zoomed}
              onClick={() => setZoomed((value) => !value)}
            >
              {zoomed ? (
                <ZoomOut className="h-4 w-4" />
              ) : (
                <ZoomIn className="h-4 w-4" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label="Página anterior"
              disabled={pageNumber <= 1 || busy}
              onClick={() => setPageNumber((page) => page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span
              className="min-w-20 text-center text-xs tabular-nums text-muted-foreground"
              aria-live="polite"
            >
              Página {pageNumber} de {pdf.numPages}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label="Próxima página"
              disabled={pageNumber >= pdf.numPages || busy}
              onClick={() => setPageNumber((page) => page + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      <div className="proposal-pdf-viewport" data-zoomed={zoomed}>
        <div className="proposal-pdf-paper relative min-h-64 overflow-hidden">
          {error ? (
            <div
              role="alert"
              className="flex min-h-80 flex-col items-center justify-center gap-4 p-8 text-center"
            >
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="max-w-xs text-sm text-muted-foreground">{error}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetry((value) => value + 1)}
              >
                <RotateCw className="mr-2 h-4 w-4" />
                Recarregar prévia
              </Button>
            </div>
          ) : (
            <>
              <canvas
                ref={canvasRef}
                className={`block h-auto w-full ${pdf ? "" : "invisible"}`}
                aria-label={`Página ${pageNumber} da proposta em PDF`}
                role="img"
              />
              {busy && (
                <div
                  className="absolute inset-0 flex min-h-64 items-center justify-center gap-2 bg-background/90 text-sm text-muted-foreground"
                  role="status"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Atualizando prévia…
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Confira as páginas com as opções que você escolheu.
      </p>
    </section>
  );
}
