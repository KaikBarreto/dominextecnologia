import { describe, expect, it } from "vitest";
import { buildNumberingMap } from "./numberingMap";

type Note = Parameters<typeof buildNumberingMap>[0][number];
type Inut = Parameters<typeof buildNumberingMap>[1][number];

function note(partial: Partial<Note> & { numero: number | null }): Note {
  return {
    serie: 1,
    invoice_type: "saida",
    status: "emitida",
    nfe_key: null,
    issue_date: "2026-01-10T00:00:00Z",
    ...partial,
  };
}

function inut(partial: Partial<Inut> & { numero_inicial: number; numero_final: number }): Inut {
  return {
    series: 1,
    inutilized_at: "2026-01-15T00:00:00Z",
    ...partial,
  };
}

describe("buildNumberingMap", () => {
  it("classifica número emitido, cancelado e rejeitado", () => {
    const { rows, summary } = buildNumberingMap(
      [
        note({ numero: 1, status: "emitida", nfe_key: "K1" }),
        note({ numero: 2, status: "cancelada", nfe_key: "K2" }),
        note({ numero: 3, status: "rejeitada", nfe_key: null }),
      ],
      [],
    );
    expect(rows.map((r) => r.status)).toEqual(["emitida", "cancelada", "rejeitada"]);
    expect(rows[0].chave).toBe("K1");
    expect(rows[0].tipo).toBe("saida");
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({
      serie: 1,
      min: 1,
      max: 3,
      emitidas: 1,
      canceladas: 1,
      rejeitadas: 1,
      inutilizadas: 0,
      buracos: 0,
      buracoNumeros: [],
    });
  });

  it("expande faixa inutilizada em números individuais", () => {
    const { rows, summary } = buildNumberingMap(
      [note({ numero: 1 }), note({ numero: 5 })],
      [inut({ numero_inicial: 2, numero_final: 4, inutilized_at: "2026-02-01T00:00:00Z" })],
    );
    const inutRows = rows.filter((r) => r.status === "inutilizada");
    expect(inutRows.map((r) => r.numero)).toEqual([2, 3, 4]);
    expect(inutRows.every((r) => r.tipo === null && r.chave === null)).toBe(true);
    expect(inutRows[0].data).toBe("2026-02-01T00:00:00Z");
    expect(summary[0].inutilizadas).toBe(3);
    expect(summary[0].buracos).toBe(0);
  });

  it("marca buraco no meio da sequência", () => {
    const { rows, summary } = buildNumberingMap(
      [note({ numero: 10 }), note({ numero: 13 })],
      [],
    );
    const buracos = rows.filter((r) => r.status === "buraco");
    expect(buracos.map((r) => r.numero)).toEqual([11, 12]);
    expect(buracos.every((r) => r.tipo === null && r.data === null && r.chave === null)).toBe(true);
    expect(summary[0].buracoNumeros).toEqual([11, 12]);
    expect(summary[0].buracos).toBe(2);
    expect(summary[0].min).toBe(10);
    expect(summary[0].max).toBe(13);
  });

  it("une entrada e saída na série compartilhada sem inventar buracos", () => {
    const { rows, summary } = buildNumberingMap(
      [
        note({ numero: 1, invoice_type: "saida" }),
        note({ numero: 2, invoice_type: "entrada" }),
        note({ numero: 3, invoice_type: "saida" }),
      ],
      [],
    );
    expect(summary[0].buracos).toBe(0);
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.tipo)).toEqual(["saida", "entrada", "saida"]);
  });

  it("cobre cenário completo: emitida, cancelada, rejeitada, inutilizada e buraco", () => {
    const { rows, summary } = buildNumberingMap(
      [
        note({ numero: 1, status: "emitida", invoice_type: "saida", nfe_key: "A" }),
        note({ numero: 2, status: "cancelada", invoice_type: "entrada", nfe_key: "B" }),
        note({ numero: 3, status: "rejeitada", invoice_type: "saida" }),
        // 4 = buraco
        // 5, 6 = inutilizada
        note({ numero: 7, status: "emitida", invoice_type: "entrada", nfe_key: "C" }),
      ],
      [inut({ numero_inicial: 5, numero_final: 6 })],
    );

    expect(rows.map((r) => `${r.numero}:${r.status}`)).toEqual([
      "1:emitida",
      "2:cancelada",
      "3:rejeitada",
      "4:buraco",
      "5:inutilizada",
      "6:inutilizada",
      "7:emitida",
    ]);
    expect(summary[0]).toMatchObject({
      serie: 1,
      min: 1,
      max: 7,
      emitidas: 2,
      canceladas: 1,
      rejeitadas: 1,
      inutilizadas: 2,
      buracos: 1,
      buracoNumeros: [4],
    });
  });

  it("agrupa e ordena por série; inutilização define faixa de série sem notas", () => {
    const { rows, summary } = buildNumberingMap(
      [note({ numero: 1, serie: 2 }), note({ numero: 2, serie: 2 })],
      [inut({ series: 1, numero_inicial: 100, numero_final: 100 })],
    );
    expect(summary.map((s) => s.serie)).toEqual([1, 2]);
    // série 1 só tem inutilização
    const s1 = summary.find((s) => s.serie === 1)!;
    expect(s1).toMatchObject({ min: 100, max: 100, inutilizadas: 1, buracos: 0 });
    // rows ordenados por serie, numero
    expect(rows[0].serie).toBe(1);
    expect(rows[0].numero).toBe(100);
    expect(rows[rows.length - 1].serie).toBe(2);
  });

  it("prioriza emitida sobre rejeitada quando o mesmo número colide", () => {
    const { rows } = buildNumberingMap(
      [
        note({ numero: 5, status: "rejeitada", nfe_key: null }),
        note({ numero: 5, status: "emitida", nfe_key: "WIN" }),
      ],
      [],
    );
    const row5 = rows.filter((r) => r.numero === 5);
    expect(row5).toHaveLength(1);
    expect(row5[0].status).toBe("emitida");
    expect(row5[0].chave).toBe("WIN");
  });

  it("ignora notas sem número e status não-terminal", () => {
    const { rows, summary } = buildNumberingMap(
      [
        note({ numero: null, status: "emitida" }),
        note({ numero: 1, status: "rascunho" }),
        note({ numero: 2, status: "emitida" }),
      ],
      [],
    );
    expect(summary[0].min).toBe(2);
    expect(summary[0].max).toBe(2);
    expect(rows).toHaveLength(1);
    expect(rows[0].numero).toBe(2);
  });

  it("número reservado por nota em processamento não vira buraco", () => {
    const { rows, summary } = buildNumberingMap(
      [
        note({ numero: 10, status: "emitida" }),
        note({ numero: 11, status: "pendente" }),
        note({ numero: 12, status: "emitida" }),
      ],
      [],
    );
    expect(rows.map((r) => r.status)).toEqual(["emitida", "pendente", "emitida"]);
    expect(summary[0].pendentes).toBe(1);
    expect(summary[0].buracos).toBe(0);
  });

  it("nota reemitida no mesmo número prevalece sobre a tentativa rejeitada", () => {
    const { rows } = buildNumberingMap(
      [
        note({ numero: 7, status: "rejeitada" }),
        note({ numero: 7, status: "pendente" }),
      ],
      [],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("pendente");
  });
});
