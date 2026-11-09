import { z } from "zod";

export const createMonitorSchema = z.object({
  strategyId: z.string().min(1),
  versionId: z.string().min(1).optional(),
  name: z.string().trim().max(120).optional(),
  frequency: z.enum(["daily", "weekly"]).default("daily"),
  hourUtc: z.number().int().min(0).max(23).default(7),
  weekday: z.number().int().min(1).max(7).default(1),
  dataSource: z.enum(["real", "synthetic"]).default("real"),
  bars: z.number().int().min(100).max(20_000).default(1_500),
  alertOnRegimeChange: z.boolean().default(true),
  maxDrawdownPct: z.number().min(0).max(100).default(0),
  minNetProfitPct: z.number().min(-100).max(1_000).nullable().default(null),
  minWinRatePct: z.number().min(0).max(100).nullable().default(null),
});

export const updateMonitorSchema = z.object({
  name: z.string().trim().max(120).optional(),
  enabled: z.boolean().optional(),
  frequency: z.enum(["daily", "weekly"]).optional(),
  hourUtc: z.number().int().min(0).max(23).optional(),
  weekday: z.number().int().min(1).max(7).optional(),
  dataSource: z.enum(["real", "synthetic"]).optional(),
  bars: z.number().int().min(100).max(20_000).optional(),
  alertOnRegimeChange: z.boolean().optional(),
  maxDrawdownPct: z.number().min(0).max(100).optional(),
  minNetProfitPct: z.number().min(-100).max(1_000).nullable().optional(),
  minWinRatePct: z.number().min(0).max(100).nullable().optional(),
});

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;
