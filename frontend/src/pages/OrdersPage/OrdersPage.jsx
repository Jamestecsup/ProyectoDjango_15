import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { orderService } from "../../services/orderService";
import { formatCurrency } from "../../utils/currency";
import "./OrdersPage.css";

const STATUS_LABELS = {
  pending: "Pendiente",
  paid: "Pagado",
  cancelled: "Cancelado",
};

const dateFormatter = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function OrdersPage() {
  const location = useLocation();
  const createdOrderId = location.state?.createdOrderId;
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    orderService
      .list()
      .then((data) => {
        if (!active) return;
        setOrders(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setError("No se pudieron cargar tus pedidos.");
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="orders-page">
      <div className="orders-page__header">
        <div>
          <h1>Mis pedidos</h1>
          <p className="orders-page__subtitle">
            Solo se muestran los pedidos de tu usuario.
          </p>
        </div>
        <Link className="button button--secondary" to="/">
          Seguir comprando
        </Link>
      </div>

      {createdOrderId && (
        <p className="alert alert--success">
          Pedido #{createdOrderId} creado correctamente.
        </p>
      )}

      {status === "loading" && <p className="page-status">Cargando pedidos...</p>}

      {status === "error" && <p className="alert alert--error">{error}</p>}

      {status === "ready" && orders.length === 0 && (
        <div className="orders-page__empty">
          <p>Todavía no tienes pedidos.</p>
          <Link className="button button--primary" to="/">
            Ver productos
          </Link>
        </div>
      )}

      {status === "ready" && orders.length > 0 && (
        <div className="orders-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <header className="order-card__header">
                <div>
                  <h2>Pedido #{order.id}</h2>
                  <span className="order-card__date">
                    {dateFormatter.format(new Date(order.created_at))}
                  </span>
                </div>
                <span className={`order-card__status order-card__status--${order.status}`}>
                  {STATUS_LABELS[order.status] || order.status}
                </span>
              </header>

              <table className="order-card__items">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>Precio unitario</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity}</td>
                      <td>{formatCurrency(item.unit_price)}</td>
                      <td>{formatCurrency(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <footer className="order-card__footer">
                <span>Total del pedido</span>
                <strong>{formatCurrency(order.total)}</strong>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
