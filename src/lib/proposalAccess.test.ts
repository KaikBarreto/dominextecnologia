import { beforeEach, expect, it, vi } from "vitest";
import { proposalLoginDestination, rememberProposalReturnTo, clearProposalReturnTo } from "./proposalAccess";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
beforeEach(() => sessionStorage.clear());
it("preserves proposal parameters across login, then clears the return", () => {
  rememberProposalReturnTo("/proposta?cliente=ABC&u=4#detalhes");
  expect(proposalLoginDestination("/admin")).toBe("/proposta?cliente=ABC&u=4#detalhes");
  expect(proposalLoginDestination("/force-password-change")).toBe("/force-password-change");
  clearProposalReturnTo(); expect(proposalLoginDestination("/admin")).toBe("/admin");
});
it("rejects external URLs and unrelated paths even if storage was tampered with", () => {
  for (const value of ["//attacker.test", "https://attacker.test/proposta", "/admin", "/proposta/other", "/proposta-evil"]) {
    rememberProposalReturnTo(value); expect(proposalLoginDestination("/admin")).toBe("/admin");
    sessionStorage.setItem("proposal-login-return", value); expect(proposalLoginDestination("/admin")).toBe("/admin"); clearProposalReturnTo();
  }
});
