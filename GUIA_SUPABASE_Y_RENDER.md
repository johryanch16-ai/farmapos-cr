# 🚀 Guía Completa: Configuración de Supabase y Despliegue en Render

Esta guía te explica paso a paso cómo conectar tu sistema **FarmaPOS CR** a una base de datos en la nube con **Supabase** (PostgreSQL) y cómo publicarlo en internet de manera 100% gratuita utilizando **Render**.

---

## 📋 Resumen de lo que hemos preparado en el proyecto

1. **`src/supabase.js`**: Cliente y servicios CRUD para sincronizar en tiempo real:
   - 📦 Productos y lotes FEFO
   - 👥 Clientes y exoneraciones fiscales
   - 🏢 Proveedores
   - 🧾 Ventas e historial de facturación electrónica
   - 💊 Libro de control de Psicotrópicos
   - 🔢 Consecutivos y configuración
2. **`supabase_setup.sql`**: Script SQL completo que crea todas las tablas, activa la seguridad RLS (Row Level Security) y carga todo el catálogo maestro inicial.
3. **Píldora e Interfaz Visual en el POS**: Botón interactivo en la barra superior (**"Supabase"**) que te permite probar la conexión, guardar credenciales y subir datos directamente desde la pantalla.
4. **`render.yaml`**: Archivo de configuración automática (Blueprint) para desplegar como sitio estático en Render.
5. **Modo híbrido resiliente**: Si no hay conexión o no has configurado Supabase, el sistema sigue funcionando con almacenamiento local (`localStorage`) sin detener tus ventas.

---

## PARTE 1: Configurar Supabase como Base de Datos

### Paso 1: Crear tu cuenta y proyecto en Supabase
1. Ingresa a [https://supabase.com](https://supabase.com) y haz clic en **Sign Up** o **Sign In** (puedes entrar con tu cuenta de GitHub o Google).
2. Haz clic en el botón verde **"New Project"**.
3. Completa los datos:
   - **Name**: `farmapos-cr` (o el nombre que prefieras).
   - **Database Password**: Genera una contraseña segura y guárdala.
   - **Region**: Elige una región cercana (ej. *East US / North Virginia* o *Central US*).
   - **Pricing Plan**: Selecciona el plan gratuito (**Free**).
4. Haz clic en **"Create new project"** y espera 1 a 2 minutos mientras se aprovisiona tu base de datos PostgreSQL.

### Paso 2: Crear las tablas y cargar datos con `supabase_setup.sql`
1. En el menú lateral izquierdo de tu proyecto en Supabase, haz clic en el icono de terminal **"SQL Editor"**.
2. Haz clic en **"New query"** (o el botón **`+`**).
3. Abre el archivo [supabase_setup.sql](file:///c:/Users/johry/OneDrive - Universidad Hispanoamericana/Escritorio/Punto de venta farmacia/supabase_setup.sql) ubicado en la carpeta de tu proyecto.
4. Copia todo su contenido y pégalo en el editor de Supabase.
5. Presiona el botón verde **"Run"** (o `Ctrl + Enter`).
6. Verás el mensaje **`Success. No rows returned`**.
   > *¡Listo! Se habrán creado las tablas `productos`, `clientes`, `proveedores`, `ventas`, `libro_psicotropicos` y `configuracion` con sus políticas de seguridad y datos iniciales.*

### Paso 3: Obtener las credenciales de conexión
1. En el menú lateral izquierdo de Supabase, haz clic en el icono de engranaje **"Project Settings"**.
2. Haz clic en la pestaña **"API"**.
3. Encontrarás dos valores clave:
   - **Project URL**: Se ve así: `https://xyzabcdefghijklmnopq.supabase.co`
   - **Project API Keys** -> Busca la fila que dice **`anon public`**: Se ve así: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
4. Copia ambos valores.

### Paso 4: Probar la conexión en el sistema
Tienes dos formas de conectar el sistema (ambas funcionan):

- **Opción A (Desde la interfaz gráfica del POS):**
  1. Inicia tu sistema con `INICIAR_SISTEMA.bat` (o `npm run dev`).
  2. En la barra superior, haz clic en el botón **`Supabase: No conectado`**.
  3. Pega la **URL del Proyecto** y la **Clave Anónima (Anon Key)**.
  4. Haz clic en **"🧪 Probar Conexión"**. Debería indicarte conexión exitosa.
  5. Haz clic en **"💾 Guardar y Conectar"**. El botón superior cambiará a verde: **`Supabase: Conectado 🟢`**.

- **Opción B (Mediante archivo de entorno `.env`):**
  1. Abre el archivo `.env` en la raíz de tu proyecto.
  2. Coloca tus valores:
     ```env
     VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
     VITE_SUPABASE_ANON_KEY=tu-clave-anon-aqui
     ```
  3. Guarda el archivo y reinicia el servidor Vite.

---

## PARTE 2: Subir el proyecto a GitHub

Para que Render pueda compilar y desplegar tu sistema, súbelo a un repositorio de GitHub:

1. Abre una terminal de PowerShell en la carpeta del proyecto:
   ```powershell
   git init
   git add .
   git commit -m "FarmaPOS CR con integración a Supabase y configuración para Render"
   ```
2. Crea un nuevo repositorio en [https://github.com/new](https://github.com/new) (puede ser público o privado).
3. Conecta y sube los cambios:
   ```powershell
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git branch -M main
   git push -u origin main
   ```

---

## PARTE 3: Desplegar en Render (100% Gratuito)

Render ofrece alojamiento estático gratuito con HTTPS automático y CDN global para aplicaciones Vite.

### Paso 1: Crear tu cuenta en Render
1. Ve a [https://render.com](https://render.com) y crea tu cuenta gratuita (puedes iniciar con GitHub).

### Paso 2: Crear un nuevo Static Site
1. En el panel de Render, haz clic en **"New +"** en la esquina superior derecha y selecciona **"Static Site"**.
2. Conecta tu cuenta de GitHub y selecciona el repositorio de **FarmaPOS CR**.
3. Configura los siguientes campos:
   - **Name**: `farmapos-cr` (o el subdominio que prefieras en `.onrender.com`).
   - **Branch**: `main`.
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
4. Despliega la sección **"Advanced"** (o **Environment Variables**):
   - Haz clic en **"Add Environment Variable"** y añade dos variables:
     - **Key**: `VITE_SUPABASE_URL` | **Value**: *(La URL de tu proyecto Supabase)*
     - **Key**: `VITE_SUPABASE_ANON_KEY` | **Value**: *(Tu Anon Key de Supabase)*
5. En la sección **Redirects / Rewrites** (para que las rutas SPA no den 404 al recargar):
   - **Source**: `/*`
   - **Destination**: `/index.html`
   - **Action**: `Rewrite`
   *(Nota: Si usas el archivo `render.yaml`, Render lo configurará automáticamente mediante Blueprint).*
6. Haz clic en **"Create Static Site"**.

### Paso 3: ¡Listo en producción!
Render compilará tu aplicación en menos de 1 minuto y te entregará una URL pública y segura:
👉 `https://farmapos-cr.onrender.com`

---

## 🛠️ Preguntas Frecuentes y Diagnóstico

### ¿Puedo cambiar la base de datos de Supabase desde la aplicación desplegada en Render?
**Sí.** Aunque hayas puesto variables de entorno en Render, cualquier administrador puede hacer clic en el botón superior **"Supabase"** en la web para ver el estado, probar la conexión, cambiar credenciales o volver a cargar datos iniciales.

### ¿Qué pasa si la farmacia se queda temporalmente sin internet?
El sistema tiene arquitectura resiliente: guarda todas las operaciones en el almacenamiento local del navegador (`localStorage`) inmediatamente. En cuanto vuelva la conexión a internet, se sincronizará con Supabase.

### ¿Mis datos están seguros en Supabase?
**Sí.** El archivo `supabase_setup.sql` aplica **Row Level Security (RLS)** y las tablas están protegidas con el cifrado estándar de PostgreSQL en la nube de Supabase.
