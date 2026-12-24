# CONATACOCH: app de movilización para taxis colectivos

Proyecto académico de Analista Programador (INACAP) para modernizar el servicio de taxis colectivos de la empresa Conatacoch.

## Vistas
- **Pasajero:** solicitud de viaje, aviso de paradero y pago simulado (RUTpay o efectivo).
- **Conductor:** inicio de sesión, respuesta a solicitudes y botón SOS.
- **Administrador:** gestión de conductores y vehículos, reportes y alertas.

## Tecnologías
React, Vite, Tailwind CSS, Node.js, Express, Oracle Database, MongoDB, Mapbox y Leaflet.

## Cómo ejecutarlo
Requiere Node.js 22, una base Oracle con las tablas del proyecto (no incluidas) y MongoDB.

1. `npm install`
2. Copiar `.env.example` como `.env` y completar los valores.
3. Backend: `node server.js`
4. Frontend (en otra terminal): `npm run dev`

## Datos y alcance
Este repositorio no incluye datos reales de la empresa. Es un prototipo académico: el pago es simulado y falta autenticación en el panel de administración y en la API.

## Mi participación
Desarrollo integral de la solución en su etapa final y consolidación técnica del proyecto:

- **Arquitectura y base de datos:** levantamiento de requerimientos normativos (Decreto 212 MTT y Ley No Chat), modelado relacional en 3FN en Oracle Database y definición de colecciones en MongoDB.
- **Diseño y documentación:** elaboré los diagramas de la arquitectura con el modelo de vistas 4+1 (lógica, procesos, desarrollo, física y escenarios) en Draw.io.
- **Backend y API REST:** implementación en Node.js y Express (`server.js`) con pool de conexiones Oracle, caché en memoria, endpoints para rutas/paraderos, validación de PIN temporal, gestión CRUD de conductores y vehículos, y sincronización de alertas SOS y avisos de paradero en tiempo real.
- **Frontend y aplicaciones PWA:** diseño y desarrollo en React, Vite y Tailwind CSS de las tres vistas independientes (`/pasajero`, `/conductor` y `/admin`) con manifiestos dinámicos instalables, integración de Mapbox GL JS con geolocalización GPS, alertas sonoras mediante Web Audio API y exportación de reportes normativos en PDF (`jsPDF`).
- **Despliegue y documentación:** configuración de túneles HTTPS con Cloudflare Tunnel para pruebas multi-dispositivo, pruebas funcionales y elaboración del informe técnico final, manuales de instalación/operación y estudio de costos.
