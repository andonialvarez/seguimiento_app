/* Vía · configuración de esta instalación.
   Es lo único que hay que tocar cuando IT registre la app en Microsoft Entra ID (Azure):
   copia aquí los dos identificadores que te den. No son secretos (cualquiera puede verlos en la web):
   solo dicen QUÉ app pide el acceso; cada persona sigue teniendo que entrar con su propia cuenta y
   solo ve su propio OneDrive. Instrucciones completas: docs/INSTRUCCIONES.md */
window.VIA_CONFIG = {
  onedrive: {
    /* «Id. de aplicación (cliente)» de la app registrada. Vacío = OneDrive aún no disponible */
    clientId: '',
    /* «Id. de directorio (inquilino)» de la empresa. 'organizations' sirve para cualquier cuenta de
       trabajo; con el ID concreto solo pueden entrar cuentas de la empresa (recomendado) */
    tenantId: 'organizations',
    /* carpeta de OneDrive donde cada persona guarda sus datos (se puede cambiar en Ajustes) */
    carpeta: 'Seguimiento_obra'
  }
};
