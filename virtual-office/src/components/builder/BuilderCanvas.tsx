import { useState, useRef } from 'react';
import type { Section } from '@/lib/builder/schema';
import { SECTION_REGISTRY } from '@/lib/builder/registry.tsx';
import { HeroSection } from '@/components/builder/components/HeroSection';
import { StrategyCardSection } from '@/components/builder/components/StrategyCardSection';
import { MetricsTableSection } from '@/components/builder/components/MetricsTableSection';
import { EquityChartSection } from '@/components/builder/components/EquityChartSection';
import { TradeListSection } from '@/components/builder/components/TradeListSection';
import { TestimonialsSection } from '@/components/builder/components/TestimonialsSection';
import { FaqSection } from '@/components/builder/components/FaqSection';
import { CtaSection } from '@/components/builder/components/CtaSection';
import { CustomHtmlSection } from '@/components/builder/components/CustomHtmlSection';

type DeviceType = 'desktop' | 'tablet' | 'mobile';

const DEVICE_SIZES: Record<DeviceType, { width: string; height: string; label: string }> = {
  desktop: { width: '100%', height: '100%', label: 'Desktop' },
  tablet: { width: '768px', height: '100%', label: 'Tablet' },
  mobile: { width: '375px', height: '100%', label: 'Mobile' },
};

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

interface BuilderCanvasProps {
  sections: Section[];
  selectedSectionId: string | null;
  device: DeviceType;
  onSelectSection: (id: string | null) => void;
  onUpdateSection: (id: string, data: unknown) => void;
  onReorderSections: (sections: Section[]) => void;
  onDeleteSection: (id: string) => void;
  onDuplicateSection: (id: string) => void;
}

export function BuilderCanvas({
  sections,
  selectedSectionId,
  device,
  onSelectSection,
  onUpdateSection,
  onReorderSections,
  onDeleteSection,
  onDuplicateSection,
}: BuilderCanvasProps) {
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const deviceSize = DEVICE_SIZES[device];

  const handleDragStart = (e: React.DragEvent, sectionId: string) => {
    setDraggedSectionId(sectionId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedSectionId || draggedSectionId === targetId) return;

    const newSections = [...sections];
    const draggedIndex = newSections.findIndex(s => s.id === draggedSectionId);
    const targetIndex = newSections.findIndex(s => s.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    const [dragged] = newSections.splice(draggedIndex, 1);
    newSections.splice(targetIndex, 0, dragged);

    newSections.forEach((s, i) => { s.order = i; });
    onReorderSections(newSections);
    setDraggedSectionId(null);
  };

  const handleDragEnd = () => {
    setDraggedSectionId(null);
  };

  const renderSection = (section: Section) => {
    const Component = SECTION_COMPONENTS[section.type];
    const isSelected = selectedSectionId === section.id;
    const isDragging = draggedSectionId === section.id;

    if (!Component) return null;

    return (
      <div
        key={section.id}
        draggable
        onDragStart={(e) => handleDragStart(e, section.id)}
        onDragOver={handleDragOver}
        onDrop={(e) => handleDrop(e, section.id)}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          e.stopPropagation();
          onSelectSection(section.id);
        }}
        className={`relative group ${isDragging ? 'opacity-50' : ''} ${!section.enabled ? 'opacity-30' : ''}`}
        style={{ outline: isSelected ? '2px solid #10b981' : 'none', outlineOffset: '2px' }}
      >
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <button
            onClick={(e) => { e.stopPropagation(); onDuplicateSection(section.id); }}
            className="p-1.5 bg-surface border border-line rounded hover:bg-accent/10 text-ink"
            title="Duplicate"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDeleteSection(section.id); }}
            className="p-1.5 bg-surface border border-line rounded hover:bg-red/10 text-red"
            title="Delete"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
          {!section.enabled && (
            <button
              onClick={(e) => { e.stopPropagation(); onUpdateSection(section.id, { ...(section.data as object), enabled: true }); }}
              className="p-1.5 bg-surface border border-line rounded hover:bg-accent/10 text-accent"
              title="Enable"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </button>
          )}
        </div>

        <Component
          data={section.data}
          isEditing={isSelected}
          onUpdate={(data: unknown) => onUpdateSection(section.id, data)}
        />
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-900">
      {/* Device Toolbar */}
      <div className="flex items-center justify-between p-3 bg-surface border-b border-line">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">Preview:</span>
          <div className="flex bg-paper rounded-lg p-1">
            {(['desktop', 'tablet', 'mobile'] as DeviceType[]).map(d => (
              <button
                key={d}
                onClick={() => {}}
                className={`px-3 py-1.5 text-xs rounded-md transition ${
                  device === d ? 'bg-accent text-paper' : 'text-muted hover:text-ink'
                }`}
              >
                {DEVICE_SIZES[d].label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>{sections.length} sections</span>
          {selectedSectionId && (
            <span className="px-2 py-0.5 bg-accent/10 text-accent rounded">
              Editing: {SECTION_REGISTRY.find(r => r.type === sections.find(s => s.id === selectedSectionId)?.type)?.label}
            </span>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 flex items-center justify-center overflow-auto p-8" ref={canvasRef} onClick={() => onSelectSection(null)}>
        <div
          className="bg-paper shadow-2xl rounded-xl overflow-hidden transition-all duration-300"
          style={{ width: deviceSize.width, minHeight: '600px' }}
        >
          <div className="min-h-[600px]">
            {sections.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[600px] text-muted">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-4 opacity-50">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M9 9h6M9 13h4M9 17h2" />
                </svg>
                <p className="text-lg font-medium">Empty Page</p>
                <p className="text-sm">Drag sections from the palette to start building</p>
              </div>
            ) : (
              sections
                .filter(s => s.enabled)
                .sort((a, b) => a.order - b.order)
                .map(renderSection)
            )}
          </div>
        </div>
      </div>

      {/* Add Section Drop Zone at Bottom */}
      <div
        className="px-8 pb-8"
        onDragOver={handleDragOver}
        onDrop={(e) => {
          e.preventDefault();
          if (draggedSectionId) {
            setDraggedSectionId(null);
          }
        }}
      >
        <div className="border-2 border-dashed border-line/50 rounded-xl p-8 text-center hover:border-accent/50 transition">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-2 text-muted">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <p className="text-sm text-muted">Drop section here to add at end</p>
        </div>
      </div>
    </div>
  );
}