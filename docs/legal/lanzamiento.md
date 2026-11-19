# Lanzamiento de Oryon: de beta privada a cobrar

> Guía operativa, no asesoramiento jurídico ni fiscal. Las cuentas, el alta y
> los certificados los debe crear el titular.

## Fase 0 · Beta privada (ahora)

- Instalador por invitación.
- Gratis, sin Stripe ni AdSense.
- Datos del titular pendientes: el aviso legal muestra un aviso.
- Objetivo: 5-10 usuarios, feedback y estabilidad.

### Estado a 19/11/2026

| Área | Situación |
|---|---|
| Web | Desplegada en Vercel (`oryon-six.vercel.app`), base Postgres en la misma región, migraciones automáticas en el build. |
| Cuentas | Registro con verificación de correo, recuperación, 2FA TOTP, exportación y borrado. |
| Escritorio | Instalador 0.1.32, autoactualización y puente de MetaTrader 5. |
| Errores | Registro propio en `ErrorLog`, aviso por correo y página `/errores`. |
| Idiomas | Interfaz y blog en seis idiomas; textos legales solo en español (inglés de cortesía). |
| Pagos | Stripe en modo prueba; checkout y webhook listos, sin claves live. |
| Firma | Pendiente de certificado: Windows sigue mostrando SmartScreen. |
| Descargas | En GitHub Releases mientras se decide hosting propio o R2 (Blob de Vercel suspendido por cuota). |

`npm run launch:check` marca lo que falta: nombre legal, dirección, NIF, dominio
y las claves de Stripe/AdSense.

## Fase 1 · Alta fiscal y datos legales

1. Decidir autónomo o sociedad.
2. Elegir dirección fiscal o de notificaciones (no publicar el domicilio
   particular si no se quiere).
3. Alta en Hacienda (036/037) con epígrafe confirmado por gestoría.
4. Alta en RETA y cuenta bancaria.
5. Obtener NIF/VAT definitivo.
6. Configurar en el entorno o en `%APPDATA%/Oryon/config.json`:

```text
ORYON_LEGAL_NAME
ORYON_LEGAL_ADDRESS
ORYON_LEGAL_EMAIL
ORYON_LEGAL_VAT_ID
ORYON_LEGAL_COUNTRY
ORYON_LEGAL_JURISDICTION
```

Comprobar:

```bash
npm run launch:check
```

## Fase 2 · Dominio y web pública

1. Registrar un dominio (`.es`, `.app`, `.com`…).
2. Elegir hosting: Vercel + Postgres, Railway/Render o VPS.
3. Configurar `ORYON_APP_URL=https://tudominio` y las variables de base de datos.
4. Revisar `/legal`, `/precios`, `/privacidad`, cookies y que el aviso legal ya
   no muestra el aviso de datos pendientes.
5. Configurar el correo profesional si se quiere (`legal@`, `soporte@`).

## Fase 3 · Stripe

1. Crear cuenta de Stripe y verificar la identidad fiscal.
2. Activar Stripe Tax y registrar España (y los países donde vendas).
3. Crear productos y precios con IVA incluido:

```bash
STRIPE_SECRET_KEY=sk_test_... npm run stripe:setup
```

Copia los `STRIPE_PRICE_*` que imprime el script en el entorno.

4. Configurar:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PRICE_PRO_MONTHLY`
   - `STRIPE_PRICE_PRO_FOUNDER`
   - `STRIPE_PRICE_TEAM_MONTHLY`
   - `STRIPE_PRICE_TEAM_FOUNDER`
   - `STRIPE_PRICE_ULTIMATE_MONTHLY` (30 EUR; si falta, el servidor crea el precio la primera vez)
5. Webhook: `https://tudominio/api/billing/webhook`, eventos de checkout y
   suscripción.
6. Portal de cliente: cancelación, facturas, métodos de pago y datos fiscales.
7. Probar en modo test: pago correcto, cancelación, impago y reembolso.
8. Solo entonces cambiar a claves `sk_live_...`.

### Comprobar en qué modo está

`GET /api/status` incluye ahora:

```json
"billing": { "beta": false, "configured": true, "mode": "test" }
```

- `mode: "test"` → los pagos se pueden probar pero **no se cobra**.
- `mode: "live"` → se cobra de verdad; exige datos fiscales y cuenta verificada.
- `configured: false` → falta la clave o el precio mensual del plan.

Para pasar a live hacen falta, a la vez: `STRIPE_SECRET_KEY` de live, los
`STRIPE_PRICE_*` creados **en modo live**, el `STRIPE_WEBHOOK_SECRET` del
endpoint de live y los datos legales (`ORYON_LEGAL_*`) completos. Cambiar solo
la clave hace que Stripe rechace los precios de prueba.

## Fase 4 · AdSense

1. Crear cuenta y añadir el dominio.
2. Obtener `ca-pub-...`.
3. Configurar `NEXT_PUBLIC_ADSENSE_CLIENT` y reconstruir.
4. Revisar `/ads.txt`, el banner de consentimiento y las páginas legales.
5. Activar Auto ads o colocar bloques manuales.
6. No cargar anuncios sin consentimiento; el código ya lo impide.

## Fase 5 · Firma del instalador

1. Obtener un certificado de firma de código (OV/EV o Azure Trusted Signing).
2. Configurar `CSC_LINK` y `CSC_KEY_PASSWORD` (o `azureSignOptions`).
3. Ejecutar:

```bash
npm run desktop:package
```

4. Verificar la firma del `.exe` y del instalador.

## Fase 6 · Revisión legal

- Revisar términos, privacidad, cookies y reembolsos con un profesional.
- Traducir los textos legales antes de abrir a países que exijan información en
  su idioma. El inglés actual es un resumen de cortesía, no una traducción
  vinculante.
- Firmar/aceptar los DPA de hosting, Stripe, correo y Sentry/GlitchTip.

## Variables de lanzamiento

Ejecuta:

```bash
npm run launch:check
```

Cuando no falte ninguna variable comprobable, revisa igualmente las cuentas y
los trámites externos. El script no puede verificar si Hacienda, Stripe o
AdSense han aprobado tu cuenta.
