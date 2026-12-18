// deno test supabase/functions/_shared/signup-lead.test.ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { normalizeLeadPhone, sanitizeSignupLeadInput } from "./signup-lead.ts";

const token = "A".repeat(43);

Deno.test("WhatsApp brasileiro: aceita com ou sem DDI e recusa número incompleto", () => {
  assertEquals(normalizeLeadPhone("(21) 98765-4321", "BR"), "21987654321");
  assertEquals(normalizeLeadPhone("+55 21 98765-4321", "BR"), "21987654321");
  assertEquals(normalizeLeadPhone("(21) 98765-43", "BR"), null);
  assertEquals(normalizeLeadPhone("(00) 98765-4321", "BR"), null);
  assertEquals(normalizeLeadPhone("+351 912 345 678", "PT"), "351912345678");
});

Deno.test("sem token ou WhatsApp válido não existe registro", () => {
  assertEquals(sanitizeSignupLeadInput({ token, phone: "123" }), null);
  assertEquals(sanitizeSignupLeadInput({ token: "x", phone: "21987654321" }), null);
});

Deno.test("campo incompleto vira null em vez de gravar texto parcial", () => {
  assertEquals(
    sanitizeSignupLeadInput({
      token,
      phone: "21987654321",
      contact_name: "J",
      email: "maria@exem",
      company_name: " Clima Frio  Ltda ",
      stage: "qualquer",
    }),
    {
      token,
      phone: "21987654321",
      countryCode: "BR",
      contactName: null,
      email: null,
      companyName: "Clima Frio Ltda",
      stage: "whatsapp",
    },
  );
});
