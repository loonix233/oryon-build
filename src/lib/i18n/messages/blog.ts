import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/**
 * Cuerpo de los artículos del blog.
 *
 * Las claves son el texto español de `src/lib/seo/content.ts`; el resto de
 * idiomas vive aquí y se aplica con el mismo `t()` que el resto de la interfaz.
 * Si se edita un artículo en español hay que actualizar su clave: el test de
 * cobertura de i18n avisa de las cadenas nuevas sin traducir.
 */
export const BLOG_MESSAGES: Record<Exclude<Locale, "es">, Dictionary> = {
  en: {
    "Cómo evitar el sobreajuste en un backtest":
      "How to avoid overfitting a backtest",
    "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.":
      "Warning signs, walk-forward, DSR, and a practical way to test less and better.",
    "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.":
      "Overfitting is not always visible in the curve. It shows up when you change a tiny parameter and the result falls apart.",
    "1. Prueba menos hipótesis": "1. Test fewer hypotheses",
    "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.":
      "Every extra test increases the chance of finding a coincidence. Write the hypothesis before looking at the data and keep the variants few.",
    "2. Usa walk-forward": "2. Use walk-forward",
    "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.":
      "Train on one window, test on the next, and repeat. If the edge disappears out of sample, you do not have a strategy; you have a curve.",
    "3. Mira el DSR, no solo el Sharpe": "3. Look at DSR, not just Sharpe",
    "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.":
      "The Deflated Sharpe Ratio discounts the best result you would expect by chance after many attempts. A Sharpe of 1.5 after 100 tries is worth less than 0.8 after 3.",
    "4. Cambia el régimen": "4. Change the regime",
    "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.":
      "Test the strategy in trend, range, and high and low volatility. If it only works in one regime, it depends on that regime coming back.",

    "Los costes ocultos que se comen tu backtest":
      "The hidden costs that eat your backtest",
    "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.":
      "Spread, commission, slippage, swap, and latency: how to model them and when to be suspicious.",
    "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.":
      "A backtest with zero costs is not optimistic: it is fiction. The question is not whether costs exist, but whether your edge survives them.",
    "Coste por lado": "Cost per side",
    "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.":
      "Spread, commission, and slippage are paid on entry and on exit. In strategies that target a few pips, cost can be most of the result.",
    "Spread variable": "Variable spread",
    "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.":
      "Spread is not constant: it changes with the session, volatility, and news. A backtest with a fixed spread can be too optimistic exactly when it matters.",
    "Latencia y fill": "Latency and fill",
    "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.":
      "The price you see is not always the price you get. Real execution quality measures the gap and warns you when the curve drifts away.",

    "De backtest a real sin engañarte":
      "From backtest to live without fooling yourself",
    "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.":
      "A checklist to move from simulation to demo and from demo to live with clear limits.",
    "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.":
      "Going from backtest to live is not a button. It is a sequence of validations and limits.",
    "1. Demo primero": "1. Demo first",
    "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.":
      "Run in demo with the same size, costs, and schedule. Compare the real curve with the simulated one and review execution quality.",
    "2. Límites antes de capital": "2. Limits before capital",
    "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.":
      "Set a daily loss limit, a maximum number of positions, and risk per trade. If you do not know how much you can lose on a bad day, you are not ready.",
    "3. Empieza pequeño": "3. Start small",
    "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.":
      "The first month live is an infrastructure test, not a profitability test. A connection failure or a strange spread can cost more than the signal.",
    "4. Ten un kill switch": "4. Keep a kill switch",
    "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.":
      "There must be a fast way to stop everything and close only Oryon's positions. The global stop exists for that.",

    "Correlación en cartera: cuando dos estrategias son una":
      "Portfolio correlation: when two strategies are one",
    "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.":
      "Why adding strategies does not always diversify, and how to use correlation to size positions.",
    "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.":
      "Having five strategies does not mean having five sources of return. If they all buy the same dollar, you have one bet with five names.",
    "Correlación positiva": "Positive correlation",
    "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.":
      "Two symbols that move together amplify risk when both are open. Oryon's portfolio shrinks the second entry when correlation is high.",
    "Ventana móvil": "Rolling window",
    "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.":
      "Correlation changes. Using the whole sample to size positions introduces look-ahead. The engine only uses data available up to each entry.",
    "Diversificación real": "Real diversification",
    "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.":
      "Look for strategies with different logic, not just different symbols. Trend and mean reversion can complement each other; two breakouts on the same index cannot.",
  },
  pt: {
    "Cómo evitar el sobreajuste en un backtest":
      "Como evitar o sobreajuste num backtest",
    "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.":
      "Sinais de alarme, walk-forward, DSR e uma forma prática de testar menos e melhor.",
    "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.":
      "O sobreajuste nem sempre se vê na curva. Vê-se quando mudas um parâmetro mínimo e o resultado desmorona.",
    "1. Prueba menos hipótesis": "1. Testa menos hipóteses",
    "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.":
      "Cada teste adicional aumenta a probabilidade de encontrar uma casualidade. Escreve a hipótese antes de olhar para os dados e limita as variantes.",
    "2. Usa walk-forward": "2. Usa walk-forward",
    "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.":
      "Treina numa janela, testa na seguinte e repete. Se a vantagem desaparece fora da amostra, não tens uma estratégia; tens uma curva.",
    "3. Mira el DSR, no solo el Sharpe": "3. Olha para o DSR, não só para o Sharpe",
    "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.":
      "O Deflated Sharpe Ratio desconta o melhor resultado esperável por azar após muitos testes. Um Sharpe de 1,5 após 100 tentativas vale menos do que 0,8 após 3.",
    "4. Cambia el régimen": "4. Muda o regime",
    "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.":
      "Testa a estratégia em tendência, intervalo, alta e baixa volatilidade. Se só funciona num regime, depende de esse regime voltar.",

    "Los costes ocultos que se comen tu backtest":
      "Os custos ocultos que comem o teu backtest",
    "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.":
      "Spread, comissão, slippage, swap e latência: como modelá-los e quando desconfiar.",
    "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.":
      "Um backtest com custos zero não é otimista: é ficção. A pergunta não é se há custos, mas se a tua vantagem sobrevive a eles.",
    "Coste por lado": "Custo por lado",
    "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.":
      "Spread, comissão e slippage pagam-se à entrada e à saída. Em estratégias de poucos pips, o custo pode ser a maior parte do resultado.",
    "Spread variable": "Spread variável",
    "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.":
      "O spread não é constante: muda por sessão, volatilidade e notícias. Um backtest com spread fixo pode ser demasiado otimista nos momentos que mais importam.",
    "Latencia y fill": "Latência e fill",
    "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.":
      "O preço que vês nem sempre é o que obténs. A qualidade de execução real mede a diferença e avisa se a curva se afasta.",

    "De backtest a real sin engañarte":
      "Do backtest ao real sem te enganares",
    "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.":
      "Uma checklist para passar da simulação à demo e da demo ao real com limites claros.",
    "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.":
      "O salto do backtest ao real não é um botão. É uma sequência de validações e limites.",
    "1. Demo primero": "1. Demo primeiro",
    "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.":
      "Executa em demo com o mesmo tamanho, custos e horário. Compara a curva real com a simulada e revê a qualidade de execução.",
    "2. Límites antes de capital": "2. Limites antes do capital",
    "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.":
      "Define limite diário, número de posições e risco por operação. Se não sabes quanto podes perder num dia mau, não estás pronto.",
    "3. Empieza pequeño": "3. Começa pequeno",
    "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.":
      "O primeiro mês no real é um teste de infraestrutura, não de rentabilidade. Uma falha de ligação ou um spread estranho pode custar mais do que o sinal.",
    "4. Ten un kill switch": "4. Tem um kill switch",
    "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.":
      "Tem de haver uma forma rápida de parar tudo e fechar apenas as posições da Oryon. A paragem global existe para isso.",

    "Correlación en cartera: cuando dos estrategias son una":
      "Correlação na carteira: quando duas estratégias são uma",
    "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.":
      "Porque somar estratégias nem sempre diversifica e como usar a correlação para dimensionar.",
    "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.":
      "Ter cinco estratégias não significa ter cinco fontes de retorno. Se todas compram o mesmo dólar, tens uma aposta com cinco nomes.",
    "Correlación positiva": "Correlação positiva",
    "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.":
      "Dois símbolos que se movem juntos amplificam o risco quando ambos estão abertos. A carteira da Oryon reduz o tamanho da segunda entrada se a correlação for alta.",
    "Ventana móvil": "Janela móvel",
    "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.":
      "A correlação muda. Usar toda a amostra para dimensionar introduz look-ahead. O motor usa dados disponíveis até cada entrada.",
    "Diversificación real": "Diversificação real",
    "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.":
      "Procura estratégias com lógicas diferentes, não apenas símbolos diferentes. Tendência e reversão podem complementar-se; dois rompimentos do mesmo índice não.",
  },
  fr: {
    "Cómo evitar el sobreajuste en un backtest":
      "Éviter le surapprentissage d'un backtest",
    "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.":
      "Signaux d'alerte, walk-forward, DSR et une façon pratique de tester moins mais mieux.",
    "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.":
      "Le surapprentissage ne se voit pas toujours dans la courbe. Il apparaît quand tu changes un paramètre minime et que le résultat s'effondre.",
    "1. Prueba menos hipótesis": "1. Teste moins d'hypothèses",
    "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.":
      "Chaque test supplémentaire augmente la probabilité de trouver une coïncidence. Écris l'hypothèse avant de regarder les données et limite les variantes.",
    "2. Usa walk-forward": "2. Utilise le walk-forward",
    "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.":
      "Entraîne sur une fenêtre, teste sur la suivante et répète. Si l'avantage disparaît hors échantillon, tu n'as pas une stratégie, tu as une courbe.",
    "3. Mira el DSR, no solo el Sharpe": "3. Regarde le DSR, pas seulement le Sharpe",
    "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.":
      "Le Deflated Sharpe Ratio actualise le meilleur résultat attendu par hasard après de nombreux essais. Un Sharpe de 1,5 après 100 tentatives vaut moins que 0,8 après 3.",
    "4. Cambia el régimen": "4. Change de régime",
    "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.":
      "Teste la stratégie en tendance, en range, en forte et en faible volatilité. Si elle ne fonctionne que dans un régime, elle dépend de son retour.",

    "Los costes ocultos que se comen tu backtest":
      "Les coûts cachés qui dévorent ton backtest",
    "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.":
      "Spread, commission, slippage, swap et latence : comment les modéliser et quand se méfier.",
    "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.":
      "Un backtest sans coûts n'est pas optimiste : c'est de la fiction. La question n'est pas de savoir s'il y a des coûts, mais si ton avantage y survit.",
    "Coste por lado": "Coût par côté",
    "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.":
      "Le spread, la commission et le slippage se paient à l'entrée et à la sortie. Sur des stratégies de quelques pips, le coût peut représenter l'essentiel du résultat.",
    "Spread variable": "Spread variable",
    "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.":
      "Le spread n'est pas constant : il change selon la séance, la volatilité et les nouvelles. Un backtest à spread fixe peut être trop optimiste aux moments qui comptent.",
    "Latencia y fill": "Latence et exécution",
    "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.":
      "Le prix que tu vois n'est pas toujours celui que tu obtiens. La qualité d'exécution réelle mesure l'écart et prévient quand la courbe décroche.",

    "De backtest a real sin engañarte":
      "Du backtest au réel sans se mentir",
    "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.":
      "Une checklist pour passer de la simulation au démo, puis du démo au réel avec des limites claires.",
    "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.":
      "Le passage du backtest au réel n'est pas un bouton. C'est une suite de validations et de limites.",
    "1. Demo primero": "1. Le démo d'abord",
    "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.":
      "Exécute en démo avec la même taille, les mêmes coûts et le même horaire. Compare la courbe réelle à la simulée et vérifie la qualité d'exécution.",
    "2. Límites antes de capital": "2. Des limites avant le capital",
    "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.":
      "Définis une limite journalière, un nombre de positions et un risque par opération. Si tu ne sais pas combien tu peux perdre un mauvais jour, tu n'es pas prêt.",
    "3. Empieza pequeño": "3. Commence petit",
    "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.":
      "Le premier mois en réel est un test d'infrastructure, pas de rentabilité. Une panne de connexion ou un spread étrange peut coûter plus que le signal.",
    "4. Ten un kill switch": "4. Garde un kill switch",
    "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.":
      "Il doit exister un moyen rapide de tout arrêter et de ne fermer que les positions d'Oryon. L'arrêt global est là pour ça.",

    "Correlación en cartera: cuando dos estrategias son una":
      "Corrélation en portefeuille : quand deux stratégies n'en font qu'une",
    "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.":
      "Pourquoi additionner des stratégies ne diversifie pas toujours, et comment utiliser la corrélation pour dimensionner.",
    "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.":
      "Avoir cinq stratégies ne signifie pas avoir cinq sources de rendement. Si elles achètent toutes le même dollar, tu as un pari avec cinq noms.",
    "Correlación positiva": "Corrélation positive",
    "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.":
      "Deux symboles qui bougent ensemble amplifient le risque quand les deux sont ouverts. Le portefeuille d'Oryon réduit la taille de la deuxième entrée si la corrélation est élevée.",
    "Ventana móvil": "Fenêtre glissante",
    "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.":
      "La corrélation change. Utiliser tout l'échantillon pour dimensionner introduit du look-ahead. Le moteur n'utilise que les données disponibles jusqu'à chaque entrée.",
    "Diversificación real": "Vraie diversification",
    "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.":
      "Cherche des stratégies aux logiques différentes, pas seulement des symboles différents. Tendance et retour à la moyenne peuvent se compléter ; deux cassures du même indice, non.",
  },
  de: {
    "Cómo evitar el sobreajuste en un backtest":
      "Overfitting in einem Backtest vermeiden",
    "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.":
      "Warnsignale, Walk-Forward, DSR und ein praktischer Weg, weniger und besser zu testen.",
    "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.":
      "Overfitting sieht man nicht immer in der Kurve. Es zeigt sich, wenn du einen winzigen Parameter änderst und das Ergebnis zusammenbricht.",
    "1. Prueba menos hipótesis": "1. Teste weniger Hypothesen",
    "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.":
      "Jeder zusätzliche Test erhöht die Wahrscheinlichkeit, einen Zufall zu finden. Schreibe die Hypothese auf, bevor du die Daten ansiehst, und begrenze die Varianten.",
    "2. Usa walk-forward": "2. Nutze Walk-Forward",
    "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.":
      "Trainiere in einem Fenster, teste im nächsten und wiederhole das. Wenn der Vorteil außerhalb der Stichprobe verschwindet, hast du keine Strategie, sondern eine Kurve.",
    "3. Mira el DSR, no solo el Sharpe": "3. Schau auf den DSR, nicht nur auf den Sharpe",
    "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.":
      "Der Deflated Sharpe Ratio diskontiert das beste Ergebnis, das nach vielen Versuchen zufällig zu erwarten wäre. Ein Sharpe von 1,5 nach 100 Versuchen ist weniger wert als 0,8 nach 3.",
    "4. Cambia el régimen": "4. Wechsle das Regime",
    "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.":
      "Teste die Strategie in Trend, Range sowie hoher und niedriger Volatilität. Wenn sie nur in einem Regime funktioniert, hängt sie davon ab, dass dieses Regime zurückkommt.",

    "Los costes ocultos que se comen tu backtest":
      "Die versteckten Kosten, die deinen Backtest auffressen",
    "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.":
      "Spread, Kommission, Slippage, Swap und Latenz: wie man sie modelliert und wann man misstrauisch wird.",
    "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.":
      "Ein Backtest ohne Kosten ist nicht optimistisch, sondern Fiktion. Die Frage ist nicht, ob es Kosten gibt, sondern ob dein Vorteil sie überlebt.",
    "Coste por lado": "Kosten pro Seite",
    "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.":
      "Spread, Kommission und Slippage fallen beim Einstieg und beim Ausstieg an. Bei Strategien mit wenigen Pips können die Kosten den Großteil des Ergebnisses ausmachen.",
    "Spread variable": "Variabler Spread",
    "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.":
      "Der Spread ist nicht konstant: er ändert sich mit Sitzung, Volatilität und Nachrichten. Ein Backtest mit festem Spread kann genau dann zu optimistisch sein, wenn es zählt.",
    "Latencia y fill": "Latenz und Ausführung",
    "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.":
      "Der Preis, den du siehst, ist nicht immer der, den du bekommst. Die reale Ausführungsqualität misst die Differenz und warnt, wenn die Kurve abweicht.",

    "De backtest a real sin engañarte":
      "Vom Backtest in den Livebetrieb, ohne dich zu täuschen",
    "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.":
      "Eine Checkliste für den Weg von der Simulation zum Demo- und dann zum Livekonto, mit klaren Grenzen.",
    "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.":
      "Der Sprung vom Backtest in den Livebetrieb ist kein Knopf. Er ist eine Abfolge von Prüfungen und Grenzen.",
    "1. Demo primero": "1. Erst Demo",
    "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.":
      "Laufe im Demo mit derselben Größe, denselben Kosten und demselben Zeitplan. Vergleiche die reale Kurve mit der simulierten und prüfe die Ausführungsqualität.",
    "2. Límites antes de capital": "2. Grenzen vor Kapital",
    "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.":
      "Lege ein Tageslimit, eine maximale Positionszahl und das Risiko pro Trade fest. Wenn du nicht weißt, wie viel du an einem schlechten Tag verlieren kannst, bist du nicht bereit.",
    "3. Empieza pequeño": "3. Fang klein an",
    "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.":
      "Der erste Monat live ist ein Infrastrukturttest, kein Rentabilitätstest. Ein Verbindungsfehler oder ein seltsamer Spread kann mehr kosten als das Signal.",
    "4. Ten un kill switch": "4. Halte einen Kill Switch bereit",
    "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.":
      "Es muss einen schnellen Weg geben, alles zu stoppen und nur die Positionen von Oryon zu schließen. Der globale Stopp ist genau dafür da.",

    "Correlación en cartera: cuando dos estrategias son una":
      "Korrelation im Portfolio: wenn zwei Strategien eine sind",
    "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.":
      "Warum mehr Strategien nicht immer diversifizieren und wie man die Korrelation zur Positionsgröße nutzt.",
    "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.":
      "Fünf Strategien bedeuten nicht fünf Renditequellen. Wenn alle denselben Dollar kaufen, hast du eine Wette mit fünf Namen.",
    "Correlación positiva": "Positive Korrelation",
    "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.":
      "Zwei Symbole, die sich gemeinsam bewegen, verstärken das Risiko, wenn beide offen sind. Das Portfolio von Oryon verkleinert den zweiten Einstieg bei hoher Korrelation.",
    "Ventana móvil": "Gleitendes Fenster",
    "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.":
      "Korrelation ändert sich. Die gesamte Stichprobe zur Positionsgröße zu nutzen, führt Look-ahead ein. Die Engine nutzt nur Daten, die bis zum jeweiligen Einstieg verfügbar waren.",
    "Diversificación real": "Echte Diversifikation",
    "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.":
      "Suche Strategien mit unterschiedlicher Logik, nicht nur unterschiedliche Symbole. Trend und Mean Reversion können sich ergänzen; zwei Ausbrüche im selben Index nicht.",
  },
  it: {
    "Cómo evitar el sobreajuste en un backtest":
      "Come evitare l'overfitting in un backtest",
    "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.":
      "Segnali d'allarme, walk-forward, DSR e un modo pratico di testare meno e meglio.",
    "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.":
      "L'overfitting non si vede sempre nella curva. Si vede quando cambi un parametro minimo e il risultato crolla.",
    "1. Prueba menos hipótesis": "1. Testa meno ipotesi",
    "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.":
      "Ogni test in più aumenta la probabilità di trovare una casualità. Scrivi l'ipotesi prima di guardare i dati e limita le varianti.",
    "2. Usa walk-forward": "2. Usa il walk-forward",
    "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.":
      "Addestra su una finestra, testa sulla successiva e ripeti. Se il vantaggio sparisce fuori campione, non hai una strategia: hai una curva.",
    "3. Mira el DSR, no solo el Sharpe": "3. Guarda il DSR, non solo lo Sharpe",
    "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.":
      "Il Deflated Sharpe Ratio sconta il miglior risultato atteso per caso dopo molti tentativi. Uno Sharpe di 1,5 dopo 100 prove vale meno di 0,8 dopo 3.",
    "4. Cambia el régimen": "4. Cambia regime",
    "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.":
      "Testa la strategia in tendenza, range, alta e bassa volatilità. Se funziona solo in un regime, dipende dal ritorno di quel regime.",

    "Los costes ocultos que se comen tu backtest":
      "I costi nascosti che si mangiano il tuo backtest",
    "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.":
      "Spread, commissione, slippage, swap e latenza: come modellarli e quando diffidare.",
    "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.":
      "Un backtest senza costi non è ottimista: è finzione. La domanda non è se ci sono costi, ma se il tuo vantaggio sopravvive a essi.",
    "Coste por lado": "Costo per lato",
    "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.":
      "Spread, commissione e slippage si pagano in entrata e in uscita. Nelle strategie da pochi pip il costo può essere la maggior parte del risultato.",
    "Spread variable": "Spread variabile",
    "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.":
      "Lo spread non è costante: cambia con la sessione, la volatilità e le notizie. Un backtest con spread fisso può essere troppo ottimista proprio nei momenti che contano.",
    "Latencia y fill": "Latenza e fill",
    "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.":
      "Il prezzo che vedi non è sempre quello che ottieni. La qualità di esecuzione reale misura la differenza e avvisa se la curva si allontana.",

    "De backtest a real sin engañarte":
      "Dal backtest al reale senza ingannarti",
    "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.":
      "Una checklist per passare dalla simulazione alla demo e dalla demo al reale con limiti chiari.",
    "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.":
      "Il salto dal backtest al reale non è un pulsante. È una sequenza di verifiche e limiti.",
    "1. Demo primero": "1. Prima la demo",
    "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.":
      "Esegui in demo con la stessa dimensione, gli stessi costi e lo stesso orario. Confronta la curva reale con quella simulata e controlla la qualità di esecuzione.",
    "2. Límites antes de capital": "2. Limiti prima del capitale",
    "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.":
      "Definisci un limite giornaliero, un numero massimo di posizioni e il rischio per operazione. Se non sai quanto puoi perdere in una giornata storta, non sei pronto.",
    "3. Empieza pequeño": "3. Inizia in piccolo",
    "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.":
      "Il primo mese nel reale è un test di infrastruttura, non di redditività. Un problema di connessione o uno spread strano può costare più del segnale.",
    "4. Ten un kill switch": "4. Tieni un kill switch",
    "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.":
      "Deve esserci un modo rapido per fermare tutto e chiudere solo le posizioni di Oryon. Lo stop globale esiste per questo.",

    "Correlación en cartera: cuando dos estrategias son una":
      "Correlazione di portafoglio: quando due strategie sono una",
    "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.":
      "Perché aggiungere strategie non sempre diversifica e come usare la correlazione per dimensionare.",
    "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.":
      "Avere cinque strategie non significa avere cinque fonti di rendimento. Se comprano tutte lo stesso dollaro, hai una scommessa con cinque nomi.",
    "Correlación positiva": "Correlazione positiva",
    "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.":
      "Due simboli che si muovono insieme amplificano il rischio quando entrambi sono aperti. Il portafoglio di Oryon riduce la dimensione del secondo ingresso se la correlazione è alta.",
    "Ventana móvil": "Finestra mobile",
    "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.":
      "La correlazione cambia. Usare tutto il campione per dimensionare introduce look-ahead. Il motore usa solo i dati disponibili fino a ogni ingresso.",
    "Diversificación real": "Diversificazione reale",
    "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.":
      "Cerca strategie con logiche diverse, non solo simboli diversi. Trend e mean reversion possono completarsi; due rotture dello stesso indice no.",
  },
};
