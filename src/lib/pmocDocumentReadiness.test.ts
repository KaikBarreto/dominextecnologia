import { describe, expect, it } from 'vitest';
import { getPmocDocumentReadiness } from './pmocDocumentReadiness';

const completeContext = {
  empresa_razao_social: 'Empresa Exemplo',
  empresa_cnpj: '12.345.678/0001-90',
  rt_nome: 'Responsável Exemplo',
  rt_modalidade: 'Engenheiro Mecânico',
  rt_cft_crea: 'CREA 123',
  customer_name: 'Cliente Exemplo',
  customer_document: '98.765.432/0001-10',
  customer_address: 'Rua Exemplo, 123',
};

describe('getPmocDocumentReadiness', () => {
  it('libera o dossiê quando só faltam dados recomendados ou com fallback', () => {
    const readiness = getPmocDocumentReadiness({
      documentType: 'dossie_pmoc',
      customerId: 'customer-id',
      responsibleTechnicianId: 'rt-id',
      templateContext: {
        ...completeContext,
        empresa_razao_social: '',
        rt_cft_crea: '',
        customer_document: '',
        customer_address: '',
      },
    });

    expect(readiness.canGenerate).toBe(true);
    expect(readiness.blockers).toEqual([]);
    expect(readiness.warnings).toEqual(['rt_cft', 'customer_document', 'customer_address']);
  });

  it('bloqueia documentos regulatórios apenas pelas precondições reais', () => {
    const readiness = getPmocDocumentReadiness({
      documentType: 'certificado',
      customerId: null,
      responsibleTechnicianId: 'rt-id',
      templateContext: {
        ...completeContext,
        empresa_cnpj: '',
        rt_nome: '',
        rt_modalidade: '',
      },
    });

    expect(readiness.canGenerate).toBe(false);
    expect(readiness.blockers).toEqual(['company_cnpj', 'customer', 'rt_name', 'rt_modality']);
  });

  it('libera a planilha e recomenda completar os dados que podem sair em branco', () => {
    const readiness = getPmocDocumentReadiness({
      documentType: 'planilha',
      customerId: 'customer-id',
      responsibleTechnicianId: 'rt-id',
      templateContext: {
        empresa_cnpj: '12.345.678/0001-90',
      },
    });

    expect(readiness).toEqual({
      blockers: [],
      warnings: ['rt_name', 'rt_modality', 'rt_cft', 'customer_document', 'customer_address'],
      canGenerate: true,
    });
  });

  it('bloqueia todos os tipos quando o RT não está vinculado', () => {
    for (const documentType of ['dossie_pmoc', 'termo_rt', 'certificado', 'planilha'] as const) {
      const readiness = getPmocDocumentReadiness({
        documentType,
        customerId: 'customer-id',
        responsibleTechnicianId: null,
        templateContext: completeContext,
      });

      expect(readiness.blockers).toContain('responsible_technician');
      expect(readiness.canGenerate).toBe(false);
    }
  });

  it('usa o vínculo real do cliente, sem aceitar texto residual no contexto', () => {
    const readiness = getPmocDocumentReadiness({
      documentType: 'dossie_pmoc',
      customerId: null,
      responsibleTechnicianId: 'rt-id',
      templateContext: completeContext,
    });

    expect(readiness.blockers).toContain('customer');
    expect(readiness.canGenerate).toBe(false);
  });
});
