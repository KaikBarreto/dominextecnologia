import { describe, it, expect, vi } from "vitest";
import {
  buildProposalSimulatorPdfDoc,
  type GenerateProposalPdfInput,
} from "./proposalSimulatorPdf";
import {
  calculateProposalTotals,
  createProposalUnit,
} from "@/lib/publicProposal";
import { mkdir, writeFile } from "node:fs/promises";
const logo =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4/vMHAAXTAuldivnmAAAAAElFTkSuQmCC";
const input = (count = 1): GenerateProposalPdfInput => ({
  clientName: "Climatização São José",
  logoUrl: "/fake-logo.png",
  iconDataUrls: {},
  units: Array.from({ length: count }, (_, i) => ({
    name: `Unidade ${i + 1}`,
    planName: "Start",
    modules: ["Ordens de serviço e agenda", "Estoque, orçamentos e financeiro"],
    users: 5,
    monthly: 197,
    yearlyFull: 2364,
    yearlyDiscounted: 1891.2,
    moduleValues: [{ name: "Kit Serviços", monthlyPrice: 197 }],
  })),
  totals: calculateProposalTotals(
    Array.from({ length: count }, () => createProposalUnit("Matriz", "start")),
    [{ code: "start", price: 197 }],
  ),
});
describe("PDF com períodos e opções", () => {
  it.each(["annual", "biennial"] as const)(
    "aplica %s e oculta valores/opções em todo o documento",
    async (billingPeriod) => {
      const fakeFetch = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(
            Uint8Array.from(Buffer.from(logo.split(",")[1], "base64")),
          ),
        );
      try {
        const { doc } = await buildProposalSimulatorPdfDoc({
          ...input(2),
          billingPeriod,
          showModulePrices: false,
          showMonthlyPrice: false,
          showPixInstallments: false,
        });
        const commands = (
          doc.internal as unknown as { pages: string[][] }
        ).pages
          .flat()
          .join("\n");
        expect(commands).toContain(
          billingPeriod === "biennial" ? "PLANO BIANUAL" : "PLANO ANUAL",
        );
        expect(commands).toContain(
          billingPeriod === "biennial" ? "25% de desconto" : "20% de desconto",
        );
        expect(commands).not.toContain("/mês");
        expect(commands).not.toContain("no Pix");
        expect(commands).toContain("Revalor");
        expect(commands).not.toContain("EcoSistema");
        expect(commands).not.toContain("Inteligência Artificial");
      } finally {
        fakeFetch.mockRestore();
      }
    },
  );
  it("pagina vinte unidades com nomes longos sem omitir nenhuma delas", async () => {
    const fakeFetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        async () =>
          new Response(
            Uint8Array.from(Buffer.from(logo.split(",")[1], "base64")),
          ),
      );
    try {
      const sample = input(20);
      sample.clientName =
        "Associação Nacional de Climatização, Refrigeração e Serviços Técnicos de Manutenção Preventiva e Corretiva";
      sample.units = sample.units.map((u, i) => ({
        ...u,
        name: `Unidade ${i + 1} - Filial Regional de Manutenção Preventiva e Corretiva em Climatização`,
        modules: Array.from(
          { length: 12 },
          (_, j) =>
            `Recurso ${j + 1}: planejamento e acompanhamento de serviços e equipes em campo, com documentos organizados para sua operação.`,
        ),
      }));
      const { doc } = await buildProposalSimulatorPdfDoc({
        ...sample,
        billingPeriod: "biennial",
        showModulePrices: true,
        showMonthlyPrice: true,
        showPixInstallments: true,
      });
      const commands = (doc.internal as unknown as { pages: string[][] }).pages
        .flat()
        .join("\n");
      expect(commands).toContain("Unidade 20");
      expect(commands).toContain("Revalor");
      for (let i = 1; i <= 20; i++) expect(commands).toContain(`Unidade ${i}`);
      expect(doc.getNumberOfPages()).toBeGreaterThan(4);
      await mkdir("/private/tmp/dominex-proposta-pdf-qa", { recursive: true });
      await writeFile(
        "/private/tmp/dominex-proposta-pdf-qa/vinte-unidades.pdf",
        Buffer.from(doc.output("arraybuffer")),
      );
    } finally {
      fakeFetch.mockRestore();
    }
  });
});
