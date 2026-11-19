# Alojamiento de los instaladores

Los `.exe` pesan unos 167 MB y no caben en el repositorio ni en el límite de un
archivo estático de Vercel. El código sigue en el repositorio privado; aquí solo
viajan binarios.

## Estado actual (19/11/2026)

- **Vercel Blob vuelve a estar disponible** (`available`): la cuota se renovó y la
  0.1.36 se publicó ahí y se descarga con HTTP 200. El límite de Hobby sigue
  siendo 1 GB de almacenamiento y 10 GB de descargas al mes; si se agota, Vercel
  bloquea Blob hasta 30 días después.
- **Vercel no puede servir el `.exe` como archivo estático** en Hobby: el límite
  es **100 MB** por archivo (1 GB en Pro) y el instalador pesa 167 MB.
  Referencia: <https://vercel.com/docs/limits>.
- Si Blob se vuelve a llenar, `npm run desktop:release` cae a **hosting propio por
  FTPS** o a **S3/R2** si están configurados y, como último recurso, a GitHub
  Releases. `latest.yml` y el autoactualizador apuntan siempre al destino usado.
- **Limpieza automática**: cada publicación conserva las **dos versiones más
  recientes** y borra las anteriores de `releases.json`, de Vercel Blob y de
  GitHub Releases (incluida su etiqueta).

## Cómo elige destino el script

`scripts/desktop-release.mjs` prueba en este orden y se queda con el primero que
responda:

1. **Hosting propio por FTP/FTPS** si están las variables `ORYON_UPLOAD_*`.
2. **S3/R2** si están las variables `ORYON_S3_*`.
3. **Vercel Blob** (`vercel blob put`).
4. **GitHub Releases** (`gh release upload`).

Tras subir, comprueba con un `HEAD` que la URL pública responde y que el tamaño
coincide con el archivo. La contraseña FTP viaja en un archivo temporal y no en
la línea de comandos.

La firma SigV4 de S3 está implementada en `scripts/s3-upload.mjs` sin
dependencias y con el vector oficial de AWS en `tests/s3-signature.test.ts`.

## Opción recomendada si ya tienes hosting: IONOS

Si tu plan es **Web Hosting** (no un VPS), IONOS da acceso **FTPS** y espacio de
sobra. Pasos:

1. En el panel de IONOS, crea un **usuario FTP** nuevo (no uses el principal) y
   dale acceso solo a la carpeta de descargas.
2. Crea una carpeta, por ejemplo `descargas`, en el directorio web del dominio
   (`/descargas`).
3. Comprueba que el dominio tiene SSL activo: la descarga debe ser
   `https://tudominio.es/descargas/...`.
4. Define las variables en tu `.env` (nunca en el repositorio):

```text
ORYON_UPLOAD_URL=ftps://ftp.tudominio.es/descargas
ORYON_UPLOAD_USER=usuario-ftp
ORYON_UPLOAD_PASSWORD=contraseña
ORYON_UPLOAD_PUBLIC_URL=https://tudominio.es/descargas
```

5. Publica:

```powershell
npm run desktop:release -- --notes-file notas.txt
```

Notas:

- El script usa `curl`, que soporta **FTPS** pero no SFTP. Si tu plan solo
  ofrece SFTP (habitual en VPS con SSH), se sube con `scp` y una clave: dímelo y
  lo adapto.
- Los archivos estáticos no pasan por PHP, así que el límite de subida de
  WordPress/PHP no aplica. Aun así, conviene probar con el `.exe` real: algunos
  planes aplican un límite por archivo en el WAF.
- Apache sirve `Range`, que es lo que necesita el autoactualizador para reanudar.

## Alternativa: Cloudflare R2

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
- **Vercel Pro**: sube el límite de archivo estático a 1 GB y reactiva Blob con
  5 GB incluidos; con Pro el `.exe` incluso podría servirse desde `public/` sin
  almacén aparte. Es la vía más rápida si ya se iba a subir de plan, pero ata las
  descargas a la cuota de Vercel.
- **GitHub Releases** (lo que hay ahora): gratis e ilimitado para binarios, pero
  el repositorio de descargas es público. No expone código ni claves.

## Qué NO hacer

- No subir los `.exe` al repositorio privado ni a `public/` en plan Hobby:
  GitHub rechaza archivos de más de 100 MB y Vercel tiene el mismo límite de
  archivo estático (100 MB en Hobby, 1 GB en Pro).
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
