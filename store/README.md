# Oryon en la Microsoft Store — cuenta individual

Guía para publicar el instalador **EXE** de Oryon en la Microsoft Store con una
cuenta de desarrollador **individual (gratis)**.

## 0. Qué se publica

- Tipo de producto: **EXE or MSI app** (no hace falta MSIX).
- Paquete: `Oryon-Setup-0.1.39.exe` (NSIS, x64).
- Instalación silenciosa: parámetro `/S` (obligatorio para la Store).
- Precio de la app en la Store: **Gratis**. Las suscripciones Pro/Team/Ultimate
  se contratan en la web, no dentro de la Store.

## 1. Crear la cuenta (solo el titular)

1. Entra en **https://storedeveloper.microsoft.com**.
2. **Get started for free** → **Individual developer**.
3. Inicia sesión con tu cuenta Microsoft.
4. Verifica identidad con DNI/pasaporte y selfie desde el móvil.
5. Al terminar te redirige a Partner Center.

> La cuenta individual es gratuita desde el nuevo proceso. No pagues la cuota
> de 19 $: solo existe en el flujo antiguo.

## 2. Reservar el nombre

1. **https://partner.microsoft.com/dashboard/apps-and-games**
2. **New product** → **EXE or MSI app**.
3. Nombre: **Oryon**. Comprueba disponibilidad y reserva (3 meses).

## 3. Crear la submission

### Availability
- Markets: todos.
- Discoverability: **Available in Microsoft Store**.
- Pricing: **Free**.
- Free trial: no aplica.

### Properties
- Category: **Finance** (secundaria: Business).
- Privacy policy: `https://oryonai.es/legal/privacidad`.
- Website: `https://oryonai.es`.
- Support: `oryon.help@outlook.com`.
- Declarations: ninguna obligatoria.
- Notes for certification: ver `certification-notes.md`.

### Age ratings
- Cuestionario completo. No hay contenido violento, apuestas ni compras
  dentro de la app. Resultado esperado: 3+.

### Packages
- Package URL: la URL pública del `.exe` (la imprime `desktop:release`).
- Architecture: **x64**.
- Installer parameters: **`/S`**.
- Languages: **es**, **en**.
- App type: **EXE**.

### Store listing
- Descripción: `listing-es.md` (y `listing-en.md`).
- Capturas: mínimo 1, recomendadas 4. Tamaño recomendado 1920×1080 o
  1366×768; formato PNG.
- Logos: `assets/boxart-300.png` (1:1, obligatorio) y
  `assets/poster-720x1080.png` (2:3, recomendado).
- Términos de licencia: `https://oryonai.es/legal/terminos`.

## 4. Enviar

Pulsa **Submit for certification**. La revisión suele tardar entre unas horas y
varios días. Si piden cambios, se corrigen y se reenvía.

## 5. Después de publicar

- Cada versión nueva: subir el `.exe` a la web, actualizar la Package URL en
  Partner Center y enviar una nueva submission.
- El actualizador propio de la app sigue funcionando para quien la instaló
  desde la web; para la versión de la Store, la actualización llega por la
  Store.
- Mantén la misma identidad y nombre de producto para no perder reseñas.

## Pendiente por parte del titular

- Cuenta y verificación de identidad.
- Reserva del nombre y envío de la submission.
- Capturas reales de la app (mínimo una).
