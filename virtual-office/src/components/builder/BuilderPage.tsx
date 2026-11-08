import { useState, useCallback, useEffect } from 'react';
import type { Section, Page, TemplateType } from '@/lib/builder/schema';
import { SECTION_REGISTRY, createSectionFromType } from '@/lib/builder/registry.tsx';
import { TEMPLATES, generateId, validatePage } from '@/lib/builder/schema';
import { BuilderCanvas } from './BuilderCanvas';
import { SectionPalette } from './SectionPalette';
import { SectionEditor } from './SectionEditor';
import { PageOutline } from './PageOutline';

interface BuilderPageProps {
  initialPage?: Page;
  onSave?: (page: Page) => void;
  onPublish?: (page: Page) => void;
  onExport?: (page: Page) => void;
}

export function BuilderPage({ initialPage, onSave, onPublish, onExport }: BuilderPageProps) {
  const [sections, setSections] = useState<Section[]>(initialPage?.sections || []);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [pageName, setPageName] = useState(initialPage?.name || 'Untitled Page');
  const [pageTemplate, setPageTemplate] = useState<TemplateType>(initialPage?.template || 'single-strategy');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);

  const selectedSection = sections.find(s => s.id === selectedSectionId) || null;

  const handleAddSection = useCallback((type: string, afterId?: string) => {
    const newSection = createSectionFromType(type as any);
    setSections(prev => {
      const newSections = [...prev];
      if (afterId) {
        const index = newSections.findIndex(s => s.id === afterId);
        if (index !== -1) {
          newSections.splice(index + 1, 0, newSection);
        } else {
          newSections.push(newSection);
        }
      } else {
        newSections.push(newSection);
      }
      newSections.forEach((s, i) => { s.order = i; });
      return newSections;
    });
    setSelectedSectionId(newSection.id);
    setIsDirty(true);
  }, []);

  const handleUpdateSection = useCallback((id: string, data: unknown) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, data } : s));
    setIsDirty(true);
  }, []);

  const handleReorderSections = useCallback((newSections: Section[]) => {
    setSections(newSections);
    setIsDirty(true);
  }, []);

  const handleDeleteSection = useCallback((id: string) => {
    setSections(prev => {
      const newSections = prev.filter(s => s.id !== id);
      newSections.forEach((s, i) => { s.order = i; });
      return newSections;
    });
    if (selectedSectionId === id) setSelectedSectionId(null);
    setIsDirty(true);
  }, [selectedSectionId]);

  const handleDuplicateSection = useCallback((id: string) => {
    const section = sections.find(s => s.id === id);
    if (!section) return;
    const newSection = { ...section, id: generateId(), order: section.order + 1 };
    setSections(prev => {
      const newSections = [...prev];
      const index = newSections.findIndex(s => s.id === id);
      newSections.splice(index + 1, 0, newSection);
      newSections.forEach((s, i) => { s.order = i; });
      return newSections;
    });
    setSelectedSectionId(newSection.id);
    setIsDirty(true);
  }, [sections]);

  const handleToggleEnabled = useCallback((id: string) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
    setIsDirty(true);
  }, []);

  // Wrapper functions for SectionEditor (which expects no arguments)
  const handleEditorUpdate = useCallback((data: unknown) => {
    if (selectedSectionId) handleUpdateSection(selectedSectionId, data);
  }, [selectedSectionId, handleUpdateSection]);

  const handleEditorDelete = useCallback(() => {
    if (selectedSectionId) handleDeleteSection(selectedSectionId);
  }, [selectedSectionId, handleDeleteSection]);

  const handleEditorDuplicate = useCallback(() => {
    if (selectedSectionId) handleDuplicateSection(selectedSectionId);
  }, [selectedSectionId, handleDuplicateSection]);

  const handleEditorToggle = useCallback(() => {
    if (selectedSectionId) handleToggleEnabled(selectedSectionId);
  }, [selectedSectionId, handleToggleEnabled]);

  const getDefaultSettings = useCallback(() => ({
    seo: { title: '', description: '', ogType: 'website' as const, twitterCard: 'summary_large_image' as const },
    analytics: {},
    theme: { primaryColor: '#10b981', secondaryColor: '#64748b', fontFamily: 'inter' as const, borderRadius: 'md' as const },
  }), []);

  const handleSave = useCallback(() => {
    const page: Page = {
      id: initialPage?.id || generateId(),
      name: pageName,
      template: pageTemplate,
      sections,
      settings: initialPage?.settings || getDefaultSettings(),
      createdAt: initialPage?.createdAt || new Date(),
      updatedAt: new Date(),
      publishedAt: initialPage?.publishedAt,
      status: initialPage?.status || 'draft',
    };
    const validated = validatePage(page);
    onSave?.(validated);
    setIsDirty(false);
  }, [initialPage, pageName, pageTemplate, sections, onSave, getDefaultSettings]);

  const handlePublish = useCallback(() => {
    const page: Page = {
      id: initialPage?.id || generateId(),
      name: pageName,
      template: pageTemplate,
      sections,
      settings: initialPage?.settings || getDefaultSettings(),
      createdAt: initialPage?.createdAt || new Date(),
      updatedAt: new Date(),
      publishedAt: new Date(),
      status: 'published',
    };
    const validated = validatePage(page);
    onPublish?.(validated);
    setIsDirty(false);
  }, [initialPage, pageName, pageTemplate, sections, onPublish, getDefaultSettings]);

  const handleExport = useCallback(() => {
    const page: Page = {
      id: initialPage?.id || generateId(),
      name: pageName,
      template: pageTemplate,
      sections,
      settings: initialPage?.settings || getDefaultSettings(),
      createdAt: initialPage?.createdAt || new Date(),
      updatedAt: new Date(),
      publishedAt: initialPage?.publishedAt,
      status: initialPage?.status || 'draft',
    };
    onExport?.(page);
  }, [initialPage, pageName, pageTemplate, sections, onExport, getDefaultSettings]);

  const handleLoadTemplate = useCallback((templateType: TemplateType) => {
    const template = TEMPLATES[templateType];
    const newSections = template.sections.map((s: Section) => ({ ...s, id: generateId() }));
    newSections.forEach((s: Section, i: number) => { s.order = i; });
    setSections(newSections);
    setPageTemplate(templateType);
    setPageName(template.name);
    setSelectedSectionId(newSections[0]?.id || null);
    setShowTemplateModal(false);
    setIsDirty(true);
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') {
      e.preventDefault();
      handleSave();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handlePublish();
    }
    if (e.key === 'Escape') {
      setSelectedSectionId(null);
    }
    if (e.key === 'Delete' && selectedSectionId) {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('input, textarea, select')) {
        e.preventDefault();
        handleDeleteSection(selectedSectionId);
      }
    }
  }, [selectedSectionId, handleSave, handlePublish, handleDeleteSection]);

  useEffect(() => {
    const handler = (e: globalThis.KeyboardEvent) => handleKeyDown(e as any);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleKeyDown]);

  return (
    <div className="flex h-screen bg-paper overflow-hidden">
      {/* Left Sidebar - Palette */}
      <aside className={`w-80 flex-shrink-0 border-r border-line bg-surface flex flex-col transition-all duration-300 ${!sidebarOpen ? 'w-0 overflow-hidden' : ''}`}>
        <div className="p-3 border-b border-line flex items-center justify-between">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">Sections</h3>
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-1 rounded hover:bg-paper text-muted"
            aria-label="Close palette"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <SectionPalette onAddSection={handleAddSection} />
      </aside>

      {/* Mobile sidebar toggle */}
      {!sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(true)}
          className="fixed top-3 left-3 z-20 rounded-lg bg-accent p-2 text-paper shadow-xl lg:hidden"
          aria-label="Open palette"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="border-b border-line bg-surface px-4 flex items-center justify-between h-14">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded hover:bg-paper text-muted"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 9h6M9 13h4M9 17h2" />
              </svg>
              <input
                type="text"
                value={pageName}
                onChange={(e) => { setPageName(e.target.value); setIsDirty(true); }}
                className="bg-transparent border-none text-ink font-medium text-lg focus:outline-none w-48"
                placeholder="Page name"
              />
              <select
                value={pageTemplate}
                onChange={(e) => { setPageTemplate(e.target.value as TemplateType); setIsDirty(true); }}
                className="px-2 py-1 text-xs bg-paper border border-line rounded text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {Object.entries(TEMPLATES).map(([key, tmpl]: [string, { name: string }]) => (
                  <option key={key} value={key}>{tmpl.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-paper rounded-lg p-1">
              {(['desktop', 'tablet', 'mobile'] as const).map(d => (
                <button
                  key={d}
                  onClick={() => setDevice(d)}
                  className={`px-2 py-1 text-[10px] rounded transition ${device === d ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}
                >
                  {d.charAt(0).toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="px-2 py-1 text-xs bg-amber/10 text-amber rounded">Unsaved</span>
            )}
            <button
              onClick={() => setShowTemplateModal(true)}
              className="px-3 py-1.5 text-sm border border-line rounded-lg text-ink hover:bg-paper transition hidden sm:flex"
            >
              Template
            </button>
            <button
              onClick={handleSave}
              disabled={!isDirty}
              className="px-3 py-1.5 text-sm border border-line rounded-lg text-ink hover:bg-paper transition disabled:opacity-50"
            >
              Save
            </button>
            <button
              onClick={handleExport}
              className="px-3 py-1.5 text-sm border border-line rounded-lg text-ink hover:bg-paper transition hidden sm:flex"
            >
              Export
            </button>
            <button
              onClick={() => setShowPublishModal(true)}
              className="px-3 py-1.5 text-sm bg-accent text-paper rounded-lg hover:bg-accent/90 transition"
            >
              Publish
            </button>
          </div>
        </header>

        {/* Builder Area */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Canvas */}
          <BuilderCanvas
            sections={sections}
            selectedSectionId={selectedSectionId}
            device={device}
            onSelectSection={setSelectedSectionId}
            onUpdateSection={handleUpdateSection}
            onReorderSections={handleReorderSections}
            onDeleteSection={handleDeleteSection}
            onDuplicateSection={handleDuplicateSection}
          />

          {/* Right Sidebar - Editor or Outline */}
          <aside className={`w-96 flex-shrink-0 border-l border-line bg-surface flex flex-col transition-all duration-300 ${!outlineOpen ? 'w-0 overflow-hidden' : ''}`}>
            <div className="p-3 border-b border-line flex items-center justify-between">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                {selectedSectionId ? 'Settings' : 'Outline'}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setOutlineOpen(!outlineOpen)}
                  className="p-1.5 rounded hover:bg-paper text-muted"
                  aria-label={outlineOpen ? 'Close panel' : 'Open panel'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {outlineOpen ? (
                      <line x1="18" y1="6" x2="6" y2="18" />
                    ) : (
                      <line x1="6" y1="6" x2="18" y2="18" />
                    )}
                    {outlineOpen ? (
                      <line x1="6" y1="6" x2="18" y2="18" />
                    ) : (
                      <line x1="18" y1="6" x2="6" y2="18" />
                    )}
                  </svg>
                </button>
              </div>
            </div>

            {selectedSectionId ? (
              <SectionEditor
                section={selectedSection}
                onUpdate={handleEditorUpdate}
                onDelete={handleEditorDelete}
                onDuplicate={handleEditorDuplicate}
                onToggleEnabled={handleEditorToggle}
              />
            ) : (
              <PageOutline
                sections={sections}
                selectedSectionId={selectedSectionId}
                onSelectSection={setSelectedSectionId}
                onReorderSections={handleReorderSections}
                onDeleteSection={handleDeleteSection}
                onDuplicateSection={handleDuplicateSection}
                onToggleEnabled={handleToggleEnabled}
              />
            )}
          </aside>
        </div>
      </main>

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowTemplateModal(false)}>
          <div className="bg-surface border border-line rounded-xl p-6 max-w-2xl w-full max-h-[80vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl font-bold text-ink">Choose Template</h2>
              <button onClick={() => setShowTemplateModal(false)} className="p-1 rounded hover:bg-paper text-muted">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {Object.entries(TEMPLATES).map(([key, template]: [string, { name: string; description: string; sections: Section[] }]) => (
                <button
                  key={key}
                  onClick={() => handleLoadTemplate(key as TemplateType)}
                  className="p-4 border border-line rounded-xl hover:border-accent/50 transition text-left group"
                >
                  <div className="font-medium text-ink mb-1">{template.name}</div>
                  <div className="text-sm text-muted mb-3">{template.description}</div>
                  <div className="flex flex-wrap gap-1">
                    {template.sections.map((s: Section, i: number) => {
                      const entry = SECTION_REGISTRY.find(r => r.type === s.type);
                      return <span key={i} className="px-2 py-0.5 text-[10px] bg-paper border border-line rounded text-muted">{entry?.label || s.type}</span>;
                    })}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Publish Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPublishModal(false)}>
          <div className="bg-surface border border-line rounded-xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <h2 className="font-display text-xl font-bold text-ink mb-4">Publish Page</h2>
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Page URL</label>
                <div className="flex gap-2">
                  <span className="px-3 py-2 bg-paper border border-line rounded-lg text-muted text-sm">oryon.build/</span>
                  <input
                    type="text"
                    value={pageName.toLowerCase().replace(/\s+/g, '-')}
                    className="flex-1 px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Custom Domain (optional)</label>
                <input
                  type="text"
                  placeholder="strategy.yourdomain.com"
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowPublishModal(false)} className="px-4 py-2 border border-line rounded-lg text-ink hover:bg-paper transition">Cancel</button>
              <button onClick={() => { handlePublish(); setShowPublishModal(false); }} className="px-4 py-2 bg-accent text-paper rounded-lg hover:bg-accent/90 transition">Publish</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}