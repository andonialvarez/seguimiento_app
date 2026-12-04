# Bitácora · Vía

Continúa el registro de cambios del proyecto: cada versión con su motivo, lo que cambia, cómo se ha probado y el resultado. Las entradas hasta el 03-dic-2026 resumen lo publicado en la raíz del repositorio (pull requests #1 a #15). El detalle de v1 a v61 está en el registro de cambios del proyecto.

---

## Punto de partida (publicado en la raíz)

| Fecha | Versión / PR | Cambio |
|---|---|---|
| 28-oct-2026 | #1 | Esquema por PK, sincronización con GitHub, Instalados, Replanteos y señales de paso a nivel |
| 28-oct-2026 | #2 | Certificación parcial, edición en bloque, documentos con carpetas y tarjetas |
| 03-nov-2026 | #3 | Finalizar, archivar y recuperar proyectos |
| 17-nov-2026 | v62 (#4–#7) | Capas, vía general, unificar tramos; campos PK fijos; PK con teclado numérico y por voz en el móvil; entrevías, fechas en el Excel e importación sin pérdidas |
| 18-nov-2026 | #8–#11 | Fecha mínima 01/01/2000; Historial con «TODOS»; autoría; correcciones de la revisión externa (sincronización, archivo, Excel, seguridad, generador) |
| 03-dic-2026 | #12–#15 | Cada proyecto sincronizado con su propio Excel; desplegables en hoja oculta; avisos si la app se abre como archivo local o en Opera |

---

## 04-dic-2026 · Multiusuario: datos en el OneDrive de cada persona

Carpeta `onedrive/` del repositorio, publicada en `andonialvarez.github.io/seguimiento_app/onedrive/`. Es la versión anterior con los cambios de esta entrada. La de la raíz sigue publicada sin cambios, para poder comparar las dos y decidir.

**Motivo**
- La app solo la podía usar quien tuviera acceso al repositorio de datos y un token de GitHub. Para que la usen otras personas, cada una tenía que tener sus propios datos, sin repartir tokens.
- Tenía que funcionar en el móvil, sobre todo para el seguimiento y la importación de datos en obra.
- Es el hito «multiusuario» que estaba **aparcado** en la memoria intermedia (16-nov), *a la espera de decidir el sistema de cuentas*. Decisión: **cuentas de Microsoft 365 de la empresa y OneDrive de cada usuario**.

**Qué cambia**
- **Sincronización con OneDrive.** Cada persona entra con su cuenta de Microsoft (MSAL, permisos `Files.ReadWrite` y `User.Read`) y sus datos van a una carpeta de su OneDrive (por defecto `Seguimiento_obra`). La estructura de archivos es la misma que en el repositorio: `proyecto.json`, `fotos/`, `documentos/` y `archivo/`.
- **La lógica de sincronización es la misma de antes.** Se mantienen las revisiones, el control de conflictos, el orden «documentos antes que proyecto», las fotos aparte y el archivo. Solo cambia la capa que lee y escribe cada archivo (`nubeLeer` / `nubeExiste` / `nubeEscribir`), que tiene dos implementaciones: OneDrive (Microsoft Graph) y GitHub.
- **Conflictos con el eTag de OneDrive** en lugar del SHA de GitHub. Si otro dispositivo ha subido entretanto, OneDrive rechaza la escritura y aparece la misma pantalla de conflicto de siempre.
- **Archivos de más de 4 MB** (planos en PDF, un `proyecto.json` grande) se suben **por trozos**. Desaparece el paso por base64 y el límite de 1 MB de la API de GitHub.
- **Sesión caducada.** Nuevo estado «Entrar de nuevo». Los cambios quedan pendientes en el dispositivo y se suben al volver a entrar.
- **GitHub queda como alternativa** en Ajustes → Sincronización, cada uno con su repositorio privado y su token. Ya no viene puesto `andonialvarez/Seguimiento_obra` por defecto.
- **Paso de GitHub a OneDrive en un botón:** proyecto, fotos, documentos y proyectos archivados con sus documentos. El repositorio no se modifica.
- **Instalable en el móvil:** manifiesto e iconos para añadirla a la pantalla de inicio y abrirla a pantalla completa.
- **Configuración aparte:** `config.js` lleva el ID de la app y del inquilino que da IT. No son secretos. Para probar sin tocarlo, «Opciones avanzadas».
- **Independiente de la versión anterior:** usa almacenamiento propio en el navegador (claves `od:…` y bases `via-od-…`), así que se pueden abrir las dos en el mismo navegador sin que se pisen.
- **Sin nube a la vista:** si no hay sincronización configurada, la barra superior muestra «Sin nube» y lleva a configurarla.
- **Textos** que decían «repositorio» o «token de GitHub» dicen ahora dónde están los datos (OneDrive o GitHub).
- **Documentación:** `INSTRUCCIONES.md` (IT, responsable y usuarios), `SOLICITUD_IT.md` (petición lista para enviar a IT) y una copia actualizada de la presentación de la memoria intermedia, «Vía · Memoria intermedia — actualización 4-dic-2026». La copia cambia novedades, objetivos, planificación, seguimiento, riesgos y próximos pasos; la del 16-nov se conserva sin cambios.

**Prueba**
- Comprobación de tipos (`tsc --noEmit`): los mismos avisos que la versión anterior (tipos de ExcelJS y de APIs del navegador sin declarar) y ninguno nuevo.
- Batería automática nueva, `pruebas/prueba-onedrive.js`, con Microsoft (inicio de sesión y OneDrive) y GitHub simulados en Chrome:
  1. Primer uso sin sesión: la app funciona en local y ofrece conectar.
  2. Inicio de sesión: la vuelta abre Ajustes con la cuenta; MSAL lleva el ID y la dirección correctos.
  3. Primera subida: se crea la carpeta y `proyecto.json`.
  4. Fotos aparte, documento pequeño y PDF de 9 MB subido en 3 trozos.
  5. Segundo dispositivo (móvil, 390 px) con la misma cuenta: baja proyecto, foto y documentos.
  6. Cambio a la vez en PC y móvil: conflicto detectado, la nube no se pisa hasta elegir.
  7. Dos usuarios: cada uno en su OneDrive, sin ver lo del otro.
  8. Sesión caducada: aviso «Entrar de nuevo», el cambio queda pendiente y se sube al volver.
  9. Archivar y recuperar un proyecto en OneDrive, con su foto.
  10. Los datos y el token de la versión anterior en el mismo navegador siguen intactos.
  11. Paso de GitHub a OneDrive: proyecto, foto, documento y proyecto archivado con su documento. El repositorio queda sin cambios.

**Resultado**
- 48 de 48 comprobaciones correctas, sin errores de JavaScript.
- Pantallas revisadas en PC y móvil.

**Pendiente**
- **Registro de la app en Entra ID por IT** (ver `INSTRUCCIONES.md`, punto 1) y poner los dos IDs en `config.js`. Hasta entonces la versión funciona en local y con GitHub, pero no con OneDrive.
- Primera prueba con una cuenta real de la empresa en el PC y en el móvil, incluido el acceso condicional si lo hay.
- Decidir, tras probarla, si esta versión pasa a la raíz y la anterior queda retirada.
- Sin cambios respecto a lo previsto: uso sin conexión completo (service worker), anuncio y preanuncio de velocidad, geometría desde el plano.
