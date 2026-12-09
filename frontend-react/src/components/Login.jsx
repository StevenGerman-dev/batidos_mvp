import { useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

export default function Login({ onLoginExitoso }) {
  const [email, setEmail] = useState("admin@batidos.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      const res = await fetch(`${API_URL}/login.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (res.ok && data.ok) {
        localStorage.setItem(
          "sesion_batidos",
          JSON.stringify({
            usuario: data.usuario,
            expira_en: data.expira_en || Date.now() + 1800 * 1000,
          }),
        );
        onLoginExitoso(data.usuario);
      } else {
        setError(data.mensaje || "Correo o contraseña incorrectos");
      }
    } catch {
      setError("No se pudo conectar con el servidor PHP (puerto 8000)");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: "360px",
        margin: "60px auto",
        padding: "24px",
        border: "1px solid #ccc",
        borderRadius: "8px",
        background: "#fff",
      }}
    >
      <h2>Iniciar Sesión - Batidos MVP</h2>
      <form onSubmit={manejarSubmit}>
        <div style={{ marginBottom: "12px" }}>
          <label>Correo:</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", padding: "8px" }}
          />
        </div>
        <div style={{ marginBottom: "12px" }}>
          <label>Contraseña:</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: "100%", padding: "8px" }}
          />
        </div>
        {error && <p style={{ color: "red", marginBottom: "10px" }}>{error}</p>}
        <button
          type="submit"
          disabled={cargando}
          style={{
            width: "100%",
            padding: "10px",
            background: "#16a34a",
            color: "#fff",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          {cargando ? "Verificando..." : "Ingresar"}
        </button>
      </form>
    </div>
  );
}