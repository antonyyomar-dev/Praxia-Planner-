# Praxia

Aplicación web de organización y productividad personal con autenticación real, tareas, categorías, prioridades, fechas límite, proyectos, calendario y panel de resumen.

## Arranque

Requiere Node.js 22.5 o superior (usa el módulo integrado `node:sqlite`, sin dependencias nativas adicionales).

```bash
npm install
npm start
```

Abre `http://localhost:3000`. Para desarrollo con recarga automática: `npm run dev`.

La base de datos SQLite se crea automáticamente en `data/praxia.sqlite` (ignorada por Git). Al registrar una cuenta se crea un espacio inicial con categorías, un proyecto y tareas de ejemplo para que ninguna pantalla aparezca vacía.

## Funcionalidades

- **Cuentas**: registro, inicio y cierre de sesión, recuperación de contraseña (en este entorno sin SMTP el enlace se muestra en pantalla durante 1 hora), edición de nombre y cambio de contraseña.
- **Sesiones**: cookies `HttpOnly` + `SameSite=Lax`, tokens hasheados en base de datos, opción de recordar sesión y limitador de intentos.
- **Tareas**: crear, editar, eliminar, completar, prioridades, categorías, proyectos, fecha y hora límite, búsqueda y filtros.
- **Proyectos**: CRUD, estado, fecha límite, progreso y vista detallada de sus tareas.
- **Categorías**: CRUD con paleta de colores apagados y contadores de tareas.
- **Calendario**: vista mensual con actividades por día y alta rápida para la fecha seleccionada.
- **Panel de resumen**: indicadores, tareas del día y vencidas, progreso de proyectos y actividad semanal.

Todos los datos y rutas de API están aislados por usuario.

## Recuperación de contraseña

`PRAIXA_LOCAL_RECOVERY=0 npm start` desactiva la entrega del token local en la respuesta (útil si se conecta un servicio de correo externo).
