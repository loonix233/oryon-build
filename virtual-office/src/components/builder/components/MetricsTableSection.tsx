import type { MetricsTableData } from '@/lib/builder/schema';

const DEFAULT_METRICS = [
  { label: 'Total Return', value: '+247.3%', tooltip: 'Net profit over the entire backtest period' },
  { label: 'Annualized Return', value: '+42.1%', tooltip: 'Compound annual growth rate' },
  { label: 'Max Drawdown', value: '-12.3%', tooltip: 'Largest peak-to-trough decline' },
  { label: 'Sharpe Ratio', value: '2.14', tooltip: 'Risk-adjusted return (higher is better)' },
  { label: 'Sortino Ratio', value: '3.21', tooltip: 'Downside risk-adjusted return' },
  { label: 'Profit Factor', value: '1.84', tooltip: 'Gross profit / gross loss' },
  { label: 'Win Rate', value: '64.2%', tooltip: 'Percentage of winning trades' },
  { label: 'Avg Win / Avg Loss', value: '1.45', tooltip: 'Average winning trade vs average losing trade' },
  { label: 'Expectancy', value: '+$127', tooltip: 'Expected profit per trade' },
  { label: 'Total Trades', value: '1,247', tooltip: 'Number of closed trades' },
  { label: 'Avg Trade Duration', value: '4.2h', tooltip: 'Average time in market per trade' },
  { label: 'Calmar Ratio', value: '3.42', tooltip: 'Annual return / max drawdown' },
];

export function MetricsTableSection({ data, isEditing, onUpdate }: {
  data: MetricsTableData;
  isEditing?: boolean;
  onUpdate?: (data: MetricsTableData) => void;
}) {
  const handleChange = (field: keyof MetricsTableData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const metrics = data.metrics.length > 0 ? data.metrics : DEFAULT_METRICS;
  const cols = data.columns || 2;

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-${cols}`}>
          {metrics.map((metric, i) => (
            <div key={i} className="bg-surface border border-line rounded-xl p-5 hover:border-accent/50 transition">
              <div className="text-sm text-muted mb-1">{metric.label}</div>
              <div className="text-2xl font-bold text-ink">{metric.value}</div>
              {metric.tooltip && (
                <div className="text-xs text-muted mt-1">{metric.tooltip}</div>
              )}
            </div>
          ))}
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
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Columns</label>
              <select
                value={data.columns}
                onChange={(e) => handleChange('columns', parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value={1}>1 Column</option>
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-2">Metrics (one per line: label | value | tooltip)</label>
              <textarea
                value={metrics.map(m => `${m.label}|${m.value}|${m.tooltip || ''}`).join('\n')}
                onChange={(e) => {
                  const lines = e.target.value.split('\n').filter(l => l.trim());
                  const parsed = lines.map(l => {
                    const [label, value, tooltip] = l.split('|');
                    return { label: label?.trim() || '', value: value?.trim() || '', tooltip: tooltip?.trim() };
                  });
                  handleChange('metrics', parsed);
                }}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent font-mono text-sm"
                rows={8}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}