import { afterEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/lib/billing/plans";

vi.mock("@/lib/db", () => ({
  prisma: {
    strategy: { count: vi.fn() },
    usageEvent: { aggregate: vi.fn() },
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

import { prisma } from "@/lib/db";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { trustedNow } from "@/lib/time/clock";
import { getUsageSummary } from "@/lib/billing/quota";

const strategyCount = vi.mocked(prisma.strategy.count);
const aggregate = vi.mocked(prisma.usageEvent.aggregate);
const effective = vi.mocked(getEffectivePlan);
const now = vi.mocked(trustedNow);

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

function summarize() {
  strategyCount.mockResolvedValue(1);
  aggregate.mockImplementation((args) =>
    Promise.resolve({
      _sum: {
        amount:
          (args as { where?: { kind?: string } })?.where?.kind === "deployment"
            ? 2
            : 0,
      },
    }) as never,
  );
}

function deploymentCall() {
  return aggregate.mock.calls.find(
    ([args]) =>
      (args as { where?: { kind?: string } })?.where?.kind === "deployment",
  )?.[0] as
    | { where?: { createdAt?: { gte?: Date } } }
    | undefined;
}

describe("ventana de la cuota de despliegues", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    strategyCount.mockReset();
    aggregate.mockReset();
    effective.mockReset();
    now.mockReset();
  });

  it("en Free cuenta los inicios de hoy y reinicia a medianoche", async () => {
    vi.stubEnv("ORYON_BETA_MODE", "0");
    now.mockResolvedValue(new Date("2026-12-15T12:00:00Z"));
    effective.mockResolvedValue(plan("free") as never);
    summarize();

    const summary = await getUsageSummary("user-1");
    expect(summary.usage.deployments).toBe(2);
    expect(deploymentCall()?.where?.createdAt?.gte).toEqual(
      new Date("2026-12-14T23:00:00.000Z"),
    );
    expect(summary.resets.deployments).toBe("2026-12-15T23:00:00.000Z");
  });

  it("en un plan de pago cuenta el mes completo y reinicia el día 1", async () => {
    vi.stubEnv("ORYON_BETA_MODE", "0");
    now.mockResolvedValue(new Date("2026-12-15T12:00:00Z"));
    effective.mockResolvedValue(plan("pro") as never);
    summarize();

    const summary = await getUsageSummary("user-1");
    expect(summary.usage.deployments).toBe(2);
    expect(deploymentCall()?.where?.createdAt?.gte).toEqual(
      new Date("2026-11-30T23:00:00.000Z"),
    );
    expect(summary.resets.deployments).toBe("2026-12-31T23:00:00.000Z");
  });
});
