import type { HeroData } from '@/lib/builder/schema';

export function HeroSection({ data, isEditing, onUpdate }: {
  data: HeroData;
  isEditing?: boolean;
  onUpdate?: (data: HeroData) => void;
}) {
  const handleChange = (field: keyof HeroData, value: string | boolean) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  return (
    <section
      className={`relative py-20 lg:py-32 px-4 overflow-hidden ${isEditing ? 'ring-2 ring-accent/50' : ''}`}
      style={{ backgroundImage: data.backgroundImage ? `url(${data.backgroundImage})` : undefined }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-surface/50 to-surface" />
      <div className="relative max-w-4xl mx-auto text-center">
        {data.showTrustBadges && (
          <div className="flex flex-wrap justify-center gap-2 mb-6 text-sm text-muted">
            <span className="px-3 py-1 rounded-full bg-surface/80 border border-line">Verified Results</span>
            <span className="px-3 py-1 rounded-full bg-surface/80 border border-line">Real Trading Data</span>
            <span className="px-3 py-1 rounded-full bg-surface/80 border border-line">No Curve Fitting</span>
          </div>
        )}
        <h1 className="font-display text-4xl lg:text-5xl font-bold text-ink mb-4 leading-tight">
          {data.headline || (isEditing ? <span className="text-muted">Headline</span> : null)}
        </h1>
        {data.subheadline && (
          <p className="text-lg lg:text-xl text-muted mb-8 max-w-2xl mx-auto leading-relaxed">
            {data.subheadline}
          </p>
        )}
        {(data.ctaText && data.ctaLink) && (
          <a
            href={data.ctaLink}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent text-paper font-medium hover:bg-accent/90 transition"
          >
            {data.ctaText}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </a>
        )}
        {isEditing && (
          <div className="mt-8 p-4 bg-surface/80 backdrop-blur rounded-xl border border-line text-left max-w-xl mx-auto space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Headline</label>
              <input
                type="text"
                value={data.headline}
                onChange={(e) => handleChange('headline', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="Tu headline principal"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Subheadline</label>
              <textarea
                value={data.subheadline || ''}
                onChange={(e) => handleChange('subheadline', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="Subheadline opcional"
                rows={2}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">CTA Text</label>
                <input
                  type="text"
                  value={data.ctaText || ''}
                  onChange={(e) => handleChange('ctaText', e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="Comenzar ahora"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">CTA Link</label>
                <input
                  type="text"
                  value={data.ctaLink || ''}
                  onChange={(e) => handleChange('ctaLink', e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="#checkout"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Background Image URL</label>
              <input
                type="text"
                value={data.backgroundImage || ''}
                onChange={(e) => handleChange('backgroundImage', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="https://..."
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={data.showTrustBadges}
                onChange={(e) => handleChange('showTrustBadges', e.target.checked)}
                className="rounded border-line text-accent focus:ring-accent"
              />
              Show Trust Badges
            </label>
          </div>
        )}
      </div>
    </section>
  );
}