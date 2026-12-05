# Evidencia del Laboratorio 15

**Actividad:** Seguridad en una aplicación de comercio electrónico
**Curso:** Desarrollo de Aplicaciones Empresariales
**Semana:** 15 · **Periodo:** 2026-2 · **Sección:** A
**Docente:** Michael Montgomery Rosell
**Integrante:** [Nombre del alumno]
**Fecha:** 5 de diciembre de 2026

## Desarrollo

La base acumulativa de la semana 14 ya calculaba el total en el servidor y
filtraba los pedidos por dueño. La auditoría confirmó esos controles y los
conservó. Se corrigió la autenticación heredada por token permanente y se
completó el resto de controles que faltaban. Los cambios principales están en
`backend/config/settings.py`, `backend/accounts/`, `backend/catalog/`,
`backend/orders/` y `frontend/src/services/`.

| Responsabilidad | Servidor Django / DRF | Cliente React |
| --- | --- | --- |
| Identidad | `accounts.LoginView`, `MeView`, `UserSerializer`; JWT en `/api/auth/login/`, `/api/auth/me/`, `/api/auth/token/` y `/api/auth/token/refresh/` | `AuthContext`, `authService`, `authStorage`; conserva access y refresh en una sola clave local |
| Transporte del token | `JWTAuthentication`, cabecera `Bearer`, access de 5 minutos configurable | `apiClient` añade la cabecera y reintenta una vez después de refrescar |
| Catálogo | `CategoryViewSet`, `ProductViewSet`, `IsStaffOrReadOnly` | Páginas públicas del catálogo; formularios solo pueden escribir si el servidor identifica personal |
| Pedidos | `Order`, `OrderItem`, serializadores y `OrderViewSet`; `IsAuthenticated`, filtrado por dueño, precio y total calculados en el servidor | `CartContext`, `orderService`, `CartPage` y `OrdersPage`; el carrito manda producto y cantidad |
| Configuración | `.env.example`, `settings.py` valida que `DJANGO_SECRET_KEY` exista; CORS y hosts vienen del entorno | `VITE_API_BASE_URL` solo contiene la dirección pública de la API |

### Autenticación y autorización

La sesión usa JWT firmado, con access de cinco minutos y refresh de un día.
Axios agrega `Authorization: Bearer <access>` desde el módulo central. Ante un
401, intenta el endpoint de refresco una vez y repite la solicitud. Si el
refresh también falla, elimina la sesión y navega a `/login`. El token no se
escribe en la consola ni se copia en cada componente.

Los permisos son explícitos: las lecturas del catálogo son públicas; las
operaciones de escritura del catálogo requieren `is_staff`; toda operación de
pedido requiere identidad. El queryset de pedidos filtra por `request.user`,
por lo que la consulta de un ID ajeno devuelve 404.

## Auditoría de seguridad

La guía del laboratorio no incluía adjunta la lista separada de comprobación
de la sesión de aula. Esta revisión cubre cada control que la guía del Lab 15
enumera; si el aula proporcionó una lista adicional, se debe contrastar antes
de la entrega final.

| Comprobación | Hallazgo inicial | Corrección / resultado |
| --- | --- | --- |
| JWT y caducidad | La semana 14 usaba DRF TokenAuthentication, sin expiración ni renovación | Sustituido por SimpleJWT; expiración configurable y rutas de obtención/refresco |
| Cabecera del cliente | Axios enviaba `Authorization: Token` | Interceptor central ahora envía `Bearer` y refresca ante 401 |
| Recursos públicos/privados | La API tenía `AllowAny` global y catálogo editable anónimamente | Predeterminado `IsAuthenticated`; lecturas del catálogo públicas y escrituras limitadas a `is_staff`; pedidos privados |
| Total manipulado | La API ya ignoraba campos adicionales y calculaba el total con precios de BD | Se conserva; caso automatizado envía `total: 0.01` y verifica que no afecta el total calculado |
| Pedido de otra persona | El filtrado por dueño ya estaba implementado | Se conserva y se comprueba que el detalle de un pedido ajeno responde 404 |
| Claves y configuración | Había valor secreto de desarrollo como fallback en `settings.py` | Ya no hay fallback: `DJANGO_SECRET_KEY` es obligatorio; hosts y CORS son variables de entorno |
| Secreto en React | La única variable de Vite es la dirección de API | Confirmar que el `.env` publicado no incluya secretos; Vite no debe contener credenciales privadas |
| Credenciales y errores | El login ya evitaba distinguir usuario inexistente de clave incorrecta | Se conserva respuesta genérica; el límite anónimo de DRF reduce intentos automatizados |
| Lista adicional de aula | No vino en el DOCX suministrado | Pendiente contrastarla si existe fuera del documento |

### Pruebas previstas y resultados

Los tests DRF comprueban login válido e inválido, renovación JWT, lectura
pública, escritura como anónimo/cliente/personal, total manipulado, pedido sin
token, falta de stock y aislamiento entre usuarios. Ejecutados con Python 3.12:
`manage.py check` sin incidencias y `manage.py test`: **15 tests, OK**.
`npm install`: sin vulnerabilidades reportadas; `npm run build`: completado.

| Caso | Petición | Resultado esperado | Resultado observado |
| --- | --- | --- | --- |
| Obtener JWT | `POST /api/auth/token/` con usuario válido | 200, `access` y `refresh` | Test DRF: 200 con ambos tokens |
| Login de aplicación | `POST /api/auth/login/` con usuario válido | 200, par JWT y perfil sin contraseña | HTTP 200 |
| Clave incorrecta | `POST /api/auth/login/` con clave errónea | 400, mensaje genérico y sin token | HTTP 400 |
| Refresh | `POST /api/auth/token/refresh/` con refresh válido | 200 y nuevo access | HTTP 200; test también confirma rechazo al reutilizar refresh rotado |
| Pedidos sin sesión | `GET /api/orders/` sin cabecera | 401 | HTTP 401 |
| Catálogo anónimo | `GET /api/products/` sin cabecera | 200 | HTTP 200 |
| Escritura de producto | POST como anónimo, cliente y `is_staff` | 401, 403 y 201, respectivamente | HTTP 401 y 403 observados; personal 201 cubierto por test |
| Total adulterado | Pedido con línea válida y `total: 0.01` | API persiste y devuelve el total derivado de precio × cantidad | Pedido 201; respuesta `total: 11.50` para 2 × 5.75, ignoró `0.01` |
| Pedido ajeno | `GET /api/orders/<id-ajeno>/` con JWT válido | 404 | HTTP 404 |
| Stock insuficiente | Dos pedidos seguidos de la única unidad | Primer pedido 201; segundo 400; stock final 0 | HTTP 201 (`7.90`), luego 400; stock final observado: 0 |

## Capturas para el entregable

No se tomaron capturas del navegador; la verificación real se hizo mediante
peticiones HTTP a un servidor local. Tomarlas en VS Code y navegador antes de
subir el entregable:

1. Árbol del proyecto con `backend`, `frontend` y `EVIDENCIA_LAB15.md`.
2. Respuesta 200 de login/token mostrando campos de token (ocultar valores) y
   usuario.
3. Login con clave incorrecta y respuesta genérica.
4. Catálogo visible sin sesión y listado de pedidos sin token con 401.
5. POST/PUT de producto denegado a un cliente y aceptado por personal.
6. Pedido creado mostrando total calculado por servidor.
7. Pedido propio visible y consulta de pedido ajeno con 404.
8. Cliente con access expirado: refresh satisfactorio; y sesión que vuelve a
   ingreso si el refresh falla.

Las peticiones manuales se ejecutaron sobre una base SQLite temporal en `%TEMP%`
y dos usuarios de prueba temporales; no se modificó la base de datos versionada
ni se incluyeron sus contraseñas o los tokens en este informe.

## Conclusiones

JWT acorta la exposición del token de acceso y permite renovar la sesión sin
pedir credenciales en cada solicitud. Los permisos del servidor son la barrera
de seguridad efectiva: esconder botones no impide una petición directa. El
total de compra debe seguir calculándose desde los precios confiables del
servidor y los pedidos deben consultarse dentro del ámbito del usuario.

## Ejecución

Seguir los pasos de instalación, configuración del `.env`, migraciones,
`seed_catalog`, `seed_users`, `manage.py test` y `npm run build` en
`README.md`. Las credenciales demo se definen localmente mediante variables
`LAB_USER1_*` y `LAB_USER2_*`; este archivo no contiene contraseñas.
