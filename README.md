# Laboratorio 15: seguridad en la tienda

Proyecto acumulativo de la tienda Django REST + React de la semana 14. Esta
entrega cambia la autenticación a JWT, define permisos por recurso y documenta
las comprobaciones de seguridad en `EVIDENCIA_LAB15.md`.

## Requisitos

- Python 3.12 o superior, Node.js 20 o superior, npm y Git.
- PowerShell en Windows.

## Preparación del servidor

```powershell
cd backend
py -3.12 -m venv .venv-lab15
.\.venv-lab15\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edita `backend/.env`: establece `DJANGO_SECRET_KEY` con un valor aleatorio,
mantén `DJANGO_DEBUG=1` solo para desarrollo y ajusta los hosts, orígenes CORS
y credenciales de usuarios demo. La clave se puede generar con:

```powershell
py -c "import secrets; print(secrets.token_urlsafe(64))"
```

Después, desde `backend/`:

```powershell
.\.venv-lab15\Scripts\python.exe manage.py migrate
.\.venv-lab15\Scripts\python.exe manage.py seed_catalog
.\.venv-lab15\Scripts\python.exe manage.py seed_users
.\.venv-lab15\Scripts\python.exe manage.py check
.\.venv-lab15\Scripts\python.exe manage.py test
.\.venv-lab15\Scripts\python.exe manage.py runserver
```

Los nombres y claves de usuarios de prueba se cargan desde `LAB_USER1_*` y
`LAB_USER2_*` en el `.env` local. Acordar las contraseñas de clase antes de
ejecutar `seed_users`; nunca se incluyen en Git.

## Preparación del cliente

En otra terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

La única variable del navegador es `VITE_API_BASE_URL`, la URL pública del
servidor. Las claves y secretos del servidor no deben llevar prefijo `VITE_`.

API: `http://localhost:8000/api/` · React: `http://localhost:5173/`.

## Autenticación y permisos

Los endpoints `POST /api/auth/login/` y `POST /api/auth/token/` aceptan
credenciales. El primero también devuelve el perfil del usuario; ambos emiten
un access JWT y un refresh JWT. `POST /api/auth/token/refresh/` renueva el
access token. Su duración se fija con `JWT_ACCESS_MINUTES` (5 minutos por
defecto). El cliente guarda el par en un único módulo de almacenamiento, usa
`Authorization: Bearer <access>` y reintenta una petición una vez al recibir
401. Si falla el refresh, limpia la sesión y vuelve al ingreso.

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/auth/login/` | Público |
| POST | `/api/auth/token/` | Público, emitir par JWT |
| POST | `/api/auth/token/refresh/` | Público, renovar access |
| GET | `/api/auth/me/` | Autenticado |
| GET | `/api/categories/`, `/api/products/` | Público |
| POST, PUT, PATCH, DELETE | `/api/categories/`, `/api/products/` | Solo personal (`is_staff`) |
| GET, POST | `/api/orders/` | Autenticado, solo pedidos propios |
| GET | `/api/orders/<id>/` | Autenticado, solo pedido propio; ajeno da 404 |

La API calcula el total del pedido desde los precios guardados en la base de
datos, valida y descuenta stock en una transacción. El cliente envía productos
y cantidades; el total que muestre el carrito es solo una estimación.

## Auditoría y evidencia

Consulta `EVIDENCIA_LAB15.md` para hallazgos, correcciones, pruebas y capturas
pendientes. Los archivos `.env`, bases locales y medios están excluidos de Git.
No subir secretos ni tokens al repositorio.
