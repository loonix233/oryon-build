# Notes for certification

## Qué es Oryon

Oryon es una app de escritorio (Electron) para crear y probar estrategias de
trading. Arranca un servidor local (Next.js) en 127.0.0.1 y abre la interfaz en
una ventana. No es un servicio remoto: la base de datos es SQLite en el equipo
del usuario.

## Instalación

- Instalador NSIS por usuario (`perMachine: false`), sin permisos de
  administrador.
- Instalación silenciosa: `Oryon-Setup-0.1.39.exe /S`.
- Desinstalación: desde Aplicaciones instaladas o `Uninstall Oryon.exe`.

## Primer arranque

- Crea la base de datos en `%APPDATA%\Oryon\oryon.db`.
- No requiere cuenta para abrir la app; el registro es opcional y se hace
  dentro de la propia app.
- No pide permisos especiales ni drivers.

## Red

- El servidor escucha solo en `127.0.0.1` (loopback).
- Se conecta a proveedores públicos de datos de mercado (Binance, Coinbase,
  Kraken, Yahoo Finance) para backtests.
- MetaTrader 5 es opcional: si no está instalado, la app funciona igual y las
  secciones de ejecución muestran que no está disponible.

## Datos y privacidad

- Todos los datos se guardan en `%APPDATA%\Oryon`.
- No hay telemetría obligatoria. Los informes de fallos remotos están
  desactivados salvo configuración expresa.
- Política: https://oryonai.es/legal/privacidad

## Compras

- La app es gratuita.
- Las suscripciones se contratan en la web (https://oryonai.es/precios) y se
  gestionan con Stripe. No hay compras dentro de la app ni enlaces de pago
  dentro de la Store.

## Actualizaciones

- La versión de la Store se actualiza mediante nuevas submissions.
- El actualizador propio de la app solo aplica a la versión descargada desde la
  web.
