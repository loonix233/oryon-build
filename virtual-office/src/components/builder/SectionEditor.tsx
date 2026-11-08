import type { Section } from '@/lib/builder/schema';
import { getSectionEntry } from '@/lib/builder/registry.tsx';
import { HeroSection } from '@/components/builder/components/HeroSection';
import { StrategyCardSection } from '@/components/builder/components/StrategyCardSection';
import { MetricsTableSection } from '@/components/builder/components/MetricsTableSection';
import { EquityChartSection } from '@/components/builder/components/EquityChartSection';
import { TradeListSection } from '@/components/builder/components/TradeListSection';
import { TestimonialsSection } from '@/components/builder/components/TestimonialsSection';
import { FaqSection } from '@/components/builder/components/FaqSection';
import { CtaSection } from '@/components/builder/components/CtaSection';
import { CustomHtmlSection } from '@/components/builder/components/CustomHtmlSection';

const SECTION_COMPONENTS: Record<string, React.ComponentType<any>> = {
  hero: HeroSection,
  'strategy-card': StrategyCardSection,
  'metrics-table': MetricsTableSection,
  'equity-chart': EquityChartSection,
  'trade-list': TradeListSection,
  testimonials: TestimonialsSection,
  faq: FaqSection,
  cta: CtaSection,
  'custom-html': CustomHtmlSection,
};

interface SectionEditorProps {
  section: Section | null;
  onUpdate: (data: unknown) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onToggleEnabled: () => void;
}

export function SectionEditor({ section, onUpdate, onDelete, onDuplicate, onToggleEnabled }: SectionEditorProps) {
  if (!section) {
    return (
      <div className="flex flex-col h-full bg-surface border-l border-line">
        <div className="p-4 border-b border-line">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">Settings</h3>
        </div>
        <div className="flex-1 flex items-center justify-center text-muted">
          <p className="text-center px-4">Select a section to edit its properties</p>
        </div>
      </div>
    );
  }

  const entry = getSectionEntry(section.type);
  const Component = SECTION_COMPONENTS[section.type];

  return (
    <div className="flex flex-col h-full bg-surface border-l border-line overflow-y-auto">
      <div className="p-4 border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-muted">{entry?.icon}</span>
          <div>
            <div className="font-medium text-ink">{entry?.label || section.type}</div>
            <div className="text-[10px] text-muted">{section.id.slice(0, 8)}...</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleEnabled}
            className={`p-1.5 rounded transition ${section.enabled ? 'text-accent' : 'text-muted hover:text-ink'}`}
            title={section.enabled ? 'Disable' : 'Enable'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </button>
          <button onClick={onDuplicate} className="p-1.5 rounded hover:bg-paper text-muted" title="Duplicate">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </button>
          <button onClick={onDelete} className="p-1.5 rounded hover:bg-red/10 text-red" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-6">
        {Component && (
          <Component
            data={section.data}
            isEditing={true}
            onUpdate={onUpdate}
          />
        )}
      </div>
    </div>
  );
}