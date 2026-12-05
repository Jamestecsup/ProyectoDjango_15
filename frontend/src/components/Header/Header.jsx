import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import "./Header.css";

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link className="app-header__brand" to="/">
          E-commerce · Catálogo
        </Link>

        <nav className="app-header__nav">
          <NavLink to="/">Productos</NavLink>
          <NavLink to="/cart" className="app-header__cart">
            Carrito <span className="app-header__badge">{count}</span>
          </NavLink>
          {isAuthenticated && <NavLink to="/orders">Mis pedidos</NavLink>}

          {isAuthenticated ? (
            <span className="app-header__user">
              <span className="app-header__username">{user?.username}</span>
              <button
                className="button button--secondary app-header__logout"
                type="button"
                onClick={handleLogout}
              >
                Salir
              </button>
            </span>
          ) : (
            <NavLink to="/login">Ingresar</NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
