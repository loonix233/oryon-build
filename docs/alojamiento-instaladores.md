# Alojamiento de los instaladores

Los `.exe` pesan unos 167 MB y no caben en el repositorio ni en el límite de un
archivo estático de Vercel. El código sigue en el repositorio privado; aquí solo
viajan binarios.

## Estado actual (18/11/2026)

- **Vercel Blob está suspendido** (`limits-exceeded-suspended`) a nivel de
  cuenta. Borrar los instaladores antiguos no lo reactiva: la suspensión la
  levanta Vercel al ampliar el plan o al renovarse la cuota.
- Mientras tanto, `npm run desktop:release` publica en **GitHub Releases** de
  `loonix233/oryon-downloads`, un repositorio público que solo contiene
  instaladores. `latest.yml` y el autoactualizador apuntan ahí y la descarga
  funciona (HTTP 200).

## Cómo elige destino el script

`scripts/desktop-release.mjs` prueba en este orden y se queda con el primero que
responda:

1. **S3/R2** si están las variables `ORYON_S3_*`.
2. **Vercel Blob** (`vercel blob put`).
3. **GitHub Releases** (`gh release upload`).

La firma SigV4 está implementada en `scripts/s3-upload.mjs` sin dependencias y
con el vector oficial de AWS en `tests/s3-signature.test.ts`.

## Opción recomendada: Cloudflare R2

Salida (egress) gratuita, sin cuota de descargas y unos 0,015 $/GB al mes de
almacenamiento: con dos instaladores son céntimos.

1. En Cloudflare → **R2** → *Create bucket* (`oryon-downloads`).
2. En el bucket → *Settings* → **Public access**: conecta un dominio
   (`descargas.tudominio.es`) o usa el subdominio `r2.dev` para probar.
3. **Manage R2 API Tokens** → *Create API token* con permiso *Object Read &
   Write* sobre ese bucket. Guarda `Access Key ID` y `Secret Access Key`.
4. Añade estas variables (en tu `.env` local y en Vercel si quieres que el
   despliegue las tenga):

```text
ORYON_S3_ENDPOINT=https://<cuenta>.r2.cloudflarestorage.com
ORYON_S3_BUCKET=oryon-downloads
ORYON_S3_REGION=auto
ORYON_S3_ACCESS_KEY_ID=...
ORYON_S3_SECRET_ACCESS_KEY=...
ORYON_S3_PUBLIC_URL=https://descargas.tudominio.es
```

5. Publica:

```powershell
npm run desktop:release -- --notes-file notas.txt
```

El script sube el `.exe`, calcula el SHA-512 y reescribe `latest.yml`. Después:
`git add public/downloads && git commit -m "release: Oryon X" && npm run deploy`.

## Alternativas

- **Backblaze B2**: más barato por GB y 3× salida gratuita; es S3-compatible y
  funciona con las mismas variables (endpoint `https://s3.<región>.backblazeb2.com`).
- **Vercel Pro**: reactiva Blob con 5 GB incluidos. Es la vía más rápida si ya
  se iba a subir de plan, pero ata las descargas a la cuota de Vercel.
- **GitHub Releases** (lo que hay ahora): gratis e ilimitado para binarios, pero
  el repositorio de descargas es público. No expone código ni claves.

## Qué NO hacer

- No subir los `.exe` al repositorio privado: GitHub rechaza archivos de más de
  100 MB y el clon se volvería inmanejable.
- No servirlos desde una función de Vercel: el límite de respuesta es mucho
  menor que 167 MB.
- No usar enlaces temporales firmados en `latest.yml`: el autoactualizador
  necesita una URL estable.

## Comprobación tras publicar

```powershell
$base = "https://oryon-six.vercel.app"
(Invoke-WebRequest "$base/downloads/latest.yml").Content | Select-Object -First 1
curl.exe -sS -L -o NUL -w "%{http_code} %{size_download}`n" (Get-Content "$base/downloads/releases.json" | ConvertFrom-Json).releases[0].installerUrl
```

Debe devolver `version: X.Y.Z`, `200` y el tamaño del `.exe`.
