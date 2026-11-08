import type { TradeListData } from '@/lib/builder/schema';

const SAMPLE_TRADES = [
  { date: '2024-01-15 08:30', symbol: 'EURUSD', side: 'LONG', entry: 1.0845, exit: 1.0912, pnl: '+67 pips', pnlValue: 67 },
  { date: '2024-01-14 14:00', symbol: 'GBPUSD', side: 'SHORT', entry: 1.2634, exit: 1.2589, pnl: '+45 pips', pnlValue: 45 },
  { date: '2024-01-12 10:15', symbol: 'EURUSD', side: 'LONG', entry: 1.0798, exit: 1.0756, pnl: '-42 pips', pnlValue: -42 },
  { date: '2024-01-11 16:45', symbol: 'USDJPY', side: 'LONG', entry: 148.23, exit: 149.01, pnl: '+78 pips', pnlValue: 78 },
  { date: '2024-01-10 09:00', symbol: 'EURUSD', side: 'SHORT', entry: 1.0867, exit: 1.0823, pnl: '+44 pips', pnlValue: 44 },
  { date: '2024-01-09 13:30', symbol: 'GBPUSD', side: 'LONG', entry: 1.2598, exit: 1.2545, pnl: '-53 pips', pnlValue: -53 },
  { date: '2024-01-08 11:00', symbol: 'EURUSD', side: 'LONG', entry: 1.0734, exit: 1.0801, pnl: '+67 pips', pnlValue: 67 },
  { date: '2024-01-05 15:20', symbol: 'USDJPY', side: 'SHORT', entry: 149.45, exit: 148.89, pnl: '+56 pips', pnlValue: 56 },
];

export function TradeListSection({ data, isEditing, onUpdate }: {
  data: TradeListData;
  isEditing?: boolean;
  onUpdate?: (data: TradeListData) => void;
}) {
  const handleChange = (field: keyof TradeListData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const trades = SAMPLE_TRADES.slice(0, data.maxTrades || 50);
  const columns = data.columns || ['date', 'symbol', 'side', 'entry', 'exit', 'pnl'];

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="p-4 border-b border-line flex flex-wrap gap-2 items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink">Recent Trades</h2>
            {data.showFilters && (
              <div className="flex gap-2">
                <select className="px-3 py-1.5 bg-paper border border-line rounded-lg text-sm text-ink">
                  <option>All Symbols</option>
                  <option>EURUSD</option>
                  <option>GBPUSD</option>
                  <option>USDJPY</option>
                </select>
                <select className="px-3 py-1.5 bg-paper border border-line rounded-lg text-sm text-ink">
                  <option>All Sides</option>
                  <option>LONG</option>
                  <option>SHORT</option>
                </select>
                <select className="px-3 py-1.5 bg-paper border border-line rounded-lg text-sm text-ink">
                  <option>All P&L</option>
                  <option>Winners</option>
                  <option>Losers</option>
                </select>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper/50">
                <tr>
                  {columns.includes('date') && <th className="px-4 py-3 text-left text-muted font-medium">Date</th>}
                  {columns.includes('symbol') && <th className="px-4 py-3 text-left text-muted font-medium">Symbol</th>}
                  {columns.includes('side') && <th className="px-4 py-3 text-left text-muted font-medium">Side</th>}
                  {columns.includes('entry') && <th className="px-4 py-3 text-right text-muted font-medium">Entry</th>}
                  {columns.includes('exit') && <th className="px-4 py-3 text-right text-muted font-medium">Exit</th>}
                  {columns.includes('pnl') && <th className="px-4 py-3 text-right text-muted font-medium">P&L</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {trades.map((trade, i) => (
                  <tr key={i} className="hover:bg-paper/50 transition">
                    {columns.includes('date') && <td className="px-4 py-3 text-muted font-mono">{trade.date}</td>}
                    {columns.includes('symbol') && <td className="px-4 py-3 text-ink font-medium">{trade.symbol}</td>}
                    {columns.includes('side') && (
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${trade.side === 'LONG' ? 'bg-emerald/20 text-emerald' : 'bg-red/20 text-red'}`}>
                          {trade.side}
                        </span>
                      </td>
                    )}
                    {columns.includes('entry') && <td className="px-4 py-3 text-right text-muted font-mono">{trade.entry}</td>}
                    {columns.includes('exit') && <td className="px-4 py-3 text-right text-muted font-mono">{trade.exit}</td>}
                    {columns.includes('pnl') && (
                      <td className="px-4 py-3 text-right font-mono font-medium">
                        <span className={trade.pnlValue >= 0 ? 'text-emerald' : 'text-red'}>
                          {trade.pnl}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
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
                <label className="block text-xs font-medium text-muted mb-1">Max Trades</label>
                <input
                  type="number"
                  value={data.maxTrades}
                  onChange={(e) => handleChange('maxTrades', parseInt(e.target.value))}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Columns (comma separated)</label>
              <input
                type="text"
                value={columns.join(', ')}
                onChange={(e) => handleChange('columns', e.target.value.split(',').map(c => c.trim()))}
                className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={data.showFilters}
                onChange={(e) => handleChange('showFilters', e.target.checked)}
                className="rounded border-line text-accent focus:ring-accent"
              />
              Show Filters
            </label>
          </div>
        )}
      </div>
    </section>
  );
}