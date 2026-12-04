# Vía · Seguimiento de obra — versión OneDrive (multiusuario)

Esta carpeta (`onedrive/`) es la **siguiente versión** de la app publicada en la raíz del repositorio. Parte de una copia exacta de la versión del 03-dic-2026 y solo cambia **dónde se guardan los datos**. Todo lo demás funciona igual: proyectos, elementos, diseño, esquema, certificaciones, documentos, replanteos, historial, importación de Excel y PDF, Excel vinculado y archivo.

| | Versión anterior (raíz) | Esta versión (`onedrive/`) |
|---|---|---|
| Dirección | `andonialvarez.github.io/seguimiento_app/` | `andonialvarez.github.io/seguimiento_app/onedrive/` |
| Dónde van los datos | Un repositorio de GitHub, con token | **El OneDrive de cada persona**, entrando con su cuenta de Microsoft. GitHub queda como alternativa |
| Quién puede usarla | Quien tenga acceso al repositorio y un token | Cualquiera de la empresa con cuenta de Microsoft 365, cada uno con sus datos |
| Móvil | Sí, con el token puesto en el móvil | Sí: se entra con la cuenta y se puede **instalar como app** en la pantalla de inicio |

Las dos versiones se pueden usar a la vez en el mismo navegador **sin pisarse**. Esta guarda todo con el prefijo `od:` y en sus propias bases de datos (`via-od-…`). Para volver a la anterior basta con abrir su dirección: no se ha tocado nada de ella.

---

## 1. Para IT: registrar la app en Microsoft Entra ID

Hay que hacerlo una sola vez. No hace falta secreto de cliente ni certificado: es una aplicación de página única (SPA) que solo actúa en nombre de quien inicia sesión.

1. Entra en el **Centro de administración de Microsoft Entra** (entra.microsoft.com) → **Identidad → Aplicaciones → Registros de aplicaciones → Nuevo registro**.
2. **Nombre:** `Vía · Seguimiento de obra`.
3. **Tipos de cuenta compatibles:** *Solo las cuentas de este directorio organizativo (inquilino único)*.
4. **URI de redirección:** plataforma **Aplicación de página única (SPA)** y la dirección exacta, con la barra final:
   `https://andonialvarez.github.io/seguimiento_app/onedrive/`
5. **Registrar**. En la pantalla de la app, copia:
   - **Id. de aplicación (cliente)**
   - **Id. de directorio (inquilino)**
6. **Permisos de API → Agregar un permiso → Microsoft Graph → Permisos delegados:**
   - `User.Read`, que ya viene por defecto. Sirve para saber quién ha entrado.
   - `Files.ReadWrite`. Sirve para leer y escribir en el OneDrive **de quien ha entrado**, nunca en el de otros.
7. Pulsa **Conceder consentimiento de administrador para \<empresa\>**. Si no se hace, a cada usuario le saldrá «Se necesita la aprobación del administrador».

**Notas para IT**
- Los dos identificadores no son secretos: van en un archivo público de la web (`config.js`). Sin una cuenta de la empresa no dan acceso a nada.
- Si hay **acceso condicional** que bloquea dispositivos no administrados, el móvil personal no podrá entrar. Habrá que permitir esta app o usar móviles de empresa.
- Los datos no salen de Microsoft 365: van del navegador del usuario a su OneDrive, sin servidores intermedios.

## 2. Para el responsable de la app: activar OneDrive y publicar

1. Con los dos identificadores que da IT, edita **`onedrive/config.js`**:
   ```js
   clientId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',   // Id. de aplicación (cliente)
   tenantId: 'yyyyyyyy-yyyy-yyyy-yyyy-yyyyyyyyyyyy',   // Id. de directorio (inquilino)
   ```
2. Sube el cambio a `main`. GitHub Pages lo publica en uno o dos minutos.
3. Para **probar antes de tocar `config.js`**, ve a Ajustes → Sincronización → OneDrive → *Opciones avanzadas*. Los IDs que pongas ahí valen solo en ese dispositivo.

## 3. Para cada usuario: primer uso

### En el PC
1. Abre `https://andonialvarez.github.io/seguimiento_app/onedrive/` en Edge o Chrome.
2. Arriba a la derecha pone **«Sin nube»**: púlsalo.
3. **Entrar con Microsoft** y elige tu cuenta de la empresa. Vuelves a la app con la sesión iniciada.
4. Revisa la carpeta (por defecto `Seguimiento_obra`) y pulsa **Guardar y sincronizar**.
5. En tu OneDrive aparece la carpeta `Seguimiento_obra` con:
   - `proyecto.json`: todos tus datos
   - `fotos/`
   - `documentos/`
   - `archivo/`: proyectos archivados

### En el móvil
1. Abre la misma dirección en el navegador del móvil (Chrome en Android, Safari en iPhone).
2. Haz los mismos pasos 2 a 4 con **la misma cuenta**. Verás los mismos datos que en el PC.
3. **Instálala como app**:
   - Android (Chrome): menú ⋮ → *Añadir a pantalla de inicio* / *Instalar aplicación*.
   - iPhone (Safari): botón Compartir → *Añadir a pantalla de inicio*.

   Se abre a pantalla completa, con su icono.

### Importar datos desde el móvil
Importar un Excel o un PDF funciona igual que en el PC: al elegir el archivo, el selector del móvil deja cogerlo **directamente de la app de OneDrive** (en Android, desde *OneDrive* en el panel lateral; en iPhone, desde *Archivos → OneDrive*). Lo importado se sincroniza con el PC al momento.

Lo único que no existe en el móvil es el **Excel vinculado en vivo**, porque el navegador del móvil no permite escribir en un archivo. En el móvil se trabaja como siempre y los cambios llegan a ese Excel cuando la app está abierta en el PC donde se vinculó.

## 4. Pasar tus datos de GitHub a OneDrive (una sola vez)

Para quien ya usaba la versión anterior con GitHub:

1. En esta versión, Ajustes → Sincronización → pestaña **GitHub (alternativa)**. Pon el token, el repositorio (`andonialvarez/Seguimiento_obra`) y la rama, y pulsa **Guardar y sincronizar**. Esto baja tus datos a esta versión.
2. Vuelve a Ajustes → Sincronización → pestaña **OneDrive** → **Entrar con Microsoft**. Al volver se abre otra vez Ajustes, en la pestaña GitHub.
   - En este paso **no pulses «Guardar»** en la pestaña OneDrive: subiría a OneDrive la app vacía.
3. En la pestaña GitHub pulsa **Pasar mis datos de GitHub a OneDrive**.

La app copia a tu OneDrive el proyecto, las fotos, los documentos y los proyectos archivados con sus documentos, y el dispositivo pasa a sincronizar con OneDrive. **El repositorio de GitHub no se modifica**: sigue sirviendo a la versión anterior.

Después, en los demás dispositivos basta con entrar con Microsoft.

## 5. Qué hacer si…

| Aviso arriba a la derecha | Qué pasa | Qué hacer |
|---|---|---|
| **Sin nube** | Los datos solo están en este navegador | Púlsalo y entra con Microsoft |
| **Sin subir** | Hay cambios que aún no han llegado a OneDrive | Nada: se suben solos en unos segundos. ⟳ lo fuerza |
| **Sin conexión** | No hay red | Sigue trabajando: se sube al volver la conexión |
| **Entrar de nuevo** | La sesión de Microsoft ha caducado. Los cambios **no se pierden**, quedan pendientes | Púlsalo → *Entrar con Microsoft* |
| **Conflicto** | Se cambió lo mismo en dos dispositivos sin sincronizar entre medias | Elige qué versión conservar. Hasta entonces no se pisa nada |

Otros casos:
- **«Se necesita la aprobación del administrador»** al entrar: IT no ha concedido el consentimiento (punto 1.7).
- **Compartir datos con un compañero:** cada persona tiene su propia carpeta. Para pasarle un proyecto, archívalo con «Descargar también una copia» y mándale el `.json`. Él lo recupera desde *Archivo*.
- **Cambiar de carpeta** (por ejemplo, una por obra) en Ajustes → Sincronización. Al cambiar, la app pregunta antes de mezclar nada.

## 6. Comprobación automática

`pruebas/prueba-onedrive.js` comprueba la sincronización completa con Microsoft y GitHub simulados, sin cuentas reales:
- Primer uso e inicio de sesión
- Subida de fotos y documentos, incluido uno de 9 MB en trozos
- Segundo dispositivo (móvil) con la misma cuenta
- Conflicto entre dispositivos
- Dos usuarios con sus datos separados
- Sesión caducada sin perder cambios
- Archivar y recuperar
- Que no toca los datos de la versión anterior
- Paso de GitHub a OneDrive

```
node onedrive/pruebas/prueba-onedrive.js onedrive
```

Necesita Node y Playwright con Chrome.
