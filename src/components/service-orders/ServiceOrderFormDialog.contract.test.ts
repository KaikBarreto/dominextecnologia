import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  'src/components/service-orders/ServiceOrderFormDialog.tsx',
  'utf8',
);

describe('ServiceOrderFormDialog — contrato do wizard', () => {
  it('mantém o payload operacional ao adicionar a etapa de revisão', () => {
    for (const field of [
      'service_type_ids',
      'budget_items',
      'schedule_plan',
      'equipment_items',
      'assignee_user_ids',
      'assignee_team_ids',
      'require_tech_signature',
      'require_client_signature',
      'generate_nps_survey',
      'recurrence_weekdays',
      'service_address',
    ]) {
      expect(source).toContain(field);
    }
    expect(source).toContain('await onSubmit(cleanedData)');
    expect(source).toContain("{ key: 'review' as const, label: t.stepReview }");
    expect(source).toContain('if (isLastStep) handleCreateSubmit()');
    expect(source).toContain('if (isLastStep) form.handleSubmit(handleEditSubmit)()');
  });

  it('separa orçamento opcional do atendimento e mantém o escopo na revisão', () => {
    expect(source).toContain("{ key: 'client' as const, label: 'Atendimento' }");
    expect(source).toContain("{ key: 'budget' as const, label: 'Orçamento (opcional)' }");
    expect(source).toContain('onChange={(ids) => handleServiceTypesChange(ids, false)}');
    expect(source).toContain('Orçar serviços selecionados');
    expect(source).toContain('Continuar sem orçamento');
    expect(source.match(/currentStepKey === 'budget'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(source).toContain("{ key: 'equipment' as const, label: t.stepEquipment }");
    expect(source).toContain("{ key: 'details' as const, label: t.stepDetails }");
    expect(source.match(/currentStepKey === 'client'/g)).toHaveLength(3);
    // A precificação fica na etapa opcional e na revisão, fora do atendimento.
    expect(source.match(/<ServiceOrderBudgetSection/g)).toHaveLength(4);
    expect(source.match(/<div className="border-t pt-5">\{scopeSummary\}<\/div>/g)).toHaveLength(2);
  });

  it('protege todo o orçamento pela permissão comercial', () => {
    expect(source).toContain("hasPermission('fn:os_edit_prices')");
    expect(source).toContain('const canEditPrices = isAdminOrGestor()');
    expect(source).toContain('usePricingSettings(canEditPrices)');
    expect(source).toContain('canEditPrices,\n  );');
    expect(source).toContain("STEPS_WITH_LABELS.filter(item => item.key !== 'budget')");
    expect(source).toContain('showBudget: canEditPrices');
    expect(source).toContain('{canEditPrices && currentStepKey === \'budget\' && (');
    expect(source).toContain('{canEditPrices && budgetItems.length > 0 && (');
    expect(source).toContain('...(canEditPrices ? {\n        show_values_to_customer: showValuesToCustomer,');
    expect(source).toContain('if (canEditPrices && budget_items !== undefined)');
  });

  it('não reenvia agenda ou responsáveis quando a edição não mudou esses campos', () => {
    expect(source).toContain('const scheduleChanged = JSON.stringify(schedule_plan) !== JSON.stringify(computedSchedulePlan)');
    expect(source).toContain('const assigneeUsersChanged = loadedAssigneeUsersSigRef.current !== null');
    expect(source).toContain('const assigneeTeamsChanged = loadedAssigneeTeamsSigRef.current !== null');
    expect(source).toContain('...(scheduleChanged ? {');
    expect(source).toContain('...(assigneeUsersChanged || assigneeTeamsChanged ? {');
    expect(source).toContain('loadedAssigneeUsersSigRef.current = isEditing ? idsSignature(initialAssigneeIds) : null');
    expect(source).toContain('loadedAssigneeTeamsSigRef.current = isEditing ? idsSignature(initialTeamIds) : null');
  });

  it('expõe e hidrata as preferências de conclusão da OS', () => {
    expect(source).toContain('setRequireTechSignature(Boolean(so?.require_tech_signature))');
    expect(source).toContain('setRequireClientSignature(Boolean(so?.require_client_signature))');
    expect(source).toContain('aria-label={t.requireTechSignatureLabel}');
    expect(source).toContain('aria-label={t.requireClientSignatureLabel}');
    expect(source).toContain('aria-label={t.npsLabel}');
  });

  it('permite que o contrato limite a mudança de data à visita atual', () => {
    expect(source).toContain("contractDateChangeScope?: 'ask' | 'single'");
    expect(source).toContain("contractDateChangeScope === 'ask'");
    expect(source).toContain(".is('contract_visit_customized_at', null)");
    expect(source).toContain("contractDateChangeScope = 'ask'");
    expect(source).toContain("if (isContractOS && dateChanged && contractDateChangeScope === 'ask')");
    expect(source).toContain('contractPlanningMode?: boolean');
    expect(source).toContain('disabled={contractPlanningMode}');
    expect(source).toContain('t.contractCustomerLocked');
  });

  it('mantém a própria visita visível nos marcadores do planejamento contratual', () => {
    expect(source).toContain(
      'excludeServiceOrderId={contractPlanningMode ? undefined : serviceOrder?.id}',
    );
  });

  it('não fecha o editor durante uma gravação em andamento', () => {
    expect(source).toContain('const submitLocked = isLoading || isSubmitting');
    expect(source).toContain('if (!nextOpen && submitLocked) return');
    expect(source).toContain('disabled={submitLocked}');
    expect(source.match(/onOpenChange=\{handleModalOpenChange\}/g)).toHaveLength(2);
  });

  it('expõe erro e recuperação sem liberar um escopo que não carregou', () => {
    expect(source).toContain('setScopeLoadError(true)');
    expect(source).toContain('disabled={isEditing && !scopeLoaded}');
    expect(source).toContain('void loadExistingEquipmentItems(serviceOrder.id)');
    expect(source).toContain('t.scopeLoadErrorDescription');
  });

  it('preserva o plano de múltiplos dias ao editar somente uma visita do contrato', () => {
    expect(source).toContain('schedule_plan: z.array(scheduleSlotSchema).min(1).max(31)');
    expect(source.match(/\.max\(MAX_SERVICE_ORDER_SCHEDULE_DURATION_MINUTES\)/g)).toHaveLength(2);
    expect(source).toContain('schedule_plan: occurrencePlan');
    expect(source).toContain('plan={(watchedValues.schedule_plan ?? []) as ServiceOrderScheduleSlot[]}');
    expect(source).toContain('const cleanedData = await buildEditPayload(data)');
    expect(source).toContain('await onSubmit({');
  });

  it('usa modal estável, rodapé externo e resumo responsivo', () => {
    expect(source.match(/<FullscreenWizard\s/g)).toHaveLength(2);
    expect(source).toContain('<FullscreenWizardAction');
    expect(source).toContain('floatingNotice={draft.showResumePrompt');
    expect(source).not.toContain('<DraftResumeDialog');
    expect(source).toContain('footer={editFooter}');
    expect(source).toContain('footer={createFooter}');
    expect(source).toContain('xl:grid-cols-[minmax(0,1fr)_320px]');
    expect(source.match(/showDesktopSummary && \(/g)).toHaveLength(2);
    expect(source).toContain("const showDesktopSummary = currentStepKey !== 'review'");
    expect(source).toContain('sticky top-0 z-20');
  });

  it('mantém a revisão acionável e a validação acessível sem duplicar o resumo', () => {
    expect(source.match(/<WizardReviewChecklist/g)).toHaveLength(2);
    expect(source.match(/<WizardMobileSummary/g)).toHaveLength(2);
    expect(source).not.toContain('<ServiceOrderFormSummary data={formSummaryData} mode="review" />');
    expect(source.match(/aria-disabled={!canGoNext\(\)}/g)).toHaveLength(2);
    expect(source).toContain('data-os-validation="customer"');
    expect(source).toContain('data-os-validation="adhoc-name"');
  });
});
