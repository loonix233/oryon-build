import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/lib/billing/plans";

vi.mock("@/lib/db", () => ({
  prisma: {
    strategy: { count: vi.fn() },
    usageEvent: {
      aggregate: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));
vi.mock("@/lib/billing/schema", () => ({
  ensureBillingSchema: vi.fn(async () => undefined),
}));
vi.mock("@/lib/billing/subscription", () => ({
  getEffectivePlan: vi.fn(),
}));
vi.mock("@/lib/time/clock", () => ({
  trustedNow: vi.fn(),
}));
vi.mock("@/lib/runner/device", () => ({
  DEFAULT_RUNNER_URL: "https://oryonai.es",
  isPaired: (credentials: { token: string }) =>
    credentials.token.length >= 24,
  readRunnerCredentials: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { trustedNow } from "@/lib/time/clock";
import { readRunnerCredentials } from "@/lib/runner/device";
import {
  checkQuota,
  consumeQuota,
  scopedUsageKey,
} from "@/lib/billing/quota";

const aggregate = vi.mocked(prisma.usageEvent.aggregate);
const findUnique = vi.mocked(prisma.usageEvent.findUnique);
const create = vi.mocked(prisma.usageEvent.create);
const strategyCount = vi.mocked(prisma.strategy.count);
const effective = vi.mocked(getEffectivePlan);
const now = vi.mocked(trustedNow);
const credentials = vi.mocked(readRunnerCredentials);

function plan(id: "free" | "pro") {
  const found = PLANS.find((item) => item.id === id)!;
  return {
    planId: id,
    plan: found,
    status: "active",
    stripeCustomerId: "",
    stripeSubscriptionId: "",
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    managedByTeam: false,
  };
}

beforeEach(() => {
  vi.stubEnv("ORYON_BETA_MODE", "0");
  now.mockResolvedValue(new Date("2026-12-15T12:00:00Z"));
  effective.mockResolvedValue(plan("free") as never);
  strategyCount.mockResolvedValue(0);
  aggregate.mockResolvedValue({ _sum: { amount: 0 } } as never);
  credentials.mockResolvedValue({
    url: "https://oryonai.es",
    token: "token-de-prueba-con-mas-de-24-caracteres",
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  aggregate.mockReset();
  findUnique.mockReset();
  create.mockReset();
  strategyCount.mockReset();
  effective.mockReset();
  now.mockReset();
  credentials.mockReset();
});

describe("cuota de escritorio verificada por la web", () => {
  it("bloquea si no hay conexión con el servidor", async () => {
    vi.stubEnv("ORYON_DESKTOP", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("sin red");
      }),
    );

    const result = await checkQuota("local-user", "deployments", 1);
    expect(result.allowed).toBe(false);
    expect(result.offline).toBe(true);
    expect(result.message).toMatch(/No se pudo verificar tu plan/);
  });

  it("bloquea el consumo si no hay conexión, aunque la base local esté vacía", async () => {
    vi.stubEnv("ORYON_DESKTOP", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("sin red");
      }),
    );

    const result = await consumeQuota(
      "local-user",
      "deployments",
      1,
      "deployment:abc",
    );
    expect(result.allowed).toBe(false);
    expect(result.offline).toBe(true);
    // La SQLite local no se toca: la autoridad es la web.
    expect(create).not.toHaveBeenCalled();
  });

  it("acepta la decisión del servidor al consumir", async () => {
    vi.stubEnv("ORYON_DESKTOP", "1");
    const check = {
      allowed: true,
      planId: "free",
      plan: plan("free").plan,
      key: "deployments",
      limit: 2,
      used: 1,
      resetAt: "2026-12-15T23:00:00.000Z",
      remainingMs: 3_600_000,
      beta: false,
      message: "",
    };
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ ok: true, check }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await consumeQuota(
      "local-user",
      "deployments",
      1,
      "deployment:abc",
    );
    expect(result).toEqual(check);
    expect(create).not.toHaveBeenCalled();

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://oryonai.es/api/runner/quota");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({
      mode: "reserve",
      key: "deployments",
      amount: 1,
      eventKey: "deployment:abc",
    });
  });
});

describe("cuota de la web", () => {
  it("reiniciar un despliegue ya contado no gasta otra plaza", async () => {
    // Sin ORYON_DESKTOP: se ejecuta en el servidor.
    findUnique.mockResolvedValue({ id: "uso-1" } as never);

    const result = await consumeQuota(
      "user-1",
      "deployments",
      1,
      "deployment:abc",
    );

    expect(result.allowed).toBe(true);
    expect(findUnique).toHaveBeenCalledWith({
      where: {
        eventKey: scopedUsageKey("user-1", "deployment", "deployment:abc"),
      },
      select: { id: true },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("un consumo nuevo se registra con su clave idempotente", async () => {
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "uso-2" } as never);

    const result = await consumeQuota(
      "user-1",
      "deployments",
      1,
      "deployment:nuevo",
    );

    expect(result.allowed).toBe(true);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        kind: "deployment",
        amount: 1,
        eventKey: scopedUsageKey(
          "user-1",
          "deployment",
          "deployment:nuevo",
        ),
      }),
    });
  });
});
