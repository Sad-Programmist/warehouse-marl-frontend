import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const from = location.state?.from || "/maps";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      await login({
        email: email.trim(),
        password,
      });

      navigate(from, { replace: true });
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось войти в систему");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <PageHeader
        title="Вход"
        subtitle="Войдите в учетную запись, чтобы создавать карты, эксперименты и запуски."
      />

      <SectionCard title="Данные учетной записи">
        <form className="auth-form" onSubmit={handleSubmit}>
          <div>
            <label className="label" htmlFor="login-email">
              Электронная почта
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="login-password">
              Пароль
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Введите пароль"
              autoComplete="current-password"
              required
            />
          </div>

          {message ? <div className="auth-message">{message}</div> : null}

          <div className="auth-actions">
            <button className="btn btn--primary" type="submit" disabled={loading}>
              {loading ? "Выполняется вход..." : "Войти"}
            </button>

            <Link className="btn" to="/register">
              Зарегистрироваться
            </Link>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}