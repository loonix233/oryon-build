import { useState } from 'react';
import { getSectionsByCategory } from '@/lib/builder/registry.tsx';

interface SectionPaletteProps {
  onAddSection: (type: string) => void;
}

export function SectionPalette({ onAddSection }: SectionPaletteProps) {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    content: true,
    trading: true,
    social: false,
    conversion: true,
    advanced: false,
  });

  const categories = [
    { key: 'content', label: 'Content', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    )},
    { key: 'trading', label: 'Trading', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="3 18 7 12 11 14 15 8 19 4" />
      </svg>
    )},
    { key: 'social', label: 'Social Proof', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    )},
    { key: 'conversion', label: 'Conversion', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 5v14M19 12H5" />
      </svg>
    )},
    { key: 'advanced', label: 'Advanced', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </svg>
    )},
  ];

  return (
    <div className="flex flex-col h-full bg-surface border-r border-line overflow-y-auto">
      <div className="p-3 border-b border-line">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">Sections</h3>
        <p className="text-[11px] text-muted mt-1">Drag to canvas to add</p>
      </div>

      <div className="p-3 space-y-4">
        {categories.map(cat => {
          const sections = getSectionsByCategory(cat.key as any);
          const isExpanded = expandedCategories[cat.key];

          return (
            <div key={cat.key} className="border border-line rounded-lg overflow-hidden">
              <button
                onClick={() => setExpandedCategories(prev => ({ ...prev, [cat.key]: !prev[cat.key] }))}
                className="w-full flex items-center gap-2 px-3 py-2 bg-paper/50 hover:bg-paper transition text-left"
              >
                <span className="text-muted">{cat.icon}</span>
                <span className="font-medium text-sm text-ink">{cat.label}</span>
                <span className="ml-auto text-xs text-muted">{sections.length}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`ml-auto text-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {isExpanded && (
                <div className="p-2 space-y-1 bg-paper/30">
                  {sections.map(entry => (
                    <div
                      key={entry.type}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('section-type', entry.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => onAddSection(entry.type)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm hover:bg-paper hover:border-line border border-transparent transition cursor-grab active:cursor-grabbing group"
                    >
                      <span className="text-muted">{entry.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-ink truncate">{entry.label}</div>
                        <div className="text-[10px] text-muted truncate">{entry.description}</div>
                      </div>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted opacity-0 group-hover:opacity-100 transition">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-line">
        <button
          onClick={() => onAddSection('custom-html')}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-muted hover:text-ink hover:bg-paper rounded-lg transition"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Custom Section
        </button>
      </div>
    </div>
  );
}