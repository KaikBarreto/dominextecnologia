// Testes do texto seguro pros PDFs PMOC.
//
// Roda com Deno, como os vizinhos de `_shared`:
//   deno test --allow-net supabase/functions/_shared/pmoc-templates/pdf-text.test.ts
// (`--allow-net` só pra baixar o pdf-lib do esm.sh na primeira execução.)
//
// O que estes testes travam: as fontes padrão do PDF (Helvetica) usam WinAnsi e
// o pdf-lib LANÇA ao medir/desenhar qualquer caractere fora dessa tabela. Um TAB
// colado de planilha no nome de um equipamento derrubava o Dossiê inteiro com
// `WinAnsi cannot encode "\t" (0x0009)` — o gestor via só "Não foi possível
// gerar o PDF agora". Texto de cadastro é digitado/colado por gente; o PDF tem
// que sair mesmo assim.

import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { PDFDocument, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";
import { toPdfSafeText } from "./pdf-text.ts";
import { drawPlanilha, PlanilhaData } from "./planilha.ts";

Deno.test("TAB e quebra de linha viram um espaço (não grudam as palavras)", () => {
  assertEquals(toPdfSafeText("Split Hi-Wall\t12.000 BTUs"), "Split Hi-Wall 12.000 BTUs");
  assertEquals(toPdfSafeText("Rua A, 10\r\nSala 2"), "Rua A, 10 Sala 2");
  assertEquals(toPdfSafeText("Sala\t\t\tReunião"), "Sala Reunião");
});

Deno.test("texto PT-BR comum passa intacto", () => {
  const texto = "Manutenção — Operação e Controle: 1º/2ª “ação” nº 3 • R$ 1.234,56 ± 5 m² 25 °C";
  assertEquals(toPdfSafeText(texto), texto);
});

Deno.test("null, undefined e vazio viram string vazia", () => {
  assertEquals(toPdfSafeText(null), "");
  assertEquals(toPdfSafeText(undefined), "");
  assertEquals(toPdfSafeText(""), "");
});

Deno.test("símbolo fora da tabela é trocado por equivalente ou descartado", () => {
  assertEquals(toPdfSafeText("Sala 1 ✅ ok"), "Sala 1  ok");
  assertEquals(toPdfSafeText("CO₂ ≤ 1000 ppm"), "CO2 <= 1000 ppm");
  assertEquals(toPdfSafeText("Chiller → Fancoil"), "Chiller -> Fancoil");
  assertEquals(toPdfSafeText("Dvořák"), "Dvorák");
  assertEquals(toPdfSafeText("a​b﻿c"), "abc");
});

Deno.test("tudo que sai é codificável pela Helvetica do pdf-lib", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  // Todo o BMP + alguns emojis (pares substitutos) — nada pode lançar.
  let all = "😀🔧❄️";
  for (let cp = 0; cp <= 0xffff; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    all += String.fromCodePoint(cp);
  }
  const safe = toPdfSafeText(all);
  assert(safe.length > 200, "não pode descartar a tabela inteira");
  font.widthOfTextAtSize(safe, 10);
});

Deno.test("todo caractere que o WinAnsi já aceitava continua igual", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let cp = 0x20; cp <= 0xffff; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    const ch = String.fromCodePoint(cp);
    let encodable = true;
    try {
      font.widthOfTextAtSize(ch, 10);
    } catch {
      encodable = false;
    }
    if (encodable) assertEquals(toPdfSafeText(ch), ch, `U+${cp.toString(16)} mudou`);
  }
});

Deno.test("Planilha sai com TAB, quebra de linha e emoji no cadastro", async () => {
  const pdf = await PDFDocument.create();
  const data: PlanilhaData = {
    tenant: { name: "Clima\tSul ❄️", cnpj: "00.000.000/0001-00", logoImage: null },
    customer: {
      name: "Cliente\tExemplo",
      document: "11.111.111/0001-11",
      address: "Rua das Flores, 100\nBloco B",
      city: "São Paulo",
      state: "SP",
    },
    unidade: {
      nome: "Loja\tCentro",
      endereco: "Av. Principal\r\n200",
      numero: "200",
      complemento: null,
      bairro: "Centro",
      cidade: "São Paulo",
      uf: "SP",
      cep: "01000-000",
    },
    rt: { nome: "Fulano\tde Tal", modalidade: "Engenheiro Mecânico", cft_crea: "123\t456" },
    contract: { name: "PMOC\tLoja Centro", start_date_extenso: "1 de janeiro de 2026", frequency_label: "Trimestral" },
    ambientes: [
      {
        ambiente: {
          tipo_atividade: "Comércio\tvarejista",
          identificacao: "Salão 🛒 de vendas",
          area_m2: 120.5,
          ocupantes_fixos: 4,
          ocupantes_flutuantes: 30,
          carga_termica_tr: 10,
        },
        equipments: [
          {
            name: "Split Hi-Wall\t12.000 BTUs",
            brand: "Marca\tX",
            model: "MX-12\t",
            capacity: "12.000\tBTU/h",
            location: "Salão de vendas\t",
            serial_number: "SN\t001",
          },
        ],
      },
    ],
    activities: [
      { section: "filtros_ar", component: "Filtros\tde ar", description: "Limpar\tfiltros ✅", freq_code: "M", freq_months: null },
    ],
    generated_at_extenso: "4 de dezembro de 2026",
    whiteLabel: true,
  };
  await drawPlanilha(pdf, data);
  assert(pdf.getPageCount() >= 1);
  const bytes = await pdf.save();
  assert(bytes.length > 1000);
});
