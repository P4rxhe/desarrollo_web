# CyberCaté — Entrega 3 (Full Stack + JWT + MongoDB + Alpine.js)

Plataforma web integral para la gestión y operación de un **Ciber Café de Gatos ("CyberCaté")**, desarrollada con **HTML5, CSS3, Alpine.js, Node.js (Express), MongoDB Atlas y autenticación basada en JWT + bcrypt**.

---

## Datos de Entrega (Canvas)

- **Proyecto seleccionado:** CyberCaté (Ciber Café con Acompañantes Felinos)
- **Repositorio GitHub:** https://github.com/P4rxhe/desarrollo_web
- **URL Pública / Elastic IP:** `http://18.213.223.195`
- **Integrantes:** Vicente Valenzuela, Felipe Muñoz, Martín Aguilera

---

## 1. Arquitectura del Sistema

```text
[ Navegador (HTML + Alpine.js + fetch) ]
                  │
                  │ HTTP / HTTPS (Puerto 80)
                  ▼
          [ Nginx Reverse Proxy ]
         ├── /          ──► Archivos estáticos (index, cliente, encargado, admin)
         └── /api/*     ──► Proxy hacia Express (127.0.0.1:3000, PM2)
                                  │
                                  ▼
                       [ API Express (server.js) ]
                       ├── Públicas: POST /api/registro, POST /api/login
                       ├── Middleware JWT (Authorization: Bearer <token>)
                       ├── Autorización por Rol y Propiedad (Admin Cero / Encargado / Cliente)
                       └── bcryptjs (Hash de contraseñas)
                                  │
                                  ▼
                      [ MongoDB Atlas (cybercate) ]
```

---

## 2. Estructura del Proyecto

| Archivo | Propósito |
| :--- | :--- |
| `server.js` | API Express, autenticación JWT, hashing `bcryptjs`, autorización y conexión MongoDB. |
| `app_common.js` | Utilidades compartidas: manejo de token JWT, `apiFetch()`, toasts y diccionario bilingüe (`ES`/`EN`). |
| `style.css` | Sistema visual futurista y responsivo respetando la paleta original de roles. |
| `index.html` / `script_Index.js` | Portal de acceso (Login, Registro con cumpleaños opcional) + Easter egg **CyberSnake v2**. |
| `cliente.html` / `script_cliente.js` | Panel cliente, folleto de **20% de descuento en cumpleaños**, reservas y catálogo. |
| `encargado.html` / `script_encargado.js` | Panel de turno: monitoreo animado de PCs (apagado/activo/CRT antiguo), sesiones, gatos y caja. |
| `admin.html` / `script_admin.js` | Panel administrativo: equipos, precios, gatos y gestión total de cuentas con **Admin Cero**. |
| `.env.example` | Plantilla de variables de entorno (sin secretos). |
| `ecosystem.config.cjs` | Configuración de proceso para **PM2**. |
| `nginx.conf.example` | Configuración recomendada de **Nginx** para AWS EC2. |

---

## 3. Rutas de la API

### Rutas Públicas (sin token)
- `POST /api/registro` — Registra nuevos clientes con contraseña hasheada (`bcryptjs`) y fecha de nacimiento opcional.
- `POST /api/login` — Valida credenciales contra MongoDB (`bcrypt.compare`) y emite un JWT firmado con expiración.

### Rutas Protegidas (exigen `Authorization: Bearer <token>` — HTTP `401` si falta, es inválido o venció)
- **Perfil (`cliente`, `encargado`, `admin`):**
  - `GET /api/perfil` — Obtiene el perfil del usuario autenticado (sin exponer hashes).
  - `PUT /api/perfil` — Actualiza idioma (`es`/`en`), nickname, nombre del propietario, cumpleaños o contraseña.
- **Reservas / Registros (`cliente` solo ve y cancela los suyos; `encargado`/`admin` ven todos):**
  - `GET /api/reservas` y `GET /api/registros`
  - `GET /api/reservas/:id` y `GET /api/registros/:id` *(HTTP `403` si pertenece a otro usuario)*
  - `POST /api/reservas` y `POST /api/registros` *(Calcula precios y aplica **20% de descuento** automático si coincide el cumpleaños)*
  - `PATCH /api/reservas/:id` y `DELETE /api/reservas/:id`
- **Equipos, Gatos y Tarifas:**
  - `GET /api/gatos`, `GET /api/pcs`, `GET /api/precios` *(Cualquier usuario autenticado)*
  - `POST /api/pcs`, `DELETE /api/pcs/:id`, `POST /api/gatos`, `DELETE /api/gatos/:id`, `POST /api/precios` *(Solo `admin`)*
  - `PATCH /api/pcs/:id`, `PUT /api/gatos/:id`, `PATCH /api/gatos/:id` *(`encargado` o `admin`)*
- **Sesiones en Vivo, Pedidos y Caja (`encargado` o `admin`):**
  - `GET /api/sesiones`, `GET /api/sesiones/pedidos`, `POST /api/sesiones`, `PATCH /api/sesiones/:id/modificar`, `PATCH /api/sesiones/:id/terminar`
  - `GET /api/cierres`, `POST /api/cierres`
- **Gestión de Cuentas (`admin`, con jerarquía Admin Cero):**
  - `GET /api/cuentas`, `GET /api/usuarios`, `GET /api/encargados`
  - `POST /api/cuentas`, `PUT /api/cuentas/:id`, `DELETE /api/cuentas/:id` *(Solo **Admin Cero** `admin0@mail.com` puede crear, editar, cambiar clave o eliminar otras cuentas de Administrador).*

---

## 4. Colecciones de MongoDB (`cybercate`)

- `clientes` — Cuentas de clientes (`id`, `nombre`, `nickname`, `correo`, `passwordHash`, `fechaNacimiento`, `idioma`).
- `encargados` — Cuentas del personal de turno (`id`, `nombre`, `nickname`, `correo`, `passwordHash`, `turno`).
- `administradores` — Cuentas administrativas (`id`, `nombre`, `correo`, `passwordHash`, `isAdminCero`, `master`).
- `gatos` — Catálogo, asistencia y estado de los acompañantes felinos.
- `pcs` — Inventario y estado en tiempo real de cada computador (`Disponible`, `Ocupado`, `Mantenimiento`).
- `precios` — Tarifas base, productos extra (`itemsExtra`), anuncios, mascota, cursor y ubicación.
- `reservas` — Reservas asociadas a `usuarioId` y `correo`, con detalle de descuento de cumpleaños.
- `sesiones` — Sesiones presenciales activas y del turno actual.
- `pedidos_log` — Registro cronológico en vivo de pedidos y modificaciones de sesión.
- `cierres_caja` — Historial de cierres de turno registrados.

---

## 5. Flujo de Autenticación JWT

1. El cliente o trabajador envía correo y contraseña a `POST /api/login`.
2. El servidor busca el usuario en MongoDB y verifica la contraseña contra `passwordHash` con `bcrypt.compare`.
3. Si es válida, Express firma un token JWT con `JWT_SECRET` (variable de entorno del servidor) y expiración `JWT_EXPIRES_IN` (`4h` por defecto), incluyendo `{ id, correo, rol, isAdminCero }`.
4. El navegador guarda el token en `localStorage` y lo envía en cada petición protegida mediante `Authorization: Bearer <token>`.
5. El middleware `autenticarJWT` valida firma, expiración y existencia del usuario; si falla, responde **HTTP `401`** y el frontend redirige a `index.html`.
6. Los controladores verifican rol y propiedad (`req.user.id === recurso.usuarioId`) en el servidor antes de leer o modificar datos (**HTTP `403`** en accesos cruzados).

---

## 6. Variables de Entorno

Crear un archivo `.env` en la raíz del proyecto (ver `.env.example`, **nunca subir `.env` a Git**):

```env
PORT=3000
MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/cybercate?retryWrites=true&w=majority
JWT_SECRET=<clave_secreta_larga_y_aleatoria>
JWT_EXPIRES_IN=4h
```

---

## 7. Instalación, Despliegue (AWS + Nginx + PM2)

### Ejecución local
```bash
npm install
cp .env.example .env   # Completar MONGO_URI y JWT_SECRET
npm start
```

### Administración con PM2 en AWS EC2
```bash
# Iniciar la API con PM2
pm2 start ecosystem.config.cjs

# Guardar lista de procesos y habilitar inicio automático
pm2 save
pm2 startup

# Ver estado y registros en tiempo real
pm2 status
pm2 logs cybercate-api

# Reiniciar o detener la API
pm2 restart cybercate-api
pm2 stop cybercate-api
```

### Configuración de Nginx
1. Copiar `nginx.conf.example` a `/etc/nginx/sites-available/cybercate`.
2. Crear enlace simbólico en `/etc/nginx/sites-enabled/cybercate` y verificar con `sudo nginx -t`.
3. Recargar Nginx: `sudo systemctl reload nginx`.

---

## 8. Pruebas de Verificación Reproducibles

Reemplaza `<URL>` por `http://localhost:3000` o `http://<TU_ELASTIC_IP>`:

### Prueba 1: Registro e inicio de sesión (datos válidos e inválidos)
```bash
# Registro inválido (contraseña muy corta -> 400)
curl -i -X POST <URL>/api/registro -H "Content-Type: application/json" \
  -d '{"nombre":"Test","correo":"test@mail.com","password":"12"}'

# Registro válido (201)
curl -i -X POST <URL>/api/registro -H "Content-Type: application/json" \
  -d '{"nombre":"Luna Test","correo":"luna@mail.com","password":"clave123","fechaNacimiento":"2000-11-26"}'

# Login inválido (401)
curl -i -X POST <URL>/api/login -H "Content-Type: application/json" \
  -d '{"correo":"luna@mail.com","password":"incorrecta"}'

# Login válido (200 + devuelve JWT)
curl -s -X POST <URL>/api/login -H "Content-Type: application/json" \
  -d '{"correo":"luna@mail.com","password":"clave123"}'
```

### Prueba 2 y 3: Rutas protegidas sin JWT o con JWT inválido/vencido (HTTP 401)
```bash
# Sin token -> 401
curl -i <URL>/api/perfil
curl -i <URL>/api/reservas

# Token alterado / vencido -> 401
curl -i <URL>/api/perfil -H "Authorization: Bearer token.invalido.123"
```

### Prueba 4: Autorización entre usuarios (aislamiento de datos privados)
```bash
# Con TOKEN_USER_A, crear una reserva:
curl -s -X POST <URL>/api/reservas -H "Authorization: Bearer <TOKEN_USER_A>" \
  -H "Content-Type: application/json" -d '{"fecha":"2026-11-26T16:00","horas":2,"gato":"Estrella"}'

# Con TOKEN_USER_B, intentar leer o cancelar la reserva de A -> debe devolver HTTP 403 Forbidden:
curl -i <URL>/api/reservas/<ID_RESERVA_A> -H "Authorization: Bearer <TOKEN_USER_B>"
curl -i -X DELETE <URL>/api/reservas/<ID_RESERVA_A> -H "Authorization: Bearer <TOKEN_USER_B>"
```

### Prueba 5: Persistencia tras reiniciar la API
1. Crear una reserva desde `cliente.html` o una sesión en `encargado.html`.
2. Reiniciar el proceso Express con `pm2 restart cybercate-api`.
3. Recargar la vista web o consultar `GET /api/reservas` con el JWT y comprobar que los datos siguen persistidos en MongoDB Atlas.

### Prueba 6: Comunicación Frontend ↔ Nginx ↔ Express
1. Abrir `http://<TU_ELASTIC_IP>` en el navegador.
2. Abrir DevTools (`F12` → Network), iniciar sesión y verificar que las peticiones a `/api/login`, `/api/perfil` y `/api/reservas` responden `200`/`201` a través de Nginx con cabecera `Authorization: Bearer ...`.
