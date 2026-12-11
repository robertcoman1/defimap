import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, role, logout } = useAuth();

  return (
    <nav className="navbar">
      <Link to="/" className="brand">DefiMap</Link>
      <NavLink to="/">Hartă</NavLink>
      {user && <NavLink to="/my-reports">Raportările mele</NavLink>}
      {role === "owner" && <NavLink to="/my-aeds">AED-urile mele</NavLink>}
      {role === "admin" && <NavLink to="/admin">Admin</NavLink>}
      {role === "admin" && <NavLink to="/dashboard">Dashboard</NavLink>}
      <span className="spacer" />
      {user ? (
        <button onClick={logout}>Ieșire ({user.displayName || user.email})</button>
      ) : (
        <NavLink to="/login">Autentificare</NavLink>
      )}
    </nav>
  );
}
