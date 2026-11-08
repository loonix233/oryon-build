import type { SectionType, Section, HeroData, StrategyCardData, MetricsTableData, EquityChartData, TradeListData, TestimonialsData, FaqData, CtaData, CustomHtmlData } from './schema';
import { HeroSection } from '@/components/builder/components/HeroSection';
import { StrategyCardSection } from '@/components/builder/components/StrategyCardSection';
import { MetricsTableSection } from '@/components/builder/components/MetricsTableSection';
import { EquityChartSection } from '@/components/builder/components/EquityChartSection';
import { TradeListSection } from '@/components/builder/components/TradeListSection';
import { TestimonialsSection } from '@/components/builder/components/TestimonialsSection';
import { FaqSection } from '@/components/builder/components/FaqSection';
import { CtaSection } from '@/components/builder/components/CtaSection';
import { CustomHtmlSection } from '@/components/builder/components/CustomHtmlSection';

export interface SectionComponentProps<T = any> {
  data: T;
  isEditing?: boolean;
  onUpdate?: (data: T) => void;
}

export interface SectionRegistryEntry {
  type: SectionType;
  label: string;
  icon: React.ReactNode;
  description: string;
  component: React.ComponentType<any>;
  defaultData: HeroData | StrategyCardData | MetricsTableData | EquityChartData | TradeListData | TestimonialsData | FaqData | CtaData | CustomHtmlData;
  category: 'content' | 'trading' | 'social' | 'conversion' | 'advanced';
}

export const SECTION_REGISTRY: SectionRegistryEntry[] = [
  {
    type: 'hero',
    label: 'Hero',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M9 9h6M9 13h4M9 17h2" />
      </svg>
    ),
    description: 'Sección principal con headline, subheadline y CTA',
    component: HeroSection,
    defaultData: { headline: '', subheadline: '', ctaText: '', ctaLink: '', backgroundImage: '', showTrustBadges: false },
    category: 'content',
  },
  {
    type: 'strategy-card',
    label: 'Strategy Card',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M6 8h12M6 12h10M6 16h8" />
      </svg>
    ),
    description: 'Tarjeta de estrategia con métricas y equity curve',
    component: StrategyCardSection,
    defaultData: { strategyId: '', title: '', description: '', metrics: [], showEquityChart: true, showParameters: false },
    category: 'trading',
  },
  {
    type: 'metrics-table',
    label: 'Metrics Table',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <table>
          <thead><tr><th>A</th><th>B</th></tr></thead>
          <tbody><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></tbody>
        </table>
      </svg>
    ),
    description: 'Tabla de métricas clave de la estrategia',
    component: MetricsTableSection,
    defaultData: { strategyId: '', metrics: [], columns: 2 },
    category: 'trading',
  },
  {
    type: 'equity-chart',
    label: 'Equity Chart',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="3 18 7 12 11 14 15 8 19 4" />
      </svg>
    ),
    description: 'Gráfico de equity curve, drawdown o rolling returns',
    component: EquityChartSection,
    defaultData: { strategyId: '', chartType: 'equity', period: 'all', height: 300, showBenchmark: false },
    category: 'trading',
  },
  {
    type: 'trade-list',
    label: 'Trade List',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 3h18v18H3z" />
        <path d="M3 9h18M9 3v18" />
      </svg>
    ),
    description: 'Lista de trades históricos con filtros',
    component: TradeListSection,
    defaultData: { strategyId: '', maxTrades: 50, showFilters: true, columns: ['date', 'symbol', 'side', 'entry', 'exit', 'pnl'] },
    category: 'trading',
  },
  {
    type: 'testimonials',
    label: 'Testimonials',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 21c3 0 7-13 10-13 3 0 7 13 10 13" />
        <circle cx="9" cy="9" r="2" />
        <circle cx="15" cy="9" r="2" />
      </svg>
    ),
    description: 'Testimonios de clientes en grid, carousel o lista',
    component: TestimonialsSection,
    defaultData: { testimonials: [], layout: 'grid' },
    category: 'social',
  },
  {
    type: 'faq',
    label: 'FAQ',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
    description: 'Preguntas frecuentes en acordeón o lista',
    component: FaqSection,
    defaultData: { items: [], layout: 'accordion' },
    category: 'content',
  },
  {
    type: 'cta',
    label: 'Call to Action',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="7" width="20" height="10" rx="2" />
        <path d="M10 12h4M12 10v4" />
      </svg>
    ),
    description: 'Sección de conversión con botones principales',
    component: CtaSection,
    defaultData: { headline: '', subheadline: '', primaryButton: { text: '', link: '' }, secondaryButton: undefined, backgroundColor: '' },
    category: 'conversion',
  },
  {
    type: 'custom-html',
    label: 'Custom HTML',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8 4v16M12 4v16M16 4v16" />
        <path d="M4 8h16M4 16h16" />
      </svg>
    ),
    description: 'Inserta HTML personalizado (avanzado)',
    component: CustomHtmlSection,
    defaultData: { html: '' },
    category: 'advanced',
  },
];

export function getSectionEntry(type: SectionType): SectionRegistryEntry | undefined {
  return SECTION_REGISTRY.find(entry => entry.type === type);
}

export function getSectionsByCategory(category: SectionRegistryEntry['category']): SectionRegistryEntry[] {
  return SECTION_REGISTRY.filter(entry => entry.category === category);
}

export function createSectionFromType(type: SectionType): Section {
  const entry = getSectionEntry(type);
  if (!entry) throw new Error(`Unknown section type: ${type}`);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    type,
    data: entry.defaultData,
    order: 0,
    enabled: true,
  };
}