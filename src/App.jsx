import { Route, Routes } from "react-router-dom";
import NavBar from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import MapPage from "./pages/MapPage";
import LoginPage from "./pages/LoginPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import AdminPage from "./pages/AdminPage";
import ReportProblemPage from "./pages/ReportProblemPage";

export default function App() {
  return (
    <div className="app">
      <NavBar />
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage mode="register" />} />
        <Route
          path="/report/:aedId"
          element={<ProtectedRoute><ReportProblemPage /></ProtectedRoute>}
        />
        <Route
          path="/my-reports"
          element={<ProtectedRoute><PlaceholderPage title="Raportările mele" owner="Oana Dima" /></ProtectedRoute>}
        />
        <Route
          path="/my-aeds"
          element={<ProtectedRoute roles={["owner", "admin"]}><PlaceholderPage title="AED-urile mele" owner="Oana Dima" /></ProtectedRoute>}
        />
        <Route
          path="/admin"
          element={<ProtectedRoute roles={["admin"]}><AdminPage /></ProtectedRoute>}
        />
        <Route
          path="/dashboard"
          element={<ProtectedRoute roles={["admin"]}><PlaceholderPage title="Dashboard" owner="Robert Coman" /></ProtectedRoute>}
        />
      </Routes>
    </div>
  );
}
