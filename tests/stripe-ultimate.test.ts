import { afterEach, describe, expect, it, vi } from "vitest";

const saved = { ...process.env };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  if (saved.STRIPE_SECRET_KEY === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = saved.STRIPE_SECRET_KEY;
});

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("checkout de Ultimate", () => {
  it("crea el precio de 25 USD la primera vez y lo reutiliza", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
    const calls: Array<{ url: string; body?: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: init?.body ? String(init.body) : undefined });
      if (url.includes("/prices?")) return json({ data: [] });
      if (url.endsWith("/prices") && init?.method === "POST") {
        return json({ id: "price_ultimate_test" });
      }
      if (url.endsWith("/checkout/sessions")) {
        return json({ url: "https://checkout.stripe.com/c/pay/test" });
      }
      throw new Error(`URL no esperada: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const { createCheckoutSession } = await import("@/lib/billing/stripe");
    const url = await createCheckoutSession({
      plan: "ultimate",
      userId: "user-1",
      email: "persona@example.com",
      origin: "https://oryon.example",
      termsVersion: "2026-11-01",
    });

    expect(url).toBe("https://checkout.stripe.com/c/pay/test");

    const created = calls.find(
      (call) => call.url.endsWith("/prices") && call.body?.includes("lookup_key"),
    );
    expect(created?.body).toContain("unit_amount=3000");
    expect(created?.body).toContain("currency=eur");
    expect(created?.body).toContain("lookup_key=oryon_ultimate_eur_monthly");
    expect(created?.body).toContain("recurring%5Binterval%5D=month");

    const session = calls.find((call) => call.url.endsWith("/checkout/sessions"));
    expect(session?.body).toContain("line_items%5B0%5D%5Bprice%5D=price_ultimate_test");
    expect(session?.body).toContain("metadata%5Bplan%5D=ultimate");
  });
});
