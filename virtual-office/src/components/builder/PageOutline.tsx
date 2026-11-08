import { useState } from 'react';
import type { Section } from '@/lib/builder/schema';
import { getSectionEntry } from '@/lib/builder/registry.tsx';

interface PageOutlineProps {
  sections: Section[];
  selectedSectionId: string | null;
  onSelectSection: (id: string | null) => void;
  onReorderSections: (sections: Section[]) => void;
  onDeleteSection: (id: string) => void;
  onDuplicateSection: (id: string) => void;
  onToggleEnabled: (id: string) => void;
}

export function PageOutline({
  sections,
  selectedSectionId,
  onSelectSection,
  onReorderSections,
  onDeleteSection,
  onDuplicateSection,
  onToggleEnabled,
}: PageOutlineProps) {
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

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

  const renderSection = (section: Section, _index: number) => {
    const entry = getSectionEntry(section.type);
    const isSelected = selectedSectionId === section.id;
    const isDragging = draggedSectionId === section.id;

    return (
      <div
        key={section.id}
        draggable
        onDragStart={(e) => handleDragStart(e, section.id)}
        onDragOver={handleDragOver}
        onDrop={(e) => handleDrop(e, section.id)}
        onDragEnd={handleDragEnd}
        onClick={(e) => { e.stopPropagation(); onSelectSection(section.id); }}
        className={`relative group ${isDragging ? 'opacity-50' : ''} ${!section.enabled ? 'opacity-40' : ''} ${isSelected ? 'bg-accent/5' : ''}`}
        style={{ borderLeft: isSelected ? '2px solid #10b981' : 'none' }}
      >
        <div className="flex items-center gap-2 px-3 py-2">
          <button
            onClick={(e) => { e.stopPropagation(); setExpandedIds(prev => { const n = new Set(prev); n.has(section.id) ? n.delete(section.id) : n.add(section.id); return n; }); }}
            className="p-0.5 text-muted hover:text-ink"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={expandedIds.has(section.id) ? 'rotate-90' : ''}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          <span className="text-muted flex-shrink-0">{entry?.icon}</span>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm truncate text-ink">{entry?.label || section.type}</div>
            <div className="text-[10px] text-muted truncate">{section.id.slice(0, 12)}</div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={(e) => { e.stopPropagation(); onToggleEnabled(section.id); }}
              className={`p-1 rounded hover:bg-paper ${section.enabled ? 'text-accent' : 'text-muted'}`}
              title={section.enabled ? 'Hide' : 'Show'}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-5.52 0-10-4.48-10-10S6.48 0 12 0a10.07 10.07 0 0 1 7.11 2.93" />
                <path d="M1 1l22 22" />
              </svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDuplicateSection(section.id); }}
              className="p-1 rounded hover:bg-paper text-muted"
              title="Duplicate"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDeleteSection(section.id); }}
              className="p-1 rounded hover:bg-red/10 text-red"
              title="Delete"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-surface border-l border-line overflow-y-auto">
      <div className="p-3 border-b border-line flex items-center justify-between">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">Outline</h3>
        <span className="text-[10px] text-muted">{sections.length} sections</span>
      </div>

      <div className="flex-1 p-2 space-y-1" onClick={() => onSelectSection(null)}>
        {sections.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-muted">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-2 opacity-50">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 9h6M9 13h4M9 17h2" />
            </svg>
            <p className="text-sm">No sections yet</p>
            <p className="text-[11px]">Drag from palette to add</p>
          </div>
        ) : (
          sections
            .filter(s => s.enabled)
            .sort((a, b) => a.order - b.order)
            .map(renderSection)
        )}
      </div>

      <div className="p-3 border-t border-line">
        <button
          onClick={() => onSelectSection(null)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-muted hover:text-ink hover:bg-paper rounded-lg transition"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Section
        </button>
      </div>
    </div>
  );
}