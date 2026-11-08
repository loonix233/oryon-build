import { useState } from 'react';
import type { FaqData, FaqItem } from '@/lib/builder/schema';

const DEFAULT_FAQS: FaqItem[] = [
  { question: 'What is the minimum capital required?', answer: 'You can start with as little as $500, though we recommend $2,000+ for proper position sizing.' },
  { question: 'Does this work with my broker?', answer: 'Yes, the strategy works with any MT4/MT5 broker that offers the traded symbols. We recommend ECN brokers with low spreads.' },
  { question: 'What is the expected drawdown?', answer: 'Historical max drawdown is 12.3%. However, past performance does not guarantee future results.' },
  { question: 'Can I modify the strategy parameters?', answer: 'The strategy comes with optimized parameters. We recommend running your own backtests before making changes.' },
  { question: 'Is there a money-back guarantee?', answer: 'We offer a 30-day money-back guarantee if you\'re not satisfied with the strategy performance.' },
];

export function FaqSection({ data, isEditing, onUpdate }: {
  data: FaqData;
  isEditing?: boolean;
  onUpdate?: (data: FaqData) => void;
}) {
  const handleChange = (field: keyof FaqData, value: unknown) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const faqs = data.items.length > 0 ? data.items : DEFAULT_FAQS;

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl font-bold text-ink mb-4">Frequently Asked Questions</h2>
          <p className="text-muted">Everything you need to know before getting started</p>
        </div>

        {data.layout === 'accordion' ? (
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <details
                key={i}
                className="group bg-surface border border-line rounded-xl overflow-hidden"
                open={openIndex === i}
                onToggle={() => setOpenIndex(openIndex === i ? null : i)}
              >
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none">
                  <span className="font-medium text-ink pr-4">{faq.question}</span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted transition-transform group-open:rotate-180">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </summary>
                <div className="px-5 pb-5 text-muted leading-relaxed">{faq.answer}</div>
              </details>
            ))}
          </div>
        ) : (
          <dl className="space-y-8">
            {faqs.map((faq, i) => (
              <div key={i} className="border-b border-line/50 pb-8 last:border-0">
                <dt className="font-medium text-ink mb-2">{faq.question}</dt>
                <dd className="text-muted leading-relaxed">{faq.answer}</dd>
              </div>
            ))}
          </dl>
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
                <option value="accordion">Accordion</option>
                <option value="list">List</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-2">FAQs (one per line: question | answer)</label>
              <textarea
                value={faqs.map(f => `${f.question}|${f.answer}`).join('\n')}
                onChange={(e) => {
                  const lines = e.target.value.split('\n').filter(l => l.trim());
                  const parsed = lines.map(l => {
                    const [question, answer] = l.split('|');
                    return { question: question?.trim() || '', answer: answer?.trim() || '' };
                  });
                  handleChange('items', parsed);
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