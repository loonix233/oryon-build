import { useEffect, useRef } from 'react';
import type { CustomHtmlData } from '@/lib/builder/schema';

export function CustomHtmlSection({ data, isEditing, onUpdate }: {
  data: CustomHtmlData;
  isEditing?: boolean;
  onUpdate?: (data: CustomHtmlData) => void;
}) {
  const handleChange = (field: keyof CustomHtmlData, value: string) => {
    if (!onUpdate) return;
    onUpdate({ ...data, [field]: value });
  };

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isEditing && containerRef.current) {
      containerRef.current.innerHTML = data.html;
    }
  }, [data.html, isEditing]);

  return (
    <section className={`py-16 px-4 ${isEditing ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="max-w-5xl mx-auto">
        <div ref={containerRef} className="bg-surface border border-line rounded-xl p-6 min-h-[200px]" dangerouslySetInnerHTML={isEditing ? undefined : { __html: data.html }} />

        {isEditing && (
          <div className="mt-4 p-4 bg-surface/80 backdrop-blur rounded-xl border border-line max-w-4xl mx-auto space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-muted">HTML Content</label>
              <span className="text-xs text-muted">HTML is sanitized on publish</span>
            </div>
            <textarea
              value={data.html}
              onChange={(e) => handleChange('html', e.target.value)}
              className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent font-mono text-sm"
              rows={12}
              spellCheck={false}
              placeholder="<div class='custom-component'>Your HTML here...</div>"
            />
            <div className="text-xs text-muted">
              Tip: Use Tailwind classes available in the page. Scripts are stripped on publish for security.
            </div>
          </div>
        )}
      </div>
    </section>
  );
}