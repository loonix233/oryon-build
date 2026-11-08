import type { CtaData } from '@/lib/builder/schema';

export function CtaSection({ data, isEditing, onUpdate }: {
  data: CtaData;
  isEditing?: boolean;
  onUpdate?: (data: CtaData) => void;
}) {
  const handleChange = (field: keyof CtaData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const bgStyle = data.backgroundColor ? { backgroundColor: data.backgroundColor } : { background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' };

  return (
    <section className={`py-20 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`} style={bgStyle}>
      <div className="max-w-3xl mx-auto text-center relative">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/10 to-transparent opacity-50" />
        <div className="relative">
          <h2 className="font-display text-3xl lg:text-4xl font-bold text-white mb-4">{data.headline || (isEditing ? <span className="text-muted">Your Headline</span> : null)}</h2>
          {data.subheadline && <p className="text-lg text-slate-300 mb-8 max-w-2xl mx-auto">{data.subheadline}</p>}

          <div className="flex flex-wrap items-center justify-center gap-4">
            {data.primaryButton?.text && data.primaryButton?.link && (
              <a
                href={data.primaryButton.link}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg bg-white text-slate-900 font-medium hover:bg-slate-100 transition text-lg"
              >
                {data.primaryButton.text}
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </a>
            )}
            {data.secondaryButton?.text && data.secondaryButton?.link && (
              <a
                href={data.secondaryButton.link}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg border-2 border-white/30 text-white font-medium hover:border-white hover:bg-white/10 transition text-lg"
              >
                {data.secondaryButton.text}
              </a>
            )}
          </div>

          {isEditing && (
            <div className="mt-12 p-6 bg-slate-900/50 backdrop-blur rounded-xl border border-white/10 text-left max-w-2xl mx-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Headline</label>
                <input
                  type="text"
                  value={data.headline || ''}
                  onChange={(e) => handleChange('headline', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Subheadline</label>
                <textarea
                  value={data.subheadline || ''}
                  onChange={(e) => handleChange('subheadline', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  rows={2}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Primary Button Text</label>
                  <input
                    type="text"
                    value={data.primaryButton?.text || ''}
                    onChange={(e) => handleChange('primaryButton', { ...data.primaryButton, text: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Primary Button Link</label>
                  <input
                    type="text"
                    value={data.primaryButton?.link || ''}
                    onChange={(e) => handleChange('primaryButton', { ...data.primaryButton, link: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Secondary Button Text</label>
                  <input
                    type="text"
                    value={data.secondaryButton?.text || ''}
                    onChange={(e) => handleChange('secondaryButton', { ...data.secondaryButton, text: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Secondary Button Link</label>
                  <input
                    type="text"
                    value={data.secondaryButton?.link || ''}
                    onChange={(e) => handleChange('secondaryButton', { ...data.secondaryButton, link: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Background Color (CSS)</label>
                <input
                  type="text"
                  value={data.backgroundColor || ''}
                  onChange={(e) => handleChange('backgroundColor', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="linear-gradient(135deg, #0f172a 0%, #1e293b 100%)"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}