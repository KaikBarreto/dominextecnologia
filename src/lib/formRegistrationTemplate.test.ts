import { describe, expect, it } from "vitest";
import { REGISTRATION_MODES } from "./formRegistration";
import { prepareRegistrationTemplate, type RegistrationQuestion } from "./formRegistrationTemplate";

const blank = { questions: [], mapping: {} };
const question = (patch: Partial<RegistrationQuestion> = {}): RegistrationQuestion => ({ id: crypto.randomUUID(), label: "Observações da equipe", type: "textarea", description: "", required: false, options: [], ...patch });

describe("registration form templates", () => {
  for (const mode of Object.keys(REGISTRATION_MODES).filter(mode => mode !== "none")) {
    it(`prepares ${mode} with valid links and optional attachments`, () => {
      const result = prepareRegistrationTemplate({ mode, ...blank });
      for (const field of REGISTRATION_MODES[mode].fields) {
        const linked = result.questions.find(q => q.id === result.mapping[field.key]);
        expect(linked, field.key).toBeDefined();
        expect(linked?.required).toBe(!!field.required);
        if (field.options) expect(linked?.options).toEqual(field.options);
      }
      expect(result.questions.some(q => q.type === "file" && !q.required)).toBe(true);
      expect(Object.keys(result.mapping)).toHaveLength(REGISTRATION_MODES[mode].fields.length);
    });
  }
  it("does not duplicate questions or change their IDs when completing again", () => {
    const first = prepareRegistrationTemplate({ mode: "supplier", ...blank });
    const again = prepareRegistrationTemplate({ mode: "supplier", ...first });
    expect(again).toEqual(first);
  });
  it("reuses user questions and promotes a mapped required field", () => {
    const name = question({ label: "Nome completo ou razão social", type: "text" });
    const custom = question();
    const result = prepareRegistrationTemplate({ mode: "supplier", questions: [name, custom], mapping: {} });
    expect(result.mapping["partner.name"]).toBe(name.id);
    expect(result.questions.find(q => q.id === name.id)?.required).toBe(true);
    expect(result.questions.find(q => q.id === custom.id)).toEqual(custom);
    expect(result.generated[name.id]).toBeUndefined();
  });
  it("preserves user questions when switching to receive answers only", () => {
    const first = prepareRegistrationTemplate({ mode: "supplier", ...blank });
    const plain = prepareRegistrationTemplate({ mode: "none", ...first });
    expect(plain.questions).toEqual(first.questions);
    expect(plain.mapping).toEqual({});
  });
  it("never deletes previously saved questions when selecting a different action", () => {
    const existing = question({ label: "Nome completo ou razão social", type: "text" });
    const result = prepareRegistrationTemplate({ mode: "supplier", questions: [existing], mapping: {} });
    expect(result.questions.find(q => q.id === existing.id)).toBeDefined();
  });
  it("recreates a removed question and repairs stale mapping", () => {
    const first = prepareRegistrationTemplate({ mode: "supplier", ...blank });
    const oldId = first.mapping["partner.name"];
    const next = prepareRegistrationTemplate({ mode: "supplier", ...first, questions: first.questions.filter(q => q.id !== oldId) });
    expect(next.mapping["partner.name"]).not.toBe(oldId);
    expect(next.questions).toHaveLength(first.questions.length);
  });
  it("allows partial updates by default and does not map files to scalar fields", () => {
    const first = prepareRegistrationTemplate({ mode: "supplier", ...blank });
    const next = prepareRegistrationTemplate({ mode: "update_customer", ...first });
    expect(next.questions.every(q => !q.required)).toBe(true);
    expect(next.questions.filter(q => q.type === "file")).toHaveLength(1);
    expect(Object.values(next.mapping).every(id => next.questions.find(q => q.id === id)?.type !== "file")).toBe(true);
  });
});
