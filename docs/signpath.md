# Firmar el instalador con SignPath Foundation

SignPath Foundation ofrece firma de código gratuita a proyectos **open source**.
No es un certificado que se descargue: es un servicio que firma el artefacto
dentro de un flujo de confianza. Este documento deja el proyecto preparado para
solicitarlo y explica cómo publicar el instalador firmado.

## Requisitos

1. Repositorio público.
2. Licencia aprobada por OSI. Oryon usa `AGPL-3.0-only` ([LICENSE](../LICENSE)).
3. Cuenta de SignPath con la identidad verificada.
4. Proyecto aceptado por SignPath Foundation.

SignPath puede rechazar proyectos comerciales aunque el código sea público. La
solicitud no garantiza la aprobación.

## 1. Publicar el repositorio

Antes de cambiar la visibilidad:

- Revisa `README.md`, `docs/legal/` y cualquier dato personal o interno.
- Revisa imágenes, iconos, fuentes y modelos 3D de `public/` y
  `virtual-office/public/` para confirmar que puedes redistribuirlos.
- Confirma que no hay secretos en el historial. En este repositorio se revisó el
  árbol y el historial con patrones de claves de Stripe, AWS, GitHub y claves
  privadas; no se encontraron valores reales.
- Ten en cuenta que, al ser público, cualquiera puede copiar el código y que
  los forks existentes pueden conservarlo aunque luego vuelvas a privado.

Con GitHub CLI:

```bash
gh repo edit loonix233/oryon-build \
  --visibility public \
  --accept-visibility-change-consequences
```

Después comprueba que `LICENSE`, `README.md`, `SECURITY.md` y
`CONTRIBUTING.md` se ven en la portada del repositorio.

## 2. Crear la cuenta de SignPath

1. Entra en <https://signpath.org/> y solicita el programa Foundation.
2. Crea la organización y verifica tu identidad.
3. Conecta tu cuenta de GitHub y autoriza el repositorio `oryon-build`.

## 3. Configurar el proyecto en SignPath

Crea un proyecto con estos identificadores (o cambia los del workflow si usas
otros):

| Elemento | Valor sugerido |
| --- | --- |
| Project slug | `oryon` |
| Signing policy slug | `release-signing` |
| Artifact configuration slug | `windows-installer` |

En la configuración del artefacto:

- Tipo de artefacto: **ZIP** (el workflow sube un artefacto de GitHub Actions).
- Incluye `Oryon-Setup-*.exe` y `Oryon-Portable-*.exe`.
- Tipo de firma: **Authenticode** para ejecutables PE.
- Firma también el ejecutable interno si SignPath lo permite; como mínimo, el
  instalador NSIS y el portable deben quedar firmados.

## 4. Añadir secretos y variables en GitHub

Secretos del repositorio:

```bash
gh secret set SIGNPATH_API_TOKEN
gh secret set SIGNPATH_ORGANIZATION_ID
```

Variables del repositorio:

```bash
gh variable set SIGNPATH_PROJECT_SLUG --body "oryon"
gh variable set SIGNPATH_SIGNING_POLICY_SLUG --body "release-signing"
gh variable set SIGNPATH_ARTIFACT_CONFIGURATION_SLUG --body "windows-installer"
```

## 5. Ejecutar el workflow

En GitHub: **Actions → Sign Windows installer → Run workflow**.

El workflow:

1. Instala dependencias y prepara una base SQLite de CI.
2. Compila el escritorio y empaqueta los instaladores **sin firmar**.
3. Los sube como artefacto de GitHub.
4. Los envía a SignPath y espera el resultado.
5. Verifica la firma con `Get-AuthenticodeSignature`.
6. Publica el artefacto `oryon-signed` con los `.exe` firmados.

Si SignPath pide un token de GitHub para descargar el artefacto, añade
`github-token: ${{ github.token }}` al paso de firma.

## 6. Publicar el instalador firmado

La firma cambia el contenido del `.exe`, así que **el SHA-512 del instalador sin
firmar ya no vale**. Descarga el artefacto `oryon-signed` y publica el firmado:

```bash
npm run desktop:release -- \
  --installer "C:\ruta\Oryon-Setup-0.1.28.exe" \
  --notes-file notas-0.1.28.txt
```

El script:

- Calcula el SHA-512 y el tamaño del archivo firmado.
- Lo sube a Vercel Blob.
- Reescribe `public/downloads/latest.yml` y `releases.json`.

Después:

```bash
git add public/downloads
git commit -m "release: Oryon 0.1.28 (firmado)"
git push
npx vercel --prod
```

## 7. Verificar

```powershell
Get-AuthenticodeSignature .\Oryon-Setup-0.1.28.exe | Format-List
Get-FileHash -Algorithm SHA512 .\Oryon-Setup-0.1.28.exe
```

`Get-AuthenticodeSignature` debe devolver `Status: Valid`. El hash debe coincidir
con el `sha512` de `public/downloads/latest.yml` y con el que sirve la web.

## Problemas frecuentes

- **La acción no encuentra el artefacto**: revisa que
  `github-artifact-id` sea el output del paso `upload-artifact@v4` y que el
  nombre del artefacto coincida con el configurado en SignPath.
- **SignPath rechaza el proyecto**: suele ser por licencia, visibilidad del
  repositorio o por considerar que el producto no es open source. La decisión es
  suya.
- **La firma es válida pero SmartScreen sigue avisando**: con certificados OV la
  reputación tarda en llegar. EV o Azure Trusted Signing la dan antes.
- **El auto-update no acepta el instalador**: asegúrate de haber regenerado
  `latest.yml` con el archivo firmado. No reutilices el manifiesto del build sin
  firmar.

## Borrador para la solicitud

```text
Project: Oryon
Repository: https://github.com/loonix233/oryon-build
License: AGPL-3.0-only
Description: Strategy builder, deterministic backtesting lab and optional local
execution bridge for MetaTrader 5. Web app (Next.js) and Windows desktop app
(Electron).
Build: GitHub Actions on windows-latest. npm ci, npm run desktop:build,
npx electron-builder --win --x64.
Artifacts: Oryon-Setup-*.exe and Oryon-Portable-*.exe.
Signing: Authenticode (SHA-256) for the NSIS installer and the portable
executable.
Why: the project is open source under AGPL-3.0 and needs signed Windows
installers so users can verify the publisher and receive updates safely.
```
