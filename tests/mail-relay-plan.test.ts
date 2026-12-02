import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/runner/auth", () => ({
  authorizeRunner: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  prisma: { user: { findUnique: vi.fn() } },
}));
vi.mock("@/lib/auth/operator", () => ({
  isOperatorUser: vi.fn(),
}));
vi.mock("@/lib/billing/subscription", () => ({
  getEffectivePlan: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({
  limitUserAction: vi.fn(async () => null),
}));
vi.mock("@/lib/email/mailer", () => ({
  sendEmail: vi.fn(async () => "resend"),
}));
vi.mock("@/lib/email/settings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email/settings")>();
  return { ...actual, resolveMailConfig: vi.fn() };
});
vi.mock("@/lib/billing/plans", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/plans")>();
  return { ...actual, betaMode: vi.fn() };
});

import { PLANS, betaMode } from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { isOperatorUser } from "@/lib/auth/operator";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/mailer";
import { resolveMailConfig } from "@/lib/email/settings";
import { authorizeRunner } from "@/lib/runner/auth";
import { POST } from "@/app/api/mail/relay/route";

const authorized = vi.mocked(authorizeRunner);
const effective = vi.mocked(getEffectivePlan);
const beta = vi.mocked(betaMode);
const mailer = vi.mocked(sendEmail);
const config = vi.mocked(resolveMailConfig);
const operator = vi.mocked(isOperatorUser);
const findUser = vi.mocked(prisma.user.findUnique);

function plan(id: "free" | "pro") {
  return {
    planId: id,
    plan: PLANS.find((item) => item.id === id)!,
    status: "active",
    stripeCustomerId: "",
    stripeSubscriptionId: "",
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    managedByTeam: false,
  };
}

function request() {
  return new Request("https://app.example/api/mail/relay", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      to: "cliente@ejemplo.com",
      subject: "Aviso de Oryon",
      text: "Hola",
      html: "<p>Hola</p>",
    }),
  });
}

afterEach(() => {
  authorized.mockReset();
  effective.mockReset();
  beta.mockReset();
  mailer.mockClear();
  config.mockReset();
  operator.mockReset();
  findUser.mockReset();
});

describe("relay de correo de la app", () => {
  it("bloquea a una cuenta Free fuera de beta", async () => {
    authorized.mockResolvedValue({ ok: true, userId: "user-1" } as never);
    effective.mockResolvedValue(plan("free") as never);
    beta.mockReturnValue(false);
    findUser.mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
    } as never);
    operator.mockResolvedValue(false);
    config.mockResolvedValue({
      provider: "resend",
      source: "env",
      from: "Oryon <no-reply@oryonai.es>",
      recipient: "oryon.help@outlook.com",
    } as never);

    const response = await POST(request());
    expect(response.status).toBe(402);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toMatch(/planes de pago/);
    expect(mailer).not.toHaveBeenCalled();
  });

  it("deja enviar al operador aunque su cuenta sea Free", async () => {
    authorized.mockResolvedValue({ ok: true, userId: "user-1" } as never);
    effective.mockResolvedValue(plan("free") as never);
    beta.mockReturnValue(false);
    findUser.mockResolvedValue({
      id: "user-1",
      email: "owner@example.com",
    } as never);
    operator.mockResolvedValue(true);
    config.mockResolvedValue({
      provider: "resend",
      source: "env",
      from: "Oryon <no-reply@oryonai.es>",
      recipient: "oryon.help@outlook.com",
    } as never);

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mailer).toHaveBeenCalledOnce();
  });

  it("permite enviar a una cuenta Pro", async () => {
    authorized.mockResolvedValue({ ok: true, userId: "user-1" } as never);
    effective.mockResolvedValue(plan("pro") as never);
    beta.mockReturnValue(false);
    config.mockResolvedValue({
      provider: "resend",
      source: "env",
      from: "Oryon <no-reply@oryonai.es>",
      recipient: "oryon.help@outlook.com",
    } as never);

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mailer).toHaveBeenCalledOnce();
  });

  it("en beta deja pasar a Free porque todavía no se puede pagar", async () => {
    authorized.mockResolvedValue({ ok: true, userId: "user-1" } as never);
    effective.mockResolvedValue(plan("free") as never);
    beta.mockReturnValue(true);
    config.mockResolvedValue({
      provider: "resend",
      source: "env",
      from: "Oryon <no-reply@oryonai.es>",
      recipient: "oryon.help@outlook.com",
    } as never);

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mailer).toHaveBeenCalledOnce();
    expect(effective).not.toHaveBeenCalled();
  });
});
