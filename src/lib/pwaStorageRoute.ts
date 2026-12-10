// Rota do service worker para arquivos públicos do Supabase Storage.
//
// Logos, fotos e anexos pequenos podem passar pelo CacheFirst. Vídeo e áudio,
// não: o player pede o arquivo em pedaços (`Range`, resposta 206/opaca) e o
// Workbox clona cada resposta para tentar guardá-la. Como 206/opaco nunca é
// salvo, a cópia não é lida e o stream inteiro fica retido na memória do SW.
// Num MP4 de aula (~250 MB) isso derruba o worker no celular: a aula para na
// metade e o seek seguinte trava (chamado Sanbreeze, 2026-12-10). Sem rota, o
// navegador busca a mídia direto da rede, com Range nativo.
//
// ATENÇÃO: o Workbox (generateSW) copia a função para dentro do sw.js via
// `toString()`. Ela precisa ser AUTOSSUFICIENTE — nada de helper, constante ou
// import de fora do corpo da função.
export const matchCacheableStorageAsset = ({
  url,
  request,
}: {
  url: URL;
  request: Request;
}) =>
  url.hostname.endsWith(".supabase.co")
  && url.pathname.startsWith("/storage/v1/object/public/")
  && request.destination !== "video"
  && request.destination !== "audio"
  && !request.headers.has("range")
  && !/\.(?:mp4|m4v|mov|webm|mkv|m3u8|ts|mp3|m4a|aac|wav|ogg|oga|opus)$/i.test(url.pathname);
