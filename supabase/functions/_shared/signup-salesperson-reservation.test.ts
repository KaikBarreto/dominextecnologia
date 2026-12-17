// deno test supabase/functions/_shared/signup-salesperson-reservation.test.ts
//
// Trava a fronteira pública da reserva de vendedor: o token aceito do cliente
// tem formato fechado, o site recebe só primeiro nome + WhatsApp normalizado e
// a UTM persistida não carrega o valor do clique nem campos desconhecidos.
import { assert, assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  generateReservationToken,
  hashReservationToken,
  isValidReservationToken,
  publicSalespersonName,
  reservationTokenHashFromBody,
  sanitizeReservationUtm,
  toWhatsAppDigits,
} from "./signup-salesperson-reservation.ts";

Deno.test("token gerado é válido, único e com hash hex de 64 caracteres", async () => {
  const a = generateReservationToken();
  const b = generateReservationToken();
  assert(isValidReservationToken(a));
  assertNotEquals(a, b);
  assert(/^[0-9a-f]{64}$/.test(await hashReservationToken(a)));
  assertEquals(await hashReservationToken(a), await hashReservationToken(a));
});

Deno.test("token fora do formato é ignorado (cai no rodízio normal)", async () => {
  for (const value of [null, undefined, 123, "", "abc", "a".repeat(44), "x".repeat(42) + "!", { token: "x" }]) {
    assertEquals(isValidReservationToken(value), false);
    assertEquals(await reservationTokenHashFromBody(value), null);
  }
});

Deno.test("WhatsApp do vendedor sai só com dígitos e DDI 55", () => {
  assertEquals(toWhatsAppDigits("(21) 96688-5044"), "5521966885044");
  assertEquals(toWhatsAppDigits("+55 21 96688-5044"), "5521966885044");
  assertEquals(toWhatsAppDigits("123"), null);
  assertEquals(toWhatsAppDigits(null), null);
});

Deno.test("site público recebe apenas o primeiro nome", () => {
  assertEquals(publicSalespersonName("  Maria Souza Lima "), "Maria");
  assertEquals(publicSalespersonName(""), null);
  assertEquals(publicSalespersonName(undefined), null);
});

Deno.test("UTM aceita só chaves conhecidas e não guarda o fbclid", () => {
  assertEquals(
    sanitizeReservationUtm({
      utm_source: " meta ",
      utm_medium: "cpc",
      utm_campaign: "dom_cadastro_dez26",
      utm_content: "pmoc_reel\n",
      email: "pessoa@example.com",
      fbclid: "IwAR-ficticio",
      has_fbclid: true,
    }),
    {
      utm_source: "meta",
      utm_medium: "cpc",
      utm_campaign: "dom_cadastro_dez26",
      utm_content: "pmoc_reel",
      has_fbclid: true,
    },
  );
  assertEquals(sanitizeReservationUtm(["x"]), {});
  assertEquals(sanitizeReservationUtm(null), {});
});
