import type { BusinessCore } from "@/lib/businessCore";
import { getModuleMotionAsset } from "@/pages/modulos/moduleMotionVideos";

export interface ProposalModuleVideo {
  slug: string;
  label: string;
  video: string;
  poster: string;
}
export interface ProposalSummaryItem {
  presentationKey?: string;
  label: string;
  videos: ProposalModuleVideo[];
}

const LABELS: Readonly<Record<string, string>> = {
  "os-digital": "OS, agenda e rastreamento",
  "sistema-de-orcamentos": "Orçamentos",
  "sistema-crm": "CRM e vendas",
  "gestao-de-contratos": "Contratos",
  "sistema-pmoc": "PMOC",
  "portal-do-cliente": "Portal do Cliente",
  "controle-de-estoque": "Estoque",
  "pdv-e-loja": "PDV e loja",
  "controle-financeiro": "Financeiro",
  "cobrancas-automaticas": "Cobranças",
  "integracao-whatsapp": "WhatsApp integrado",
  "emissao-de-nota-fiscal": "Emissão de nota fiscal",
  "ponto-e-folha": "Funcionários, ponto e RH",
  "area-do-tecnico": "Área do Técnico™",
};
const MODULE_FEATURES: Readonly<Record<string, readonly string[]>> = {
  basic: ["os-digital"],
  customer_portal: ["portal-do-cliente"],
  pricing_advanced: ["sistema-de-orcamentos"],
  finance_advanced: ["controle-financeiro"],
  contracts: ["gestao-de-contratos", "sistema-pmoc"],
  rh: ["ponto-e-folha"],
  crm: ["sistema-crm"],
  nfe: ["emissao-de-nota-fiscal"],
  cobrancas: ["cobrancas-automaticas"],
  whatsapp: ["integracao-whatsapp"],
  pdv: ["pdv-e-loja"],
  service_operations: ["os-digital"],
};
const CORE_FEATURES: Record<BusinessCore, readonly (readonly string[])[]> = {
  services: [
    ["os-digital"],
    ["os-digital", "area-do-tecnico"],
    ["controle-de-estoque", "sistema-de-orcamentos", "controle-financeiro"],
    ["portal-do-cliente", "area-do-tecnico"],
  ],
  retail: [
    ["pdv-e-loja"],
    ["sistema-de-orcamentos"],
    ["controle-de-estoque"],
    ["controle-financeiro"],
  ],
};

function videosForSlugs(slugs: readonly string[]): ProposalModuleVideo[] {
  return slugs.flatMap(slug => {
    const asset = getModuleMotionAsset(slug);
    return asset ? [{ slug, label: LABELS[slug], ...asset }] : [];
  });
}
export function getProposalModuleVideos(code: string) {
  return videosForSlugs(MODULE_FEATURES[code] ?? []);
}
export function getProposalCoreFeatureVideos(core: BusinessCore, index: number) {
  return videosForSlugs(CORE_FEATURES[core][index] ?? []);
}
export function getProposalExceptionFeatureVideos(core: BusinessCore, index: number) {
  const slugs = core === "services"
    ? [["os-digital"], ["os-digital"], ["os-digital"], []]
    : [["pdv-e-loja"], ["controle-de-estoque"], []];
  return videosForSlugs(slugs[index] ?? []);
}
