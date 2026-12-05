# DAE — Laboratorio 14: Comercio electrónico

| Campo | Valor |
| --- | --- |
| Actividad | DAE - Lab14 - Comercio Electrónico |
| Semana | 14 |
| Curso | Desarrollo de Aplicaciones Empresariales |
| Periodo | 2026-2 |
| Sección | A |
| Docente | Michael Montgomery Rosell |
| Integrantes | `[Nombre del alumno 1]`, `[Nombre del alumno 2]` |
| Repositorio | `[URL del repositorio del equipo]` |

> Esta evidencia corresponde a la implementación acumulativa sobre el proyecto
> de la semana 13 (catálogo). El código, los nombres y los comentarios están en
> inglés; las explicaciones y la evidencia, en español.

---

## 1. Resumen de lo implementado

- Modelos `Order` y `OrderItem` con migración versionada y registro en el
  administrador, con las líneas como bloque inline del pedido.
- Punto de ingreso `POST /api/auth/login/` con `TokenAuthentication` de DRF:
  valida contra `authenticate()` y devuelve identidad + token, o un error sin
  revelar si el usuario existe.
- Identidad y token guardados en el estado global y en `localStorage`; el
  interceptor de Axios envía `Authorization: Token <token>`.
- Rutas de tienda: catálogo, detalle, carrito, ingreso y mis pedidos. Las rutas
  privadas se protegen en React y en el servidor (`IsAuthenticated`).
- Carrito como estado global (`CartContext`) con agregar, cambiar cantidad y
  quitar; contador en la cabecera y persistencia en `localStorage`.
- Carrito con total provisional y creación del pedido en el servidor, que
  calcula el total, descuenta stock y devuelve el pedido con estado `pending`.
- Listado de pedidos filtrado por el usuario autenticado.
- Caso de la última unidad reproducido por HTTP y cubierto con test automático.

---

## 2. Tabla servidor / cliente de las piezas implementadas

| Capacidad | Servidor (Django + DRF) | Cliente (React) | Dónde se ve |
| --- | --- | --- | --- |
| Base de datos | `orders/models.py`: `Order` (user, created_at, status, total) y `OrderItem` (order, product, quantity, unit_price); migración `orders/0001_initial.py` | Consumo mediante servicios; sin acceso directo a la base | `docs/capturas/09-admin-pedidos.png` |
| Rutas | `config/urls.py`, `accounts/urls.py`, `orders/urls.py` | `src/App.jsx` con `react-router-dom` | Navegación de la tienda |
| Vistas | `LoginView`, `MeView`, `OrderViewSet` | `LoginPage`, `CartPage`, `OrdersPage`, `ProductDetailPage` | Capturas 04–08 |
| Plantillas / UI | Admin de Django con `OrderItemInline` | Componentes JSX (`Header`, `ProductCard`, `ProtectedRoute`, etc.) | Capturas 01–09 |
| Ingreso | `LoginView` + `Token` de `rest_framework.authtoken` | `LoginPage` + `authService` + `AuthContext` | Capturas 04 y 05 |
| Identidad en el cliente | `GET /api/auth/me/` revalida el token | `AuthContext` rehidrata desde `localStorage` y muestra el usuario en la cabecera | Captura 05 |
| Carrito | No hay carrito en el servidor: el total definitivo lo calcula el servidor al crear el pedido | `CartContext` global + espejo en `localStorage` (`lab14.cart`) | Capturas 02, 03 y 06 |
| Creación del pedido | `OrderViewSet.create`: valida stock, calcula total, crea líneas y descuenta existencias en una transacción | `CartPage` envía solo `product` y `quantity` | Captura 07 |
| Mis pedidos | `OrderViewSet.get_queryset` filtra por `request.user` y exige `IsAuthenticated` | `OrdersPage` + `ProtectedRoute` | Captura 07 |
| Administración | `OrderAdmin` con `OrderItemInline` y `OrderItemAdmin` | — | Captura 09 |

---

## 3. ¿Dónde vive el carrito y por qué ahí?

El carrito vive en **`CartContext`**, un proveedor montado por encima del
router y de todas las pantallas. Cada componente que lo necesita usa `useCart`
y recibe el mismo estado; ninguna pantalla guarda su propia copia. El estado se
replica en **`localStorage`** con la clave `lab14.cart` mediante un `useEffect`,
y se lee al inicializar el proveedor.

Por qué ahí:

- **Estado compartido**: la cabecera (contador) y las pantallas de catálogo,
  detalle, carrito y pedido ven exactamente los mismos artículos.
- **Persistencia**: al recargar o cerrar el navegador, el carrito se recupera de
  `localStorage`; no se pierde al navegar entre rutas.
- **Separación de responsabilidades**: los componentes no conocen
  `localStorage`; solo usan las operaciones de `useCart` (`addItem`,
  `updateQuantity`, `removeItem`, `clearCart`).
- **Invitado**: permite comprar sin sesión y pedir el ingreso solo al confirmar;
  el carrito no depende de que exista un usuario.

Limitación consciente: `localStorage` es por navegador, no por cuenta. Si se
quisiera el mismo carrito en varios dispositivos habría que persistirlo en el
servidor y asociarlo al usuario.

---

## 4. ¿Cuándo se descuenta el stock y qué pasa con dos pedidos a la vez?

**Decisión: se descuenta al crear el pedido**, no al pagar. Es lo que pide el
paso 10 y evita que dos clientes compren la misma última unidad mientras uno
está en la pasarela de pago.

Implementación:

1. `OrderViewSet.create` abre `transaction.atomic()`.
2. Carga los productos con `select_for_update()` (bloqueo de fila).
3. Suma cantidades por producto (si el carrito repite un producto) y valida
   `cantidad <= stock`.
4. Crea `Order` y sus `OrderItem` con `unit_price` actual.
5. Descuenta el stock y guarda el `total` calculado en el servidor.
6. Si algo falla, la transacción no deja pedido ni descuento a medias.

Si dos pedidos llegan a la vez por la última unidad, el primero confirma y el
segundo recibe `400` con el stock disponible; el stock nunca queda negativo. En
**SQLite** `select_for_update()` no bloquea filas de verdad, así que la garantía
fuerte es para producción con **PostgreSQL**. Para endurecerlo aún más se
añadiría una restricción `stock >= 0` y una actualización atómica
`UPDATE ... SET stock = stock - cantidad WHERE stock >= cantidad`, además de
una clave de idempotencia para reintentos.

Alternativa si se descontara al pagar: habría que **reservar** el stock al
crear el pedido con una caducidad, y liberarlo si el pago no llega. Es más
complejo y no es lo que pide este laboratorio.

---

## 5. Casos de prueba y resultados reales

### 5.1 Tests automáticos

```text
Found 13 test(s).
Ran 13 tests in 9.481s
OK
```

Incluyen: 4 de catálogo, 4 de ingreso (éxito, fallo, `/me` sin token y con
token) y 5 de pedidos (sin token, total/stock, cantidad por encima del stock,
última unidad y aislamiento entre usuarios).

### 5.2 Pruebas HTTP reales

| # | Caso | Petición | Respuesta real | Resultado |
| --- | --- | --- | --- | --- |
| 1 | Ingreso correcto | `POST /api/auth/login/` con `buyer1` | `200` + `token` + `user` | OK |
| 2 | Ingreso incorrecto | `POST /api/auth/login/` con contraseña errónea | `400 {"detail": "Usuario o contraseña incorrectos."}` | OK |
| 3 | Pedidos sin token | `GET /api/orders/` | `401 {"detail": "Authentication credentials were not provided."}` | OK |
| 4 | Pedido válido | `POST /api/orders/` con 2 × Blueberry Muffin | `201`, `total: "11.50"`, `status: "pending"` | OK |
| 5 | Última unidad, primer pedido | `POST /api/orders/` con 1 × Croissant (stock 1) | `201`, pedido #2, `total: "5.00"` | OK |
| 6 | Última unidad, segundo pedido | `POST /api/orders/` con 1 × Croissant | `400 {"detail": "Stock insuficiente para Croissant. Disponible: 0, solicitado: 1."}` | OK |
| 7 | Stock final | `GET /api/products/<croissant>/` | `stock: 0` | OK |
| 8 | Aislamiento | `buyer2` consulta pedidos | `0` pedidos; detalle del pedido de `buyer1` → `404` | OK |

### 5.3 Flujo verificado en el navegador

1. El catálogo muestra los 9 productos del seed.
2. «Agregar al carrito» actualiza el contador de la cabecera a `1` y muestra el
   aviso «… agregado al carrito».
3. Al recargar, el contador sigue en `1` y `localStorage` conserva el artículo
   (captura 03).
4. El ingreso con contraseña errónea muestra el error del servidor; con la
   correcta, la cabecera muestra `buyer1`, «Mis pedidos» y «Salir».
5. El carrito muestra la línea, el stock disponible, el total provisional y el
   aviso de que el servidor confirma el total.
6. «Confirmar pedido» crea el pedido, vacía el carrito, navega a `/orders` y
   muestra el aviso «Pedido #&lt;id&gt; creado correctamente.».
7. «Mis pedidos» lista solo los pedidos del usuario, con fecha, estado, líneas,
   precio unitario y total.
8. «Salir» limpia la sesión; entrar a `/orders` sin sesión redirige a `/login`.

---

## 6. Capturas

Generadas automáticamente contra la aplicación en ejecución:

| Captura | Qué muestra |
| --- | --- |
| ![Catálogo](docs/capturas/01-catalogo.png) | Catálogo con productos, precios, stock y botón «Agregar al carrito». |
| ![Contador](docs/capturas/02-carrito-contador.png) | Contador de la cabecera actualizado tras agregar. |
| ![Persistencia](docs/capturas/03-carrito-persistente.png) | El carrito y el contador sobreviven a recargar la página. |
| ![Error de login](docs/capturas/04-login-error.png) | Mensaje de credenciales incorrectas. |
| ![Login correcto](docs/capturas/05-login-exito.png) | Cabecera con `buyer1`, «Mis pedidos» y «Salir». |
| ![Carrito](docs/capturas/06-carrito.png) | Líneas, cantidades, subtotales, total provisional y aviso. |
| ![Pedido creado](docs/capturas/07-pedido-creado.png) | Confirmación y pedido en «Mis pedidos». |
| ![Sin stock](docs/capturas/08-sin-stock.png) | Detalle del producto sin stock tras la última unidad. |
| ![Admin](docs/capturas/09-admin-pedidos.png) | Pedidos y sus líneas en el administrador. |
| ![Estructura](docs/capturas/10-estructura.png) | Estructura del proyecto en el explorador de VS Code. |

Estas mismas capturas están insertadas en la plantilla oficial completada:
`docs/GLAB-S14-MMONTGOMERY-2026-02-COMPLETADO.docx`.

---

## 7. Estructura del proyecto

```text
ProyectoDjango_14/
├── backend/
│   ├── config/            settings.py, urls.py
│   ├── catalog/           categorías y productos (semana 13)
│   ├── accounts/          login, /me, seed_users, tests
│   ├── orders/            Order, OrderItem, admin, serializers,
│   │                      views, urls, tests, migraciones
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── context/       AuthContext.jsx, CartContext.jsx
│       ├── services/      apiClient, authService, authStorage,
│       │                  orderService, productService, categoryService
│       ├── components/    Header, ProtectedRoute, ProductCard,
│       │                  ProductForm, CategoryFilter
│       ├── pages/         CatalogPage, ProductDetailPage, CartPage,
│       │                  LoginPage, OrdersPage, ProductFormPage
│       ├── utils/         currency.js, placeholder.js
│       ├── App.jsx
│       └── styles.css
├── docs/capturas/         capturas del flujo
├── EVIDENCIA_LAB14.md
└── README.md
```

---

## 8. Ejecución

Los pasos completos están en el `README.md`. Resumen:

```powershell
# Backend
cd backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_catalog
# Definir LAB_USER1_* y LAB_USER2_* en el entorno y ejecutar:
.\.venv\Scripts\python.exe manage.py seed_users
.\.venv\Scripts\python.exe manage.py runserver

# Frontend
cd ..\frontend
npm install
copy .env.example .env
npm run dev
```

Usuarios de prueba: `buyer1` / `1234` y `buyer2` / `1234` (credenciales simples
acordadas en clase, solo para el laboratorio). El administrador se crea con
`createsuperuser`. Las contraseñas viajan por variables de entorno y `.env`
está en `.gitignore`, por lo que no se publican en el repositorio.

El entregable completo está en
`docs/GLAB-S14-MMONTGOMERY-2026-02-COMPLETADO.docx`: la plantilla oficial con el
desarrollo de los 13 pasos, la tabla servidor/cliente, las 10 capturas y las
cinco conclusiones.

---

## 9. Conclusiones

- El carrito como estado global con espejo en `localStorage` cumple las dos
  condiciones de la rúbrica: es el mismo en todas las pantallas y sobrevive a
  las recargas.
- Publicar el ingreso como endpoint y guardar la identidad en el cliente evita
  consultas innecesarias: el token se revalida una vez al recargar y el resto de
  peticiones solo lo adjuntan.
- Ocultar «Mis pedidos» en React no protege nada por sí solo; la protección real
  es `IsAuthenticated` más el filtrado por `request.user` en el servidor.
- Calcular el total y descontar el stock en el servidor elimina la confianza en
  el cliente y permite responder con un `400` claro cuando no hay existencias.
- La transacción con `select_for_update()` resuelve el caso secuencial de la
  última unidad; para concurrencia real en producción se documenta la necesidad
  de PostgreSQL, una restricción de stock no negativo y una actualización
  atómica.
