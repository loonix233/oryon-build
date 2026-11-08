import type { StrategyCardData } from '@/lib/builder/schema';

function EquityChart({ height }: { height: number }) {
  const points = Array.from({ length: 50 }, (_, i) => ({
    x: (i / 49) * 100,
    y: 50 + Math.sin(i * 0.3) * 20 + Math.random() * 15 - i * 0.2,
  }));

  const minY = Math.min(...points.map(p => p.y));
  const maxY = Math.max(...points.map(p => p.y));
  const rangeY = maxY - minY || 1;

  const path = points.map((p, i) => {
    const x = p.x;
    const y = 100 - ((p.y - minY) / rangeY) * 90;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  return (
    <svg width="100%" height={height} viewBox="0 0 100 100" preserveAspectRatio="none" className="text-accent">
      <defs>
        <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.3" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${path} L100 100 L0 100 Z`} fill="url(#equityGradient)" />
      <path d={path} stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StrategyCardSection({ data, isEditing, onUpdate }: {
  data: StrategyCardData;
  isEditing?: boolean;
  onUpdate?: (data: StrategyCardData) => void;
}) {
  const handleChange = (field: keyof StrategyCardData, value: string | boolean | { label: string; value: string }[]) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const metrics = data.metrics.length > 0 ? data.metrics : [
    { label: 'Total Return', value: '+247%' },
    { label: 'Max Drawdown', value: '-12.3%' },
    { label: 'Sharpe Ratio', value: '2.1' },
    { label: 'Profit Factor', value: '1.84' },
    { label: 'Win Rate', value: '64%' },
  ];

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        {(data.title || data.description) && (
          <div className="text-center mb-10">
            {data.title && <h2 className="font-display text-3xl font-bold text-ink mb-2">{data.title}</h2>}
            {data.description && <p className="text-muted max-w-2xl mx-auto">{data.description}</p>}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            {data.showEquityChart && (
              <div className="bg-surface border border-line rounded-xl p-6">
                <h3 className="font-medium text-ink mb-4">Equity Curve</h3>
                <EquityChart height={300} />
              </div>
            )}

            <div className="bg-surface border border-line rounded-xl p-6">
              <h3 className="font-medium text-ink mb-4">Key Metrics</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {metrics.map((m, i) => (
                  <div key={i} className="p-4 bg-paper rounded-lg">
                    <div className="text-2xl font-bold text-ink">{m.value}</div>
                    <div className="text-sm text-muted">{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface border border-line rounded-xl p-6">
              <h3 className="font-medium text-ink mb-4">Strategy Info</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Type</dt>
                  <dd className="text-ink font-medium">Mean Reversion</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Timeframe</dt>
                  <dd className="text-ink font-medium">1H</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Symbols</dt>
                  <dd className="text-ink font-medium">EURUSD, GBPUSD</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Period</dt>
                  <dd className="text-ink font-medium">2020-2024</dd>
                </div>
              </dl>
            </div>

            {data.showParameters && (
              <div className="bg-surface border border-line rounded-xl p-6">
                <h3 className="font-medium text-ink mb-4">Parameters</h3>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">RSI Period</dt><dd className="text-ink">14</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Entry Threshold</dt><dd className="text-ink">30</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Exit Threshold</dt><dd className="text-ink">70</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">Position Size</dt><dd className="text-ink">2%</dd></div>
                </dl>
              </div>
            )}

            <div className="bg-accent/10 border border-accent/20 rounded-xl p-6 text-center">
              <h3 className="font-medium text-ink mb-2">Ready to Trade?</h3>
              <p className="text-sm text-muted mb-4">Start copying this strategy today</p>
              <a href="#checkout" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-paper font-medium hover:bg-accent/90 transition">
                Get Access
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {isEditing && (
          <div className="mt-8 p-4 bg-surface/80 backdrop-blur rounded-xl border border-line max-w-3xl mx-auto space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Strategy ID</label>
              <input
                type="text"
                value={data.strategyId || ''}
                onChange={(e) => handleChange('strategyId', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="strategy-uuid"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Title</label>
              <input
                type="text"
                value={data.title || ''}
                onChange={(e) => handleChange('title', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Description</label>
              <textarea
                value={data.description || ''}
                onChange={(e) => handleChange('description', e.target.value)}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                rows={2}
              />
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={data.showEquityChart} onChange={(e) => handleChange('showEquityChart', e.target.checked)} className="rounded border-line text-accent focus:ring-accent" />
                Show Equity Chart
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={data.showParameters} onChange={(e) => handleChange('showParameters', e.target.checked)} className="rounded border-line text-accent focus:ring-accent" />
                Show Parameters
              </label>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}