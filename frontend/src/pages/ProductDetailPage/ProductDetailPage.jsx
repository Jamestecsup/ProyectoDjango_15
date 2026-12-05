import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { productService } from "../../services/productService";
import { formatCurrency } from "../../utils/currency";
import { PLACEHOLDER_IMAGE } from "../../utils/placeholder";
import "./ProductDetailPage.css";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    setNotice("");
    setQuantity(1);

    productService
      .get(id)
      .then((data) => {
        if (!active) return;
        setProduct(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setError("No se pudo cargar el producto.");
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (status === "loading") return <p className="page-status">Cargando producto...</p>;

  if (status === "error") {
    return (
      <div className="page-status">
        <p className="alert alert--error">{error}</p>
        <Link className="button button--secondary" to="/">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const stock = Number(product.stock);

  const changeQuantity = (delta) => {
    setQuantity((current) =>
      Math.min(Math.max(1, current + delta), Math.max(stock, 1)),
    );
  };

  const handleAdd = () => {
    addItem(product, quantity);
    setNotice(`${quantity} × ${product.name} agregado al carrito.`);
  };

  return (
    <section className="product-detail">
      <Link className="product-detail__back" to="/">
        ← Volver al catálogo
      </Link>

      <div className="product-detail__layout">
        <img
          className="product-detail__image"
          src={product.image_url || PLACEHOLDER_IMAGE}
          alt={product.name}
        />

        <div className="product-detail__info">
          <span className="product-detail__category">
            {product.category?.name || "Sin categoría"}
          </span>
          <h1>{product.name}</h1>
          <p className="product-detail__description">{product.description}</p>
          <p className="product-detail__category-detail">
            {product.category?.description}
          </p>

          <p className="product-detail__price">{formatCurrency(product.price)}</p>
          <p className="product-detail__stock">
            {stock > 0 ? `Stock disponible: ${stock}` : "Producto sin stock"}
          </p>

          <div className="product-detail__purchase">
            <div className="product-detail__quantity">
              <button
                className="button button--secondary"
                type="button"
                onClick={() => changeQuantity(-1)}
                disabled={quantity <= 1}
              >
                −
              </button>
              <span>{quantity}</span>
              <button
                className="button button--secondary"
                type="button"
                onClick={() => changeQuantity(1)}
                disabled={quantity >= stock}
              >
                +
              </button>
            </div>

            <button
              className="button button--primary"
              type="button"
              onClick={handleAdd}
              disabled={stock <= 0}
            >
              Agregar al carrito
            </button>
          </div>

          {notice && <p className="alert alert--success">{notice}</p>}

          <Link className="button button--secondary" to="/cart">
            Ir al carrito
          </Link>
        </div>
      </div>
    </section>
  );
}
