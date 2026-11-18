# Firma de los instaladores de Oryon

El instalador se genera correctamente sin firma, pero Windows SmartScreen
mostrará «Windows protegió tu PC» a los usuarios nuevos. Para quitarlo hace
falta un certificado de firma de código emitido por una autoridad reconocida o
por Azure Trusted Signing. **No existe una firma gratuita para un proyecto
privado.**

## Estado actual

- `electron-builder.yml` tiene `verifyUpdateCodeSignature: false` y `asar: true` con la app desempaquetada.
- El release 0.1.31 está sin firmar.
- No se debe activar `verifyUpdateCodeSignature` hasta que el instalador esté
  firmado: electron-updater rechazaría las actualizaciones actuales.

## Opción 1: certificado OV/EV (.pfx)

1. Compra un **code signing certificate** OV o EV a DigiCert, Sectigo,
   SSL.com, Certum o un reseller autorizado.
2. Instala el `.pfx` en el equipo de build (o guárdalo en un gestor de secretos).
3. Define las variables antes de empaquetar:

```powershell
$env:CSC_LINK = "C:\ruta\oryon.pfx"
$env:CSC_KEY_PASSWORD = "contraseña-del-pfx"
npm run desktop:package
```

4. Verifica:

```powershell
Get-AuthenticodeSignature .\desktop\dist\Oryon-Setup-0.1.31.exe | Format-List
```

`Status` debe ser `Valid`. Después publica con:

```powershell
npm run desktop:release -- --installer .\desktop\dist\Oryon-Setup-0.1.31.exe
```

Cuando el instalador esté firmado, cambia en `electron-builder.yml`:

```yaml
verifyUpdateCodeSignature: true
```

y vuelve a empaquetar. Hazlo solo cuando el manifiesto `latest.yml` apunte al
instalador firmado.

## Opción 2: Azure Trusted Signing

Azure Trusted Signing es un servicio gestionado; no requiere publicar el código.
Necesitas una suscripción de Azure, verificar la identidad del negocio y crear
un **certificate profile**. electron-builder admite `azureSignOptions` en la
sección `win` de `electron-builder.yml`.

Los datos que suele pedir son:

- `publisherName`: el nombre legal que aparece en el certificado.
- `endpoint`: el endpoint de Trusted Signing de tu cuenta.
- `codeSigningAccountName`: el nombre de la cuenta de firma.
- `certificateProfileName`: el perfil de certificado.

No se ha añadido una configuración ficticia porque los valores dependen de tu
cuenta. Cuando los tengas, se añaden a `win.azureSignOptions` y se ejecuta el
build en un entorno con las credenciales de Azure.

## Opción 3: Microsoft Store

La Store firma el paquete con su propio certificado. Requiere publicar la app
como MSIX y cumplir las políticas de Microsoft; es más trabajo que firmar el
NSIS actual.

## Comprobaciones

- El SHA-512 de `latest.yml` debe calcularse sobre el instalador **firmado**.
  El script `desktop-release.mjs --installer` lo hace automáticamente.
- No reutilices un `latest.yml` generado antes de firmar.
- SmartScreen puede seguir avisando al principio con un certificado OV nuevo;
  el EV y Azure Trusted Signing suelen tener mejor reputación inicial.
- Un certificado autofirmado no quita el aviso a otros usuarios.
