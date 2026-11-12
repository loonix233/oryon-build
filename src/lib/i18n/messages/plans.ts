/**
 * Traducciones de la pantalla de mejora de plan.
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente.
 */
type PlanLocale = "en" | "pt" | "fr" | "de" | "it";
type PlanRow = readonly [string, string, string, string, string, string];

const ROWS: readonly PlanRow[] = [
  [
    "Planes de Oryon: gratis para probar, Pro para operar y Equipo para mesas pequeñas.",
    "Oryon plans: free to try, Pro to trade and Team for small desks.",
    "Planos do Oryon: gratis para experimentar, Pro para operar e Equipa para mesas pequenas.",
    "Plans Oryon : gratuit pour essayer, Pro pour trader et Équipe pour les petites tables.",
    "Oryon-Pläne: kostenlos zum Testen, Pro zum Handeln und Team für kleine Desks.",
    "Piani Oryon: gratuito per provare, Pro per operare e Team per piccoli desk.",
  ],
  [
    "No. Puedes quedarte en Gratis indefinidamente con sus límites.",
    "No. You can stay on Free indefinitely with its limits.",
    "Não. Podes ficar no Gratis indefinidamente com os seus limites.",
    "Non. Tu peux rester sur Gratuit indéfiniment avec ses limites.",
    "Nein. Du kannst mit den entsprechenden Limits unbegrenzt im Gratis-Plan bleiben.",
    "No. Puoi restare su Gratis a tempo indeterminato con i suoi limiti.",
  ],
  [
    "Apúntate a la lista",
    "Join the waitlist",
    "Inscreve-te na lista",
    "Inscris-toi sur la liste",
    "Trag dich in die Liste ein",
    "Iscriviti alla lista",
  ],
  [
    "Sin pago ahora: te avisamos antes de abrir Stripe y decides entonces.",
    "No payment now: we'll let you know before Stripe opens and you decide then.",
    "Sem pagamento agora: avisamos-te antes de abrir a Stripe e decides então.",
    "Pas de paiement maintenant : nous te préviendrons avant l'ouverture de Stripe et tu décideras.",
    "Jetzt keine Zahlung: Wir benachrichtigen dich, bevor Stripe öffnet, und du entscheidest dann.",
    "Nessun pagamento ora: ti avviseremo prima di aprire Stripe e deciderai allora.",
  ],
  [
    "Solo en la app",
    "App only",
    "Apenas na app",
    "Uniquement dans l'app",
    "Nur in der App",
    "Solo nell'app",
  ],
  [
    "El dashboard, el riesgo, el copy y el piloto están en la app de escritorio. Se incluyen con los planes Pro y Equipo.",
    "Dashboard, risk, copy and auto-pilot live in the desktop app. They are included with the Pro and Team plans.",
    "O dashboard, o risco, o copy e o piloto estão na app de ambiente de trabalho. Incluem-se nos planos Pro e Equipa.",
    "Le tableau de bord, le risque, le copy et le pilote sont dans l'application de bureau. Ils sont inclus avec les offres Pro et Équipe.",
    "Dashboard, Risiko, Copy und Autopilot gibt es in der Desktop-App. Sie sind in den Plänen Pro und Team enthalten.",
    "Dashboard, rischio, copy e pilota sono nell'app desktop. Sono inclusi nei piani Pro e Team.",
  ],
  [
    "Descargar la app",
    "Download the app",
    "Descarregar a app",
    "Télécharger l'application",
    "App herunterladen",
    "Scarica l'app",
  ],
  [
    "Solo en la web",
    "Web only",
    "Apenas na web",
    "Uniquement sur le web",
    "Nur im Web",
    "Solo sul web",
  ],
  [
    "El dashboard, el riesgo, el copy y el piloto se consultan en la web. La app de escritorio se queda para construir, probar y operar.",
    "Dashboard, risk, copy and auto-pilot live on the web. The desktop app is for building, testing and trading.",
    "O dashboard, o risco, o copy e o piloto consultam-se na web. A app de ambiente de trabalho fica para construir, testar e operar.",
    "Le tableau de bord, le risque, le copy et le pilote se consultent sur le web. L'application de bureau sert à construire, tester et trader.",
    "Dashboard, Risiko, Copy und Autopilot gibt es im Web. Die Desktop-App ist zum Bauen, Testen und Handeln da.",
    "Dashboard, rischio, copy e pilota si consultano sul web. L'app desktop serve per costruire, testare e operare.",
  ],
  [
    "Abrir la web",
    "Open the web app",
    "Abrir a web",
    "Ouvrir le web",
    "Web öffnen",
    "Apri il web",
  ],
  [
    "Web completa: dashboard, riesgo, copy y piloto",
    "Full web app: dashboard, risk, copy and auto-pilot",
    "Web completa: dashboard, risco, copy e piloto",
    "Web complet : tableau de bord, risque, copy et pilote",
    "Komplette Web-App: Dashboard, Risiko, Copy und Autopilot",
    "Web completa: dashboard, rischio, copy e pilota",
  ],
  [
    "Web: laboratorio, biblioteca y avisos",
    "Web: lab, library and alerts",
    "Web: laboratório, biblioteca e avisos",
    "Web : laboratoire, bibliothèque et alertes",
    "Web: Labor, Bibliothek und Alarme",
    "Web: laboratorio, libreria e avvisi",
  ],
  [
    "Laboratorio y biblioteca web (sin app)",
    "Web lab and library (no app)",
    "Laboratório e biblioteca web (sem app)",
    "Laboratoire et bibliothèque web (sans app)",
    "Web-Labor und Bibliothek (ohne App)",
    "Laboratorio e libreria web (senza app)",
  ],
  [
    "2 despliegues en demo",
    "2 demo deployments",
    "2 implementações em demo",
    "2 déploiements en démo",
    "2 Demo-Deployments",
    "2 deployment in demo",
  ],
  [
    "Laboratorio, biblioteca y demo",
    "Lab, library and demo",
    "Laboratório, biblioteca e demo",
    "Laboratoire, bibliothèque et démo",
    "Labor, Bibliothek und Demo",
    "Laboratorio, libreria e demo",
  ],
  [
    "Avisos de precio (3 activos)",
    "Price alerts (3 assets)",
    "Avisos de preço (3 ativos)",
    "Alertes de prix (3 actifs)",
    "Preisalarme (3 Assets)",
    "Avvisi di prezzo (3 asset)",
  ],
  [
    "Ejecución en cuenta real",
    "Real-account execution",
    "Execução em conta real",
    "Exécution sur compte réel",
    "Ausführung auf Realkonten",
    "Esecuzione su conto reale",
  ],
  [
    "Copy trading y piloto automático",
    "Copy trading and auto-pilot",
    "Copy trading e piloto automático",
    "Copy trading et pilote automatique",
    "Copy-Trading und Autopilot",
    "Copy trading e pilota automatico",
  ],
  [
    "Telegram con ejecución automática",
    "Telegram with auto-execution",
    "Telegram com execução automática",
    "Telegram avec exécution automatique",
    "Telegram mit automatischer Ausführung",
    "Telegram con esecuzione automatica",
  ],
  [
    "Monitor de estrategias",
    "Strategy monitor",
    "Monitor de estratégias",
    "Suivi de stratégies",
    "Strategie-Monitor",
    "Monitor delle strategie",
  ],
  [
    "25 estrategias y 10 despliegues",
    "25 strategies and 10 deployments",
    "25 estratégias e 10 implementações",
    "25 stratégies et 10 déploiements",
    "25 Strategien und 10 Deployments",
    "25 strategie e 10 deployment",
  ],
  [
    "Exportar e importar todo",
    "Export and import everything",
    "Exportar e importar tudo",
    "Tout exporter et importer",
    "Alles exportieren und importieren",
    "Esporta e importa tutto",
  ],
  [
    "100 estrategias y 50 despliegues",
    "100 strategies and 50 deployments",
    "100 estratégias e 50 implementações",
    "100 stratégies et 50 déploiements",
    "100 Strategien und 50 Deployments",
    "100 strategie e 50 deployment",
  ],
  [
    "5.000 backtests al mes",
    "5,000 backtests a month",
    "5.000 backtests por mês",
    "5 000 backtests par mois",
    "5.000 Backtests pro Monat",
    "5.000 backtest al mese",
  ],
  [
    "2.000 llamadas de IA al mes",
    "2,000 AI calls a month",
    "2.000 chamadas de IA por mês",
    "2 000 appels d'IA par mois",
    "2.000 KI-Aufrufe pro Monat",
    "2.000 chiamate IA al mese",
  ],
  [
    "Biblioteca compartida del equipo",
    "Shared team library",
    "Biblioteca partilhada da equipa",
    "Bibliothèque partagée de l'équipe",
    "Gemeinsame Team-Bibliothek",
    "Libreria condivisa del team",
  ],
  [
    "Perfil público de equipo",
    "Public team profile",
    "Perfil público da equipa",
    "Profil public d'équipe",
    "Öffentliches Team-Profil",
    "Profilo pubblico del team",
  ],
  [
    "Función de Pro",
    "Pro feature",
    "Função Pro",
    "Fonction Pro",
    "Pro-Funktion",
    "Funzione Pro",
  ],
  [
    "Esta sección forma parte del plan Pro",
    "This section is part of the Pro plan",
    "Esta secção faz parte do plano Pro",
    "Cette section fait partie de l'offre Pro",
    "Dieser Bereich gehört zum Pro-Plan",
    "Questa sezione fa parte del piano Pro",
  ],
  [
    "Incluye la app de escritorio, ejecución en cuenta real, copy trading, Telegram con ejecución automática, monitor de estrategias y límites mucho más altos.",
    "It includes the desktop app, real-account execution, copy trading, Telegram auto-execution, strategy monitoring and much higher limits.",
    "Inclui a app de ambiente de trabalho, execução em conta real, copy trading, Telegram com execução automática, monitor de estratégias e limites muito mais altos.",
    "Il inclut l'application de bureau, l'exécution sur compte réel, le copy trading, Telegram avec exécution automatique, le suivi de stratégies et des limites bien plus élevées.",
    "Enthält die Desktop-App, Ausführung auf Realkonten, Copy-Trading, Telegram mit automatischer Ausführung, Strategie-Monitoring und deutlich höhere Limits.",
    "Include l'app desktop, esecuzione su conto reale, copy trading, Telegram con esecuzione automatica, monitor delle strategie e limiti molto più alti.",
  ],
  [
    "Ver planes y precios",
    "See plans and pricing",
    "Ver planos e preços",
    "Voir les offres et tarifs",
    "Pläne und Preise ansehen",
    "Vedi piani e prezzi",
  ],
  [
    "Volver al dashboard",
    "Back to dashboard",
    "Voltar ao dashboard",
    "Retour au tableau de bord",
    "Zurück zum Dashboard",
    "Torna alla dashboard",
  ],
];

function build(): Record<PlanLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<PlanLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const PLAN_GATE_MESSAGES = build();
