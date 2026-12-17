/** Bloco "Indique e Ganhe" na ficha da empresa (admin). */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

let result: { data: unknown; error: { message: string } | null };
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: () => Promise.resolve(result) } }));

import { CompanyReferralInfo } from "@/components/admin/CompanyReferralInfo";

const RULES = { monthly_percent: 30, yearly_percent: 10, renewal_limit_percent: 50, guarantee_days: 14 };
const empty = { balance: { available: 0, pending: 0, used: 0 }, referred_by: null, referrals_made: 0, rules: RULES };

function renderBlock() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter><CompanyReferralInfo companyId="c1" /></MemoryRouter></QueryClientProvider>,
  );
}
const text = () => (screen.queryByTestId("company-referral-info")?.textContent ?? "").replace(/ /g, " ");

describe("CompanyReferralInfo", () => {
  beforeEach(() => { result = { data: empty, error: null }; });

  it("some quando a empresa não tem nada de indicação", async () => {
    renderBlock();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("company-referral-info")).toBeNull();
  });

  it("mostra crédito disponível, em garantia e o teto de uso", async () => {
    result = { data: { ...empty, balance: { available: "90.00", pending: "288.00", used: 0 }, referrals_made: 2 }, error: null };
    renderBlock();
    await screen.findByTestId("company-referral-info");
    expect(text()).toContain("R$ 90,00 de crédito disponível");
    expect(text()).toContain("+ R$ 288,00 em garantia");
    expect(text()).toContain("até 50% da próxima renovação");
    expect(text()).toContain("Indicou 2 empresas");
  });

  it("empresa indicada aguardando contratação avisa o desconto a dar", async () => {
    result = { data: { ...empty, referred_by: { company_id: "a", company_name: "Reciclagem Alfa", status: "awaiting_payment", program_version: 2, discount_percent: 10 } }, error: null };
    renderBlock();
    await screen.findByTestId("company-referral-info");
    expect(text()).toContain("Indicada por Reciclagem Alfa");
    expect(text()).toContain("Dar 10% de desconto na 1ª anuidade");
  });

  it("sem permissão não quebra a ficha", async () => {
    result = { data: null, error: { message: "Acesso negado" } };
    renderBlock();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("company-referral-info")).toBeNull();
  });
});
