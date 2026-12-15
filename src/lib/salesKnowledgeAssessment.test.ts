import { beforeEach, describe, expect, it } from 'vitest';
import { readSalesKnowledgeDraft, saveSalesKnowledgeDraft, validSalesKnowledgeAnswers } from './salesKnowledgeAssessment';
import { salesKnowledgeText } from './salesKnowledgeText';

describe('rascunho e validação da avaliação comercial', () => {
  beforeEach(() => sessionStorage.clear());
  it('isola o rascunho por link e recupera alternativas sem conteúdo do gabarito', () => {
    const draft = { attemptId: '10000000-0000-4000-8000-000000000001', answers: { os: 2 }, step: 3 };
    expect(saveSalesKnowledgeDraft('link-a', draft)).toBe(true);
    expect(readSalesKnowledgeDraft('link-a')).toEqual(draft);
    expect(readSalesKnowledgeDraft('link-b')).toBeNull();
  });
  it('descarta token inválido e alternativas adulteradas no armazenamento', () => {
    sessionStorage.setItem('sales-knowledge:a', '{"attemptId":"outro"}');
    expect(readSalesKnowledgeDraft('a')).toBeNull();
    sessionStorage.setItem('sales-knowledge:a', JSON.stringify({ attemptId: '10000000-0000-4000-8000-000000000001', answers: { a: 4, b: '0', c: null, d: 0 }, step: -1 }));
    expect(readSalesKnowledgeDraft('a')).toEqual({ attemptId: '10000000-0000-4000-8000-000000000001', answers: { d: 0 }, step: 0 });
  });
  it('aceita índice zero, mas exige todas as respostas válidas', () => {
    const questions = [{ id: 'os', category: '', question: '', options: ['A', 'B', 'C', 'D'] }];
    expect(validSalesKnowledgeAnswers(questions, { os: 0 })).toBe(true);
    expect(validSalesKnowledgeAnswers(questions, {})).toBe(false);
    expect(validSalesKnowledgeAnswers(questions, { os: -1 })).toBe(false);
    expect(validSalesKnowledgeAnswers(questions, { os: 4 })).toBe(false);
    expect(validSalesKnowledgeAnswers([], {})).toBe(false);
  });
  it('mantém as mesmas chaves nos quatro idiomas', () => {
    for (const lang of ['pt', 'en', 'es', 'fr']) {
      expect(Object.keys(salesKnowledgeText(lang)).sort()).toEqual(Object.keys(salesKnowledgeText('pt')).sort());
      expect(Object.values(salesKnowledgeText(lang)).every(Boolean)).toBe(true);
    }
  });
});
