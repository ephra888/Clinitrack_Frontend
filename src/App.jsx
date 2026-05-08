import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import EspaceInfirmier from "./pages/EspaceInfirmier";
import EspaceMedecin from "./pages/EspaceMedecin";
import EspacePharmacien from "./pages/EspacePharmacien";

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) setUser(JSON.parse(savedUser));
  }, []);

  const handleLogin = (userData) => setUser(userData);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  const getDashboard = () => {
    if (!user) return <Navigate to="/login" />;
    if (user.role === "infirmier")  return <EspaceInfirmier  user={user} onLogout={handleLogout} />;
    if (user.role === "medecin")    return <EspaceMedecin    user={user} onLogout={handleLogout} />;
    if (user.role === "pharmacien") return <EspacePharmacien user={user} onLogout={handleLogout} />;
    return (
      <div style={{padding:"40px",textAlign:"center"}}>
        <h1>Rôle non reconnu : {user.role}</h1>
        <button onClick={handleLogout}>Déconnexion</button>
      </div>
    );
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login"     element={user ? <Navigate to="/dashboard" /> : <Login onLogin={handleLogin} />} />
        <Route path="/dashboard" element={getDashboard()} />
        <Route path="*"          element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
