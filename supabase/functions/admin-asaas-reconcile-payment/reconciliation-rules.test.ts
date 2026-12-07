import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  resolveAuthorizationCandidates,
  resolveExpectedReconciliationAmount,
} from "./reconciliation-rules.ts";

Deno.test("reconciliação usa o preço efetivo personalizado permanente", () => {
  assertEquals(
    resolveExpectedReconciliationAmount(
      { billing_cycle: "monthly", pending_subscription_value: null },
      148.5,
    ),
    148.5,
  );
});

Deno.test("reconciliação usa o próximo valor na renovação agendada", () => {
  assertEquals(
    resolveExpectedReconciliationAmount(
      { billing_cycle: "monthly", pending_subscription_value: 180 },
      297,
    ),
    180,
  );
});

Deno.test("reconciliação anual preserva desconto à vista do checkout", () => {
  assertEquals(
    resolveExpectedReconciliationAmount(
      { billing_cycle: "yearly", pending_subscription_value: null },
      100,
    ),
    960,
  );
});

Deno.test("reconciliação falha fechada sem preço efetivo positivo", () => {
  assertEquals(
    resolveExpectedReconciliationAmount(
      { billing_cycle: "monthly", pending_subscription_value: null },
      0,
    ),
    null,
  );
});

Deno.test("reconciliação inclui autorização da tentativa de checkout", () => {
  assertEquals(
    resolveAuthorizationCandidates(
      [{
        id: "attempt-1",
        asaas_authorization_id: "auth-current",
        asaas_payment_id: null,
        checkout_status: "ACTIVE",
        created_at: "2026-12-07T14:02:44Z",
      }],
      [],
    ),
    [{
      authorizationId: "auth-current",
      source: "checkout_attempt",
      sourceId: "attempt-1",
      attemptId: "attempt-1",
      linkedPaymentId: null,
      createdAt: "2026-12-07T14:02:44Z",
    }],
  );
});

Deno.test("tentativa canônica prevalece sobre autorização legada duplicada", () => {
  assertEquals(
    resolveAuthorizationCandidates(
      [{
        id: "attempt-1",
        asaas_authorization_id: "auth-shared",
        checkout_status: "ACTIVE",
        created_at: "2026-12-07T14:02:44Z",
      }],
      [{
        id: "legacy-1",
        asaas_payment_id: "auth-shared",
        created_at: "2026-12-07T14:01:00Z",
      }],
    ),
    [{
      authorizationId: "auth-shared",
      source: "checkout_attempt",
      sourceId: "attempt-1",
      attemptId: "attempt-1",
      linkedPaymentId: null,
      createdAt: "2026-12-07T14:02:44Z",
    }],
  );
});

Deno.test("tentativas encerradas não viram candidatas à reconciliação", () => {
  assertEquals(
    resolveAuthorizationCandidates(
      [{
        id: "attempt-cancelled",
        asaas_authorization_id: "auth-cancelled",
        checkout_status: "CANCELLED",
      }],
      [],
    ),
    [],
  );
});
