import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { ToastContainer } from "./components/UI";
import { useToast } from "./hooks";
import { AuthProvider } from "./auth/AuthContext";
import RequireAdmin from "./auth/RequireAdmin";
import "./styles/global.css";

import HomePage          from "./pages/HomePage";
import PartidasPage      from "./pages/PartidasPage";
import PalpitesPage      from "./pages/PalpitesPage";
import RankingPage       from "./pages/RankingPage";
import EstatisticasPage  from "./pages/EstatisticasPage";
import ParticipantesPage from "./pages/ParticipantesPage";
import AdminLoginPage    from "./pages/AdminLoginPage";

// Rotas com transição de entrada e volta ao topo a cada navegação
function AppRoutes({ toast }) {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <main className="main">
      <div key={pathname} className="page-enter">
        <Routes>
          <Route path="/"              element={<HomePage />} />
          <Route path="/partidas"      element={<PartidasPage      toast={toast} />} />
          <Route
            path="/palpites"
            element={
              <RequireAdmin>
                <PalpitesPage toast={toast} />
              </RequireAdmin>
            }
          />
          <Route path="/ranking"       element={<RankingPage />} />
          <Route path="/estatisticas"  element={<EstatisticasPage />} />
          <Route
            path="/participantes"
            element={
              <RequireAdmin>
                <ParticipantesPage toast={toast} />
              </RequireAdmin>
            }
          />
          <Route path="/admin-login"   element={<AdminLoginPage />} />
        </Routes>
      </div>
    </main>
  );
}

export default function App() {
  const { toasts, toast } = useToast();

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app">
          <Navbar />
          <AppRoutes toast={toast} />
          <Footer />
        </div>

        <ToastContainer toasts={toasts} />
      </BrowserRouter>
    </AuthProvider>
  );
}