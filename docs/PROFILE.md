# Perfil y cuenta: US-04 / US-05

Mi Perfil usa ProfileStore → ProfileService → HttpProfileService. Los componentes reutilizan campos, selector de avatar y modal accesible. CurrentUser se actualiza solo tras confirmar persistencia. Cancelar descarta el formulario. Edición y correo son formularios separados para indicar con claridad que el nuevo correo necesita verificación.

- PATCH /api/v1/me: firstName, lastName, username y avatar. El mapper traduce nombres locales/avatares. Username ocupado devuelve 409 USERNAME_TAKEN y se muestra junto al campo.
- Correo: HttpSettingsService comprueba POST /me/email/check; con 409 no invoca el SDK. Después IdentityProvider reautentica con contraseña o popup Google y solicita verifyBeforeUpdateEmail. No se envía contraseña a la API. El correo permanece anterior hasta aplicar el enlace y entrar de nuevo. AuthService y el perfil sincronizan el email canónico con POST /me/email/sync; nunca lo escriben desde el formulario.
- DELETE /api/v1/me devuelve 202 DELETION_PENDING. El modal advierte de la irreversibilidad y del proceso en segundo plano. Cancelar/Esc no eliminan datos y restauran foco. Tras aceptar, cierra sesión local/Firebase sin un segundo logout remoto y navega al Login.

Política: se bloquea acceso; se eliminan salas propias con su historial, membresías y mensajes propios en otras salas; se conserva el contenido de los demás en sus salas; después se elimina Auth y se liberan username/perfil. Un job durable del backend retoma el proceso tras fallos. 202 no significa limpieza física completada.

No hay campos académicos persistidos en este contrato; esos campos se muestran solo en la demostración. El entorno publicado conserva las URLs HTTPS configuradas en runtime-config; no se cambian a localhost. Publicar backend-api antes de desplegar este cliente. Google real, correo real, IAM y pruebas públicas requieren comprobación externa.

Pruebas: npm run test:ci; npm run build; npm run build:integration; con Auth/Firestore emulados y ambos backends, npm run test:e2e -- profile.spec.ts. El fixture inicia servicios locales; nunca ejecutar los tests contra usuarios reales.
