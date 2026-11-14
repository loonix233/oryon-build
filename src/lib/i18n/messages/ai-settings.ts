export const AI_SETTINGS_MESSAGES = {
  en: {
    "Configuración de IA": "AI settings",
    "Cada usuario conecta su propio proveedor. La clave se guarda cifrada en la base local y solo se usa para tus llamadas.":
      "Each user connects their own provider. The key is stored encrypted in the local database and only used for your calls.",
    Configurada: "Configured",
    "Sin configurar": "Not configured",
    "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.":
      "The server configuration is being used right now. If you save here, your personal configuration takes priority.",
    "Tienes una configuración personal guardada.":
      "You have a saved personal configuration.",
    Proveedor: "Provider",
    Modelo: "Model",
    "URL base": "Base URL",
    "Clave de API": "API key",
    "Ya hay una clave guardada": "A key is already saved",
    "Pega aquí tu clave; déjalo vacío para proveedores locales":
      "Paste your key here; leave it empty for local providers",
    "Puedes crear una clave en": "You can create a key at",
    "No se pudo buscar un proveedor local.":
      "Could not search for a local provider.",
    "No se encontró ningún proveedor local. Arranca Ollama o LM Studio y vuelve a intentarlo.":
      "No local provider was found. Start Ollama or LM Studio and try again.",
    "Proveedor local detectado: {provider}. Pulsa Guardar para usarlo.":
      "Local provider detected: {provider}. Press Save to use it.",
    "No se pudo guardar la configuración.": "Could not save the settings.",
    "Configuración guardada. Probando la conexión…":
      "Settings saved. Testing the connection…",
    "¿Borrar la configuración de IA de este usuario?":
      "Delete this user's AI settings?",
    "No se pudo borrar la configuración.": "Could not delete the settings.",
    "Configuración borrada.": "Settings deleted.",
    "Guardando…": "Saving…",
    "Guardar configuración": "Save settings",
    "Buscando…": "Searching…",
    "Detectar IA local": "Detect local AI",
    "Borrar configuración": "Delete settings",
    "Conecta tu propio proveedor de IA abajo. Puedes usar una clave de OpenAI, OpenRouter o Groq, o un modelo local con Ollama o LM Studio.":
      "Connect your own AI provider below. You can use an OpenAI, OpenRouter or Groq key, or a local model with Ollama or LM Studio.",
    "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.":
      "If it is a local provider, check that Ollama, LM Studio or the proxy is running.",
    "tu configuración": "your settings",
    "Cambiar proveedor de IA": "Change AI provider",
    "Conecta tu proveedor de IA en": "Connect your AI provider in",
    "Operador → IA": "Operator → AI",
    "Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.":
      "You can use OpenAI, OpenRouter, Groq, Ollama or LM Studio.",
    "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.":
      "Check that Ollama, LM Studio or the local proxy is running.",
    "Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.":
      "Each user connects their own provider. Without configuration the operator is disabled and no external calls are made.",
    "¿No tienes clave? Instala Ollama y ejecuta `ollama run llama3.2`; después pulsa Detectar IA local.":
      "No key? Install Ollama and run `ollama run llama3.2`, then press Detect local AI.",
    "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.":
      "This preset needs the local Copilot proxy running on port 4141.",
    "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.":
      "The API key is missing. External providers need a key; local providers do not.",
    "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.":
      "A local provider has been detected and is being used automatically. Press Save to keep it.",
    "detectado automáticamente": "detected automatically",
    "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.":
      "Connect the API you already have. Oryon speaks OpenAI, Anthropic and Google Gemini protocols, so enter the URL, model and key for whichever provider you use.",
    "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.":
      "The key is stored encrypted and only used for your account's calls.",
    "Proveedor conocido": "Known provider",
    Protocolo: "Protocol",
    "Compatible con OpenAI": "OpenAI compatible",
    "Anthropic (Claude)": "Anthropic (Claude)",
    "Google Gemini": "Google Gemini",
    "Detalle del proveedor": "Provider detail",
    "Probando conexión…": "Testing connection…",
    "Probar conexión": "Test connection",
    "Configuración guardada.": "Settings saved.",
    "Conexión correcta: el modelo {model} respondió en {ms} ms.":
      "Connection successful: model {model} replied in {ms} ms.",
    "Rellena la URL base y el modelo antes de probar.":
      "Fill in the base URL and model before testing.",
    "La URL debe empezar por http:// o https://.":
      "The URL must start with http:// or https://.",
    "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.":
      "The model replied without text. Check that the model name exists at your provider.",
    "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.":
      "The provider returned error {status}. Check the URL, key and model.",
    "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.":
      "Could not reach the provider. Check the URL and your connection.",
    "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.":
      "Connect your AI by just pasting the key. With a known provider, Oryon fills in the URL and model; for your own servers, use manual settings.",
    "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.":
      "Paste your key and press Connect. We detect the provider, URL and model for you. If you use your own server, open manual settings.",
    Conectar: "Connect",
    "Conectando…": "Connecting…",
    "Pega una clave válida.": "Paste a valid key.",
    "No reconozco el proveedor de esa clave. Ábrela en la configuración manual.":
      "I don't recognise that key's provider. Open manual settings.",
    "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.":
      "I couldn't verify the key. Check that it is correct or set it up manually.",
    "Conectado a {provider} con el modelo {model}.":
      "Connected to {provider} with model {model}.",
    "Configuración manual": "Manual settings",
    "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.":
      "I don't recognise this key. Choose your provider below and press Connect again.",
    "¿De qué proveedor es la clave?": "Which provider is the key from?",
    "Selecciona tu proveedor": "Select your provider",
    "Otro o servidor propio": "Other or own server",
    "Debe ser una clave API, no la contraseña de tu cuenta.":
      "It must be an API key, not your account password.",
    "Si es de OpenAI, se crea en": "If it is from OpenAI, create it at",
    "Quitar API": "Remove API key",
    "Quitando…": "Removing…",
    "¿Quitar la API conectada?": "Remove the connected API key?",
    "API quitada. Ya puedes conectar otra.":
      "API key removed. You can connect another one now.",
    "No se pudo quitar la API.": "Could not remove the API key.",
    "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.":
      "The provider has run out of quota or credit. Add credit or connect another key.",
    "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.":
      "The provider has rate-limited requests. Wait a few seconds and try again.",
    "La clave de API no es válida o no tiene permisos para ese modelo.":
      "The API key is invalid or has no permission for that model.",
    "El modelo no existe en el proveedor. Revisa el nombre del modelo.":
      "The model does not exist at the provider. Check the model name.",
    "Proveedores disponibles": "Available providers",
    Activo: "Active",
    Local: "Local",
    Disponible: "Available",
    "Configuración personalizada": "Custom configuration",
    "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.":
      "Paste the key for any of them and press Connect. The active provider is marked in green.",
  },
  pt: {
    "Configuración de IA": "Configuração de IA",
    "Cada usuario conecta su propio proveedor. La clave se guarda cifrada en la base local y solo se usa para tus llamadas.":
      "Cada utilizador liga o seu próprio fornecedor. A chave é guardada encriptada na base local e só é usada para as tuas chamadas.",
    Configurada: "Configurada",
    "Sin configurar": "Sem configurar",
    "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.":
      "Neste momento está a ser usada a configuração do servidor. Se guardares aqui, a tua configuração pessoal tem prioridade.",
    "Tienes una configuración personal guardada.":
      "Tens uma configuração pessoal guardada.",
    Proveedor: "Fornecedor",
    Modelo: "Modelo",
    "URL base": "URL base",
    "Clave de API": "Chave de API",
    "Ya hay una clave guardada": "Já existe uma chave guardada",
    "Pega aquí tu clave; déjalo vacío para proveedores locales":
      "Cola aqui a tua chave; deixa vazio para fornecedores locais",
    "Puedes crear una clave en": "Podes criar uma chave em",
    "No se pudo buscar un proveedor local.":
      "Não foi possível procurar um fornecedor local.",
    "No se encontró ningún proveedor local. Arranca Ollama o LM Studio y vuelve a intentarlo.":
      "Não foi encontrado nenhum fornecedor local. Inicia o Ollama ou o LM Studio e tenta novamente.",
    "Proveedor local detectado: {provider}. Pulsa Guardar para usarlo.":
      "Fornecedor local detetado: {provider}. Primeiro Guardar para o usar.",
    "No se pudo guardar la configuración.":
      "Não foi possível guardar a configuração.",
    "Configuración guardada. Probando la conexión…":
      "Configuração guardada. A testar a ligação…",
    "¿Borrar la configuración de IA de este usuario?":
      "Apagar a configuração de IA deste utilizador?",
    "No se pudo borrar la configuración.":
      "Não foi possível apagar a configuração.",
    "Configuración borrada.": "Configuração apagada.",
    "Guardando…": "A guardar…",
    "Guardar configuración": "Guardar configuração",
    "Buscando…": "A procurar…",
    "Detectar IA local": "Detetar IA local",
    "Borrar configuración": "Apagar configuração",
    "Conecta tu propio proveedor de IA abajo. Puedes usar una clave de OpenAI, OpenRouter o Groq, o un modelo local con Ollama o LM Studio.":
      "Liga o teu próprio fornecedor de IA abaixo. Podes usar uma chave da OpenAI, OpenRouter ou Groq, ou um modelo local com Ollama ou LM Studio.",
    "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.":
      "Se for um fornecedor local, verifica se o Ollama, o LM Studio ou o proxy estão iniciados.",
    "tu configuración": "a tua configuração",
    "Cambiar proveedor de IA": "Alterar fornecedor de IA",
    "Conecta tu proveedor de IA en": "Liga o teu fornecedor de IA em",
    "Operador → IA": "Operador → IA",
    "Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.":
      "Podes usar OpenAI, OpenRouter, Groq, Ollama ou LM Studio.",
    "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.":
      "Verifica se o Ollama, o LM Studio ou o proxy local estão iniciados.",
    "Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.":
      "Cada utilizador liga o seu próprio fornecedor. Sem configuração, o operador fica desativado e não é feita nenhuma chamada externa.",
    "¿No tienes clave? Instala Ollama y ejecuta `ollama run llama3.2`; después pulsa Detectar IA local.":
      "Não tens chave? Instala o Ollama e executa `ollama run llama3.2`; depois prime Detetar IA local.",
    "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.":
      "Este perfil precisa do proxy local do Copilot em execução na porta 4141.",
    "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.":
      "Falta a chave de API. Os fornecedores externos precisam de uma chave; os locais não.",
    "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.":
      "Foi detetado um fornecedor local e está a ser usado automaticamente. Primeiro Guardar para o conservar.",
    "detectado automáticamente": "detetado automaticamente",
    "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.":
      "Liga a API que já tens. O Oryon fala o protocolo da OpenAI, Anthropic e Google Gemini: indica o URL, o modelo e a chave, seja qual for o teu fornecedor.",
    "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.":
      "A chave é guardada encriptada e só é usada para as chamadas da tua conta.",
    "Proveedor conocido": "Fornecedor conhecido",
    Protocolo: "Protocolo",
    "Compatible con OpenAI": "Compatível com OpenAI",
    "Anthropic (Claude)": "Anthropic (Claude)",
    "Google Gemini": "Google Gemini",
    "Detalle del proveedor": "Detalhe do fornecedor",
    "Probando conexión…": "A testar a ligação…",
    "Probar conexión": "Testar ligação",
    "Configuración guardada.": "Configuração guardada.",
    "Conexión correcta: el modelo {model} respondió en {ms} ms.":
      "Ligação correta: o modelo {model} respondeu em {ms} ms.",
    "Rellena la URL base y el modelo antes de probar.":
      "Preenche o URL base e o modelo antes de testar.",
    "La URL debe empezar por http:// o https://.":
      "O URL deve começar por http:// ou https://.",
    "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.":
      "O modelo respondeu sem texto. Verifica se o nome do modelo existe no teu fornecedor.",
    "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.":
      "O fornecedor respondeu com erro {status}. Verifica o URL, a chave e o modelo.",
    "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.":
      "Não foi possível contactar o fornecedor. Verifica o URL e a tua ligação.",
    "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.":
      "Liga a tua IA apenas colando a chave. Com um fornecedor conhecido, o Oryon preenche o URL e o modelo; para servidores próprios usa a configuração manual.",
    "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.":
      "Cola a tua chave e prime Conectar. Detetamos o fornecedor, o URL e o modelo por ti. Se usas um servidor próprio, abre a configuração manual.",
    Conectar: "Conectar",
    "Conectando…": "A conectar…",
    "Pega una clave válida.": "Cola uma chave válida.",
    "No reconozco el proveedor de esa clave. Ábrela en la configuración manual.":
      "Não reconheço o fornecedor dessa chave. Abre a configuração manual.",
    "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.":
      "Não consegui verificar a chave. Verifica se está correta ou configura-a manualmente.",
    "Conectado a {provider} con el modelo {model}.":
      "Conectado a {provider} com o modelo {model}.",
    "Configuración manual": "Configuração manual",
    "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.":
      "Não reconheço esta chave. Escolhe o teu fornecedor abaixo e volta a premir Conectar.",
    "¿De qué proveedor es la clave?": "De que fornecedor é a chave?",
    "Selecciona tu proveedor": "Seleciona o teu fornecedor",
    "Otro o servidor propio": "Outro ou servidor próprio",
    "Debe ser una clave API, no la contraseña de tu cuenta.":
      "Deve ser uma chave API, não a palavra-passe da tua conta.",
    "Si es de OpenAI, se crea en": "Se for da OpenAI, cria-a em",
    "Quitar API": "Remover API",
    "Quitando…": "A remover…",
    "¿Quitar la API conectada?": "Remover a API ligada?",
    "API quitada. Ya puedes conectar otra.":
      "API removida. Já podes ligar outra.",
    "No se pudo quitar la API.": "Não foi possível remover a API.",
    "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.":
      "O fornecedor esgotou a quota ou o saldo da tua conta. Adiciona créditos ou liga outra chave.",
    "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.":
      "O fornecedor limitou os pedidos. Espera alguns segundos e tenta novamente.",
    "La clave de API no es válida o no tiene permisos para ese modelo.":
      "A chave de API não é válida ou não tem permissões para esse modelo.",
    "El modelo no existe en el proveedor. Revisa el nombre del modelo.":
      "O modelo não existe no fornecedor. Verifica o nome do modelo.",
    "Proveedores disponibles": "Fornecedores disponíveis",
    Activo: "Ativo",
    Local: "Local",
    Disponible: "Disponível",
    "Configuración personalizada": "Configuração personalizada",
    "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.":
      "Cola a chave de qualquer um e prime Conectar. O fornecedor ativo está marcado a verde.",
  },
  fr: {
    "Configuración de IA": "Configuration de l'IA",
    "Cada usuario conecta su propio proveedor. La clave se guarda cifrada en la base local y solo se usa para tus llamadas.":
      "Chaque utilisateur connecte son propre fournisseur. La clé est stockée chiffrée dans la base locale et n'est utilisée que pour vos appels.",
    Configurada: "Configurée",
    "Sin configurar": "Non configurée",
    "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.":
      "La configuration du serveur est utilisée pour le moment. Si vous enregistrez ici, votre configuration personnelle aura la priorité.",
    "Tienes una configuración personal guardada.":
      "Vous avez une configuration personnelle enregistrée.",
    Proveedor: "Fournisseur",
    Modelo: "Modèle",
    "URL base": "URL de base",
    "Clave de API": "Clé API",
    "Ya hay una clave guardada": "Une clé est déjà enregistrée",
    "Pega aquí tu clave; déjalo vacío para proveedores locales":
      "Collez votre clé ici ; laissez vide pour les fournisseurs locaux",
    "Puedes crear una clave en": "Vous pouvez créer une clé sur",
    "No se pudo buscar un proveedor local.":
      "Impossible de rechercher un fournisseur local.",
    "No se encontró ningún proveedor local. Arranca Ollama o LM Studio y vuelve a intentarlo.":
      "Aucun fournisseur local trouvé. Lancez Ollama ou LM Studio et réessayez.",
    "Proveedor local detectado: {provider}. Pulsa Guardar para usarlo.":
      "Fournisseur local détecté : {provider}. Appuyez sur Enregistrer pour l'utiliser.",
    "No se pudo guardar la configuración.":
      "Impossible d'enregistrer la configuration.",
    "Configuración guardada. Probando la conexión…":
      "Configuration enregistrée. Test de la connexion…",
    "¿Borrar la configuración de IA de este usuario?":
      "Supprimer la configuration IA de cet utilisateur ?",
    "No se pudo borrar la configuración.":
      "Impossible de supprimer la configuration.",
    "Configuración borrada.": "Configuration supprimée.",
    "Guardando…": "Enregistrement…",
    "Guardar configuración": "Enregistrer la configuration",
    "Buscando…": "Recherche…",
    "Detectar IA local": "Détecter l'IA locale",
    "Borrar configuración": "Supprimer la configuration",
    "Conecta tu propio proveedor de IA abajo. Puedes usar una clave de OpenAI, OpenRouter o Groq, o un modelo local con Ollama o LM Studio.":
      "Connectez votre propre fournisseur d'IA ci-dessous. Vous pouvez utiliser une clé OpenAI, OpenRouter ou Groq, ou un modèle local avec Ollama ou LM Studio.",
    "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.":
      "S'il s'agit d'un fournisseur local, vérifiez qu'Ollama, LM Studio ou le proxy sont démarrés.",
    "tu configuración": "votre configuration",
    "Cambiar proveedor de IA": "Changer de fournisseur d'IA",
    "Conecta tu proveedor de IA en": "Connectez votre fournisseur d'IA dans",
    "Operador → IA": "Opérateur → IA",
    "Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.":
      "Vous pouvez utiliser OpenAI, OpenRouter, Groq, Ollama ou LM Studio.",
    "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.":
      "Vérifiez qu'Ollama, LM Studio ou le proxy local sont démarrés.",
    "Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.":
      "Chaque utilisateur connecte son propre fournisseur. Sans configuration, l'opérateur est désactivé et aucun appel externe n'est effectué.",
    "¿No tienes clave? Instala Ollama y ejecuta `ollama run llama3.2`; después pulsa Detectar IA local.":
      "Pas de clé ? Installez Ollama et exécutez `ollama run llama3.2`, puis appuyez sur Détecter l'IA locale.",
    "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.":
      "Ce préréglage nécessite le proxy local Copilot démarré sur le port 4141.",
    "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.":
      "La clé API est manquante. Les fournisseurs externes ont besoin d'une clé ; les locaux non.",
    "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.":
      "Un fournisseur local a été détecté et est utilisé automatiquement. Appuyez sur Enregistrer pour le conserver.",
    "detectado automáticamente": "détecté automatiquement",
    "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.":
      "Connectez l'API que vous avez déjà. Oryon parle le protocole d'OpenAI, d'Anthropic et de Google Gemini : indiquez l'URL, le modèle et la clé, quel que soit votre fournisseur.",
    "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.":
      "La clé est stockée chiffrée et n'est utilisée que pour les appels de votre compte.",
    "Proveedor conocido": "Fournisseur connu",
    Protocolo: "Protocole",
    "Compatible con OpenAI": "Compatible OpenAI",
    "Anthropic (Claude)": "Anthropic (Claude)",
    "Google Gemini": "Google Gemini",
    "Detalle del proveedor": "Détail du fournisseur",
    "Probando conexión…": "Test de la connexion…",
    "Probar conexión": "Tester la connexion",
    "Configuración guardada.": "Configuration enregistrée.",
    "Conexión correcta: el modelo {model} respondió en {ms} ms.":
      "Connexion réussie : le modèle {model} a répondu en {ms} ms.",
    "Rellena la URL base y el modelo antes de probar.":
      "Renseignez l'URL de base et le modèle avant de tester.",
    "La URL debe empezar por http:// o https://.":
      "L'URL doit commencer par http:// ou https://.",
    "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.":
      "Le modèle a répondu sans texte. Vérifiez que le nom du modèle existe chez votre fournisseur.",
    "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.":
      "Le fournisseur a renvoyé l'erreur {status}. Vérifiez l'URL, la clé et le modèle.",
    "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.":
      "Impossible de joindre le fournisseur. Vérifiez l'URL et votre connexion.",
    "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.":
      "Connectez votre IA en collant simplement la clé. Avec un fournisseur connu, Oryon remplit l'URL et le modèle ; pour vos propres serveurs, utilisez la configuration manuelle.",
    "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.":
      "Collez votre clé et cliquez sur Connecter. Nous détectons le fournisseur, l'URL et le modèle pour vous. Si vous utilisez votre propre serveur, ouvrez la configuration manuelle.",
    Conectar: "Connecter",
    "Conectando…": "Connexion…",
    "Pega una clave válida.": "Collez une clé valide.",
    "No reconozco el proveedor de esa clave. Ábrela en la configuración manual.":
      "Je ne reconnais pas le fournisseur de cette clé. Ouvrez la configuration manuelle.",
    "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.":
      "Je n'ai pas pu vérifier la clé. Vérifiez qu'elle est correcte ou configurez-la manuellement.",
    "Conectado a {provider} con el modelo {model}.":
      "Connecté à {provider} avec le modèle {model}.",
    "Configuración manual": "Configuration manuelle",
    "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.":
      "Je ne reconnais pas cette clé. Choisissez votre fournisseur ci-dessous et cliquez à nouveau sur Connecter.",
    "¿De qué proveedor es la clave?": "De quel fournisseur vient la clé ?",
    "Selecciona tu proveedor": "Sélectionnez votre fournisseur",
    "Otro o servidor propio": "Autre ou serveur personnel",
    "Debe ser una clave API, no la contraseña de tu cuenta.":
      "Il s'agit de la clé API, pas du mot de passe de votre compte.",
    "Si es de OpenAI, se crea en": "S'il s'agit d'OpenAI, créez-la sur",
    "Quitar API": "Retirer la clé API",
    "Quitando…": "Suppression…",
    "¿Quitar la API conectada?": "Retirer la clé API connectée ?",
    "API quitada. Ya puedes conectar otra.":
      "Clé API retirée. Vous pouvez en connecter une autre.",
    "No se pudo quitar la API.": "Impossible de retirer la clé API.",
    "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.":
      "Le fournisseur a épuisé son quota ou votre crédit. Ajoutez du crédit ou connectez une autre clé.",
    "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.":
      "Le fournisseur a limité les requêtes. Attendez quelques secondes et réessayez.",
    "La clave de API no es válida o no tiene permisos para ese modelo.":
      "La clé API n'est pas valide ou n'a pas les permissions pour ce modèle.",
    "El modelo no existe en el proveedor. Revisa el nombre del modelo.":
      "Le modèle n'existe pas chez le fournisseur. Vérifiez le nom du modèle.",
    "Proveedores disponibles": "Fournisseurs disponibles",
    Activo: "Actif",
    Local: "Local",
    Disponible: "Disponible",
    "Configuración personalizada": "Configuration personnalisée",
    "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.":
      "Collez la clé de l'un d'eux et cliquez sur Connecter. Le fournisseur actif est marqué en vert.",
  },
  de: {
    "Configuración de IA": "KI-Einstellungen",
    "Cada usuario conecta su propio proveedor. La clave se guarda cifrada en la base local y solo se usa para tus llamadas.":
      "Jeder Benutzer verbindet seinen eigenen Anbieter. Der Schlüssel wird verschlüsselt in der lokalen Datenbank gespeichert und nur für deine Aufrufe verwendet.",
    Configurada: "Konfiguriert",
    "Sin configurar": "Nicht konfiguriert",
    "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.":
      "Derzeit wird die Serverkonfiguration verwendet. Wenn du hier speicherst, hat deine persönliche Konfiguration Vorrang.",
    "Tienes una configuración personal guardada.":
      "Du hast eine persönliche Konfiguration gespeichert.",
    Proveedor: "Anbieter",
    Modelo: "Modell",
    "URL base": "Basis-URL",
    "Clave de API": "API-Schlüssel",
    "Ya hay una clave guardada": "Es ist bereits ein Schlüssel gespeichert",
    "Pega aquí tu clave; déjalo vacío para proveedores locales":
      "Füge hier deinen Schlüssel ein; lasse das Feld für lokale Anbieter leer",
    "Puedes crear una clave en": "Du kannst einen Schlüssel erstellen unter",
    "No se pudo buscar un proveedor local.":
      "Lokaler Anbieter konnte nicht gesucht werden.",
    "No se encontró ningún proveedor local. Arranca Ollama o LM Studio y vuelve a intentarlo.":
      "Kein lokaler Anbieter gefunden. Starte Ollama oder LM Studio und versuche es erneut.",
    "Proveedor local detectado: {provider}. Pulsa Guardar para usarlo.":
      "Lokaler Anbieter erkannt: {provider}. Klicke auf Speichern, um ihn zu verwenden.",
    "No se pudo guardar la configuración.":
      "Konfiguration konnte nicht gespeichert werden.",
    "Configuración guardada. Probando la conexión…":
      "Konfiguration gespeichert. Verbindung wird getestet…",
    "¿Borrar la configuración de IA de este usuario?":
      "KI-Konfiguration dieses Benutzers löschen?",
    "No se pudo borrar la configuración.":
      "Konfiguration konnte nicht gelöscht werden.",
    "Configuración borrada.": "Konfiguration gelöscht.",
    "Guardando…": "Speichern…",
    "Guardar configuración": "Konfiguration speichern",
    "Buscando…": "Suche…",
    "Detectar IA local": "Lokale KI erkennen",
    "Borrar configuración": "Konfiguration löschen",
    "Conecta tu propio proveedor de IA abajo. Puedes usar una clave de OpenAI, OpenRouter o Groq, o un modelo local con Ollama o LM Studio.":
      "Verbinde unten deinen eigenen KI-Anbieter. Du kannst einen OpenAI-, OpenRouter- oder Groq-Schlüssel oder ein lokales Modell mit Ollama oder LM Studio verwenden.",
    "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.":
      "Wenn es ein lokaler Anbieter ist, prüfe, ob Ollama, LM Studio oder der Proxy läuft.",
    "tu configuración": "deine Konfiguration",
    "Cambiar proveedor de IA": "KI-Anbieter ändern",
    "Conecta tu proveedor de IA en": "Verbinde deinen KI-Anbieter in",
    "Operador → IA": "Operator → KI",
    "Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.":
      "Du kannst OpenAI, OpenRouter, Groq, Ollama oder LM Studio verwenden.",
    "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.":
      "Prüfe, ob Ollama, LM Studio oder der lokale Proxy läuft.",
    "Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.":
      "Jeder Benutzer verbindet seinen eigenen Anbieter. Ohne Konfiguration ist der Operator deaktiviert und es werden keine externen Aufrufe gemacht.",
    "¿No tienes clave? Instala Ollama y ejecuta `ollama run llama3.2`; después pulsa Detectar IA local.":
      "Kein Schlüssel? Installiere Ollama und führe `ollama run llama3.2` aus; klicke danach auf Lokale KI erkennen.",
    "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.":
      "Diese Voreinstellung benötigt den lokalen Copilot-Proxy auf Port 4141.",
    "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.":
      "Der API-Schlüssel fehlt. Externe Anbieter benötigen einen Schlüssel; lokale nicht.",
    "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.":
      "Ein lokaler Anbieter wurde erkannt und wird automatisch verwendet. Klicke auf Speichern, um ihn zu behalten.",
    "detectado automáticamente": "automatisch erkannt",
    "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.":
      "Verbinde die API, die du bereits hast. Oryon spricht das Protokoll von OpenAI, Anthropic und Google Gemini: Gib URL, Modell und Schlüssel ein, egal welchen Anbieter du nutzt.",
    "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.":
      "Der Schlüssel wird verschlüsselt gespeichert und nur für die Aufrufe deines Kontos verwendet.",
    "Proveedor conocido": "Bekannter Anbieter",
    Protocolo: "Protokoll",
    "Compatible con OpenAI": "OpenAI-kompatibel",
    "Anthropic (Claude)": "Anthropic (Claude)",
    "Google Gemini": "Google Gemini",
    "Detalle del proveedor": "Anbieterdetails",
    "Probando conexión…": "Verbindung wird getestet…",
    "Probar conexión": "Verbindung testen",
    "Configuración guardada.": "Einstellungen gespeichert.",
    "Conexión correcta: el modelo {model} respondió en {ms} ms.":
      "Verbindung erfolgreich: Modell {model} antwortete in {ms} ms.",
    "Rellena la URL base y el modelo antes de probar.":
      "Fülle Basis-URL und Modell aus, bevor du testest.",
    "La URL debe empezar por http:// o https://.":
      "Die URL muss mit http:// oder https:// beginnen.",
    "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.":
      "Das Modell antwortete ohne Text. Prüfe, ob der Modellname bei deinem Anbieter existiert.",
    "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.":
      "Der Anbieter meldete Fehler {status}. Prüfe URL, Schlüssel und Modell.",
    "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.":
      "Der Anbieter war nicht erreichbar. Prüfe die URL und deine Verbindung.",
    "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.":
      "Verbinde deine KI, indem du nur den Schlüssel einfügst. Bei einem bekannten Anbieter füllt Oryon URL und Modell aus; für eigene Server gibt es die manuelle Konfiguration.",
    "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.":
      "Füge deinen Schlüssel ein und drücke Verbinden. Wir erkennen Anbieter, URL und Modell für dich. Wenn du einen eigenen Server nutzt, öffne die manuelle Konfiguration.",
    Conectar: "Verbinden",
    "Conectando…": "Verbinde…",
    "Pega una clave válida.": "Füge einen gültigen Schlüssel ein.",
    "No reconozco el proveedor de esa clave. Ábrela en la configuración manual.":
      "Den Anbieter dieses Schlüssels erkenne ich nicht. Öffne die manuelle Konfiguration.",
    "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.":
      "Ich konnte den Schlüssel nicht prüfen. Prüfe, ob er korrekt ist, oder konfiguriere ihn manuell.",
    "Conectado a {provider} con el modelo {model}.":
      "Verbunden mit {provider} und Modell {model}.",
    "Configuración manual": "Manuelle Konfiguration",
    "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.":
      "Ich erkenne diesen Schlüssel nicht. Wähle unten deinen Anbieter und drücke erneut Verbinden.",
    "¿De qué proveedor es la clave?": "Von welchem Anbieter stammt der Schlüssel?",
    "Selecciona tu proveedor": "Wähle deinen Anbieter",
    "Otro o servidor propio": "Anderer Anbieter oder eigener Server",
    "Debe ser una clave API, no la contraseña de tu cuenta.":
      "Es muss ein API-Schlüssel sein, nicht dein Kontopasswort.",
    "Si es de OpenAI, se crea en": "Wenn er von OpenAI ist, erstelle ihn unter",
    "Quitar API": "API-Schlüssel entfernen",
    "Quitando…": "Entferne…",
    "¿Quitar la API conectada?": "Verbundenen API-Schlüssel entfernen?",
    "API quitada. Ya puedes conectar otra.":
      "API-Schlüssel entfernt. Du kannst jetzt einen anderen verbinden.",
    "No se pudo quitar la API.": "Der API-Schlüssel konnte nicht entfernt werden.",
    "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.":
      "Der Anbieter hat das Kontingent oder Guthaben aufgebraucht. Füge Guthaben hinzu oder verbinde einen anderen Schlüssel.",
    "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.":
      "Der Anbieter hat die Anfragen begrenzt. Warte einige Sekunden und versuche es erneut.",
    "La clave de API no es válida o no tiene permisos para ese modelo.":
      "Der API-Schlüssel ist ungültig oder hat keine Berechtigung für dieses Modell.",
    "El modelo no existe en el proveedor. Revisa el nombre del modelo.":
      "Das Modell existiert beim Anbieter nicht. Prüfe den Modellnamen.",
    "Proveedores disponibles": "Verfügbare Anbieter",
    Activo: "Aktiv",
    Local: "Lokal",
    Disponible: "Verfügbar",
    "Configuración personalizada": "Eigene Konfiguration",
    "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.":
      "Füge den Schlüssel eines Anbieters ein und drücke Verbinden. Der aktive Anbieter ist grün markiert.",
  },
  it: {
    "Configuración de IA": "Configurazione IA",
    "Cada usuario conecta su propio proveedor. La clave se guarda cifrada en la base local y solo se usa para tus llamadas.":
      "Ogni utente collega il proprio provider. La chiave viene salvata cifrata nel database locale e usata solo per le tue chiamate.",
    Configurada: "Configurata",
    "Sin configurar": "Non configurata",
    "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.":
      "Al momento è in uso la configurazione del server. Se salvi qui, la tua configurazione personale avrà la precedenza.",
    "Tienes una configuración personal guardada.":
      "Hai una configurazione personale salvata.",
    Proveedor: "Provider",
    Modelo: "Modello",
    "URL base": "URL di base",
    "Clave de API": "Chiave API",
    "Ya hay una clave guardada": "C'è già una chiave salvata",
    "Pega aquí tu clave; déjalo vacío para proveedores locales":
      "Incolla qui la tua chiave; lascia vuoto per i provider locali",
    "Puedes crear una clave en": "Puoi creare una chiave su",
    "No se pudo buscar un proveedor local.":
      "Impossibile cercare un provider locale.",
    "No se encontró ningún proveedor local. Arranca Ollama o LM Studio y vuelve a intentarlo.":
      "Nessun provider locale trovato. Avvia Ollama o LM Studio e riprova.",
    "Proveedor local detectado: {provider}. Pulsa Guardar para usarlo.":
      "Provider locale rilevato: {provider}. Premi Salva per usarlo.",
    "No se pudo guardar la configuración.":
      "Impossibile salvare la configurazione.",
    "Configuración guardada. Probando la conexión…":
      "Configurazione salvata. Verifica della connessione…",
    "¿Borrar la configuración de IA de este usuario?":
      "Eliminare la configurazione IA di questo utente?",
    "No se pudo borrar la configuración.":
      "Impossibile eliminare la configurazione.",
    "Configuración borrada.": "Configurazione eliminata.",
    "Guardando…": "Salvataggio…",
    "Guardar configuración": "Salva configurazione",
    "Buscando…": "Ricerca…",
    "Detectar IA local": "Rileva IA locale",
    "Borrar configuración": "Elimina configurazione",
    "Conecta tu propio proveedor de IA abajo. Puedes usar una clave de OpenAI, OpenRouter o Groq, o un modelo local con Ollama o LM Studio.":
      "Collega il tuo provider IA qui sotto. Puoi usare una chiave OpenAI, OpenRouter o Groq, oppure un modello locale con Ollama o LM Studio.",
    "Si es un proveedor local, comprueba que Ollama, LM Studio o el proxy estén arrancados.":
      "Se è un provider locale, controlla che Ollama, LM Studio o il proxy siano avviati.",
    "tu configuración": "la tua configurazione",
    "Cambiar proveedor de IA": "Cambia provider IA",
    "Conecta tu proveedor de IA en": "Collega il tuo provider IA in",
    "Operador → IA": "Operatore → IA",
    "Puedes usar OpenAI, OpenRouter, Groq, Ollama o LM Studio.":
      "Puoi usare OpenAI, OpenRouter, Groq, Ollama o LM Studio.",
    "Comprueba que Ollama, LM Studio o el proxy local estén arrancados.":
      "Controlla che Ollama, LM Studio o il proxy locale siano avviati.",
    "Cada usuario conecta su propio proveedor. Sin configuración el operador queda desactivado y no se hace ninguna llamada externa.":
      "Ogni utente collega il proprio provider. Senza configurazione l'operatore è disattivato e non viene effettuata alcuna chiamata esterna.",
    "¿No tienes clave? Instala Ollama y ejecuta `ollama run llama3.2`; después pulsa Detectar IA local.":
      "Nessuna chiave? Installa Ollama ed esegui `ollama run llama3.2`; poi premi Rileva IA locale.",
    "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.":
      "Questo preset richiede il proxy locale Copilot in esecuzione sulla porta 4141.",
    "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.":
      "Manca la chiave API. I provider esterni richiedono una chiave; quelli locali no.",
    "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.":
      "È stato rilevato un provider locale e viene usato automaticamente. Premi Salva per conservarlo.",
    "detectado automáticamente": "rilevato automaticamente",
    "Conecta la API que ya tengas. Oryon habla el protocolo de OpenAI, Anthropic y Google Gemini: pon la URL, el modelo y la clave, sea cual sea tu proveedor.":
      "Collega l'API che hai già. Oryon parla il protocollo di OpenAI, Anthropic e Google Gemini: inserisci URL, modello e chiave, qualunque sia il tuo fornitore.",
    "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.":
      "La chiave viene salvata cifrata e usata solo per le chiamate del tuo account.",
    "Proveedor conocido": "Fornitore noto",
    Protocolo: "Protocollo",
    "Compatible con OpenAI": "Compatibile con OpenAI",
    "Anthropic (Claude)": "Anthropic (Claude)",
    "Google Gemini": "Google Gemini",
    "Detalle del proveedor": "Dettaglio del fornitore",
    "Probando conexión…": "Verifica della connessione…",
    "Probar conexión": "Verifica connessione",
    "Configuración guardada.": "Configurazione salvata.",
    "Conexión correcta: el modelo {model} respondió en {ms} ms.":
      "Connessione riuscita: il modello {model} ha risposto in {ms} ms.",
    "Rellena la URL base y el modelo antes de probar.":
      "Compila l'URL di base e il modello prima di verificare.",
    "La URL debe empezar por http:// o https://.":
      "L'URL deve iniziare con http:// o https://.",
    "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.":
      "Il modello ha risposto senza testo. Controlla che il nome del modello esista presso il tuo fornitore.",
    "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.":
      "Il fornitore ha risposto con errore {status}. Controlla URL, chiave e modello.",
    "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.":
      "Impossibile contattare il fornitore. Controlla l'URL e la tua connessione.",
    "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.":
      "Collega la tua IA incollando solo la chiave. Con un fornitore noto, Oryon compila URL e modello; per i tuoi server usa la configurazione manuale.",
    "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.":
      "Incolla la chiave e premi Connetti. Rileviamo fornitore, URL e modello per te. Se usi un server tuo, apri la configurazione manuale.",
    Conectar: "Connetti",
    "Conectando…": "Connessione…",
    "Pega una clave válida.": "Incolla una chiave valida.",
    "No reconozco el proveedor de esa clave. Ábrela en la configuración manual.":
      "Non riconosco il fornitore di questa chiave. Apri la configurazione manuale.",
    "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.":
      "Non sono riuscito a verificare la chiave. Controlla che sia corretta o configurala manualmente.",
    "Conectado a {provider} con el modelo {model}.":
      "Connesso a {provider} con il modello {model}.",
    "Configuración manual": "Configurazione manuale",
    "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.":
      "Non riconosco questa chiave. Scegli il fornitore qui sotto e premi di nuovo Connetti.",
    "¿De qué proveedor es la clave?": "Di quale fornitore è la chiave?",
    "Selecciona tu proveedor": "Seleziona il tuo fornitore",
    "Otro o servidor propio": "Altro o server personale",
    "Debe ser una clave API, no la contraseña de tu cuenta.":
      "Deve essere una chiave API, non la password del tuo account.",
    "Si es de OpenAI, se crea en": "Se è di OpenAI, crealo su",
    "Quitar API": "Rimuovi chiave API",
    "Quitando…": "Rimozione…",
    "¿Quitar la API conectada?": "Rimuovere la chiave API collegata?",
    "API quitada. Ya puedes conectar otra.":
      "Chiave API rimossa. Ora puoi collegarne un'altra.",
    "No se pudo quitar la API.": "Impossibile rimuovere la chiave API.",
    "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.":
      "Il fornitore ha esaurito la quota o il credito. Aggiungi credito o collega un'altra chiave.",
    "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.":
      "Il fornitore ha limitato le richieste. Attendi qualche secondo e riprova.",
    "La clave de API no es válida o no tiene permisos para ese modelo.":
      "La chiave API non è valida o non ha i permessi per quel modello.",
    "El modelo no existe en el proveedor. Revisa el nombre del modelo.":
      "Il modello non esiste presso il fornitore. Controlla il nome del modello.",
    "Proveedores disponibles": "Fornitori disponibili",
    Activo: "Attivo",
    Local: "Locale",
    Disponible: "Disponibile",
    "Configuración personalizada": "Configurazione personalizzata",
    "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.":
      "Incolla la chiave di uno di questi e premi Connetti. Il fornitore attivo è evidenziato in verde.",
  },
} as const;
