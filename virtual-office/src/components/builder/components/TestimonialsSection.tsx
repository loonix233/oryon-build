import type { TestimonialsData, Testimonial } from '@/lib/builder/schema';

const DEFAULT_TESTIMONIALS: Testimonial[] = [
  { name: 'Marcus R.', role: 'Fund Manager', avatar: '', content: 'This strategy has transformed my portfolio. The risk management is exceptional and the returns speak for themselves.', rating: 5 },
  { name: 'Sarah K.', role: 'Retail Trader', avatar: '', content: 'Finally a strategy that actually works in live trading. No curve fitting, just solid edge.', rating: 5 },
  { name: 'David L.', role: 'Quant Analyst', avatar: '', content: 'The walk-forward analysis is rigorous. This is how strategy development should be done.', rating: 5 },
];

export function TestimonialsSection({ data, isEditing, onUpdate }: {
  data: TestimonialsData;
  isEditing?: boolean;
  onUpdate?: (data: TestimonialsData) => void;
}) {
  const handleChange = (field: keyof TestimonialsData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const testimonials = data.testimonials.length > 0 ? data.testimonials : DEFAULT_TESTIMONIALS;

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl font-bold text-ink mb-4">What Traders Say</h2>
          <p className="text-muted max-w-2xl mx-auto">Real results from real traders using this strategy</p>
        </div>

        {data.layout === 'grid' && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-surface border border-line rounded-xl p-6">
                <div className="flex gap-1 mb-3">
                  {[...Array(5)].map((_, j) => (
                    <svg key={j} width="16" height="16" viewBox="0 0 24 24" fill={j < t.rating ? '#fbbf24' : 'none'} stroke="#fbbf24" strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ))}
                </div>
                <p className="text-ink mb-4 leading-relaxed">"{t.content}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-medium">
                    {t.avatar || t.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="font-medium text-ink">{t.name}</div>
                    {t.role && <div className="text-sm text-muted">{t.role}</div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {data.layout === 'carousel' && (
          <div className="overflow-hidden">
            <div className="flex gap-6" style={{ width: `${testimonials.length * 100}%` }}>
              {testimonials.map((t, i) => (
                <div key={i} className="w-full flex-shrink-0 min-w-[300px] max-w-md bg-surface border border-line rounded-xl p-6">
                  <div className="flex gap-1 mb-3">
                    {[...Array(5)].map((_, j) => (
                      <svg key={j} width="16" height="16" viewBox="0 0 24 24" fill={j < t.rating ? '#fbbf24' : 'none'} stroke="#fbbf24" strokeWidth="2">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-ink mb-4 leading-relaxed">"{t.content}"</p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-medium">
                      {t.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <div className="font-medium text-ink">{t.name}</div>
                      {t.role && <div className="text-sm text-muted">{t.role}</div>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.layout === 'list' && (
          <div className="space-y-4">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-surface border border-line rounded-xl p-6 flex flex-col sm:flex-row gap-6">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, j) => (
                    <svg key={j} width="16" height="16" viewBox="0 0 24 24" fill={j < t.rating ? '#fbbf24' : 'none'} stroke="#fbbf24" strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ))}
                </div>
                <p className="text-ink flex-1 leading-relaxed">"{t.content}"</p>
                <div className="flex items-center gap-3 sm:ml-auto">
                  <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-medium">
                    {t.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="font-medium text-ink">{t.name}</div>
                    {t.role && <div className="text-sm text-muted">{t.role}</div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {isEditing && (
          <div className="mt-8 p-4 bg-surface/80 backdrop-blur rounded-xl border border-line max-w-3xl mx-auto space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Layout</label>
              <select
                value={data.layout}
                onChange={(e) => handleChange('layout', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="grid">Grid</option>
                <option value="carousel">Carousel</option>
                <option value="list">List</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-2">Testimonials (one per line: name | role | content | rating)</label>
              <textarea
                value={testimonials.map(t => `${t.name}|${t.role || ''}|${t.content}|${t.rating}`).join('\n')}
                onChange={(e) => {
                  const lines = e.target.value.split('\n').filter(l => l.trim());
                  const parsed = lines.map(l => {
                    const [name, role, content, rating] = l.split('|');
                    return { name: name?.trim() || '', role: role?.trim() || '', content: content?.trim() || '', rating: parseInt(rating) || 5 };
                  });
                  handleChange('testimonials', parsed);
                }}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent font-mono text-sm"
                rows={6}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}