export interface ContentSection {
  title: string;
  body: string;
  bullets?: string[];
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface SeoArticle {
  slug: string;
  kind: "mercado" | "temporalidad" | "tipo" | "comparativa" | "blog";
  eyebrow: string;
  title: string;
  description: string;
  intro: string;
  sections: ContentSection[];
  bullets?: string[];
  faq?: FaqItem[];
  related?: Array<{ label: string; href: string }>;
  date?: string;
  readingTime?: string;
}

const baseRelated = [
  { label: "Demo sin registro", href: "/#demo" },
  { label: "Biblioteca pública", href: "/biblioteca" },
  { label: "Metodología", href: "/confianza" },
];

export const MARKETS: SeoArticle[] = [
  {
    slug: "forex",
    kind: "mercado",
    eyebrow: "mercado",
    title: "Backtest de forex: sesiones, spreads y costes reales",
    description:
      "Cómo plantear un backtest de forex que tenga en cuenta sesiones, spreads variables, comisiones y el riesgo de los pares correlacionados.",
    intro:
      "El forex no es un mercado continuo ni un precio único. El spread cambia por sesión, los pares comparten divisas y las noticias mueven liquidez. Un backtest de forex útil tiene que modelar eso, no solo el precio.",
    sections: [
      {
        title: "Sesiones y liquidez",
        body:
          "Asia, Londres, Nueva York y el solapamiento de Londres/Nueva York tienen perfiles distintos. Un sistema de ruptura que funciona en la apertura de Londres puede ser ruido en Asia. En Oryon puedes agrupar la calidad de ejecución real por sesión y comparar el spread medio de cada franja.",
        bullets: [
          "Asia: menos liquidez y rangos más estrechos.",
          "Londres: mayor volumen y expansión de volatilidad.",
          "Solapamiento: spread más ajustado, pero más ruido de noticias.",
          "Nueva York: reversiones y cierres de sesión.",
        ],
      },
      {
        title: "Pares correlacionados",
        body:
          "EURUSD y GBPUSD comparten el dólar; AUDUSD y NZDUSD comparten el apetito por riesgo. Si despliegas varios pares sin mirar la correlación, estás duplicando la misma apuesta. La cartera de Oryon calcula la matriz de correlación y reduce el tamaño cuando dos entradas se parecen.",
      },
      {
        title: "Costes que no se ven",
        body:
          "Además del spread, hay comisión por lote, swap nocturno y deslizamiento. Un backtest de forex con costes cero es una fantasía. Oryon aplica costes por lado y la página de calidad de ejecución mide el fill real frente al tick de referencia.",
      },
    ],
    faq: [
      {
        q: "¿Qué temporalidad es mejor para forex?",
        a: "Depende de la estrategia y del coste. En 1m y 5m el spread pesa más; en 4h y 1d hay menos operaciones y más muestra por movimiento. Prueba la misma idea en varias temporalidades y mira la robustez, no solo el retorno.",
      },
      {
        q: "¿Puedo usar datos de un bróker distinto?",
        a: "Sí, pero los spreads y horarios pueden cambiar. Úsalo como aproximación y valida la ejecución en tu cuenta demo antes de operar en real.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "cripto",
    kind: "mercado",
    eyebrow: "mercado",
    title: "Backtest de cripto: 24/7, volatilidad y riesgo de cola",
    description:
      "Qué cambia al hacer backtest de cripto: mercado 24/7, volatilidad, datos de exchange, comisiones y riesgo de correlación extrema.",
    intro:
      "Cripto no cierra, no tiene una sesión central y puede pasar de la calma a un movimiento de cola en minutos. Eso cambia la muestra, los costes y la forma de dimensionar posiciones.",
    sections: [
      {
        title: "Mercado 24/7",
        body:
          "No hay campana de apertura ni cierre. Los patrones de sesión importan menos, pero los fines de semana y la liquidez de madrugada pueden tener spreads distintos. Oryon marca cripto como 24/7 en la calidad de ejecución y no fuerza sesiones de forex.",
      },
      {
        title: "Volatilidad y tamaño",
        body:
          "La volatilidad de cripto hace que un stop porcentual fijo se quede corto o largo según el régimen. Prueba stops por ATR y revisa el drawdown. Un retorno alto con un drawdown del 40% no es una estrategia operable para todo el mundo.",
      },
      {
        title: "Datos y exchanges",
        body:
          "Distintos exchanges tienen precios, comisiones y profundidad distintos. Oryon usa datos públicos de Binance para cripto y deja explícito el proveedor. Si operas en otro exchange, la calidad de ejecución real te dirá cuánto se separa.",
      },
    ],
    faq: [
      {
        q: "¿Cripto es más fácil de backtestear?",
        a: "Hay datos gratuitos y mercado continuo, pero la volatilidad y las colas hacen que el riesgo de ruina sea más relevante. No confundas facilidad de datos con facilidad de operar.",
      },
      {
        q: "¿Cómo afecta el fin de semana?",
        a: "Puede haber menos liquidez y spreads más amplios. Si tu estrategia opera 24/7, incluye fines de semana en la muestra y revisa la ejecución por franjas.",
      },
    ],
    related: baseRelated,
  },
];

export const TIMEFRAMES: SeoArticle[] = [
  {
    slug: "1m",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest en 1 minuto: ruido, costes y velocidad",
    description:
      "Cuándo tiene sentido un backtest en 1m, qué costes lo matan y cómo evitar conclusiones con muestras minúsculas.",
    intro:
      "1m da muchas velas y muchas señales, pero también mucho ruido y costes. Es la temporalidad donde un backtest bonito se rompe más rápido al pasar a real.",
    sections: [
      {
        title: "Qué se puede probar",
        body:
          "Scalping, rupturas de rango y sistemas intradía de alta frecuencia. Necesitas una muestra larga y una modelización de spread y latencia muy honesta.",
      },
      {
        title: "El coste manda",
        body:
          "Con stops de pocos pips, el spread y el deslizamiento pueden ser una parte grande del resultado. Si el retorno desaparece al doblar los costes, no es una estrategia robusta.",
      },
    ],
    faq: [
      {
        q: "¿Cuántas velas necesito en 1m?",
        a: "Para una primera exploración, miles. Para confiar, varias muestras de mercado y walk-forward. Desconfía de resultados con pocas operaciones.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "5m",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest en 5 minutos: intradía con menos ruido",
    description:
      "Ventajas y límites de la temporalidad de 5m para sistemas intradía, con costes y sesiones.",
    intro:
      "5m conserva el pulso intradía pero filtra parte del ruido de 1m. Sigue siendo sensible al spread y a la hora del día.",
    sections: [
      {
        title: "Equilibrio entre señal y coste",
        body:
          "Los stops suelen ser mayores que en 1m, así que el coste pesa menos. Aun así, conviene separar la muestra por sesiones y revisar la calidad de ejecución.",
      },
      {
        title: "Riesgo de sobreajuste",
        body:
          "Hay suficientes velas para encontrar patrones que no existen. Usa walk-forward y prueba variaciones de parámetros; si solo funciona con un juego exacto, probablemente es azar.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "15m",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest en 15 minutos: el punto medio intradía",
    description:
      "La temporalidad de 15m para tendencia intradía, reversión y sistemas de sesión.",
    intro:
      "15m es un compromiso habitual: suficientes señales para estudiar, menos ruido que 5m y menos operaciones que 1m.",
    sections: [
      {
        title: "Tendencia y reversión",
        body:
          "Funciona bien para estructuras de tendencia con pullback y para reversiones en niveles. La clave es que el objetivo sea mayor que el coste y que el stop tenga espacio para respirar.",
      },
      {
        title: "Sesiones",
        body:
          "En forex, la misma estrategia puede comportarse distinto en Asia y en Londres. Separa resultados por sesión antes de decidir.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "1h",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest en 1 hora: menos ruido, más contexto",
    description:
      "Cómo usar 1h para estrategias de tendencia y swing con costes razonables.",
    intro:
      "1h es una de las temporalidades más equilibradas para forex y cripto. Hay contexto suficiente y el coste por operación pesa menos que en intradía.",
    sections: [
      {
        title: "Tendencia con paciencia",
        body:
          "Cruce de medias, rupturas y pullbacks tienen más espacio. Aun así, necesitas una muestra amplia: en 1h, un año son miles de velas pero no tantas operaciones.",
      },
      {
        title: "Costes y sesiones",
        body:
          "El spread sigue importando, pero menos. La calidad de ejecución por sesión ayuda a detectar si el bróker ensancha el spread en momentos concretos.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "4h",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest en 4 horas: swing y menos operaciones",
    description:
      "Ventajas de 4h para swing trading, con muestras más pequeñas y mayor peso por operación.",
    intro:
      "4h reduce el número de operaciones y aumenta el peso de cada una. El backtest es más limpio de costes, pero la muestra estadística se reduce.",
    sections: [
      {
        title: "Menos ruido, menos muestra",
        body:
          "Un sistema de 4h puede tener 20-40 operaciones al año. Con esa muestra, el Sharpe y el win rate son frágiles. Usa walk-forward y no saques conclusiones de un puñado de trades.",
      },
      {
        title: "Riesgo de gaps",
        body:
          "En forex, los gaps de fin de semana y las noticias pueden saltarse el stop. El motor prioriza el stop en huecos de apertura, pero el fill real puede ser peor.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "1d",
    kind: "temporalidad",
    eyebrow: "temporalidad",
    title: "Backtest diario: tendencia de largo plazo",
    description:
      "Cómo plantear un backtest en 1d con muestras largas, benchmark y paciencia.",
    intro:
      "1d es la temporalidad de la tendencia lenta y las carteras de asignación. La muestra puede abarcar años, pero el número de operaciones sigue siendo limitado.",
    sections: [
      {
        title: "Muestras largas",
        body:
          "Necesitas varios ciclos de mercado, no solo un año alcista. Compara con buy & hold y revisa el drawdown en crisis.",
      },
      {
        title: "Menos costes, más exposición",
        body:
          "El coste por operación pesa poco, pero el tiempo en mercado y el riesgo de cola pesan más. Un stop diario puede ser demasiado ajustado para la volatilidad real.",
      },
    ],
    related: baseRelated,
  },
];

export const TYPES: SeoArticle[] = [
  {
    slug: "tendencia",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Estrategias de tendencia: seguir al mercado sin perseguirlo",
    description:
      "Cómo construir y validar estrategias de tendencia con medias, rupturas y trailing stops.",
    intro:
      "Una estrategia de tendencia no adivina el futuro: intenta capturar una parte de un movimiento ya iniciado. El reto es entrar tarde, salir a tiempo y sobrevivir a los rangos.",
    sections: [
      {
        title: "Lógica",
        body:
          "Se compra cuando el precio demuestra fuerza y se vende cuando la pierde. Medias móviles, rupturas de máximos y canales son las herramientas habituales.",
        bullets: [
          "Cruce de medias: simple, pero llega tarde en rangos.",
          "Ruptura de máximo: captura expansión, sufre falsas rupturas.",
          "Pullback a media: mejor precio, requiere que la tendencia siga.",
        ],
      },
      {
        title: "Riesgo",
        body:
          "El win rate suele ser bajo y el profit factor depende de pocas operaciones grandes. El trailing stop ayuda, pero puede cortar tendencias sanas. Prueba distintos regímenes de volatilidad.",
      },
      {
        title: "Cómo validarla",
        body:
          "Compara con buy & hold, revisa el drawdown en rangos y prueba la estrategia en varios mercados. Una tendencia que solo funciona en un activo y un año es una anécdota.",
      },
    ],
    faq: [
      {
        q: "¿Necesito indicadores?",
        a: "No. Puedes usar precio y estructura. Los indicadores son una forma de resumir el pasado; no añaden información mágica.",
      },
      {
        q: "¿Mejor 1h o 4h?",
        a: "Depende de tu paciencia y del coste. 1h da más muestra; 4h reduce ruido pero también operaciones. Prueba ambas y mira robustez.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "reversion",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Reversión a la media: comprar el exceso, no la caída",
    description:
      "Estrategias de reversión con RSI, bandas y niveles, y sus riesgos en tendencias fuertes.",
    intro:
      "La reversión a la media funciona hasta que el mercado entra en tendencia y la media se aleja. Necesita un filtro de régimen y un stop claro.",
    sections: [
      {
        title: "Lógica",
        body:
          "Se busca un precio estadísticamente alejado de su media y se apuesta a que vuelva. RSI, bandas de Bollinger y desviaciones son habituales.",
      },
      {
        title: "El peligro",
        body:
          "Comprar sobreventa en una tendencia bajista es coger un cuchillo. Filtra con tendencia de fondo, volatilidad o niveles de soporte, y usa stops por ATR.",
      },
      {
        title: "Validación",
        body:
          "Mira el win rate y el profit factor por separado. La reversión suele ganar muchas veces poco y perder pocas veces mucho; el drawdown puede ser engañoso.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "ruptura",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Rupturas: capturar expansión sin regalar el stop",
    description:
      "Cómo validar estrategias de ruptura de máximos, mínimos y rangos, con filtros de volumen y volatilidad.",
    intro:
      "Una ruptura busca que el precio salga de un rango y continúe. La dificultad no es detectar la ruptura, sino filtrar las falsas y gestionar el stop.",
    sections: [
      {
        title: "Qué buscar",
        body:
          "Rangos claros, compresión de volatilidad y niveles repetidos. La ruptura de máximos de 20 velas es un ejemplo simple y transparente.",
      },
      {
        title: "Falsas rupturas",
        body:
          "Un filtro de cierre por encima del nivel, volumen o ATR reduce algunas falsas señales, pero no las elimina. El stop debe estar donde la idea deja de tener sentido.",
      },
      {
        title: "Costes",
        body:
          "Las rupturas suelen operar en momentos de volatilidad, cuando el spread se amplía. Revisa la calidad de ejecución real antes de confiar en el backtest.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "volatilidad",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Estrategias de volatilidad: tamaño y régimen",
    description:
      "Cómo usar ATR, bandas y compresión de volatilidad para dimensionar y filtrar estrategias.",
    intro:
      "La volatilidad no es una dirección. Una estrategia de volatilidad puede operar expansión, compresión o simplemente adaptar el tamaño de posición al régimen.",
    sections: [
      {
        title: "Medir el régimen",
        body:
          "ATR, desviación estándar y bandas de Bollinger resumen la volatilidad reciente. Un stop fijo en % se comporta distinto en un régimen de calma que en uno de pánico.",
      },
      {
        title: "Dimensionar",
        body:
          "Si el stop se coloca a 2 ATR, el tamaño debe ajustarse para que el riesgo en dinero sea constante. Oryon permite stops por ATR y la cartera limita el riesgo agregado.",
      },
      {
        title: "Cuidado con el sobreajuste",
        body:
          "Elegir el multiplicador de ATR que mejor queda en la muestra es fácil. Prueba una rejilla y observa si la ventaja sobrevive en walk-forward.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "scalping",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Scalping: cuando el coste decide el resultado",
    description:
      "Qué necesita un backtest de scalping para no mentir: spread, latencia, fill rate y muestra.",
    intro:
      "El scalping busca muchas operaciones pequeñas. Es la estrategia donde el spread, la latencia y los rechazos tienen más peso relativo.",
    sections: [
      {
        title: "Costes por delante",
        body:
          "Si tu objetivo es 5 pips y el spread más comisión es 2, el margen es pequeño. Prueba el backtest con costes realistas y luego revisa la ejecución real por sesión.",
      },
      {
        title: "Latencia y fill",
        body:
          "Un fill peor de lo esperado puede convertir una ganancia en pérdida. Oryon mide slippage, latencia y fill rate en las órdenes reales.",
      },
      {
        title: "Muestra",
        body:
          "Muchas operaciones no significan buena muestra si todas vienen del mismo régimen. Separa por meses, sesiones y volatilidad.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "swing",
    kind: "tipo",
    eyebrow: "tipo de estrategia",
    title: "Swing trading: pocas operaciones, mucha paciencia",
    description:
      "Cómo validar estrategias de swing con muestras limitadas, gaps y riesgo de cola.",
    intro:
      "El swing trading mantiene posiciones durante días o semanas. La muestra es más pequeña y cada operación pesa más en el resultado.",
    sections: [
      {
        title: "Muestra limitada",
        body:
          "En 4h o 1d, un año puede dar pocas operaciones. Necesitas varios años y ciclos distintos para separar habilidad de suerte.",
      },
      {
        title: "Gaps y noticias",
        body:
          "El stop puede saltarse con un gap. El backtest prioriza el stop en la apertura, pero el fill real puede ser peor. Revisa el riesgo de cola.",
      },
      {
        title: "Cartera",
        body:
          "El swing encaja bien en carteras multi-símbolo, pero la correlación importa. Dos pares correlacionados no diversifican; duplican.",
      },
    ],
    related: baseRelated,
  },
];

export const COMPARISONS: SeoArticle[] = [
  {
    slug: "oryon-vs-hoja-calculo",
    kind: "comparativa",
    eyebrow: "comparativa",
    title: "Oryon vs hoja de cálculo para backtesting",
    description:
      "Por qué una hoja de cálculo se queda corta cuando pasas de una idea simple a costes, stops y cartera.",
    intro:
      "Una hoja de cálculo es perfecta para entender una idea. Se queda corta cuando hay stops intravela, costes, walk-forward, correlación y ejecución.",
    sections: [
      {
        title: "Lo que una hoja hace bien",
        body:
          "Cálculos transparentes, control total y cero cajas negras. Para una idea lineal y una muestra pequeña, puede ser suficiente.",
      },
      {
        title: "Dónde se rompe",
        body:
          "Modelar stops dentro de la vela, gaps, comisiones por lado, tamaño variable y cartera multi-símbolo exige un motor. Una hoja no te avisa de sobreajuste ni de correlación.",
      },
      {
        title: "Ventaja de Oryon",
        body:
          "Mismo formato para backtest, cartera, ejecución y exportación. Costes explícitos, límites implementados y comparación real vs simulada.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "oryon-vs-bots-caja-negra",
    kind: "comparativa",
    eyebrow: "comparativa",
    title: "Oryon vs bots de caja negra",
    description:
      "Qué puedes auditar en Oryon que no puedes auditar en un bot cerrado que promete rentabilidad.",
    intro:
      "Un bot de caja negra te pide confianza. Oryon te da la definición, el motor y las métricas para que decidas tú.",
    sections: [
      {
        title: "Transparencia",
        body:
          "La estrategia es un JSON legible. Puedes exportarla, versionarla y comparar dos versiones. No hay una señal secreta que no puedas inspeccionar.",
      },
      {
        title: "Límites",
        body:
          "Oryon implementa límites de pérdida, exposición y correlación. Un bot cerrado puede tenerlos, pero no puedes verificarlos.",
      },
      {
        title: "Expectativas",
        body:
          "Ninguna herramienta elimina el riesgo. Oryon no promete rentabilidad; mide y deja rastro. Eso es más útil que una promesa.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "oryon-vs-trading-manual",
    kind: "comparativa",
    eyebrow: "comparativa",
    title: "Oryon vs trading manual",
    description:
      "Qué aporta un motor determinista frente a decidir a mano, y qué sigue siendo mejor del criterio humano.",
    intro:
      "El trading manual tiene contexto y flexibilidad. El motor tiene consistencia, velocidad y capacidad de medir. No son enemigos.",
    sections: [
      {
        title: "Consistencia",
        body:
          "Un motor ejecuta la misma regla siempre. Un humano interpreta, duda y cambia. Para validar una idea, la consistencia es imprescindible.",
      },
      {
        title: "Contexto",
        body:
          "El humano entiende noticias y régimen. Oryon puede filtrar por volatilidad, sesión y correlación, pero no sustituye el juicio.",
      },
      {
        title: "Uso sensato",
        body:
          "Usa Oryon para medir y ejecutar reglas claras; usa tu criterio para decidir qué reglas merecen capital y cuándo parar.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "oryon-vs-backtester-generico",
    kind: "comparativa",
    eyebrow: "comparativa",
    title: "Oryon vs un backtester genérico",
    description:
      "Diferencias entre un backtester aislado y un sistema que conecta estrategia, cartera, riesgo y ejecución.",
    intro:
      "Un backtester genérico te da una curva. Oryon intenta responder si esa curva se puede operar: con límites, correlación y ejecución real.",
    sections: [
      {
        title: "Del backtest a la cartera",
        body:
          "Un resultado aislado no dice cómo convive con otras estrategias. Oryon comparte capital, límites y correlación en una cartera.",
      },
      {
        title: "De la cartera a la ejecución",
        body:
          "El fill real no es el cierre teórico. Oryon mide slippage, latencia, rechazos y spread por sesión.",
      },
      {
        title: "Del resultado a la decisión",
        body:
          "Métricas separadas, explicación determinista y avisos de divergencia. No una puntuación mágica.",
      },
    ],
    related: baseRelated,
  },
];

export const BLOG: SeoArticle[] = [
  {
    slug: "como-evitar-sobreajuste",
    kind: "blog",
    eyebrow: "blog técnico",
    title: "Cómo evitar el sobreajuste en un backtest",
    description:
      "Señales de alarma, walk-forward, DSR y una forma práctica de probar menos y mejor.",
    intro:
      "El sobreajuste no siempre se ve en la curva. Se ve cuando cambias un parámetro mínimo y el resultado se desmorona.",
    date: "2026-11-09",
    readingTime: "6 min",
    sections: [
      {
        title: "1. Prueba menos hipótesis",
        body:
          "Cada prueba adicional aumenta la probabilidad de encontrar una casualidad. Escribe la hipótesis antes de mirar los datos y limita las variantes.",
      },
      {
        title: "2. Usa walk-forward",
        body:
          "Entrena en una ventana, prueba en la siguiente y repite. Si la ventaja desaparece fuera de muestra, no tienes una estrategia; tienes una curva.",
      },
      {
        title: "3. Mira el DSR, no solo el Sharpe",
        body:
          "El Deflated Sharpe Ratio descuenta el mejor resultado esperable por azar tras muchas pruebas. Un Sharpe de 1.5 tras 100 intentos vale menos que un 0.8 tras 3.",
      },
      {
        title: "4. Cambia el régimen",
        body:
          "Prueba la estrategia en tendencia, rango, alta y baja volatilidad. Si solo funciona en un régimen, depende de que ese régimen vuelva.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "costes-ocultos-backtest",
    kind: "blog",
    eyebrow: "blog técnico",
    title: "Los costes ocultos que se comen tu backtest",
    description:
      "Spread, comisión, slippage, swap y latencia: cómo modelarlos y cuándo desconfiar.",
    intro:
      "Un backtest con costes cero no es optimista: es ficción. La pregunta no es si hay costes, sino si tu ventaja sobrevive a ellos.",
    date: "2026-11-08",
    readingTime: "5 min",
    sections: [
      {
        title: "Coste por lado",
        body:
          "Spread, comisión y slippage se pagan al entrar y al salir. En estrategias de pocos pips, el coste puede ser la mayor parte del resultado.",
      },
      {
        title: "Spread variable",
        body:
          "El spread no es constante: cambia por sesión, volatilidad y noticias. Un backtest con spread fijo puede ser demasiado optimista en los momentos que más importan.",
      },
      {
        title: "Latencia y fill",
        body:
          "El precio que ves no es siempre el que obtienes. La calidad de ejecución real mide la diferencia y avisa si la curva se separa.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "de-backtest-a-real",
    kind: "blog",
    eyebrow: "blog técnico",
    title: "De backtest a real sin engañarte",
    description:
      "Una checklist para pasar de la simulación a demo y de demo a real con límites claros.",
    intro:
      "El salto de backtest a real no es un botón. Es una secuencia de validaciones y límites.",
    date: "2026-11-07",
    readingTime: "7 min",
    sections: [
      {
        title: "1. Demo primero",
        body:
          "Ejecuta en demo con el mismo tamaño, costes y horario. Compara la curva real con la simulada y revisa la calidad de ejecución.",
      },
      {
        title: "2. Límites antes de capital",
        body:
          "Define límite diario, número de posiciones y riesgo por operación. Si no sabes cuánto puedes perder en un día malo, no estás listo.",
      },
      {
        title: "3. Empieza pequeño",
        body:
          "El primer mes en real es una prueba de infraestructura, no de rentabilidad. Un fallo de conexión o un spread raro puede costar más que la señal.",
      },
      {
        title: "4. Ten un kill switch",
        body:
          "Debe haber una forma rápida de detener todo y cerrar solo las posiciones de Oryon. La parada global existe para eso.",
      },
    ],
    related: baseRelated,
  },
  {
    slug: "correlacion-en-cartera",
    kind: "blog",
    eyebrow: "blog técnico",
    title: "Correlación en cartera: cuando dos estrategias son una",
    description:
      "Por qué sumar estrategias no siempre diversifica y cómo usar la correlación para dimensionar.",
    intro:
      "Tener cinco estrategias no significa tener cinco fuentes de retorno. Si todas compran el mismo dólar, tienes una apuesta con cinco nombres.",
    date: "2026-11-06",
    readingTime: "5 min",
    sections: [
      {
        title: "Correlación positiva",
        body:
          "Dos símbolos que se mueven juntos amplifican el riesgo cuando ambos están abiertos. La cartera de Oryon reduce el tamaño de la segunda entrada si la correlación es alta.",
      },
      {
        title: "Ventana móvil",
        body:
          "La correlación cambia. Usar toda la muestra para dimensionar introduce look-ahead. El motor usa datos disponibles hasta cada entrada.",
      },
      {
        title: "Diversificación real",
        body:
          "Busca estrategias con lógicas distintas, no solo símbolos distintos. Tendencia y reversión pueden complementarse; dos rupturas del mismo índice no.",
      },
    ],
    related: baseRelated,
  },
];

export const GLOSSARY: Array<{ term: string; definition: string }> = [
  { term: "Backtest", definition: "Simulación de una estrategia sobre datos históricos con reglas y costes definidos." },
  { term: "Drawdown", definition: "Caída desde el máximo de equity hasta el mínimo posterior. Mide el dolor, no solo el retorno." },
  { term: "Sharpe", definition: "Retorno ajustado por volatilidad. Un Sharpe alto con poca muestra puede ser ruido." },
  { term: "Profit factor", definition: "Ganancias brutas divididas por pérdidas brutas. Por debajo de 1, la estrategia pierde dinero antes de costes." },
  { term: "Slippage", definition: "Diferencia entre el precio esperado y el precio real de ejecución. Positivo cuando el fill es peor." },
  { term: "Spread", definition: "Diferencia entre el precio de compra (ask) y el de venta (bid). Es un coste implícito." },
  { term: "Comisión", definition: "Coste explícito que cobra el bróker por operar, normalmente por lote o por notional." },
  { term: "Walk-forward", definition: "Validación que entrena en una ventana y prueba en la siguiente para detectar sobreajuste." },
  { term: "Sobreajuste", definition: "Cuando una estrategia se adapta al ruido de la muestra y pierde ventaja fuera de ella." },
  { term: "PSR", definition: "Probabilistic Sharpe Ratio: probabilidad de que el Sharpe real sea positivo, ajustando por muestra y colas." },
  { term: "DSR", definition: "Deflated Sharpe Ratio: PSR descontando el mejor Sharpe esperable por azar tras varias pruebas." },
  { term: "Correlación", definition: "Grado en que dos series se mueven juntas. Alta correlación reduce la diversificación real." },
  { term: "Exposición bruta", definition: "Suma del notional de las posiciones abiertas dividida por el equity. Puede superar el 100% con apalancamiento." },
  { term: "Límite diario", definition: "Pérdida máxima permitida en un día. Al alcanzarla, el sistema cierra y deja de abrir hasta el día siguiente." },
  { term: "Magic number", definition: "Identificador que MetaTrader asigna a las órdenes. Oryon lo usa para cerrar solo sus posiciones." },
  { term: "Fill rate", definition: "Porcentaje de órdenes enviadas que se ejecutan. Incluye los rechazos en el denominador." },
  { term: "Latencia", definition: "Tiempo entre enviar una orden y recibir la respuesta del bróker." },
  { term: "Cartera", definition: "Conjunto de estrategias que comparten capital, límites y correlación." },
  { term: "Riesgo por operación", definition: "Parte del equity que se arriesga en una entrada, normalmente definida por el stop y el tamaño." },
  { term: "Benchmark", definition: "Referencia contra la que comparar. En Oryon, buy & hold con los mismos costes." },
  { term: "Stop loss", definition: "Precio o condición que cierra una posición para limitar la pérdida." },
  { term: "Take profit", definition: "Precio o condición que cierra una posición para asegurar una ganancia." },
];

export const KIND_LABEL: Record<SeoArticle["kind"], string> = {
  mercado: "Mercado",
  temporalidad: "Temporalidad",
  tipo: "Tipo de estrategia",
  comparativa: "Comparativa",
  blog: "Blog técnico",
};
