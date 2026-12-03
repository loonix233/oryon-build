/**
 * Textos de ayuda de los controles.
 *
 * Se escriben una sola vez para que la misma palabra signifique lo mismo en el
 * laboratorio, en el despliegue y en el espejo. Pensados para leerse sin saber
 * jerga: qué es, para qué sirve y qué pasa si lo cambias.
 */
export const HELP = {
  lab: {
    market:
      "Familia de activos que analizas. Crypto usa velas de Binance; forex y metales usan Yahoo Finance. Al cambiarla cambian los símbolos disponibles y de dónde salen los datos.",
    timeframe:
      "Cuánto dura cada vela: 1m es un minuto, 1h una hora, 4h cuatro horas, 1d un día. Cuanto más pequeña, más operaciones y más ruido.",
    symbol:
      "Activo concreto que se compra o se vende, por ejemplo XAUUSD (oro) o BTCUSDT. Debe existir en el proveedor de datos elegido.",
    direction:
      "Largo = comprar esperando que suba. Corto = vender esperando que baje. Ambos = la estrategia puede hacer las dos cosas.",
    reverse:
      "Si una posición va en contra y llega la señal opuesta, la cierra y abre la contraria en esa misma vela. Si está apagado, solo cierra y espera.",
    model:
      "Estilo de bot que quieres construir. Cambia la temporalidad y el riesgo recomendados, y puede cargar una plantilla de reglas. En los modelos que el motor no simula (arbitraje, martingala) solo se guarda la etiqueta y el backtest avisa.",
    positionSize:
      "Porcentaje del capital que se pone en cada operación. En el backtest se aplica al equity disponible en ese momento.",
    stopLoss:
      "Si el precio se mueve este porcentaje en contra, la operación se cierra para limitar la pérdida. Vacío = sin stop.",
    stopMode:
      "Cómo se coloca el stop. Porcentaje usa una distancia fija; ATR se adapta a la volatilidad (más amplio cuando el mercado se mueve mucho); swing lo pone detrás del último mínimo/máximo; sin stop deja la operación sin protección.",
    stopAtr:
      "El ATR mide cuánto se mueve el precio por vela. El stop se coloca a N veces ese movimiento: 2 significa el doble de la volatilidad reciente. Un múltiplo mayor aguanta más ruido, pero arriesga más por operación.",
    stopSwing:
      "Coloca el stop detrás del mínimo más bajo (en largo) o del máximo más alto (en corto) de las últimas velas. El margen añade un pequeño colchón para que el stop no quede pegado al nivel.",
    takeProfit:
      "Si el precio se mueve este porcentaje a favor, la operación se cierra con beneficio. Vacío = sin objetivo.",
    takeMode:
      "Cómo se coloca el objetivo. Porcentaje usa una distancia fija; ATR busca un múltiplo de la volatilidad; swing apunta al último máximo/mínimo relevante; sin objetivo deja que cierren el stop, el trailing o la señal.",
    takeAtr:
      "Distancia del objetivo medida en ATR. Con 3, el objetivo está a tres veces el movimiento medio reciente. Más múltiplo = objetivo más lejano y menos aciertos, pero mayor beneficio por acierto.",
    takeSwing:
      "Apunta al máximo más alto (en largo) o al mínimo más bajo (en corto) de las últimas velas. El margen acerca el objetivo un poco para intentar ejecutarlo antes de que el precio rebote.",
    trailingMode:
      "Trailing stop: cuando la operación gana, el stop se acerca al precio para proteger el beneficio. Porcentaje usa una distancia fija; ATR se adapta a la volatilidad. Nunca aleja el stop, solo lo aprieta.",
    trailingActivation:
      "Cuánto tiene que ganar la operación antes de empezar a arrastrar el stop. 0 empieza desde el primer momento; 1 significa que primero debe ganar un 1 %.",
    breakeven:
      "Cuando la operación gana el porcentaje indicado, el stop se mueve a la entrada (más un pequeño margen). Así, si el precio se da la vuelta, la operación se cierra sin pérdida en vez de volver al stop inicial.",
    maxBars:
      "Cierra la operación después de N velas aunque no haya tocado stop ni objetivo. Vacío = sin límite de tiempo.",
    spread:
      "Diferencia entre el precio de compra y el de venta. Se paga en cada entrada y salida y empeora el resultado.",
    commission: "Comisión que cobra el bróker por cada operación.",
    slippage:
      "Deslizamiento: diferencia entre el precio que esperabas y el que realmente consigues al ejecutar. Se suma al coste.",
    dataReal:
      "Descarga velas históricas reales de Binance o Yahoo Finance. Es lo que se acerca a operar de verdad.",
    dataSynthetic:
      "Genera un mercado aleatorio reproducible. Sirve para probar el motor sin internet, pero no dice nada del futuro.",
    bars:
      "Número de velas históricas que recorre el backtest. Más velas = muestra más larga y fiable, pero tarda más.",
    indicators:
      "Hay medias (SMA, EMA, WMA, HMA…), osciladores (RSI, estocástico, ADX, CCI…), bandas y canales (Bollinger, Keltner, Donchian, Ichimoku, SuperTrend) y volumen (OBV, MFI, VWAP…). P es el periodo principal; P2 y P3 son periodos secundarios y × el multiplicador de desviación o ATR.",
    conditions:
      "Cada fila compara dos cosas con un operador. «precio» usa open/high/low/close de la vela; «ind.» un indicador; «valor» un número fijo. «todas» = se cumplen todas (Y); «alguna» = basta una (O).",
    saveName: "Nombre con el que aparecerá en tu biblioteca de estrategias.",
    saveNote:
      "Qué cambiaste y por qué. Queda junto a esta versión en el historial para que no repitas pruebas a ciegas.",
  },

  conditions: {
    operators:
      "≥ y ≤ incluyen el valor; > y < no. «cruza ↑» se cumple solo en la vela en que el valor pasa de estar por debajo a por encima; «cruza ↓» al contrario.",
  },

  deploy: {
    version:
      "Versión guardada de la estrategia que se va a ejecutar. «última» es la más reciente.",
    mode:
      "Simulación calcula y registra las órdenes sin enviarlas al bróker. Cuenta demo las envía a la cuenta demo de MetaTrader 5. Cuenta real las envía a una cuenta real y exige una autorización extra.",
    symbol:
      "Nombre del símbolo tal y como lo llama tu bróker; puede llevar sufijo (por ejemplo XAUUSD.a). Debe corresponder al símbolo del backtest.",
    timeframe:
      "Velas que evalúa el bot: 1m, 5m, 15m, 1h, 4h o 1d. La misma temporalidad se usa en el Strategy Tester de MT5.",
    risk:
      "Porcentaje del capital de la cuenta que se arriesga en cada operación. 1 % es conservador; 5 % ya es agresivo.",
    dailyLoss:
      "Si la cuenta pierde este porcentaje en un día, se dejan de abrir operaciones hasta el día siguiente.",
    real:
      "Autorización extra para cuentas reales. Sin marcarla, Oryon no envía ninguna orden a una cuenta real.",
  },

  mirror: {
    risk:
      "Porcentaje del capital de la cuenta de destino que se arriesga en cada operación copiada.",
    maxPositions:
      "Número máximo de posiciones abiertas a la vez en el destino. Si se alcanza, las nuevas señales se ignoran.",
    dailyLoss:
      "Si el destino pierde este porcentaje en un día, el espejo deja de copiar hasta el día siguiente.",
    real:
      "Permite copiar a una cuenta real. Si el destino es real y esto está apagado, no se envía ninguna orden.",
  },

  optimize: {
    axis:
      "Marca los parámetros que quieres probar. Oryon ejecuta el backtest con cada combinación de valores.",
    range:
      "Desde el valor inicial, subiendo de Paso en Paso, hasta el valor final. Cada combinación es un backtest.",
    objective:
      "La métrica que se maximiza para elegir la mejor combinación. Cambiar el objetivo cambia la estrategia ganadora.",
    folds:
      "Tramos del walk-forward: se entrena con unos y se valida con el siguiente. Sirve para ver si el resultado aguanta fuera de la muestra.",
  },

  copy: {
    risk:
      "Riesgo declarado por el trader de la señal en MQL5. Bajo suele implicar menos apalancamiento y stops más amplios.",
    monthly:
      "Rentabilidad del mes en curso. Un mes bueno aislado no dice mucho; míralo junto al historial completo.",
    dd:
      "Drawdown máximo histórico: la peor caída desde un máximo de capital. Filtra las señales que se hunden.",
    weeks:
      "Semanas que la señal lleva publicada. Más tiempo = más historial para juzgarla.",
    ops:
      "Número mínimo de operaciones registradas. Con pocas operaciones no se pueden sacar conclusiones.",
    pf:
      "Profit factor mínimo: ganancia bruta dividida entre pérdida bruta. 1,3 significa que gana 1,30 por cada 1 perdido.",
    price: "Cuota mensual de la señal en MQL5. 0 = gratuita.",
    subs:
      "Número mínimo de suscriptores. Da una idea de cuánta gente la sigue, no de si es buena.",
  },

  ai: {
    prompt:
      "Describe la idea en lenguaje normal. La IA la convierte en una estrategia válida y editable; no ejecuta ni envía órdenes.",
  },

  bot: {
    risk:
      "Porcentaje del capital que el piloto arriesga sumando todas sus posiciones. Se reparte a partes iguales entre los mercados activos: nunca se multiplica el riesgo por el número de mercados.",
    totalRisk:
      "Riesgo conjunto del piloto. Con 3 % y seis mercados, cada posición arriesga un 0,5 %. Subirlo aumenta el tamaño de todas las operaciones del piloto.",
    dailyLoss:
      "Si el conjunto del piloto pierde este porcentaje en un día, cierra lo abierto y detiene todos sus mercados hasta que lo vuelvas a activar. Es un freno común, no por mercado.",
    markets:
      "Solo se pueden marcar los mercados que tu bróker permite operar ahora mismo. Los índices y las cripto solo aparecen disponibles si el bróker ofrece el CFD correspondiente; los ETF no se usan como sustituto.",
  },

  runner: {
    what:
      "La web no ejecuta MetaTrader 5: eso solo puede pasar en tu PC. Aquí dejas escrito qué debe ejecutar el PC. Oryon en el PC lo consulta cada 20 segundos, arranca o para el piloto y devuelve el estado real.",
    strategy:
      "Solo aparecen las estrategias guardadas en el PC que esté abierto y conectado. Si acabas de crear una, espera unos segundos a que se publique.",
    markets:
      "Los mercados que quieres vigilar. El PC descarta los que el bróker no permita operar en ese momento y te lo dirá en el estado.",
    risk:
      "Riesgo total del piloto, repartido entre los mercados activos. Con 3 % y nueve mercados, cada uno arriesga un 0,33 %.",
    dailyLoss:
      "Si el conjunto pierde este porcentaje en un día, el PC cierra el piloto y espera a que lo reactives.",
    stop:
      "Detener cierra las posiciones abiertas del piloto remoto y deja de vigilar el mercado en el PC. La estrategia guardada no se borra.",
  },
} as const;

/** Glosario de métricas del backtest, para la ayuda de la sección. */
export const METRIC_HELP = [
  {
    title: "Retorno neto",
    body: "Ganancia o pérdida total en porcentaje sobre el capital inicial, ya descontados spread, comisión y slippage.",
  },
  {
    title: "Drawdown máx.",
    body: "La mayor caída desde un máximo de capital hasta el mínimo posterior. Mide el dolor del camino, no el resultado final.",
  },
  {
    title: "Win rate",
    body: "Porcentaje de operaciones ganadoras sobre el total. Un win rate bajo puede ser rentable si las ganancias son mayores que las pérdidas.",
  },
  {
    title: "Profit factor",
    body: "Ganancia bruta dividida entre pérdida bruta. Por encima de 1 la estrategia gana; por debajo, pierde. Se suele buscar por encima de 1,3.",
  },
  {
    title: "Sharpe",
    body: "Rentabilidad ajustada al riesgo: cuánto ganas por cada unidad de volatilidad. Más alto es mejor; negativo significa que no compensa el riesgo.",
  },
  {
    title: "Expectativa",
    body: "Ganancia media esperada por operación, en porcentaje. Es lo que puedes esperar de media cada vez que el motor abre una posición.",
  },
  {
    title: "Exposición",
    body: "Porcentaje de velas en las que hubo una posición abierta. Baja exposición = mucho tiempo fuera del mercado.",
  },
  {
    title: "Costes",
    body: "Total pagado en spread, comisiones y slippage durante el backtest, en unidades de la cuenta.",
  },
] as const;
