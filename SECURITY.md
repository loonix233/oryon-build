# Seguridad

## Versiones soportadas

Se mantiene la rama `main` y la última release de la serie `0.1.x`.

## Cómo reportar una vulnerabilidad

**No abras un issue público con detalles explotables.**

Usa la pestaña **Security → Report a vulnerability** del repositorio
(`https://github.com/loonix233/oryon-build/security/advisories/new`). GitHub
Security Advisories mantiene el reporte privado hasta que haya un parche.

Incluye, si puedes:

- Versión de Oryon y sistema operativo.
- Componente afectado (web, escritorio, puente de MT5, API, base de datos).
- Pasos para reproducirlo.
- Impacto real y prueba de concepto mínima.
- Si afecta a datos de otros usuarios o a dinero real.

Si no puedes usar Security Advisories, abre un issue **sin detalles técnicos**
pidiendo un canal privado.

## Alcance

Investigamos, entre otras cosas:

- Autenticación, sesiones, 2FA, recuperación de cuenta y control de acceso.
- Aislamiento entre usuarios y autorización de cada API.
- SSRF, inyección, XSS, CSRF y manipulación de webhooks.
- Pagos, facturación y verificación de Stripe.
- Fugas de secretos, tokens o datos personales en logs y exportaciones.
- Integridad de los instaladores y del autoactualizador.

## Fuera de alcance

- Ingeniería social y phishing.
- Ataques volumétricos de denegación de servicio.
- Vulnerabilidades en dependencias sin impacto demostrable en Oryon.
- Reportes automáticos sin pasos de reproducción.

## Proceso

- Acuse de recibo en un máximo de 72 horas laborables.
- Evaluación y plan de corrección.
- Coordinación de la divulgación después del parche.
- Crédito público si lo deseas.

Gracias por ayudar a que Oryon sea más seguro.
