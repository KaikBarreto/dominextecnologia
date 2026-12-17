import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProposalAccessGate } from "./ProposalAccessGate";
const auth = vi.hoisted(() => ({
  getSession: vi.fn(), rpc: vi.fn(), signInWithPassword: vi.fn(),
  listener: null as null | ((event: string, session: unknown) => void),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: auth.rpc,
  auth: { getSession: auth.getSession, signInWithPassword: auth.signInWithPassword, onAuthStateChange: vi.fn((listener) => {
    auth.listener = listener; return { data: { subscription: { unsubscribe: vi.fn() } } };
  }) },
} }));
const session = { user: { id: "seller-1" } };
const mount = () => render(<MemoryRouter initialEntries={["/proposta?cliente=Cliente&u=4"]}><ProposalAccessGate><p>Proposta reservada</p></ProposalAccessGate></MemoryRouter>);
function Counter() {
  const [count, setCount] = useState(0);
  return <button type="button" onClick={() => setCount((value) => value + 1)}>Escolhas: {count}</button>;
}
const mountStateful = () => render(<MemoryRouter initialEntries={["/proposta"]}><ProposalAccessGate><Counter /></ProposalAccessGate></MemoryRouter>);
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
beforeEach(() => {
  vi.useFakeTimers(); auth.rpc.mockReset(); auth.getSession.mockReset(); sessionStorage.clear();
  auth.signInWithPassword.mockReset();
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  auth.rpc.mockResolvedValue({ data: true, error: null });
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("Proposal access", () => {
  it("signs in with email and password on the gate itself", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    mount(); await flush();
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    expect(auth.rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: " vendedor@dominex.app " } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "segredo" } });
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    fireEvent.submit(screen.getByRole("button", { name: "Entrar" }).closest("form")!); await flush();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "vendedor@dominex.app", password: "segredo" });
    expect(sessionStorage.getItem("proposal-login-return")).toBe("/proposta?cliente=Cliente&u=4");
    act(() => auth.listener?.("SIGNED_IN", session));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); }); await flush();
    expect(screen.getByText("Proposta reservada")).toBeInTheDocument();
  });
  it("shows the server refusal without leaving the gate", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: { message: "Invalid login credentials" } });
    mount(); await flush();
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "vendedor@dominex.app" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "errada" } });
    fireEvent.submit(screen.getByRole("button", { name: "Entrar" }).closest("form")!); await flush();
    expect(screen.getByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
    expect(sessionStorage.getItem("proposal-login-return")).toBeNull();
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
  });
  it("never submits empty credentials", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null }); mount(); await flush();
    fireEvent.submit(screen.getByRole("button", { name: "Entrar" }).closest("form")!); await flush();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Informe seu e-mail e sua senha.");
  });
  it("does not mount the simulator before server approval", async () => {
    let resolve!: (value: unknown) => void; auth.rpc.mockImplementation(() => new Promise(r => { resolve = r; }));
    mount(); await flush(); expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    await act(async () => resolve({ data: true, error: null }));
    expect(screen.getByText("Proposta reservada")).toBeInTheDocument();
    expect(screen.queryByText("Bloquear proposta")).not.toBeInTheDocument();
  });
  it("denies missing grants and never treats truthy data as permission", async () => {
    auth.rpc.mockResolvedValue({ data: "true", error: null }); mount(); await flush();
    expect(screen.getByText("Acesso não autorizado")).toBeInTheDocument();
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
  });
  it("revokes an open page on the next server recheck", async () => {
    mount(); await flush(); expect(screen.getByText("Proposta reservada")).toBeInTheDocument();
    auth.rpc.mockResolvedValue({ data: false, error: null });
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    expect(screen.getByText("Acesso não autorizado")).toBeInTheDocument();
  });
  it("blocks immediately on logout or account change and ignores in-flight approval", async () => {
    mount(); await flush();
    act(() => auth.listener?.("SIGNED_OUT", null));
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    act(() => auth.listener?.("SIGNED_IN", { user: { id: "seller-2" } }));
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
  });
  it("blocks offline and after a backend error", async () => {
    mount(); await flush(); fireEvent(window, new Event("offline"));
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    auth.rpc.mockResolvedValue({ data: true, error: new Error("offline") });
    fireEvent(window, new Event("online")); await flush();
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
  });
  it("hides content while backgrounded and revalidates before revealing it", async () => {
    mount(); await flush(); Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    fireEvent(document, new Event("visibilitychange")); expect(screen.queryByText("Proposta reservada")).not.toBeVisible();
    auth.rpc.mockResolvedValue({ data: false, error: null });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    fireEvent(document, new Event("visibilitychange")); await flush();
    expect(screen.getByText("Acesso não autorizado")).toBeInTheDocument();
  });
  it("ignores server approval received after logout", async () => {
    let resolve!: (value: unknown) => void; auth.rpc.mockImplementation(() => new Promise(r => { resolve = r; }));
    mount(); await flush();
    act(() => auth.listener?.("SIGNED_OUT", null));
    await act(async () => resolve({ data: true, error: null }));
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
  });
  it("times out and ignores a late server approval", async () => {
    let resolve!: (value: unknown) => void; auth.rpc.mockImplementation(() => new Promise(r => { resolve = r; }));
    mount(); await flush(); await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    await act(async () => resolve({ data: true, error: null }));
    expect(screen.queryByText("Proposta reservada")).not.toBeInTheDocument();
  });
  it("keeps the simulator state when the window regains focus (alt+tab)", async () => {
    mountStateful(); await flush();
    fireEvent.click(screen.getByRole("button", { name: "Escolhas: 0" }));
    fireEvent.click(screen.getByRole("button", { name: "Escolhas: 1" }));
    fireEvent(window, new Event("blur"));
    fireEvent(window, new Event("focus"));
    expect(screen.getByRole("button", { name: "Escolhas: 2" })).toBeVisible();
    await flush();
    expect(screen.getByRole("button", { name: "Escolhas: 2" })).toBeVisible();
  });
  it("keeps the simulator state across a hidden tab and reveals it after the recheck", async () => {
    mountStateful(); await flush();
    fireEvent.click(screen.getByRole("button", { name: "Escolhas: 0" }));
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    fireEvent(document, new Event("visibilitychange"));
    expect(screen.getByText("Escolhas: 1")).not.toBeVisible();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    fireEvent(document, new Event("visibilitychange")); await flush();
    expect(screen.getByRole("button", { name: "Escolhas: 1" })).toBeVisible();
  });
});
