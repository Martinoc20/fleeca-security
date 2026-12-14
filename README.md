# Fleeca Security

Plataforma administrativa interna para Fleeca Security (GTAHub RP).

## Requisitos
- Node.js 20.9 o superior
- npm

## Instalación
```bash
npm.cmd install
npm.cmd run dev
```
Abre http://localhost:3000.

## Módulos incluidos
- Dashboard
- Personal: directorio, estados y solicitudes de ingreso de demostración
- Operaciones
- Flota
- Finanzas
- Disciplina (estructura inicial)
- Comunicados
- Fleeca Bot (pantalla de configuración inicial)
- Auditoría
- Configuración y jerarquía de rangos
- Perfil y modo claro/oscuro

## Estado actual y siguientes pasos
Esta entrega es una versión de interfaz funcional para desarrollo. Los datos de demostración se guardan en el almacenamiento local del navegador; no son todavía una base de datos compartida ni un sistema de autenticación. La aprobación de solicitudes, creación de registros y demás acciones locales sirven para probar los flujos de pantalla.

Para uso real con varios empleados se debe conectar Neon/PostgreSQL, implementar autenticación y autorización del lado del servidor, y registrar las acciones con controles de acceso. La pantalla de Fleeca Bot solo conserva los identificadores de servidor/canal localmente; no conecta un bot real. La integración real requiere un servicio de bot separado y secretos guardados únicamente en el servidor, nunca en el navegador.

No subir tokens, contraseñas ni archivos `.env` al repositorio.
