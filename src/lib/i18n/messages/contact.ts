import type { Locale } from "@/lib/i18n/config";

/**
 * Traducciones de la página de contacto y su formulario.
 *
 * Las claves son el texto fuente en español, igual que en el resto de
 * diccionarios. Se mantienen aquí para no mezclar el contenido del formulario
 * con las cadenas de la portada o de la cuenta.
 */
type Dictionary = Record<string, string>;
type TranslatedLocale = Exclude<Locale, "es">;

export const CONTACT_MESSAGES: Record<TranslatedLocale, Dictionary> = {
  en: {
    "atención 24 h": "24 h support",
    "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.":
      "Do you have a problem, a question or a suggestion? Tell me using the form and I'll reply as soon as possible. You can also email me directly.",
    "antes de escribir": "before you write",
    "Ayúdame a ayudarte": "Help me help you",
    "Indica el activo, la estrategia o la pantalla donde ocurre.":
      "Mention the asset, strategy or screen where it happens.",
    "Si es un error, explica qué esperabas y qué viste.":
      "If it's a bug, explain what you expected and what you saw.",
    "No envíes contraseñas, tokens ni códigos de verificación.":
      "Never send passwords, tokens or verification codes.",
    tiempos: "response times",
    "Cuándo respondo": "When I reply",
    "Soporte técnico": "Technical support",
    "≤ 24 h": "≤ 24 h",
    "Cuenta y acceso": "Account and access",
    "≤ 48 h": "≤ 48 h",
    "Ideas y sugerencias": "Ideas and suggestions",
    "cuando pueda": "when I can",
    "Los tiempos son orientativos y no incluyen fines de semana.":
      "Times are approximate and exclude weekends.",
    "correo directo": "direct email",
    "Sin formulario": "No form needed",
    "Si prefieres el correo de siempre, escribe a:":
      "If you prefer email, write to:",
    "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.":
      "It reaches the same inbox as the form. For screenshots or logs, email is best.",
    privacidad: "privacy",
    "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.":
      "Your data is used only to reply to you. The form stores the message on your installation and emails it to the configured recipient. No advertising or sharing with third parties.",
    formulario: "form",
    "Cuéntame qué necesitas": "Tell me what you need",
    "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.":
      "The more information you give me, the faster I can help. Fields marked with * are required.",
    "Tus datos": "Your details",
    "Solo los uso para responderte. No se publican ni se comparten.":
      "I only use them to reply. They are not published or shared.",
    "Nombre *": "Name *",
    "Tu nombre": "Your name",
    "Correo *": "Email *",
    "tu@correo.com": "you@email.com",
    "Empresa o proyecto": "Company or project",
    "Teléfono": "Phone",
    Opcional: "Optional",
    "El motivo": "The reason",
    "Elige la categoría que mejor encaje para enviarlo a la persona correcta.":
      "Choose the category that best fits so it reaches the right person.",
    "Motivo *": "Reason *",
    "Señales y Telegram": "Signals and Telegram",
    "Broker / MetaTrader 5": "Broker / MetaTrader 5",
    "Facturación": "Billing",
    "Idea o sugerencia": "Idea or suggestion",
    Otro: "Other",
    Urgencia: "Urgency",
    "Puede esperar": "Can wait",
    Normal: "Normal",
    Urgente: "Urgent",
    "Asunto *": "Subject *",
    "Resume el tema en una línea": "Summarize the topic in one line",
    "El mensaje": "The message",
    "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.":
      "If it's a bug, say what you were doing, the asset or strategy, and what you expected to see.",
    "Detalle *": "Details *",
    "Describe tu problema, duda o sugerencia con el mayor detalle posible...":
      "Describe your problem, question or suggestion in as much detail as possible...",
    "mínimo 20 caracteres": "at least 20 characters",
    "Cómo responderte": "How to reply",
    "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.":
      "If you choose Telegram, enter your public username. I never ask for passwords or codes.",
    "Prefiero respuesta": "Preferred reply",
    "Por correo": "By email",
    "Por Telegram": "By Telegram",
    "Me da igual": "Either way",
    "Usuario de Telegram": "Telegram username",
    "@usuario (opcional)": "@username (optional)",
    "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.":
      "I agree that Oryon may use these details only to reply to me. They are not shared with third parties or used for advertising.",
    "No rellenar": "Do not fill",
    "Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.":
      "One message per hour. If it's urgent, repeat “urgent” in the subject.",
    "Enviar mensaje": "Send message",
    "Enviando…": "Sending…",
    "Mensaje enviado. Te responderé pronto.": "Message sent. I'll reply soon.",
    "Mensaje guardado, pero el correo saliente aún no está configurado.":
      "Message saved, but outgoing email is not configured yet.",
    "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.":
      "Message saved, but outgoing email is not configured yet. Enable it in Account → Outgoing email.",
    "No se pudo enviar el mensaje.": "The message could not be sent.",
    "No se pudo conectar con el servidor.": "Could not connect to the server.",
    "Mensaje recibido.": "Message received.",
    "JSON no válido.": "Invalid JSON.",
    "Escribe tu nombre (mínimo 2 caracteres).":
      "Enter your name (at least 2 characters).",
    "El nombre no puede superar 80 caracteres.":
      "Name cannot exceed 80 characters.",
    "Escribe un correo válido.": "Enter a valid email address.",
    "La empresa no puede superar 80 caracteres.":
      "Company cannot exceed 80 characters.",
    "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.":
      "Check the phone number: use only digits, spaces, +, ( ) or hyphens.",
    "Elige un motivo de contacto válido.": "Choose a valid contact reason.",
    "Elige una urgencia válida.": "Choose a valid urgency.",
    "Escribe un asunto de al menos 3 caracteres.":
      "Enter a subject of at least 3 characters.",
    "El asunto no puede superar 120 caracteres.":
      "Subject cannot exceed 120 characters.",
    "El mensaje debe tener al menos 20 caracteres.":
      "Message must be at least 20 characters.",
    "El mensaje es demasiado largo (máximo 3000 caracteres).":
      "Message is too long (maximum 3000 characters).",
    "Elige cómo prefieres que te responda.":
      "Choose how you'd like me to reply.",
    "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.":
      "Telegram username must be 3–32 letters, numbers or _.",
    "Escribe tu usuario de Telegram para poder responderte por ahí.":
      "Enter your Telegram username so I can reply there.",
    "Marca la casilla de consentimiento para que pueda responderte.":
      "Tick the consent box so I can reply.",
    "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.":
      "The message could not be sent. Check the email settings or try again later.",
  },
  pt: {
    "atención 24 h": "atenção 24 h",
    "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.":
      "Tem um problema, uma dúvida ou uma sugestão? Conte-me através do formulário e responderei o mais rápido possível. Também pode escrever-me diretamente por e-mail.",
    "antes de escribir": "antes de escrever",
    "Ayúdame a ayudarte": "Ajude-me a ajudá-lo",
    "Indica el activo, la estrategia o la pantalla donde ocurre.":
      "Indique o ativo, a estratégia ou o ecrã onde acontece.",
    "Si es un error, explica qué esperabas y qué viste.":
      "Se for um erro, explique o que esperava e o que viu.",
    "No envíes contraseñas, tokens ni códigos de verificación.":
      "Não envie palavras-passe, tokens nem códigos de verificação.",
    tiempos: "prazos",
    "Cuándo respondo": "Quando respondo",
    "Soporte técnico": "Suporte técnico",
    "≤ 24 h": "≤ 24 h",
    "Cuenta y acceso": "Conta e acesso",
    "≤ 48 h": "≤ 48 h",
    "Ideas y sugerencias": "Ideias e sugestões",
    "cuando pueda": "quando puder",
    "Los tiempos son orientativos y no incluyen fines de semana.":
      "Os prazos são indicativos e não incluem fins de semana.",
    "correo directo": "e-mail direto",
    "Sin formulario": "Sem formulário",
    "Si prefieres el correo de siempre, escribe a:":
      "Se preferir o e-mail de sempre, escreva para:",
    "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.":
      "Chega à mesma caixa de entrada que o formulário. Para anexar capturas ou registos, o e-mail é a melhor opção.",
    privacidad: "privacidade",
    "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.":
      "Os seus dados são usados apenas para lhe responder. O formulário guarda a mensagem na sua instalação e envia-a por e-mail ao destinatário configurado. Sem publicidade nem partilha com terceiros.",
    formulario: "formulário",
    "Cuéntame qué necesitas": "Diga-me o que precisa",
    "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.":
      "Quanto mais informação me der, mais rápido poderei ajudar. Os campos com * são obrigatórios.",
    "Tus datos": "Os seus dados",
    "Solo los uso para responderte. No se publican ni se comparten.":
      "Uso-os apenas para lhe responder. Não são publicados nem partilhados.",
    "Nombre *": "Nome *",
    "Tu nombre": "O seu nome",
    "Correo *": "E-mail *",
    "tu@correo.com": "voce@email.com",
    "Empresa o proyecto": "Empresa ou projeto",
    "Teléfono": "Telefone",
    Opcional: "Opcional",
    "El motivo": "O motivo",
    "Elige la categoría que mejor encaje para enviarlo a la persona correcta.":
      "Escolha a categoria que melhor se aplica para chegar à pessoa certa.",
    "Motivo *": "Motivo *",
    "Señales y Telegram": "Sinais e Telegram",
    "Broker / MetaTrader 5": "Broker / MetaTrader 5",
    "Facturación": "Faturação",
    "Idea o sugerencia": "Ideia ou sugestão",
    Otro: "Outro",
    Urgencia: "Urgência",
    "Puede esperar": "Pode esperar",
    Normal: "Normal",
    Urgente: "Urgente",
    "Asunto *": "Assunto *",
    "Resume el tema en una línea": "Resuma o tema numa linha",
    "El mensaje": "A mensagem",
    "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.":
      "Se for um erro, indique o que estava a fazer, o ativo ou a estratégia e o que esperava ver.",
    "Detalle *": "Detalhe *",
    "Describe tu problema, duda o sugerencia con el mayor detalle posible...":
      "Descreva o seu problema, dúvida ou sugestão com o máximo de detalhe possível...",
    "mínimo 20 caracteres": "mínimo 20 caracteres",
    "Cómo responderte": "Como responder",
    "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.":
      "Se escolher Telegram, escreva o seu nome de utilizador público. Nunca peço palavras-passe nem códigos.",
    "Prefiero respuesta": "Prefiro resposta",
    "Por correo": "Por e-mail",
    "Por Telegram": "Por Telegram",
    "Me da igual": "Tanto faz",
    "Usuario de Telegram": "Utilizador de Telegram",
    "@usuario (opcional)": "@utilizador (opcional)",
    "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.":
      "Aceito que a Oryon use estes dados apenas para me responder. Não são partilhados com terceiros nem usados para publicidade.",
    "No rellenar": "Não preencher",
    "Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.":
      "Uma mensagem por hora. Se for urgente, repita «urgente» no assunto.",
    "Enviar mensaje": "Enviar mensagem",
    "Enviando…": "A enviar…",
    "Mensaje enviado. Te responderé pronto.":
      "Mensagem enviada. Responderei em breve.",
    "Mensaje guardado, pero el correo saliente aún no está configurado.":
      "Mensagem guardada, mas o e-mail de saída ainda não está configurado.",
    "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.":
      "Mensagem guardada, mas o e-mail de saída ainda não está configurado. Ative-o em Conta → E-mail de saída.",
    "No se pudo enviar el mensaje.": "Não foi possível enviar a mensagem.",
    "No se pudo conectar con el servidor.":
      "Não foi possível ligar ao servidor.",
    "Mensaje recibido.": "Mensagem recebida.",
    "JSON no válido.": "JSON inválido.",
    "Escribe tu nombre (mínimo 2 caracteres).":
      "Escreva o seu nome (mínimo 2 caracteres).",
    "El nombre no puede superar 80 caracteres.":
      "O nome não pode exceder 80 caracteres.",
    "Escribe un correo válido.": "Escreva um e-mail válido.",
    "La empresa no puede superar 80 caracteres.":
      "A empresa não pode exceder 80 caracteres.",
    "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.":
      "Verifique o telefone: use apenas números, espaços, +, ( ) ou hífenes.",
    "Elige un motivo de contacto válido.":
      "Escolha um motivo de contacto válido.",
    "Elige una urgencia válida.": "Escolha uma urgência válida.",
    "Escribe un asunto de al menos 3 caracteres.":
      "Escreva um assunto com pelo menos 3 caracteres.",
    "El asunto no puede superar 120 caracteres.":
      "O assunto não pode exceder 120 caracteres.",
    "El mensaje debe tener al menos 20 caracteres.":
      "A mensagem deve ter pelo menos 20 caracteres.",
    "El mensaje es demasiado largo (máximo 3000 caracteres).":
      "A mensagem é demasiado longa (máximo 3000 caracteres).",
    "Elige cómo prefieres que te responda.":
      "Escolha como prefere que lhe responda.",
    "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.":
      "O utilizador de Telegram deve ter entre 3 e 32 letras, números ou _.",
    "Escribe tu usuario de Telegram para poder responderte por ahí.":
      "Escreva o seu utilizador de Telegram para poder responder por aí.",
    "Marca la casilla de consentimiento para que pueda responderte.":
      "Marque a caixa de consentimento para que possa responder.",
    "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.":
      "Não foi possível enviar a mensagem. Verifique a configuração de e-mail ou tente mais tarde.",
  },
  fr: {
    "atención 24 h": "assistance 24 h",
    "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.":
      "Vous avez un problème, une question ou une suggestion ? Décrivez-le via le formulaire et je vous répondrai dès que possible. Vous pouvez aussi m'écrire directement par e-mail.",
    "antes de escribir": "avant d'écrire",
    "Ayúdame a ayudarte": "Aidez-moi à vous aider",
    "Indica el activo, la estrategia o la pantalla donde ocurre.":
      "Indiquez l'actif, la stratégie ou l'écran concerné.",
    "Si es un error, explica qué esperabas y qué viste.":
      "S'il s'agit d'un bug, expliquez ce que vous attendiez et ce que vous avez vu.",
    "No envíes contraseñas, tokens ni códigos de verificación.":
      "N'envoyez jamais de mots de passe, de jetons ni de codes de vérification.",
    tiempos: "délais",
    "Cuándo respondo": "Quand je réponds",
    "Soporte técnico": "Support technique",
    "≤ 24 h": "≤ 24 h",
    "Cuenta y acceso": "Compte et accès",
    "≤ 48 h": "≤ 48 h",
    "Ideas y sugerencias": "Idées et suggestions",
    "cuando pueda": "quand je peux",
    "Los tiempos son orientativos y no incluyen fines de semana.":
      "Les délais sont indicatifs et n'incluent pas les week-ends.",
    "correo directo": "e-mail direct",
    "Sin formulario": "Sans formulaire",
    "Si prefieres el correo de siempre, escribe a:":
      "Si vous préférez l'e-mail, écrivez à :",
    "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.":
      "Il arrive dans la même boîte que le formulaire. Pour joindre des captures ou des journaux, l'e-mail est la meilleure option.",
    privacidad: "confidentialité",
    "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.":
      "Vos données servent uniquement à vous répondre. Le formulaire enregistre le message dans votre installation et l'envoie par e-mail au destinataire configuré. Aucune publicité ni partage avec des tiers.",
    formulario: "formulaire",
    "Cuéntame qué necesitas": "Dites-moi ce dont vous avez besoin",
    "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.":
      "Plus vous me donnez d'informations, plus vite je pourrai vous aider. Les champs marqués d'un * sont obligatoires.",
    "Tus datos": "Vos coordonnées",
    "Solo los uso para responderte. No se publican ni se comparten.":
      "Je les utilise uniquement pour vous répondre. Ils ne sont ni publiés ni partagés.",
    "Nombre *": "Nom *",
    "Tu nombre": "Votre nom",
    "Correo *": "E-mail *",
    "tu@correo.com": "vous@email.com",
    "Empresa o proyecto": "Entreprise ou projet",
    "Teléfono": "Téléphone",
    Opcional: "Facultatif",
    "El motivo": "Le motif",
    "Elige la categoría que mejor encaje para enviarlo a la persona correcta.":
      "Choisissez la catégorie la plus adaptée pour que votre message arrive à la bonne personne.",
    "Motivo *": "Motif *",
    "Señales y Telegram": "Signaux et Telegram",
    "Broker / MetaTrader 5": "Broker / MetaTrader 5",
    "Facturación": "Facturation",
    "Idea o sugerencia": "Idée ou suggestion",
    Otro: "Autre",
    Urgencia: "Urgence",
    "Puede esperar": "Peut attendre",
    Normal: "Normal",
    Urgente: "Urgent",
    "Asunto *": "Objet *",
    "Resume el tema en una línea": "Résumez le sujet en une ligne",
    "El mensaje": "Le message",
    "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.":
      "S'il s'agit d'un bug, indiquez ce que vous faisiez, l'actif ou la stratégie, et ce que vous attendiez.",
    "Detalle *": "Détails *",
    "Describe tu problema, duda o sugerencia con el mayor detalle posible...":
      "Décrivez votre problème, question ou suggestion avec le plus de détails possible...",
    "mínimo 20 caracteres": "20 caractères minimum",
    "Cómo responderte": "Comment vous répondre",
    "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.":
      "Si vous choisissez Telegram, indiquez votre nom d'utilisateur public. Je ne demande jamais de mots de passe ni de codes.",
    "Prefiero respuesta": "Réponse préférée",
    "Por correo": "Par e-mail",
    "Por Telegram": "Par Telegram",
    "Me da igual": "Peu importe",
    "Usuario de Telegram": "Nom d'utilisateur Telegram",
    "@usuario (opcional)": "@utilisateur (facultatif)",
    "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.":
      "J'accepte que Oryon utilise ces données uniquement pour me répondre. Elles ne sont ni partagées avec des tiers ni utilisées à des fins publicitaires.",
    "No rellenar": "Ne pas remplir",
    "Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.":
      "Un message par heure. Si c'est urgent, répétez « urgent » dans l'objet.",
    "Enviar mensaje": "Envoyer le message",
    "Enviando…": "Envoi…",
    "Mensaje enviado. Te responderé pronto.":
      "Message envoyé. Je vous répondrai bientôt.",
    "Mensaje guardado, pero el correo saliente aún no está configurado.":
      "Message enregistré, mais l'e-mail sortant n'est pas encore configuré.",
    "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.":
      "Message enregistré, mais l'e-mail sortant n'est pas encore configuré. Activez-le dans Compte → E-mail sortant.",
    "No se pudo enviar el mensaje.": "Impossible d'envoyer le message.",
    "No se pudo conectar con el servidor.":
      "Impossible de se connecter au serveur.",
    "Mensaje recibido.": "Message reçu.",
    "JSON no válido.": "JSON invalide.",
    "Escribe tu nombre (mínimo 2 caracteres).":
      "Indiquez votre nom (2 caractères minimum).",
    "El nombre no puede superar 80 caracteres.":
      "Le nom ne peut pas dépasser 80 caractères.",
    "Escribe un correo válido.": "Indiquez une adresse e-mail valide.",
    "La empresa no puede superar 80 caracteres.":
      "L'entreprise ne peut pas dépasser 80 caractères.",
    "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.":
      "Vérifiez le téléphone : utilisez uniquement des chiffres, des espaces, +, ( ) ou des tirets.",
    "Elige un motivo de contacto válido.":
      "Choisissez un motif de contact valide.",
    "Elige una urgencia válida.": "Choisissez une urgence valide.",
    "Escribe un asunto de al menos 3 caracteres.":
      "Indiquez un objet d'au moins 3 caractères.",
    "El asunto no puede superar 120 caracteres.":
      "L'objet ne peut pas dépasser 120 caractères.",
    "El mensaje debe tener al menos 20 caracteres.":
      "Le message doit contenir au moins 20 caractères.",
    "El mensaje es demasiado largo (máximo 3000 caracteres).":
      "Le message est trop long (3000 caractères maximum).",
    "Elige cómo prefieres que te responda.":
      "Choisissez comment vous souhaitez que je réponde.",
    "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.":
      "Le nom d'utilisateur Telegram doit contenir entre 3 et 32 lettres, chiffres ou _.",
    "Escribe tu usuario de Telegram para poder responderte por ahí.":
      "Indiquez votre nom d'utilisateur Telegram pour que je puisse vous répondre là-bas.",
    "Marca la casilla de consentimiento para que pueda responderte.":
      "Cochez la case de consentement pour que je puisse vous répondre.",
    "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.":
      "Impossible d'envoyer le message. Vérifiez la configuration e-mail ou réessayez plus tard.",
  },
  de: {
    "atención 24 h": "Support 24 h",
    "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.":
      "Haben Sie ein Problem, eine Frage oder einen Vorschlag? Schreiben Sie es über das Formular und ich antworte so schnell wie möglich. Sie können mir auch direkt per E-Mail schreiben.",
    "antes de escribir": "vor dem Schreiben",
    "Ayúdame a ayudarte": "Helfen Sie mir, Ihnen zu helfen",
    "Indica el activo, la estrategia o la pantalla donde ocurre.":
      "Nennen Sie das Asset, die Strategie oder den Bildschirm, auf dem es passiert.",
    "Si es un error, explica qué esperabas y qué viste.":
      "Bei einem Fehler: Beschreiben Sie, was Sie erwartet haben und was Sie gesehen haben.",
    "No envíes contraseñas, tokens ni códigos de verificación.":
      "Senden Sie niemals Passwörter, Tokens oder Bestätigungscodes.",
    tiempos: "Antwortzeiten",
    "Cuándo respondo": "Wann ich antworte",
    "Soporte técnico": "Technischer Support",
    "≤ 24 h": "≤ 24 h",
    "Cuenta y acceso": "Konto und Zugang",
    "≤ 48 h": "≤ 48 h",
    "Ideas y sugerencias": "Ideen und Vorschläge",
    "cuando pueda": "wenn ich kann",
    "Los tiempos son orientativos y no incluyen fines de semana.":
      "Die Zeiten sind Richtwerte und schließen Wochenenden nicht ein.",
    "correo directo": "direkte E-Mail",
    "Sin formulario": "Ohne Formular",
    "Si prefieres el correo de siempre, escribe a:":
      "Wenn Sie lieber per E-Mail schreiben:",
    "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.":
      "Sie landet im selben Postfach wie das Formular. Für Screenshots oder Protokolle ist E-Mail am besten.",
    privacidad: "Datenschutz",
    "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.":
      "Ihre Daten werden nur zur Beantwortung verwendet. Das Formular speichert die Nachricht in Ihrer Installation und sendet sie per E-Mail an den konfigurierten Empfänger. Keine Werbung, keine Weitergabe an Dritte.",
    formulario: "Formular",
    "Cuéntame qué necesitas": "Sagen Sie mir, was Sie brauchen",
    "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.":
      "Je mehr Informationen Sie mir geben, desto schneller kann ich helfen. Mit * markierte Felder sind Pflichtfelder.",
    "Tus datos": "Ihre Daten",
    "Solo los uso para responderte. No se publican ni se comparten.":
      "Ich nutze sie nur zur Beantwortung. Sie werden weder veröffentlicht noch weitergegeben.",
    "Nombre *": "Name *",
    "Tu nombre": "Ihr Name",
    "Correo *": "E-Mail *",
    "tu@correo.com": "sie@email.com",
    "Empresa o proyecto": "Unternehmen oder Projekt",
    "Teléfono": "Telefon",
    Opcional: "Optional",
    "El motivo": "Der Grund",
    "Elige la categoría que mejor encaje para enviarlo a la persona correcta.":
      "Wählen Sie die passende Kategorie, damit Ihre Nachricht bei der richtigen Person ankommt.",
    "Motivo *": "Grund *",
    "Señales y Telegram": "Signale und Telegram",
    "Broker / MetaTrader 5": "Broker / MetaTrader 5",
    "Facturación": "Abrechnung",
    "Idea o sugerencia": "Idee oder Vorschlag",
    Otro: "Sonstiges",
    Urgencia: "Dringlichkeit",
    "Puede esperar": "Kann warten",
    Normal: "Normal",
    Urgente: "Dringend",
    "Asunto *": "Betreff *",
    "Resume el tema en una línea": "Fassen Sie das Thema in einer Zeile zusammen",
    "El mensaje": "Die Nachricht",
    "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.":
      "Bei einem Fehler: Nennen Sie, was Sie getan haben, das Asset oder die Strategie und was Sie erwartet haben.",
    "Detalle *": "Details *",
    "Describe tu problema, duda o sugerencia con el mayor detalle posible...":
      "Beschreiben Sie Ihr Problem, Ihre Frage oder Ihren Vorschlag so ausführlich wie möglich...",
    "mínimo 20 caracteres": "mindestens 20 Zeichen",
    "Cómo responderte": "Wie ich antworten soll",
    "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.":
      "Wenn Sie Telegram wählen, geben Sie Ihren öffentlichen Benutzernamen an. Ich frage niemals nach Passwörtern oder Codes.",
    "Prefiero respuesta": "Bevorzugte Antwort",
    "Por correo": "Per E-Mail",
    "Por Telegram": "Per Telegram",
    "Me da igual": "Egal",
    "Usuario de Telegram": "Telegram-Benutzername",
    "@usuario (opcional)": "@benutzer (optional)",
    "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.":
      "Ich stimme zu, dass Oryon diese Daten nur zur Beantwortung verwendet. Sie werden nicht an Dritte weitergegeben und nicht für Werbung genutzt.",
    "No rellenar": "Nicht ausfüllen",
    "Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.":
      "Eine Nachricht pro Stunde. Wenn es dringend ist, wiederholen Sie „dringend“ im Betreff.",
    "Enviar mensaje": "Nachricht senden",
    "Enviando…": "Wird gesendet…",
    "Mensaje enviado. Te responderé pronto.": "Nachricht gesendet. Ich antworte bald.",
    "Mensaje guardado, pero el correo saliente aún no está configurado.":
      "Nachricht gespeichert, aber ausgehende E-Mails sind noch nicht konfiguriert.",
    "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.":
      "Nachricht gespeichert, aber ausgehende E-Mails sind noch nicht konfiguriert. Aktivieren Sie es unter Konto → Ausgehende E-Mail.",
    "No se pudo enviar el mensaje.":
      "Die Nachricht konnte nicht gesendet werden.",
    "No se pudo conectar con el servidor.": "Keine Verbindung zum Server.",
    "Mensaje recibido.": "Nachricht erhalten.",
    "JSON no válido.": "Ungültiges JSON.",
    "Escribe tu nombre (mínimo 2 caracteres).":
      "Geben Sie Ihren Namen ein (mindestens 2 Zeichen).",
    "El nombre no puede superar 80 caracteres.":
      "Der Name darf höchstens 80 Zeichen lang sein.",
    "Escribe un correo válido.": "Geben Sie eine gültige E-Mail-Adresse ein.",
    "La empresa no puede superar 80 caracteres.":
      "Das Unternehmen darf höchstens 80 Zeichen lang sein.",
    "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.":
      "Prüfen Sie die Telefonnummer: nur Ziffern, Leerzeichen, +, ( ) oder Bindestriche.",
    "Elige un motivo de contacto válido.":
      "Wählen Sie einen gültigen Kontaktgrund.",
    "Elige una urgencia válida.": "Wählen Sie eine gültige Dringlichkeit.",
    "Escribe un asunto de al menos 3 caracteres.":
      "Geben Sie einen Betreff mit mindestens 3 Zeichen ein.",
    "El asunto no puede superar 120 caracteres.":
      "Der Betreff darf höchstens 120 Zeichen lang sein.",
    "El mensaje debe tener al menos 20 caracteres.":
      "Die Nachricht muss mindestens 20 Zeichen lang sein.",
    "El mensaje es demasiado largo (máximo 3000 caracteres).":
      "Die Nachricht ist zu lang (höchstens 3000 Zeichen).",
    "Elige cómo prefieres que te responda.":
      "Wählen Sie, wie ich antworten soll.",
    "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.":
      "Der Telegram-Benutzername muss 3–32 Buchstaben, Ziffern oder _ enthalten.",
    "Escribe tu usuario de Telegram para poder responderte por ahí.":
      "Geben Sie Ihren Telegram-Benutzernamen ein, damit ich dort antworten kann.",
    "Marca la casilla de consentimiento para que pueda responderte.":
      "Aktivieren Sie das Einwilligungskästchen, damit ich antworten kann.",
    "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.":
      "Die Nachricht konnte nicht gesendet werden. Prüfen Sie die E-Mail-Einstellungen oder versuchen Sie es später erneut.",
  },
  it: {
    "atención 24 h": "assistenza 24 h",
    "¿Tienes un problema, una duda o una sugerencia? Cuéntamelo con el formulario y te responderé lo antes posible. También puedes escribirme directamente por correo.":
      "Hai un problema, un dubbio o un suggerimento? Raccontamelo con il modulo e ti risponderò il prima possibile. Puoi anche scrivermi direttamente via e-mail.",
    "antes de escribir": "prima di scrivere",
    "Ayúdame a ayudarte": "Aiutami ad aiutarti",
    "Indica el activo, la estrategia o la pantalla donde ocurre.":
      "Indica l'asset, la strategia o la schermata in cui succede.",
    "Si es un error, explica qué esperabas y qué viste.":
      "Se è un errore, spiega cosa ti aspettavi e cosa hai visto.",
    "No envíes contraseñas, tokens ni códigos de verificación.":
      "Non inviare password, token o codici di verifica.",
    tiempos: "tempi",
    "Cuándo respondo": "Quando rispondo",
    "Soporte técnico": "Supporto tecnico",
    "≤ 24 h": "≤ 24 h",
    "Cuenta y acceso": "Account e accesso",
    "≤ 48 h": "≤ 48 h",
    "Ideas y sugerencias": "Idee e suggerimenti",
    "cuando pueda": "quando posso",
    "Los tiempos son orientativos y no incluyen fines de semana.":
      "I tempi sono indicativi e non includono i fine settimana.",
    "correo directo": "e-mail diretta",
    "Sin formulario": "Senza modulo",
    "Si prefieres el correo de siempre, escribe a:":
      "Se preferisci l'e-mail di sempre, scrivi a:",
    "Llega a la misma bandeja que el formulario. Para adjuntar capturas o registros, el correo es la mejor opción.":
      "Arriva nella stessa casella del modulo. Per allegare screenshot o log, l'e-mail è la scelta migliore.",
    privacidad: "privacy",
    "Tus datos se usan solo para responderte. El formulario guarda el mensaje en tu instalación y lo envía por correo al destinatario configurado. No hay publicidad ni cesión a terceros.":
      "I tuoi dati vengono usati solo per risponderti. Il modulo salva il messaggio nella tua installazione e lo invia via e-mail al destinatario configurato. Nessuna pubblicità né condivisione con terzi.",
    formulario: "modulo",
    "Cuéntame qué necesitas": "Dimmi di cosa hai bisogno",
    "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.":
      "Più informazioni mi dai, più velocemente potrò aiutarti. I campi con * sono obbligatori.",
    "Tus datos": "I tuoi dati",
    "Solo los uso para responderte. No se publican ni se comparten.":
      "Li uso solo per risponderti. Non vengono pubblicati né condivisi.",
    "Nombre *": "Nome *",
    "Tu nombre": "Il tuo nome",
    "Correo *": "E-mail *",
    "tu@correo.com": "tu@email.com",
    "Empresa o proyecto": "Azienda o progetto",
    "Teléfono": "Telefono",
    Opcional: "Facoltativo",
    "El motivo": "Il motivo",
    "Elige la categoría que mejor encaje para enviarlo a la persona correcta.":
      "Scegli la categoria più adatta per inviarlo alla persona giusta.",
    "Motivo *": "Motivo *",
    "Señales y Telegram": "Segnali e Telegram",
    "Broker / MetaTrader 5": "Broker / MetaTrader 5",
    "Facturación": "Fatturazione",
    "Idea o sugerencia": "Idea o suggerimento",
    Otro: "Altro",
    Urgencia: "Urgenza",
    "Puede esperar": "Può aspettare",
    Normal: "Normal",
    Urgente: "Urgente",
    "Asunto *": "Oggetto *",
    "Resume el tema en una línea": "Riassumi l'argomento in una riga",
    "El mensaje": "Il messaggio",
    "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.":
      "Se è un errore, indica cosa stavi facendo, l'asset o la strategia e cosa ti aspettavi di vedere.",
    "Detalle *": "Dettaglio *",
    "Describe tu problema, duda o sugerencia con el mayor detalle posible...":
      "Descrivi il tuo problema, dubbio o suggerimento con il maggior dettaglio possibile...",
    "mínimo 20 caracteres": "minimo 20 caratteri",
    "Cómo responderte": "Come risponderti",
    "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.":
      "Se scegli Telegram, scrivi il tuo nome utente pubblico. Non chiedo mai password o codici.",
    "Prefiero respuesta": "Preferisco risposta",
    "Por correo": "Via e-mail",
    "Por Telegram": "Via Telegram",
    "Me da igual": "Indifferente",
    "Usuario de Telegram": "Nome utente Telegram",
    "@usuario (opcional)": "@utente (facoltativo)",
    "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.":
      "Accetto che Oryon usi questi dati solo per rispondermi. Non vengono condivisi con terzi né usati per pubblicità.",
    "No rellenar": "Non compilare",
    "Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.":
      "Un messaggio all'ora. Se è urgente, ripeti «urgente» nell'oggetto.",
    "Enviar mensaje": "Invia messaggio",
    "Enviando…": "Invio…",
    "Mensaje enviado. Te responderé pronto.":
      "Messaggio inviato. Ti risponderò presto.",
    "Mensaje guardado, pero el correo saliente aún no está configurado.":
      "Messaggio salvato, ma l'e-mail in uscita non è ancora configurata.",
    "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.":
      "Messaggio salvato, ma l'e-mail in uscita non è ancora configurata. Attivala in Account → E-mail in uscita.",
    "No se pudo enviar el mensaje.": "Impossibile inviare il messaggio.",
    "No se pudo conectar con el servidor.":
      "Impossibile connettersi al server.",
    "Mensaje recibido.": "Messaggio ricevuto.",
    "JSON no válido.": "JSON non valido.",
    "Escribe tu nombre (mínimo 2 caracteres).":
      "Scrivi il tuo nome (minimo 2 caratteri).",
    "El nombre no puede superar 80 caracteres.":
      "Il nome non può superare 80 caratteri.",
    "Escribe un correo válido.": "Scrivi un'e-mail valida.",
    "La empresa no puede superar 80 caracteres.":
      "L'azienda non può superare 80 caratteri.",
    "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.":
      "Controlla il telefono: usa solo numeri, spazi, +, ( ) o trattini.",
    "Elige un motivo de contacto válido.":
      "Scegli un motivo di contatto valido.",
    "Elige una urgencia válida.": "Scegli un'urgenza valida.",
    "Escribe un asunto de al menos 3 caracteres.":
      "Scrivi un oggetto di almeno 3 caratteri.",
    "El asunto no puede superar 120 caracteres.":
      "L'oggetto non può superare 120 caratteri.",
    "El mensaje debe tener al menos 20 caracteres.":
      "Il messaggio deve avere almeno 20 caratteri.",
    "El mensaje es demasiado largo (máximo 3000 caracteres).":
      "Il messaggio è troppo lungo (massimo 3000 caratteri).",
    "Elige cómo prefieres que te responda.":
      "Scegli come preferisci che ti risponda.",
    "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.":
      "Il nome utente Telegram deve avere tra 3 e 32 lettere, numeri o _.",
    "Escribe tu usuario de Telegram para poder responderte por ahí.":
      "Scrivi il tuo nome utente Telegram per poterti rispondere lì.",
    "Marca la casilla de consentimiento para que pueda responderte.":
      "Seleziona la casella di consenso per poterti rispondere.",
    "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.":
      "Impossibile inviare il messaggio. Controlla la configurazione e-mail o riprova più tardi.",
  },
};
