/**
 * Painel admin de indicações (/admin/indicacoes): lista, saldo e o registro de
 * uso do crédito com o teto de 50% sugerido. Regras e permissões são do banco.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const calls: Array<{ fn: string; args?: unknown }> = [];
let overview: unknown;
const rpc = vi.fn((fn: string, args?: unknown) => {
  calls.push({ fn, args });
  if (fn === "admin_referral_overview") return Promise.resolve({ data: overview, error: null });
  return Promise.resolve({ data: "ok", error: null });
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (fn: string, args?: unknown) => rpc(fn, args) } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import AdminReferrals from "@/pages/admin/AdminReferrals";

const RULES = { monthly_percent: 30, yearly_percent: 10, renewal_limit_percent: 50, guarantee_days: 14 };
const past = new Date(Date.now() - 20 * 86_400_000).toISOString();

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><AdminReferrals /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Admin — Indicações", () => {
  beforeEach(() => {
    calls.length = 0;
    overview = {
      rules: RULES,
      referrals: [
        { id: "r1", program_version: 2, raw_status: "paid", status: "released", created_at: past, paid_at: past, releases_at: past, cancel_reason: null, referred_cycle: "monthly", referred_discount_percent: 30, contract_installments: 1, referrer_company_id: "a", referrer_name: "Reciclagem Alfa", referred_company_id: "b", referred_name: "Metais Beta", referred_billing_cycle: "monthly", referred_subscription_value: 300, referred_subscription_status: "active", credit_amount: "90.00" },
        { id: "r2", program_version: 1, raw_status: "rewarded", status: "legacy_rewarded", created_at: past, paid_at: null, releases_at: null, cancel_reason: null, referred_cycle: null, referred_discount_percent: null, contract_installments: null, referrer_company_id: "c", referrer_name: "Antiga", referred_company_id: "d", referred_name: "Antiga 2", referred_billing_cycle: "monthly", referred_subscription_value: 200, referred_subscription_status: "active", credit_amount: 0 },
      ],
      balances: [{ company_id: "a", company_name: "Reciclagem Alfa", billing_cycle: "monthly", subscription_value: 300, subscription_expires_at: past, available: "90.00", pending: "0", used: "0" }],
      entries: [],
    };
  });

  it("lista indicações com situação e crédito; régua antiga não tem ações", async () => {
    renderPage();
    expect(await screen.findByText("Metais Beta")).toBeInTheDocument();
    expect(screen.getAllByText("Crédito liberado").length).toBeGreaterThan(0);
    expect(screen.getByText("Régua antiga")).toBeInTheDocument();
    expect(screen.getAllByTitle("Cancelar indicação")).toHaveLength(1);
  });

  it("registrar uso sugere o máximo (50% da cobrança, limitado ao saldo) e envia à RPC", async () => {
    renderPage();
    await screen.findByText("Metais Beta");
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Saldos/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Saldos/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Registrar uso" }));
    const dialog = await screen.findByRole("dialog");
    const inputs = within(dialog).getAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "150,00" } });
    expect(within(dialog).getByText(/Máximo nesta cobrança/).textContent?.replace(/\u00a0/g, " ")).toContain("R$ 75,00");
    fireEvent.change(inputs[2], { target: { value: "pay_123" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Registrar/ }));
    await waitFor(() => expect(calls.some((c) => c.fn === "admin_referral_register_usage")).toBe(true));
    expect(calls.find((c) => c.fn === "admin_referral_register_usage")?.args).toMatchObject({
      p_company_id: "a", p_amount: 75, p_charge_amount: 150, p_charge_reference: "pay_123",
    });
  });

  it("erro de permissão aparece na tela", async () => {
    rpc.mockImplementationOnce(() => Promise.resolve({ data: null, error: { message: "Acesso restrito ao administrador da plataforma" } }));
    renderPage();
    expect(await screen.findByText("Acesso restrito ao administrador da plataforma")).toBeInTheDocument();
  });
});
