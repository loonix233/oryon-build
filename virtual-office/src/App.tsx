import { useEffect, useState } from 'react'
import { DashboardClient } from './components/dashboard/DashboardClient'
import { BuilderPage } from './components/builder/BuilderPage'
import { VirtualOffice3DPage } from './pages/VirtualOffice3DPage'
import { TEMPLATES } from './lib/builder/schema'
import { generateId, validatePage, type Page } from './lib/builder/schema'

type Route = 'dashboard' | 'builder' | 'preview' | 'virtual-office-3d'

function App() {
  const [mounted, setMounted] = useState(false)
  const [route, setRoute] = useState<Route>('virtual-office-3d')
  const [builderPage, setBuilderPage] = useState<Page | null>(null)

  useEffect(() => {
    setMounted(true)
    // Check for saved page in localStorage
    try {
      const saved = localStorage.getItem('oryon-builder-page')
      if (saved) {
        const page = JSON.parse(saved)
        setBuilderPage(page)
      }
    } catch {}
  }, [])

  if (!mounted) {
    return (
      <div className="flex h-screen items-center justify-center bg-paper">
        <div className="text-center">
          <div className="font-display text-3xl font-medium text-ink mb-2">Oryon</div>
          <div className="text-muted">Cargando Virtual Office...</div>
        </div>
      </div>
    )
  }

  const handleSavePage = (page: Page) => {
    setBuilderPage(page)
    localStorage.setItem('oryon-builder-page', JSON.stringify(page))
  }

  const handlePublishPage = (page: Page) => {
    const published = { ...page, status: 'published' as const, publishedAt: new Date() }
    setBuilderPage(published)
    localStorage.setItem('oryon-builder-page', JSON.stringify(published))
    alert('Page published! (In production, this would deploy to Vercel)')
  }

  const handleExportPage = (page: Page) => {
    const html = generateStaticHTML(page)
    const blob = new Blob([html], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${page.name.toLowerCase().replace(/\s+/g, '-')}.html`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getDefaultSettings = () => ({
    seo: { title: '', description: '', ogType: 'website' as const, twitterCard: 'summary_large_image' as const },
    analytics: {},
    theme: { primaryColor: '#10b981', secondaryColor: '#64748b', fontFamily: 'inter' as const, borderRadius: 'md' as const },
  })

  const handleNewPage = (template?: keyof typeof TEMPLATES) => {
    const tmpl = template ? TEMPLATES[template] : TEMPLATES['single-strategy']
    const newSections = tmpl.sections.map(s => ({ ...s, id: generateId() }))
    newSections.forEach((s, i) => { s.order = i; })
    const newPage: Page = {
      id: generateId(),
      name: tmpl.name,
      template: tmpl.name.toLowerCase().replace(/\s+/g, '-') as any,
      sections: newSections,
      settings: getDefaultSettings(),
      createdAt: new Date(),
      updatedAt: new Date(),
      status: 'draft',
    }
    setBuilderPage(validatePage(newPage))
    setRoute('builder')
  }

  const renderRoute = () => {
    switch (route) {
      case 'builder':
        return (
          <BuilderPage
            initialPage={builderPage || undefined}
            onSave={handleSavePage}
            onPublish={handlePublishPage}
            onExport={handleExportPage}
          />
        )
      case 'preview':
        return <PreviewPage page={builderPage} onBack={() => setRoute('builder')} />
      case 'virtual-office-3d':
        return <VirtualOffice3DPage />
      default:
        return <DashboardClient />
    }
  }

  const isOffice = route === 'virtual-office-3d'

  return (
    <div className="flex h-screen bg-paper overflow-hidden">
      {!isOffice && (
        <nav className="fixed top-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur border-b border-line lg:static lg:border-0 lg:bg-transparent">
          <div className="max-w-full mx-auto px-4 h-12 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <span className="font-display text-xl font-medium text-ink">Oryon Virtual Office</span>
              <div className="hidden lg:flex items-center gap-1 border border-line rounded-lg bg-paper p-1">
                <button
                  onClick={() => setRoute('dashboard')}
                  className={`px-3 py-1.5 text-sm rounded-md transition ${route === 'dashboard' ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setRoute('builder')}
                  className={`px-3 py-1.5 text-sm rounded-md transition ${route === 'builder' ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}
                >
                  Page Builder
                </button>
                <button
                  onClick={() => setRoute('virtual-office-3d')}
                  className="px-3 py-1.5 text-sm rounded-md transition text-muted hover:text-ink"
                >
                  3D Office
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {route === 'builder' && (
                <button
                  onClick={() => handleNewPage()}
                  className="px-3 py-1.5 text-sm bg-accent text-paper rounded-lg hover:bg-accent/90 transition hidden sm:flex"
                >
                  + New Page
                </button>
              )}
            </div>
          </div>
        </nav>
      )}

      {isOffice && (
        <div
          style={{
            position: 'fixed',
            top: 12,
            left: 12,
            zIndex: 1150,
            display: 'flex',
            gap: 6,
            alignItems: 'center',
            pointerEvents: 'auto',
          }}
        >
          <span
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 11,
              fontWeight: 700,
              color: '#34d399',
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid rgba(16,185,129,.35)',
              background: 'rgba(7,12,22,.9)',
              backdropFilter: 'blur(10px)',
            }}
          >
            ORYON · COMPANY
          </span>
          <button
            onClick={() => setRoute('dashboard')}
            style={{
              fontFamily: 'system-ui, sans-serif',
              fontSize: 11,
              color: '#94a3b8',
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,.2)',
              background: 'rgba(7,12,22,.9)',
              cursor: 'pointer',
              backdropFilter: 'blur(10px)',
            }}
          >
            ← Dashboard
          </button>
          <button
            onClick={() => setRoute('builder')}
            style={{
              fontFamily: 'system-ui, sans-serif',
              fontSize: 11,
              color: '#94a3b8',
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid rgba(148,163,184,.2)',
              background: 'rgba(7,12,22,.9)',
              cursor: 'pointer',
              backdropFilter: 'blur(10px)',
            }}
          >
            Page Builder
          </button>
        </div>
      )}

      <main className={isOffice ? 'flex-1 h-screen overflow-hidden' : 'flex-1 pt-12 lg:pt-0'}>
        {renderRoute()}
      </main>
    </div>
  )
}

function PreviewPage({ page, onBack }: { page: Page | null; onBack: () => void }) {
  if (!page) return <div className="flex h-full items-center justify-center text-muted">No page to preview</div>

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-line flex items-center justify-between bg-surface">
        <button onClick={onBack} className="px-3 py-1.5 text-sm border border-line rounded-lg text-ink hover:bg-paper transition">
          ← Back to Builder
        </button>
        <h1 className="font-medium text-ink">{page.name}</h1>
        <span className="px-2 py-1 text-xs bg-accent/10 text-accent rounded">{page.status}</span>
      </div>
      <div className="flex-1 overflow-auto p-8 bg-slate-100 dark:bg-slate-900">
        <div className="max-w-5xl mx-auto bg-paper shadow-2xl rounded-xl overflow-hidden">
          <div className="min-h-[600px] p-8">
            {page.sections
              .filter(s => s.enabled)
              .sort((a, b) => a.order - b.order)
              .map((section, i) => (
                <div key={section.id} className="mb-8 p-4 border-b border-line/50 last:border-0">
                  <div className="text-center text-muted text-sm mb-2">Section {i + 1}: {section.type}</div>
                  <pre className="bg-slate-900 text-slate-100 p-4 rounded text-xs overflow-auto">{JSON.stringify(section.data, null, 2)}</pre>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function generateStaticHTML(page: Page): string {
  const sectionsHtml = page.sections
    .filter(s => s.enabled)
    .sort((a, b) => a.order - b.order)
    .map(section => generateSectionHTML(section))
    .join('\n')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${page.settings.seo?.title || page.name}</title>
  <meta name="description" content="${page.settings.seo?.description || ''}">
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            ink: '#0f172a',
            paper: '#ffffff',
            muted: '#64748b',
            accent: '#10b981',
            surface: '#f8fafc',
            line: '#e2e8f0',
          }
        }
      }
    }
  </script>
  ${page.settings.analytics?.plausibleDomain ? `<script defer data-domain="${page.settings.analytics.plausibleDomain}" src="https://plausible.io/js/script.js"></script>` : ''}
  ${page.settings.analytics?.gaMeasurementId ? `
    <script async src="https://www.googletagmanager.com/gtag/js?id=${page.settings.analytics.gaMeasurementId}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${page.settings.analytics.gaMeasurementId}');
    </script>
  ` : ''}
  ${page.settings.analytics?.customScripts || ''}
</head>
<body class="bg-paper text-ink antialiased">
  ${sectionsHtml}
</body>
</html>`
}

function generateSectionHTML(section: any): string {
  const data = section.data
  switch (section.type) {
    case 'hero':
      return `<section class="py-20 lg:py-32 px-4 text-center${data.backgroundImage ? ` relative overflow-hidden` : ''}"${data.backgroundImage ? ` style="background-image: url(${data.backgroundImage})"` : ''}>
        ${data.backgroundImage ? '<div class="absolute inset-0 bg-gradient-to-b from-transparent via-white/50 to-white" />' : ''}
        <div className="relative max-w-4xl mx-auto">
          ${data.showTrustBadges ? '<div class="flex flex-wrap justify-center gap-2 mb-6 text-sm text-muted"><span class="px-3 py-1 rounded-full bg-white/80 border border-line">Verified Results</span><span class="px-3 py-1 rounded-full bg-white/80 border border-line">Real Trading Data</span><span class="px-3 py-1 rounded-full bg-white/80 border border-line">No Curve Fitting</span></div>' : ''}
          <h1 class="font-bold text-4xl lg:text-5xl text-ink mb-4 leading-tight">${data.headline}</h1>
          ${data.subheadline ? `<p class="text-lg lg:text-xl text-muted mb-8 max-w-2xl mx-auto leading-relaxed">${data.subheadline}</p>` : ''}
          ${data.ctaText && data.ctaLink ? `<a href="${data.ctaLink}" class="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent text-white font-medium hover:bg-accent/90 transition">${data.ctaText} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></a>` : ''}
        </div>
      </section>`

    case 'strategy-card':
      return `<section class="py-16 px-4">
        <div class="max-w-5xl mx-auto">
          ${data.title ? `<div class="text-center mb-10"><h2 class="font-bold text-3xl text-ink mb-2">${data.title}</h2>${data.description ? `<p class="text-muted max-w-2xl mx-auto">${data.description}</p>` : ''}</div>` : ''}
          <div class="grid gap-6 lg:grid-cols-12">
            <div class="lg:col-span-7 space-y-6">
              ${data.showEquityChart ? `<div class="bg-surface border border-line rounded-xl p-6"><h3 class="font-medium text-ink mb-4">Equity Curve</h3><div class="h-80 bg-paper rounded"></div></div>` : ''}
              <div class="bg-surface border border-line rounded-xl p-6">
                <h3 class="font-medium text-ink mb-4">Key Metrics</h3>
                <div class="grid gap-4 sm:grid-cols-2">
                  ${Object.entries(data.metrics).map(([label, value]) => `<div class="p-4 bg-paper rounded-lg"><div class="text-2xl font-bold text-ink">${value}</div><div class="text-sm text-muted">${label}</div></div>`).join('')}
                </div>
              </div>
            </div>
            <div class="lg:col-span-5 space-y-6">
              <div class="bg-surface border border-line rounded-xl p-6">
                <h3 class="font-medium text-ink mb-4">Strategy Info</h3>
                <dl class="space-y-3 text-sm">
                  <div class="flex justify-between"><dt class="text-muted">Type</dt><dd class="text-ink font-medium">Mean Reversion</dd></div>
                  <div class="flex justify-between"><dt class="text-muted">Timeframe</dt><dd class="text-ink font-medium">1H</dd></div>
                  <div class="flex justify-between"><dt class="text-muted">Symbols</dt><dd class="text-ink font-medium">EURUSD, GBPUSD</dd></div>
                  <div class="flex justify-between"><dt class="text-muted">Period</dt><dd class="text-ink font-medium">2020-2024</dd></div>
                </dl>
              </div>
              <div class="bg-accent/10 border border-accent/20 rounded-xl p-6 text-center">
                <h3 class="font-medium text-ink mb-2">Ready to Trade?</h3>
                <p class="text-sm text-muted mb-4">Start copying this strategy today</p>
                <a href="#checkout" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-white font-medium hover:bg-accent/90 transition">Get Access <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></a>
              </div>
            </div>
          </div>
        </div>
      </section>`

    case 'metrics-table':
      return `<section class="py-16 px-4">
        <div class="max-w-5xl mx-auto">
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-${data.columns || 2}">
            ${Object.entries(data.metrics).map(([label, value]) => `<div class="bg-surface border border-line rounded-xl p-5"><div class="text-sm text-muted mb-1">${label}</div><div class="text-2xl font-bold text-ink">${value}</div></div>`).join('')}
          </div>
        </div>
      </section>`

    case 'equity-chart':
      return `<section class="py-16 px-4">
        <div class="max-w-5xl mx-auto">
          <div class="bg-surface border border-line rounded-xl p-6">
            <h2 class="font-bold text-2xl text-ink mb-6">${data.chartType === 'equity' ? 'Equity Curve' : data.chartType === 'drawdown' ? 'Drawdown' : 'Rolling Returns'}</h2>
            <div class="h-[${data.height}px] bg-paper rounded"></div>
          </div>
        </div>
      </section>`

    case 'trade-list':
      return `<section class="py-16 px-4">
        <div class="max-w-5xl mx-auto">
          <div class="bg-surface border border-line rounded-xl overflow-hidden">
            <div class="p-4 border-b border-line"><h2 class="font-bold text-xl text-ink">Recent Trades</h2></div>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="bg-paper/50"><tr><th class="px-4 py-3 text-left text-muted">Date</th><th class="px-4 py-3 text-left text-muted">Symbol</th><th class="px-4 py-3 text-left text-muted">Side</th><th class="px-4 py-3 text-right text-muted">Entry</th><th class="px-4 py-3 text-right text-muted">Exit</th><th class="px-4 py-3 text-right text-muted">P&L</th></tr></thead>
                <tbody class="divide-y divide-line">
                  <tr><td class="px-4 py-3 text-muted">2024-01-15</td><td class="px-4 py-3">EURUSD</td><td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs bg-emerald/20 text-emerald">LONG</span></td><td class="px-4 py-3 text-right text-muted">1.0845</td><td class="px-4 py-3 text-right text-muted">1.0912</td><td class="px-4 py-3 text-right text-emerald">+67 pips</td></tr>
                  <tr><td class="px-4 py-3 text-muted">2024-01-14</td><td class="px-4 py-3">GBPUSD</td><td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs bg-red/20 text-red">SHORT</span></td><td class="px-4 py-3 text-right text-muted">1.2634</td><td class="px-4 py-3 text-right text-muted">1.2589</td><td class="px-4 py-3 text-right text-emerald">+45 pips</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>`

    case 'testimonials':
      return `<section class="py-16 px-4">
        <div class="max-w-5xl mx-auto">
          <div class="text-center mb-12"><h2 class="font-bold text-3xl text-ink mb-4">What Traders Say</h2><p class="text-muted max-w-2xl mx-auto">Real results from real traders</p></div>
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            ${data.testimonials.map((t: any) => `<div class="bg-surface border border-line rounded-xl p-6"><div class="flex gap-1 mb-3">${'★'.repeat(t.rating)}</div><p class="text-ink mb-4">"${t.content}"</p><div class="flex items-center gap-3"><div class="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-medium">${t.name.split(' ').map((n: string) => n[0]).join('')}</div><div><div class="font-medium text-ink">${t.name}</div>${t.role ? `<div class="text-sm text-muted">${t.role}</div>` : ''}</div></div></div>`).join('')}
          </div>
        </div>
      </section>`

    case 'faq':
      return `<section class="py-16 px-4">
        <div class="max-w-3xl mx-auto">
          <div class="text-center mb-12"><h2 class="font-bold text-3xl text-ink mb-4">Frequently Asked Questions</h2><p class="text-muted">Everything you need to know</p></div>
          <div class="space-y-3">
            ${data.items.map((f: any) => `<details class="group bg-surface border border-line rounded-xl overflow-hidden"><summary class="flex items-center justify-between p-5 cursor-pointer list-none"><span class="font-medium text-ink pr-4">${f.question}</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted"><path d="M6 9l6 6 6-6" /></svg></summary><div class="px-5 pb-5 text-muted leading-relaxed">${f.answer}</div></details>`).join('')}
          </div>
        </div>
      </section>`

    case 'cta':
      return `<section class="py-20 px-4" style="${data.backgroundColor ? `background: ${data.backgroundColor}` : 'background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'}">
        <div class="max-w-3xl mx-auto text-center">
          <h2 class="font-bold text-3xl lg:text-4xl text-white mb-4">${data.headline}</h2>
          ${data.subheadline ? `<p class="text-lg text-slate-300 mb-8 max-w-2xl mx-auto">${data.subheadline}</p>` : ''}
          <div class="flex flex-wrap items-center justify-center gap-4">
            ${data.primaryButton?.text && data.primaryButton?.link ? `<a href="${data.primaryButton.link}" class="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg bg-white text-slate-900 font-medium hover:bg-slate-100 transition text-lg">${data.primaryButton.text} <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></a>` : ''}
            ${data.secondaryButton?.text && data.secondaryButton?.link ? `<a href="${data.secondaryButton.link}" class="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg border-2 border-white/30 text-white font-medium hover:border-white hover:bg-white/10 transition text-lg">${data.secondaryButton.text}</a>` : ''}
          </div>
        </div>
      </section>`

    case 'custom-html':
      return `<section class="py-16 px-4"><div class="max-w-5xl mx-auto">${data.html}</div></section>`

    default:
      return ''
  }
}

export default App