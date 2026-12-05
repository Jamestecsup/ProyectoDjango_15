import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { orderService } from "../../services/orderService";
import { formatCurrency } from "../../utils/currency";
import { PLACEHOLDER_IMAGE } from "../../utils/placeholder";
import "./CartPage.css";

export default function CartPage() {
  const { items, total, count, updateQuantity, removeItem, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleCheckout = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/cart" } });
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const order = await orderService.create(
        items.map((item) => ({ product: item.id, quantity: item.quantity })),
      );
      clearCart();
      navigate("/orders", { state: { createdOrderId: order.id } });
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
          "No se pudo crear el pedido. Inténtalo de nuevo.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="cart-page">
        <h1>Carrito</h1>
        <div className="cart-page__empty">
          <p>Tu carrito está vacío.</p>
          <Link className="button button--primary" to="/">
            Ver productos
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="cart-page">
      <div className="cart-page__header">
        <div>
          <h1>Carrito</h1>
          <p className="cart-page__subtitle">
            {count} {count === 1 ? "artículo" : "artículos"} en el carrito.
          </p>
        </div>
        <Link className="button button--secondary" to="/">
          Seguir comprando
        </Link>
      </div>

      <div className="cart-page__layout">
        <div className="cart-lines">
          {items.map((item) => (
            <article className="cart-line" key={item.id}>
              <img
                className="cart-line__image"
                src={item.image_url || PLACEHOLDER_IMAGE}
                alt={item.name}
              />
              <div className="cart-line__info">
                <Link className="cart-line__name" to={`/products/${item.id}`}>
                  {item.name}
                </Link>
                <span className="cart-line__price">
                  {formatCurrency(item.price)} / unidad
                </span>
                <span className="cart-line__stock">
                  Stock disponible: {item.stock}
                </span>
              </div>

              <div className="cart-line__quantity">
                <label htmlFor={`quantity-${item.id}`}>Cantidad</label>
                <input
                  id={`quantity-${item.id}`}
                  type="number"
                  min="1"
                  max={item.stock}
                  value={item.quantity}
                  onChange={(event) =>
                    updateQuantity(item.id, event.target.value)
                  }
                />
              </div>

              <strong className="cart-line__subtotal">
                {formatCurrency(item.price * item.quantity)}
              </strong>

              <button
                className="button button--danger"
                type="button"
                onClick={() => removeItem(item.id)}
              >
                Quitar
              </button>
            </article>
          ))}
        </div>

        <aside className="cart-summary">
          <h2>Resumen</h2>
          <div className="cart-summary__row">
            <span>Artículos</span>
            <span>{count}</span>
          </div>
          <div className="cart-summary__row cart-summary__row--total">
            <span>Total</span>
            <strong>{formatCurrency(total)}</strong>
          </div>
          <p className="cart-summary__note">
            Este total es provisional: el servidor lo calcula y confirma al
            crear el pedido.
          </p>

          {error && <p className="alert alert--error">{error}</p>}

          <button
            className="button button--primary"
            type="button"
            onClick={handleCheckout}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Creando pedido..."
              : isAuthenticated
                ? "Confirmar pedido"
                : "Ingresar para confirmar"}
          </button>
        </aside>
      </div>
    </section>
  );
}
