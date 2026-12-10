import { describe, expect, it } from "vitest";
import { matchCacheableStorageAsset } from "./pwaStorageRoute";

const STORAGE = "https://example.supabase.co/storage/v1/object/public";

// O `Headers` do jsdom descarta `Range`; no service worker o pedido de mídia
// chega com ele. Stub mínimo com a mesma semântica de `has()`.
const route = (href: string, destination = "", headers: Record<string, string> = {}) =>
  matchCacheableStorageAsset({
    url: new URL(href),
    request: {
      destination,
      headers: { has: (name: string) => name.toLowerCase() in headers },
    } as unknown as Request,
  });

describe("rota do SW para o Supabase Storage", () => {
  it("continua cacheando logos e fotos públicas", () => {
    expect(route(`${STORAGE}/company-logos/logo.png`, "image")).toBe(true);
  });

  it("deixa o vídeo da aula fora do service worker", () => {
    const aula = `${STORAGE}/domiflix-videos/tutorials/aula.mp4`;
    expect(route(aula, "video", { range: "bytes=0-" })).toBe(false);
    expect(route(aula, "video")).toBe(false);
    expect(route(aula, "")).toBe(false);
  });

  it("deixa qualquer pedido parcial e áudio fora do service worker", () => {
    expect(route(`${STORAGE}/anexos/arquivo`, "", { range: "bytes=100-" })).toBe(false);
    expect(route(`${STORAGE}/audios/nota`, "audio")).toBe(false);
  });

  it("não intercepta storage privado nem outros hosts", () => {
    expect(route("https://example.supabase.co/storage/v1/object/sign/x.png", "image")).toBe(false);
    expect(route("https://cdn.example.com/storage/v1/object/public/x.png", "image")).toBe(false);
  });
});
