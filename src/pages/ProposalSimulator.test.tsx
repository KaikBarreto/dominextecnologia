import { act } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePublicSubscriptionPlans", () => ({
  usePublicSubscriptionCatalog: () => ({
    data: {
      plans: [
        {
          id: "start",
          code: "start",
          name: "Start",
          description: null,
          price: 197,
          maxUsers: 5,
          includedModules: [
            "basic",
            "customer_portal",
            "finance_advanced",
            "pricing_advanced",
            "video_questions",
          ],
        },
      ],
      modules: [
        {
          id: "basic",
          code: "basic",
          name: "Módulo Básico",
          description: null,
          price: 197,
          type: "module",
        },
        {
          id: "customer-portal",
          code: "customer_portal",
          name: "Portal do Cliente",
          description: null,
          price: 0,
          type: "module",
        },
        {
          id: "pricing-advanced",
          code: "pricing_advanced",
          name: "Precificação Avançada",
          description: null,
          price: 0,
          type: "module",
        },
        {
          id: "video-questions",
          code: "video_questions",
          name: "Perguntas em Vídeo",
          description: null,
          price: 0,
          type: "module",
        },
        {
          id: "finance-advanced",
          code: "finance_advanced",
          name: "Financeiro Avançado",
          description: "DRE e DFC.",
          price: 0,
          type: "module",
        },
        {
          id: "cobrancas",
          code: "cobrancas",
          name: "Cobranças",
          description: "Pix, boleto e cartão.",
          price: 150,
          type: "addon",
        },
        {
          id: "nfe",
          code: "nfe",
          name: "Emissão de Notas Fiscais",
          description: "Emissão de NFS-e integrada ao sistema.",
          price: 150,
          type: "module",
        },
        {
          id: "whatsapp",
          code: "whatsapp",
          name: "Avisos de WhatsApp",
          description: "Avisos automáticos ao cliente.",
          price: 49,
          type: "addon",
        },
        {
          id: "white-label",
          code: "white_label",
          name: "Sistema com sua marca",
          description: "Logo, cores e identidade visual da empresa.",
          price: 50,
          type: "addon",
        },
      ],
      extraUserPrice: 20,
    },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/utils/proposalSimulatorPdf", () => ({
  generateProposalSimulatorPdf: vi.fn(),
}));

import ProposalSimulator from "./ProposalSimulator";

Element.prototype.scrollIntoView = vi.fn();
vi.mock("@/components/proposal/ProposalPdfPreview", () => ({
  ProposalPdfPreview: () => <div>Prévia do documento</div>,
}));
function openUnit() {
  fireEvent.click(screen.getByRole("button", { name: "Expandir Matriz" }));
}
function options() {
  const button = screen.getByRole("button", { name: "Opções" });
  if (button.getAttribute("aria-expanded") === "false") fireEvent.click(button);
}
function revealMonthlyPlan() {
  options();
  fireEvent.click(screen.getByRole("switch", { name: "Opção mensal" }));
}
function revealInstallments() {
  options();
  fireEvent.click(screen.getByRole("switch", { name: "Parcelamento no Pix" }));
}
function renderProposal(url = "/proposta") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ProposalSimulator />
    </MemoryRouter>,
  );
}

describe("ProposalSimulator", () => {
  it("preserva o núcleo Loja sem anunciar o pacote de serviços", () => {
    renderProposal("/proposta?nucleo=retail&l1=personalizado");
    expect(
      screen.getByRole("combobox", { name: "Perfil da empresa" }),
    ).toHaveTextContent("Loja");
    expect(
      screen.queryByText("Ordens de serviço e agenda"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Portal do cliente e Área do Técnico/),
    ).not.toBeInTheDocument();
    openUnit();
    expect(screen.getByText("Kit Loja")).toBeInTheDocument();
  });
  it("inicia recolhida e preserva cliques rápidos no contador", async () => {
    renderProposal("/proposta?l1=personalizado");
    expect(
      screen.queryByRole("button", { name: "Aumentar usuários" }),
    ).not.toBeInTheDocument();
    openUnit();
    const increase = screen.getByRole("button", { name: "Aumentar usuários" });
    act(() => {
      increase.click();
      increase.click();
    });
    await waitFor(() =>
      expect(
        screen.getByRole("textbox", { name: "Usuários de Matriz" }),
      ).toHaveValue("7"),
    );
    expect(screen.getByText("Kit Serviços")).toBeInTheDocument();
  });
  it("inclui a Área do Técnico no plano e não anuncia o agente de IA", () => {
    renderProposal();
    expect(screen.getAllByText(/Área do Técnico/).length).toBeGreaterThan(0);
    expect(
      screen.queryByText(/Agente de Inteligência Artificial/),
    ).not.toBeInTheDocument();
  });
  it.each([
    ["Integração com o WhatsApp", "R$ 246,00"],
    ["Cobranças", "R$ 347,00"],
    ["Emissão de notas fiscais", "R$ 347,00"],
  ])("soma o módulo %s ao personalizado", async (name, price) => {
    renderProposal("/proposta?l1=personalizado");
    openUnit();
    const button = screen.getByRole("button", { name });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    revealMonthlyPlan();
    await waitFor(() => expect(screen.getByText(price)).toBeInTheDocument());
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
  });
  it("tabela agrupa módulos gratuitos na base e preserva preços de catálogo", () => {
    renderProposal();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Tabela" }), {
      button: 0,
      ctrlKey: false,
    });
    const table = screen.getByRole("region", { name: "Tabela de preços" });
    expect(within(table).getByText("Kit Serviços")).toBeInTheDocument();
    expect(within(table).getByText("R$ 197,00")).toBeInTheDocument();
    expect(within(table).getAllByText("R$ 150,00")).toHaveLength(2);
    expect(within(table).getByText("R$ 20,00")).toBeInTheDocument();
    expect(
      within(table).queryByText("Financeiro Avançado"),
    ).not.toBeInTheDocument();
  });
  it("links antigos não cobram novamente pelo financeiro avançado", () => {
    renderProposal("/proposta?l1=personalizado&m1=basic,finance_advanced");
    revealMonthlyPlan();
    expect(screen.getByText("R$ 197,00")).toBeInTheDocument();
    expect(screen.queryByText("Financeiro Avançado")).not.toBeInTheDocument();
  });
  it("mantém desconto negociado, anual, Pix e bianual sincronizados", async () => {
    renderProposal();
    options();
    fireEvent.change(screen.getByLabelText("Desconto adicional no anual"), {
      target: { value: "40" },
    });
    fireEvent.click(
      screen.getByRole("radio", { name: "Desconto mensal em reais" }),
    );
    fireEvent.change(screen.getByLabelText("Desconto mensal"), {
      target: { value: "30" },
    });
    revealInstallments();
    revealMonthlyPlan();
    expect(screen.getByText("R$ 2.364,00").tagName).toBe("S");
    expect(screen.getByText("R$ 1.202,40")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.161,60")).toBeInTheDocument();
    expect(screen.getByText("R$ 167,00")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bianual" }));
    expect(screen.getByText("R$ 4.728,00").tagName).toBe("S");
    expect(screen.getByText("R$ 3.006,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.722,00")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Plano anual" }));
    expect(screen.getByText("R$ 1.202,40")).toBeInTheDocument();
  });
  it("normaliza zeros nos descontos sem perder a negociação mensal", () => {
    renderProposal();
    options();
    const annual = screen.getByLabelText("Desconto adicional no anual");
    fireEvent.change(annual, { target: { value: "020" } });
    expect(annual).toHaveValue("20");
    fireEvent.click(
      screen.getByRole("radio", { name: "Desconto mensal em reais" }),
    );
    const monthly = screen.getByLabelText("Desconto mensal");
    fireEvent.change(monthly, { target: { value: "0050" } });
    expect(monthly).toHaveValue("50");
    revealMonthlyPlan();
    expect(screen.getByText("R$ 147,00")).toBeInTheDocument();
  });
  it("permite configurar o organograma e mostra o preço de cada unidade", () => {
    renderProposal("/proposta?l1=personalizado");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Organograma" }), {
      button: 0,
      ctrlKey: false,
    });
    expect(
      screen.getByRole("button", { name: "Aumentar usuários" }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole("tabpanel")).getByText("R$ 1.891,20")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cobranças" }));
    expect(within(screen.getByRole("tabpanel")).getByText("R$ 3.331,20")).toBeInTheDocument();
  });
  it("abre a prévia e impede minuta anual no bianual", () => {
    renderProposal("/proposta?c=Cliente&periodo=bianual");
    fireEvent.click(screen.getByRole("button", { name: "Gerar proposta" }));
    expect(screen.getByText("Prévia do documento")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gerar minuta" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Baixar proposta" }),
    ).toBeEnabled();
  });
});
