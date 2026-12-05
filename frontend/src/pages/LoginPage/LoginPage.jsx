import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./LoginPage.css";

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/";

  const [values, setValues] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true });
  }, [isAuthenticated, navigate, redirectTo]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      await login(values.username.trim(), values.password);
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
          "No se pudo iniciar sesión. Revisa tus credenciales.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="login-page">
      <h1>Ingresar</h1>
      <p className="login-page__subtitle">
        Inicia sesión para confirmar pedidos y consultar tu historial.
      </p>

      <form className="login-form" onSubmit={handleSubmit}>
        <label className="login-form__field">
          Usuario
          <input
            name="username"
            value={values.username}
            onChange={handleChange}
            autoComplete="username"
            required
          />
        </label>

        <label className="login-form__field">
          Contraseña
          <input
            name="password"
            type="password"
            value={values.password}
            onChange={handleChange}
            autoComplete="current-password"
            required
          />
        </label>

        {error && <p className="alert alert--error">{error}</p>}

        <button
          className="button button--primary"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Ingresando..." : "Ingresar"}
        </button>
      </form>

      <p className="login-page__hint">
        Las credenciales de prueba se acuerdan en clase y se crean con{" "}
        <code>seed_users</code>. <Link to="/">Volver al catálogo</Link>
      </p>
    </section>
  );
}
