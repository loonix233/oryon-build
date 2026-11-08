import { z } from 'zod';

/** Tipos de plantillas disponibles */
export const TemplateTypeSchema = z.enum([
  'single-strategy',
  'portfolio',
  'signal-service',
  'lead-magnet',
]);

/** Tipos de secciones disponibles */
export const SectionTypeSchema = z.enum([
  'hero',
  'strategy-card',
  'metrics-table',
  'equity-chart',
  'trade-list',
  'testimonials',
  'faq',
  'cta',
  'custom-html',
]);

/** Esquemas de datos por tipo de sección */

export const HeroDataSchema = z.object({
  headline: z.string().min(1),
  subheadline: z.string().optional(),
  ctaText: z.string().optional(),
  ctaLink: z.string().optional(),
  backgroundImage: z.string().optional(),
  showTrustBadges: z.boolean().default(false),
});

export const StrategyCardDataSchema = z.object({
  strategyId: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  metrics: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
    })
  ).default([]),
  showEquityChart: z.boolean().default(true),
  showParameters: z.boolean().default(false),
});

export const MetricsTableDataSchema = z.object({
  strategyId: z.string().optional(),
  metrics: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      tooltip: z.string().optional(),
    })
  ).default([]),
  columns: z.number().min(1).max(4).default(2),
});

export const EquityChartDataSchema = z.object({
  strategyId: z.string().optional(),
  chartType: z.enum(['equity', 'drawdown', 'rolling']).default('equity'),
  period: z.enum(['1m', '3m', '6m', '1y', 'all']).default('all'),
  height: z.number().default(300),
  showBenchmark: z.boolean().default(false),
});

export const TradeListDataSchema = z.object({
  strategyId: z.string().optional(),
  maxTrades: z.number().default(50),
  showFilters: z.boolean().default(true),
  columns: z.array(z.string()).default(['date', 'symbol', 'side', 'entry', 'exit', 'pnl']),
});

export const TestimonialSchema = z.object({
  name: z.string(),
  role: z.string().optional(),
  avatar: z.string().optional(),
  content: z.string(),
  rating: z.number().min(1).max(5).default(5),
});

export const TestimonialsDataSchema = z.object({
  testimonials: z.array(TestimonialSchema).default([]),
  layout: z.enum(['grid', 'carousel', 'list']).default('grid'),
});

export const FaqItemSchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const FaqDataSchema = z.object({
  items: z.array(FaqItemSchema).default([]),
  layout: z.enum(['accordion', 'list']).default('accordion'),
});

export const CtaDataSchema = z.object({
  headline: z.string(),
  subheadline: z.string().optional(),
  primaryButton: z.object({
    text: z.string(),
    link: z.string(),
  }),
  secondaryButton: z.object({
    text: z.string(),
    link: z.string(),
  }).optional(),
  backgroundColor: z.string().optional(),
});

export const CustomHtmlDataSchema = z.object({
  html: z.string(),
});

/** Unión de todos los esquemas de datos de sección */
export const SectionDataSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hero'), data: HeroDataSchema }),
  z.object({ type: z.literal('strategy-card'), data: StrategyCardDataSchema }),
  z.object({ type: z.literal('metrics-table'), data: MetricsTableDataSchema }),
  z.object({ type: z.literal('equity-chart'), data: EquityChartDataSchema }),
  z.object({ type: z.literal('trade-list'), data: TradeListDataSchema }),
  z.object({ type: z.literal('testimonials'), data: TestimonialsDataSchema }),
  z.object({ type: z.literal('faq'), data: FaqDataSchema }),
  z.object({ type: z.literal('cta'), data: CtaDataSchema }),
  z.object({ type: z.literal('custom-html'), data: CustomHtmlDataSchema }),
]);

/** Esquema de una sección completa */
export const SectionSchema = z.object({
  id: z.string(),
  type: SectionTypeSchema,
  data: z.unknown(), // Validado por SectionDataSchema según type
  order: z.number().default(0),
  enabled: z.boolean().default(true),
});

/** Configuración de la página */
export const PageSettingsSchema = z.object({
  seo: z.object({
    title: z.string().default(''),
    description: z.string().default(''),
    ogImage: z.string().optional(),
    ogType: z.enum(['website', 'article']).default('website'),
    twitterCard: z.enum(['summary', 'summary_large_image']).default('summary_large_image'),
  }).default(() => ({
    title: '',
    description: '',
    ogType: 'website' as const,
    twitterCard: 'summary_large_image' as const,
  })),
  analytics: z.object({
    plausibleDomain: z.string().optional(),
    gaMeasurementId: z.string().optional(),
    customScripts: z.string().optional(),
  }).default(() => ({})),
  domain: z.string().optional(),
  favicon: z.string().optional(),
  theme: z.object({
    primaryColor: z.string().default('#10b981'),
    secondaryColor: z.string().default('#64748b'),
    fontFamily: z.enum(['inter', 'roboto', 'poppins', 'system']).default('inter'),
    borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'full']).default('md'),
  }).default(() => ({
    primaryColor: '#10b981',
    secondaryColor: '#64748b',
    fontFamily: 'inter' as const,
    borderRadius: 'md' as const,
  })),
});

/** Esquema completo de la página */
export const PageSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  template: TemplateTypeSchema,
  sections: z.array(SectionSchema).default([]),
  settings: PageSettingsSchema.default(() => ({
    seo: { title: '', description: '', ogType: 'website' as const, twitterCard: 'summary_large_image' as const },
    analytics: {},
    theme: { primaryColor: '#10b981', secondaryColor: '#64748b', fontFamily: 'inter' as const, borderRadius: 'md' as const },
  })),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
  publishedAt: z.date().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

/** Tipos TypeScript inferidos */
export type TemplateType = z.infer<typeof TemplateTypeSchema>;
export type SectionType = z.infer<typeof SectionTypeSchema>;

export type HeroData = z.infer<typeof HeroDataSchema>;
export type StrategyCardData = z.infer<typeof StrategyCardDataSchema>;
export type MetricsTableData = z.infer<typeof MetricsTableDataSchema>;
export type EquityChartData = z.infer<typeof EquityChartDataSchema>;
export type TradeListData = z.infer<typeof TradeListDataSchema>;
export type Testimonial = z.infer<typeof TestimonialSchema>;
export type TestimonialsData = z.infer<typeof TestimonialsDataSchema>;
export type FaqItem = z.infer<typeof FaqItemSchema>;
export type FaqData = z.infer<typeof FaqDataSchema>;
export type CtaData = z.infer<typeof CtaDataSchema>;
export type CustomHtmlData = z.infer<typeof CustomHtmlDataSchema>;

export type SectionData = z.infer<typeof SectionDataSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type PageSettings = z.infer<typeof PageSettingsSchema>;
export type Page = z.infer<typeof PageSchema>;

/** Validador de sección por tipo */
export function validateSectionData(type: SectionType, data: unknown): SectionData {
  return SectionDataSchema.parse({ type, data });
}

/** Validador de página completa */
export function validatePage(page: unknown): Page {
  return PageSchema.parse(page);
}

/** Genera ID único */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Crea una sección vacía por tipo */
export function createEmptySection(type: SectionType): Section {
  const emptyData: Record<SectionType, SectionData['data']> = {
    hero: { headline: '', subheadline: '', ctaText: '', ctaLink: '', backgroundImage: '', showTrustBadges: false },
    'strategy-card': { strategyId: '', title: '', description: '', metrics: [], showEquityChart: true, showParameters: false },
    'metrics-table': { strategyId: '', metrics: [], columns: 2 },
    'equity-chart': { strategyId: '', chartType: 'equity', period: 'all', height: 300, showBenchmark: false },
    'trade-list': { strategyId: '', maxTrades: 50, showFilters: true, columns: ['date', 'symbol', 'side', 'entry', 'exit', 'pnl'] },
    testimonials: { testimonials: [], layout: 'grid' },
    faq: { items: [], layout: 'accordion' },
    cta: { headline: '', subheadline: '', primaryButton: { text: '', link: '' }, secondaryButton: undefined, backgroundColor: '' },
    'custom-html': { html: '' },
  };

  return {
    id: generateId(),
    type,
    data: emptyData[type],
    order: 0,
    enabled: true,
  };
}

/** Plantillas predefinidas */
export const TEMPLATES: Record<TemplateType, { name: string; description: string; sections: Section[] }> = {
  'single-strategy': {
    name: 'Single Strategy',
    description: 'Vende una estrategia individual con métricas, equity curve y trades',
    sections: [
      createEmptySection('hero'),
      createEmptySection('strategy-card'),
      createEmptySection('metrics-table'),
      createEmptySection('equity-chart'),
      createEmptySection('trade-list'),
      createEmptySection('faq'),
      createEmptySection('cta'),
    ].map((s, i) => ({ ...s, order: i })),
  },
  portfolio: {
    name: 'Portfolio',
    description: 'Vende un bundle de estrategias con tabla comparativa',
    sections: [
      createEmptySection('hero'),
      createEmptySection('metrics-table'),
      createEmptySection('strategy-card'),
      createEmptySection('strategy-card'),
      createEmptySection('equity-chart'),
      createEmptySection('cta'),
    ].map((s, i) => ({ ...s, order: i })),
  },
  'signal-service': {
    name: 'Signal Service',
    description: 'Servicio de copy trading / señales con tiers de suscripción',
    sections: [
      createEmptySection('hero'),
      createEmptySection('metrics-table'),
      createEmptySection('equity-chart'),
      createEmptySection('testimonials'),
      createEmptySection('faq'),
      createEmptySection('cta'),
    ].map((s, i) => ({ ...s, order: i })),
  },
  'lead-magnet': {
    name: 'Lead Magnet',
    description: 'Captura leads con guía gratis y upsell a estrategia',
    sections: [
      createEmptySection('hero'),
      createEmptySection('custom-html'),
      createEmptySection('custom-html'),
      createEmptySection('strategy-card'),
      createEmptySection('cta'),
    ].map((s, i) => ({ ...s, order: i })),
  },
};