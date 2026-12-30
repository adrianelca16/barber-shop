# Guía de Despliegue 100% Gratuito ($0 Permanente) — Barber Studio

Esta guía publica tu plataforma completa (**Angular + NestJS + PostgreSQL + WebSockets + Tasa BCV + Imágenes Persistentes**) sin costo mensual y sin vencimiento a los 12 meses.

---

## Arquitectura
- **Base de datos PostgreSQL:** [Neon](https://neon.tech) (plan gratuito permanente)
- **Imágenes (avatares, galería, QR, comprobantes):** [Cloudinary](https://cloudinary.com) (25 GB gratis permanentes)
- **Backend (NestJS + Socket.IO + Scraping BCV):** [Render](https://render.com) (Web Service gratis)
- **Frontend (Angular):** [AWS Amplify](https://aws.amazon.com/amplify/) *(o [Vercel](https://vercel.com) sin tarjeta)*
- **Ping automático (evita que Render duerma):** [cron-job.org](https://cron-job.org) (gratis)

---

## Paso 1: Subir el proyecto a GitHub
```bash
cd /home/adrian/Documentos/Trabajo/Personal/barber-studio
git init
git add .
git commit -m "Initial Barber Studio production-ready"
# Crea un repositorio en GitHub y súbelo:
git branch -M main
git remote add origin https://github.com/TU_USUARIO/barber-studio.git
git push -u origin main
```

---

## Paso 2: Crear PostgreSQL gratis en Neon
1. Entra en [neon.tech](https://neon.tech) y crea un proyecto nuevo (`barber-studio`).
2. Copia la cadena de conexión **Connection String** (empieza por `postgresql://...`).
3. Para cargar los datos iniciales (2 barberos, servicios, membresías y métodos de pago) una sola vez desde tu PC:
   ```bash
   cd backend
   DATABASE_URL="PEGA_AQUI_TU_URL_DE_NEON" npx prisma db push
   DATABASE_URL="PEGA_AQUI_TU_URL_DE_NEON" npx prisma db seed
   ```

---

## Paso 3: Crear cuenta gratis en Cloudinary (Imágenes Persistentes)
1. Entra en [cloudinary.com](https://cloudinary.com) (plan gratuito).
2. En el **Dashboard**, copia tus 3 datos:
   - `Cloud Name`
   - `API Key`
   - `API Secret`
3. Con estas 3 variables configuradas en Render, el backend sube automáticamente todas las fotos de perfil, galería, QR y comprobantes a Cloudinary en lugar del disco efímero de Render.

---

## Paso 4: Desplegar el Backend en Render
1. Entra en [render.com](https://render.com) → **New → Web Service** (o **Blueprint** para detectar automáticamente `render.yaml`).
2. Conecta tu repositorio de GitHub y verifica:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npx prisma generate && npx prisma db push && npm run build`
   - **Start Command:** `npm run start:prod`
   - **Health Check Path:** `/api/health`
3. Agrega las **Environment Variables**:
   - `DATABASE_URL` = *(URL de Neon)*
   - `JWT_SECRET` = *(una clave secreta larga)*
   - `FRONTEND_URL` = *(la URL de Amplify o Vercel que obtendrás en el Paso 5)*
   - `CLOUDINARY_CLOUD_NAME` = *(tu Cloud Name)*
   - `CLOUDINARY_API_KEY` = *(tu API Key)*
   - `CLOUDINARY_API_SECRET` = *(tu API Secret)*
4. Cuando termine el deploy, copia tu URL pública, por ejemplo:
   `https://barber-studio-api.onrender.com`
5. Verifica que responde entrando a:
   `https://barber-studio-api.onrender.com/api/health`

---

## Paso 5: Desplegar el Frontend en AWS Amplify (o Vercel)

Primero actualiza la URL del backend en `frontend/src/environments/environment.prod.ts`:
```ts
const BACKEND_URL = 'https://TU-BACKEND-EN-RENDER.onrender.com';
```
Haz `git add . && git commit -m "Set production API URL" && git push`.

### Opción A — AWS Amplify
1. Entra en la consola de **AWS Amplify** → **Create new app** → conecta GitHub y tu repo.
2. Marca **"My app is a monorepo"** y pon la carpeta `frontend` *(Amplify detectará automáticamente `amplify.yml`)*.
3. **Importante (rutas SPA de Angular):** en Amplify ve a **Hosting → Rewrites and redirects** y agrega esta regla para que recargar `/reservar`, `/membresias` o `/panel` nunca dé 404:
   - **Source address:** `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`
   - **Target address:** `/index.html`
   - **Type:** `200 (Rewrite)`

### Opción B — Vercel (sin tarjeta)
1. Entra en [vercel.com](https://vercel.com) → **Add New Project** → importa tu repo.
2. Configura **Root Directory:** `frontend` (el archivo `frontend/vercel.json` ya incluye el rewrite SPA).
3. **Output Directory:** `dist/barber-studio-frontend/browser`.

---

## Paso 6: Ping Automático Gratis (mantener Render siempre despierto)
1. Entra en [cron-job.org](https://cron-job.org) y crea una cuenta gratis.
2. Pulsa **Create Cronjob**:
   - **Title:** `Barber Studio Keep-Alive`
   - **URL:** `https://TU-BACKEND-EN-RENDER.onrender.com/api/health`
   - **Execution schedule:** Cada **10 minutos** (`*/10 * * * *`)
3. ¡Listo! Tu backend se mantendrá despierto y respondiendo al instante.
