import type { EquityChartData } from '@/lib/builder/schema';

export function EquityChartSection({ data, isEditing, onUpdate }: {
  data: EquityChartData;
  isEditing?: boolean;
  onUpdate?: (data: EquityChartData) => void;
}) {
  const handleChange = (field: keyof EquityChartData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  // Generate sample equity curve data
  const generateEquityData = (type: EquityChartData['chartType']) => {
    const points = Array.from({ length: 100 }, (_, i) => {
      const base = 1000 + i * 12 + Math.sin(i * 0.2) * 80 + Math.random() * 40;
      return { x: i, y: base };
    });

    if (type === 'drawdown') {
      let peak = points[0].y;
      return points.map(p => {
        peak = Math.max(peak, p.y);
        return { x: p.x, y: ((p.y - peak) / peak) * 100 };
      });
    }
    if (type === 'rolling') {
      const window = 20;
      return points.slice(window).map((p, i) => {
        const slice = points.slice(i, i + window);
        const ret = (slice[slice.length - 1].y - slice[0].y) / slice[0].y * 100;
        return { x: p.x, y: ret };
      });
    }
    return points;
  };

  const chartData = generateEquityData(data.chartType);
  const minY = Math.min(...chartData.map(p => p.y));
  const maxY = Math.max(...chartData.map(p => p.y));
  const rangeY = maxY - minY || 1;
  const height = data.height || 300;

  const path = chartData.map((p, i) => {
    const x = (p.x / (chartData.length - 1)) * 100;
    const y = 100 - ((p.y - minY) / rangeY) * 90;
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  const isPositive = chartData[chartData.length - 1].y > chartData[0].y;
  const color = data.chartType === 'drawdown' ? '#ef4444' : isPositive ? '#10b981' : '#ef4444';

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        <div className="bg-surface border border-line rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="font-display text-2xl font-bold text-ink">{data.chartType === 'equity' ? 'Equity Curve' : data.chartType === 'drawdown' ? 'Drawdown' : 'Rolling Returns'}</h2>
            <div className="flex gap-2">
              {(['equity', 'drawdown', 'rolling'] as const).map(type => (
                <button
                  key={type}
                  onClick={() => handleChange('chartType', type)}
                  className={`px-3 py-1.5 text-sm rounded-lg transition ${data.chartType === type ? 'bg-accent text-paper' : 'bg-paper text-muted hover:text-ink'}`}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="relative" style={{ height }}>
            <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" className="text-[inherit]">
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="0.2" />
                  <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="100" height="100" fill="url(#chartGradient)" />
              {data.showBenchmark && (
                <path
                  d={chartData.map((p, i) => {
                    const x = (p.x / (chartData.length - 1)) * 100;
                    const y = 100 - ((p.y * 0.7 + 50 - minY) / rangeY) * 90;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }).join(' ')}
                  stroke="#64748b"
                  strokeWidth="0.8"
                  strokeDasharray="4,4"
                  fill="none"
                  opacity="0.5"
                />
              )}
              <path d={path} stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="flex justify-between mt-4 text-sm text-muted">
            <span>Start</span>
            <span>End</span>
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
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Period</label>
                <select
                  value={data.period}
                  onChange={(e) => handleChange('period', e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="1m">1 Month</option>
                  <option value="3m">3 Months</option>
                  <option value="6m">6 Months</option>
                  <option value="1y">1 Year</option>
                  <option value="all">All Time</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Height (px)</label>
                <input
                  type="number"
                  value={data.height}
                  onChange={(e) => handleChange('height', parseInt(e.target.value))}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={data.showBenchmark}
                onChange={(e) => handleChange('showBenchmark', e.target.checked)}
                className="rounded border-line text-accent focus:ring-accent"
              />
              Show Benchmark
            </label>
          </div>
        )}
      </div>
    </section>
  );
}