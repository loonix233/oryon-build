# Documentación de Oryon

Índice de lo que hay en `docs/`. El README de la raíz es el manual del producto;
aquí está lo operativo y el rastro de la auditoría.

| Documento | Para qué | Estado |
|---|---|---|
| [`auditoria/auditoria-2026-11-18.md`](auditoria/auditoria-2026-11-18.md) | Auditoría A/B/C: hallazgos, evidencias y veredictos del 18/11. Documento histórico. | Cerrado |
| [`auditoria/remediacion-2026-11-18.md`](auditoria/remediacion-2026-11-18.md) | Qué se corrigió de cada hallazgo (C-01…C-23 y residuales A/B), cómo se verificó y qué sigue abierto. | Al día |
| [`firma-instalador.md`](firma-instalador.md) | Cómo quitar SmartScreen: certificado OV/EV o Azure Trusted Signing, y qué cambiar cuando lo haya. | Pendiente de certificado |
| [`alojamiento-instaladores.md`](alojamiento-instaladores.md) | Dónde viven los `.exe`, límites de Vercel Blob y de los archivos estáticos, y cómo publicar en hosting propio o R2. | Al día |
| [`operaciones.md`](operaciones.md) | Runbook: desplegar, publicar versión, volver atrás, mirar errores, rotar secretos y problemas comunes. | Al día |
| [`i18n-status.md`](i18n-status.md) | Idiomas: qué está traducido, recuento de cadenas y qué queda fuera. | Al día |
| [`legal/alta-autonomo.md`](legal/alta-autonomo.md) | Guía de alta fiscal (Hacienda, RETA, facturación). | Guía |
| [`legal/lanzamiento.md`](legal/lanzamiento.md) | Fases para pasar de beta privada a cobrar: datos legales, dominio, Stripe, AdSense, firma. | Guía |

## Por dónde empezar

- **¿Qué falta para publicar?** `npm run launch:check` y la sección *Pendiente
  real* de [`auditoria/remediacion-2026-11-18.md`](auditoria/remediacion-2026-11-18.md).
- **¿Cómo saco una versión?** [`operaciones.md`](operaciones.md#publicar-una-versión-de-escritorio).
- **¿Por qué Windows avisa al instalar?** [`firma-instalador.md`](firma-instalador.md).
- **¿Dónde se descarga el `.exe`?** [`alojamiento-instaladores.md`](alojamiento-instaladores.md).
- **¿Cómo sé si algo falla en producción?** `/estado`, `/errores` y
  [`operaciones.md`](operaciones.md#mirar-qué-falla).

## Reglas de la casa

- Nada de secretos en el repositorio: van en `.env` (ignorado por git) o en
  Vercel.
- Los documentos con fecha no se reescriben: si cambia el estado, se añade una
  sección nueva o se actualiza el documento de remediación.
- Si un cambio de código invalida una guía (por ejemplo, el destino de los
  instaladores), se actualiza la guía en el mismo commit.
