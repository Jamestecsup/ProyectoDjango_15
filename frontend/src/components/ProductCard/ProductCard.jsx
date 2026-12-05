import { Link } from "react-router-dom";
import { formatCurrency } from "../../utils/currency";
import { PLACEHOLDER_IMAGE } from "../../utils/placeholder";
import "./ProductCard.css";

export default function ProductCard({ product, onDelete, onAddToCart }) {
  return (
    <article className="product-card">
      <Link to={`/products/${product.id}`}>
        <img
          className="product-card__image"
          src={product.image_url || PLACEHOLDER_IMAGE}
          alt={product.name}
        />
      </Link>
      <div className="product-card__body">
        <span className="product-card__category">
          {product.category?.name || "Sin categoría"}
        </span>
        <h3 className="product-card__title">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="product-card__description">{product.description}</p>
        <p className="product-card__category-detail">
          {product.category?.description}
        </p>
        <div className="product-card__footer">
          <strong>{formatCurrency(product.price)}</strong>
          <span>Stock: {product.stock}</span>
        </div>
        <div className="product-card__actions">
          <button
            className="button button--primary"
            type="button"
            onClick={() => onAddToCart?.(product)}
            disabled={product.stock <= 0}
          >
            {product.stock > 0 ? "Agregar al carrito" : "Sin stock"}
          </button>
          <Link
            className="button button--secondary"
            to={`/products/${product.id}`}
          >
            Ver detalle
          </Link>
        </div>
        <div className="product-card__admin-actions">
          <Link to={`/products/${product.id}/edit`}>Editar</Link>
          <button type="button" onClick={() => onDelete(product)}>
            Eliminar
          </button>
        </div>
      </div>
    </article>
  );
}
