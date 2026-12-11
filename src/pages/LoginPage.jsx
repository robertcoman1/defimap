import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isFirebaseConfigured } from "../lib/firebase";

export default function LoginPage({ mode = "login" }) {
  const { login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "", displayName: "" });
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  async function submit(action) {
    setError("");
    try {
      await action();
      navigate(location.state?.from?.pathname ?? "/", { replace: true });
    } catch (e) {
      setError(e.message);
    }
  }

  const onSubmit = (event) => {
    event.preventDefault();
    submit(() => (isRegister
      ? register(form.email, form.password, form.displayName)
      : login(form.email, form.password)));
  };
  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  if (!isFirebaseConfigured) {
    return <p className="page">Firebase nu este configurat. Completează fișierul <code>.env.local</code>.</p>;
  }

  return (
    <form className="page form" onSubmit={onSubmit}>
      <h2>{isRegister ? "Înregistrare" : "Autentificare"}</h2>
      {isRegister && <input placeholder="Nume" value={form.displayName} onChange={update("displayName")} required />}
      <input type="email" placeholder="Email" value={form.email} onChange={update("email")} required />
      <input type="password" placeholder="Parolă" value={form.password} onChange={update("password")} minLength={6} required />
      <button type="submit">{isRegister ? "Creează cont" : "Intră în cont"}</button>
      <button type="button" onClick={() => submit(loginWithGoogle)}>Continuă cu Google</button>
      {error && <p className="error">{error}</p>}
      {isRegister
        ? <Link to="/login">Ai deja cont? Autentifică-te</Link>
        : <Link to="/register">Nu ai cont? Înregistrează-te</Link>}
    </form>
  );
}
