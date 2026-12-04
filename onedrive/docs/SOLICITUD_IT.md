# Solicitud a IT: registro de la app «Vía · Seguimiento de obra» en Microsoft Entra ID

Texto listo para enviar por correo o abrir como petición. Los pasos técnicos detallados están en `INSTRUCCIONES.md`, punto 1.

---

**Asunto:** Registro de una aplicación web interna en Entra ID (acceso delegado a OneDrive)

Hola:

Estoy desarrollando, dentro del proyecto de innovación, una aplicación web de seguimiento de obra de señalización ferroviaria («Vía»). Para que la usen otros compañeros, cada uno guardará sus datos en **su propio OneDrive**, entrando con su cuenta de Microsoft 365 de la empresa. Necesito que registréis la aplicación en Entra ID con estos datos:

- **Nombre:** Vía · Seguimiento de obra
- **Tipo de cuenta:** solo cuentas de este directorio (inquilino único)
- **Plataforma:** Aplicación de página única (SPA)
- **URI de redirección:** `https://andonialvarez.github.io/seguimiento_app/onedrive/`
- **Permisos delegados de Microsoft Graph:** `User.Read` y `Files.ReadWrite`, con **consentimiento de administrador** para la organización
- **Sin secreto de cliente ni certificado**

Cómo funciona:
- **Solo el OneDrive de quien entra.** La app actúa siempre en nombre de la persona que ha iniciado sesión y solo accede a su OneDrive, en una carpeta «Seguimiento_obra».
- **Sin servidores intermedios.** Los datos van directamente del navegador al OneDrive del usuario; no salen de Microsoft 365.
- **Uso en el PC y en el móvil**, en Edge, Chrome o Safari. Si hay acceso condicional para dispositivos no administrados, os agradecería que me indicaseis cómo afecta al uso desde el móvil.

Cuando esté registrada, me bastan el **Id. de aplicación (cliente)** y el **Id. de directorio (inquilino)**.

Gracias,
Andoni
