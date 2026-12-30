# Barber Studio — Sistema de Reservas para Barbería

Plataforma full-stack de reservas de citas para barberías con **NestJS**, **Angular**, **PostgreSQL**, **WebSockets (Socket.IO)** y **scraping automático de la tasa oficial del BCV (`bcv.org.ve`)** para mostrar precios en **USD (`$`)** y **Bolívares (`Bs.`)**.

## Características Principales

- **Reserva sin login + Cuenta opcional de cliente:** Los clientes agendan en 4 pasos rápidos sin crear cuenta, o inician sesión para ver su historial, próximas citas y cancelar. Las reservas previas como invitado se vinculan automáticamente por correo o teléfono.
- **Bloqueo automático en tiempo real (5 minutos):** Al seleccionar una hora, el sistema la bloquea en PostgreSQL y notifica vía WebSocket a los demás clientes al instante, con cuenta regresiva visible y liberación automática al vencer.
- **Horarios configurables por barbero:** Días laborables, hora de llegada/salida, almuerzo/descanso, bloqueos puntuales, tiempo promedio y margen entre citas, más calculadora automática de capacidad diaria.
- **Doble moneda (`$` y `Bs.`) con tasa BCV:** Scraping automático a `https://www.bcv.org.ve/` con actualización programada, botón de sincronización manual y tasa de respaldo en PostgreSQL.
- **Panel Admin y Barberos:** Agenda por barbero, walk-ins (citas manuales), perfiles con galería de cortes, catálogo de servicios, métricas de ingresos en `$` y `Bs.`, y configuración editable de la barbería.

## Inicio Rápido

### 1. Base de datos (PostgreSQL con Docker)
```bash
docker compose up -d
```

### 2. Backend (NestJS)
```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev
```
El backend corre en `http://localhost:3000` (API en `/api`).

### 3. Frontend (Angular)
```bash
cd frontend
npm install
npm start
```
El frontend corre en `http://localhost:4200`.

## Credenciales de Prueba (Seed)
- **Admin / Barbero 1 (Carlos "El Maestro"):** `carlos@barberstudio.com` / `barber123`
- **Barbero 2 (Mateo "Fade King"):** `mateo@barberstudio.com` / `barber123`
- **Cliente de prueba:** `cliente@demo.com` / `cliente123`
