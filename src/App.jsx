import React, { useState, useEffect } from "react";
import AdminView from "./views/AdminView";
import DriverView from "./views/DriverView";
import PassengerView from "./views/PassengerView";
import SplashScreen from "./components/SplashScreen";
import { TransportProvider } from "./context/TransportContext";

export default function App() {
  const ruta = window.location.pathname.toLowerCase();

  // Detecta qué aplicación cargar según la URL
  const vista = ruta.includes("conductor")
    ? "conductor"
    : ruta.includes("admin")
    ? "admin"
    : "pasajero";

  const [mostrandoSplash, setMostrandoSplash] = useState(true);

  useEffect(() => {
    setMostrandoSplash(true);
  }, [vista]);

  const subtituloSplash =
    vista === "conductor"
      ? "APP CONDUCTOR"
      : vista === "admin"
      ? "PANEL ADMINISTRACIÓN · TRANSPORTE PÚBLICO"
      : "APP PASAJERO";

  return (
    <TransportProvider>
      <div className="min-h-[100dvh] w-full bg-[#F8FAFC] relative overflow-x-hidden">
        {vista === "admin" && <AdminView />}
        {vista === "conductor" && <DriverView />}
        {vista === "pasajero" && <PassengerView />}

        {mostrandoSplash && (
          <div className="fixed inset-0 z-[100] bg-white flex items-center justify-center">
            <SplashScreen
              subtitulo={subtituloSplash}
              duracionMs={2100}
              onFinish={() => setMostrandoSplash(false)}
            />
          </div>
        )}
      </div>
    </TransportProvider>
  );
}