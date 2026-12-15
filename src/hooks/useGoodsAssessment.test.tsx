import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useGoodsAssessment,
  useGoodsAssessmentHistory,
} from "./useGoodsAssessment";
const state = vi.hoisted(() => ({
  allowed: true,
  key: ["goods-fiscal", "company-a", "user-a"],
  rpc: vi.fn(),
}));
vi.mock(
  "./useGoodsFiscalAccess",
  () => ({
    useGoodsFiscalAccess: () => ({
      allowed: state.allowed,
      key: state.key,
      isLoading: false,
    }),
  }),
);
vi.mock(
  "@/integrations/supabase/client",
  () => ({ supabase: { rpc: state.rpc } }),
);
const sale = {
  origin: "emitida",
  valid: "true",
  has_group: "true",
  purpose: "1",
  direction: "1",
  quantity: 1,
  ibs: 1,
  cbs: 105,
  ibs_sn: 0,
  cbs_sn: 0,
};
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}
beforeEach(() => {
  state.allowed = true;
  state.key = ["goods-fiscal", "company-a", "user-a"];
  state.rpc.mockReset().mockResolvedValue({
    data: { groups: [sale] },
    error: null,
  });
});
describe("histórico mensal da conferência fiscal", () => {
  it("deduplica o mês selecionado e mantém filtros e totais por mês", async () => {
    const { wrapper } = setup();
    const { result, unmount } = renderHook(
      () => ({
        report: useGoodsAssessment("2026-12", 2, "issuer-a"),
        history: useGoodsAssessmentHistory(
          ["2026-11", "2026-12"],
          2,
          "issuer-a",
        ),
      }),
      { wrapper },
    );
    await waitFor(() =>
      expect(result.current.history.months.every((m) => m.amounts !== null))
        .toBe(true)
    );
    expect(state.rpc).toHaveBeenCalledTimes(2);
    // Supabase.rpc usa this.rest; a chamada deve preservar o cliente.
    expect(state.rpc.mock.contexts.every((client) => client?.rpc === state.rpc)).toBe(true);
    expect(state.rpc).toHaveBeenCalledWith("fiscal_goods_assessment", {
      p_month: "2026-11-01",
      p_environment: 2,
      p_fiscal_config_id: "issuer-a",
    });
    expect(result.current.history.months[1].amounts?.cbs.debito).toBe(105);
    unmount();
  });
  it("falha histórica é indisponível, nunca valor zero", async () => {
    state.rpc.mockImplementation((_, args) =>
      Promise.resolve(
        args.p_month === "2026-11-01"
          ? { data: null, error: new Error("offline") }
          : { data: { groups: [] }, error: null },
      )
    );
    const { wrapper } = setup();
    const { result, unmount } = renderHook(
      () => useGoodsAssessmentHistory(["2026-11", "2026-12"], 1, "issuer-a"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.months[0].error).toBe(true));
    expect(result.current.months[0].amounts).toBeNull();
    await waitFor(() =>
      expect(result.current.months[1].amounts?.total.debito).toBe(0)
    );
    unmount();
  });
  it("mascara cache e respostas atrasadas ao mudar empresa ou perder permissão", async () => {
    const { wrapper } = setup();
    const { result, rerender, unmount } = renderHook(
      () => useGoodsAssessmentHistory(["2026-12"], 1, "issuer-a"),
      { wrapper },
    );
    await waitFor(() =>
      expect(result.current.months[0].amounts?.cbs.debito).toBe(105)
    );
    let resolve: (value: unknown) => void = () => {};
    state.rpc.mockImplementation(() =>
      new Promise((r) => {
        resolve = r;
      })
    );
    state.key = ["goods-fiscal", "company-b", "user-b"];
    rerender();
    expect(result.current.months[0].amounts).toBeNull();
    state.allowed = false;
    rerender();
    await act(async () => resolve({ data: { groups: [sale] }, error: null }));
    expect(result.current.months[0].amounts).toBeNull();
    unmount();
  });
  it("não consulta quando não autorizado, desabilitado ou com filtro incompleto", () => {
    const { wrapper } = setup();
    state.allowed = false;
    const { rerender, unmount } = renderHook(
      () => useGoodsAssessmentHistory(["2026-12", ""], 1, null, false),
      { wrapper },
    );
    state.allowed = true;
    rerender();
    expect(state.rpc).not.toHaveBeenCalled();
    unmount();
  });
});
