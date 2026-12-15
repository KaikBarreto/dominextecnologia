import { XMLParser } from "https://esm.sh/fast-xml-parser@4.5.3";
const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
});
const one = (v: any) => Array.isArray(v) ? v[0] : v;
/** Reconstitui os itens do XML autorizado, sem confiar em dados enviados pelo navegador. */
export function inboundAdjustmentSource(
  row: Record<string, any>,
  issuerCnpj: string,
): Record<string, any> {
  const xml = String(row.xml_content || "");
  if (!xml || /<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new Error("A nota recebida precisa ter o XML autorizado completo.");
  }
  const root = parser.parse(xml)?.nfeProc;
  const inf = root?.NFe?.infNFe;
  const prot = root?.protNFe?.infProt;
  if (["desconhecimento", "nao_realizada"].includes(row.manifestacao)) {
    throw new Error("A manifestação desta nota impede o ajuste.");
  }
  if (
    row.situacao_sefaz !== "autorizada" || !inf ||
    String(prot?.cStat) !== "100" || String(prot?.chNFe) !== row.chave ||
    String(inf["@_Id"] || "") !== "NFe" + row.chave
  ) {
    throw new Error(
      "O XML recebido não confirma a autorização da nota original.",
    );
  }
  if (String(inf.dest?.CNPJ) !== issuerCnpj) {
    throw new Error("Esta nota recebida pertence a outro emitente.");
  }
  if (
    String(inf.ide.finNFe) !== "1" || String(inf.ide.tpNF) !== "1" ||
    String(inf.ide.mod) !== "55"
  ) throw new Error("Escolha uma NF-e normal de compra autorizada.");
  const emit = inf.emit, end = emit.enderEmit;
  const items = (Array.isArray(inf.det) ? inf.det : [inf.det]).map(
    (d: any, index: number) => {
      const p = d.prod;
      const icms: any = one(Object.values(d.imposto?.ICMS || {}));
      const pis: any = one(Object.values(d.imposto?.PIS || {}));
      const cof: any = one(Object.values(d.imposto?.COFINS || {}));
      return {
        id: crypto.randomUUID(),
        referenceItem: index + 1,
        inventoryId: null,
        description: p.xProd,
        ncm: p.NCM,
        unit: p.uCom,
        taxUnit: p.uTrib || p.uCom,
        quantity: Number(p.qCom),
        unitPrice: Number(p.vUnCom),
        discount: Number(p.vDesc || 0),
        total: Number(p.vProd) - Number(p.vDesc || 0),
        origin: icms?.orig || "0",
        icmsCode: icms?.CST || icms?.CSOSN || "",
        icmsRate: Number(icms?.pICMS || 0),
        pisCst: pis?.CST || "08",
        pisRate: Number(pis?.pPIS || 0),
        cofinsCst: cof?.CST || "08",
        cofinsRate: Number(cof?.pCOFINS || 0),
        cfopExitInternal: "5202",
        cfopExitInterstate: "6202",
      };
    },
  );
  return {
    ...row,
    status: "authorized",
    official_status: "autorizada",
    access_key: row.chave,
    environment: Number(inf.ide.tpAmb),
    draft_payload: {
      model: 55,
      direction: "saida",
      sourceType: "manual",
      sourceId: null,
      stockId: null,
      items,
      payments: [],
      freightMode: 9,
      party: {
        id: null,
        name: emit.xNome,
        document: emit.CNPJ || emit.CPF,
        stateRegistration: emit.IE,
        address: end.xLgr,
        addressNumber: end.nro,
        neighborhood: end.xBairro,
        city: end.xMun,
        state: end.UF,
        municipalityCode: end.cMun,
        zipCode: end.CEP,
      },
    },
  };
}
