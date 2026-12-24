import React, { createContext, useContext, useState, useEffect } from "react";

const TransportContext = createContext();

export const TransportProvider = ({ children }) => {
  // Catálogo maestro de líneas
  const catalogoLineas = [
    {
      id: "1024",
      nombre: "Línea 1024 · Centro",
      variante: "Terminal Sur → Plaza de Armas",
      patente: "JJ-BC-12",
      conductor: "Conductor Demo 1",
      tarifa: 1200,
      eta: "4 min",
      cuposIniciales: 2,
      trazadoSvg: "M 260 80 L 330 80 L 330 200 L 290 280 L 290 380",
      puntos: [{ cx: 260, cy: 80 }, { cx: 330, cy: 80 }, { cx: 290, cy: 380 }],
      carPos: { top: 180, left: 270 }
    },
    {
      id: "307",
      nombre: "Línea 307 · Directo",
      variante: "Metro Franklin → Escuela Militar",
      patente: "KP-LN-45",
      conductor: "Conductor Demo 2",
      tarifa: 1000,
      eta: "7 min",
      cuposIniciales: 1,
      trazadoSvg: "M 70 120 L 170 120 L 210 220 L 320 220 L 350 340",
      puntos: [{ cx: 70, cy: 120 }, { cx: 210, cy: 220 }, { cx: 350, cy: 340 }],
      carPos: { top: 190, left: 190 }
    },
    {
      id: "201",
      nombre: "Línea 201 · Variante San Diego",
      variante: "Gran Avenida → San Diego",
      patente: "GH-TT-88",
      conductor: "Conductor Demo 3",
      tarifa: 1200,
      eta: "11 min",
      cuposIniciales: 3,
      trazadoSvg: "M 195 60 L 195 240 L 120 310 L 120 400",
      puntos: [{ cx: 195, cy: 60 }, { cx: 195, cy: 240 }, { cx: 120, cy: 400 }],
      carPos: { top: 220, left: 180 }
    },
    {
      id: "405",
      nombre: "Línea 405 · Tramo Local",
      variante: "San Miguel → La Cisterna",
      patente: "NB-WK-67",
      conductor: "Conductor Demo 4",
      tarifa: 1000,
      eta: "14 min",
      cuposIniciales: 2,
      trazadoSvg: "M 320 100 L 220 180 L 140 180 L 80 300",
      puntos: [{ cx: 320, cy: 100 }, { cx: 220, cy: 180 }, { cx: 80, cy: 300 }],
      carPos: { top: 160, left: 160 }
    }
  ];

  // Flota para el Administrador
  const [flota, setFlota] = useState(() => {
    const saved = localStorage.getItem("conatacoch_flota");
    return saved ? JSON.parse(saved) : [
      { id: 1024, patente: "JJ-BC-12", conductor: "Conductor Demo 1", salida: "08:12", cupos: 2, estado: "En ruta" },
      { id: 307, patente: "KP-LN-45", conductor: "Conductor Demo 2", salida: "08:18", cupos: 1, estado: "Demora" },
      { id: 201, patente: "GH-TT-88", conductor: "Conductor Demo 3", salida: "08:24", cupos: 3, estado: "En ruta" },
      { id: 405, patente: "NB-WK-67", conductor: "Conductor Demo 4", salida: "08:30", cupos: 2, estado: "En ruta" },
      { id: 1025, patente: "DC-PQ-33", conductor: "Conductor Demo 5", salida: "08:36", cupos: 4, estado: "En ruta" },
      { id: 1026, patente: "FT-HJ-52", conductor: "Conductor Demo 6", salida: "08:42", cupos: 0, estado: "Demora" },
      { id: 1027, patente: "LM-RR-21", conductor: "Conductor Demo 7", salida: "--:--", cupos: 4, estado: "En garita" },
      { id: 1028, patente: "BV-CS-09", conductor: "Conductor Demo 8", salida: "--:--", cupos: 4, estado: "En garita" }
    ];
  });

  // Línea activa
  const [lineaActivaId, setLineaActivaId] = useState(() => {
    return localStorage.getItem("conatacoch_linea_activa") || "1024";
  });

  // Cupos dinámicos por línea
  const [cuposPorLinea, setCuposPorLinea] = useState(() => {
    const saved = localStorage.getItem("conatacoch_cupos");
    if (saved) return JSON.parse(saved);
    const inicial = {};
    catalogoLineas.forEach(l => { inicial[l.id] = l.cuposIniciales; });
    return inicial;
  });

  // Alerta de viaje accesible / silla de ruedas en cabina
  const [avisoMaleteroSilla, setAvisoMaleteroSilla] = useState(() => {
    return localStorage.getItem("conatacoch_aviso_maletero") === "true";
  });

  // Alertas SOS
  const [alertasSOS, setAlertasSOS] = useState(() => {
    const saved = localStorage.getItem("conatacoch_sos");
    return saved ? JSON.parse(saved) : [];
  });

  // Último abordaje
  const [ultimoAbordaje, setUltimoAbordaje] = useState(() => {
    const saved = localStorage.getItem("conatacoch_ultimo_abordaje");
    return saved ? JSON.parse(saved) : null;
  });

  // Sincronización multi-pestaña (LocalStorage)
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "conatacoch_flota" && e.newValue) setFlota(JSON.parse(e.newValue));
      if (e.key === "conatacoch_linea_activa" && e.newValue) setLineaActivaId(e.newValue);
      if (e.key === "conatacoch_cupos" && e.newValue) setCuposPorLinea(JSON.parse(e.newValue));
      if (e.key === "conatacoch_aviso_maletero") setAvisoMaleteroSilla(e.newValue === "true");
      if (e.key === "conatacoch_sos" && e.newValue) setAlertasSOS(JSON.parse(e.newValue));
      if (e.key === "conatacoch_ultimo_abordaje" && e.newValue) setUltimoAbordaje(JSON.parse(e.newValue));
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const infoLineaActual = catalogoLineas.find(l => l.id === lineaActivaId) || catalogoLineas[0];
  const cuposActuales = cuposPorLinea[lineaActivaId] !== undefined ? cuposPorLinea[lineaActivaId] : 2;

  const cambiarLineaActiva = (idLinea) => {
    setLineaActivaId(idLinea);
    localStorage.setItem("conatacoch_linea_activa", idLinea);
  };

  const toggleAvisoMaletero = (activo) => {
    setAvisoMaleteroSilla(activo);
    localStorage.setItem("conatacoch_aviso_maletero", activo ? "true" : "false");
  };

  const registrarAbordaje = (metodoPago, monto, tramo, conSilla = false) => {
    if (cuposActuales <= 0) return false;

    const nuevosCupos = { ...cuposPorLinea, [lineaActivaId]: cuposActuales - 1 };
    setCuposPorLinea(nuevosCupos);
    localStorage.setItem("conatacoch_cupos", JSON.stringify(nuevosCupos));

    // Actualizar también la flota del administrador
    const nuevaFlota = flota.map(m => {
      if (m.patente === infoLineaActual.patente) {
        return { ...m, cupos: Math.max(0, m.cupos - 1) };
      }
      return m;
    });
    setFlota(nuevaFlota);
    localStorage.setItem("conatacoch_flota", JSON.stringify(nuevaFlota));

    const nuevoAbordaje = {
      id: Date.now() + Math.random(),
      metodoPago,
      monto,
      tramo,
      conSilla,
      lineaId: lineaActivaId,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setUltimoAbordaje(nuevoAbordaje);
    localStorage.setItem("conatacoch_ultimo_abordaje", JSON.stringify(nuevoAbordaje));
    return true;
  };

  const ajustarAsientosManual = (delta) => {
    const actual = cuposActuales;
    const nuevoValor = Math.max(0, Math.min(4, actual + delta));
    const nuevosCupos = { ...cuposPorLinea, [lineaActivaId]: nuevoValor };
    setCuposPorLinea(nuevosCupos);
    localStorage.setItem("conatacoch_cupos", JSON.stringify(nuevosCupos));

    const nuevaFlota = flota.map(m => {
      if (m.patente === infoLineaActual.patente) {
        return { ...m, cupos: nuevoValor };
      }
      return m;
    });
    setFlota(nuevaFlota);
    localStorage.setItem("conatacoch_flota", JSON.stringify(nuevaFlota));
  };

  // Métodos de Despacho del Administrador
  const autorizarInicioRuta = (patente) => {
    const ahora = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const nuevaFlota = flota.map((m) =>
      m.patente === patente ? { ...m, estado: "En ruta", salida: ahora } : m
    );
    setFlota(nuevaFlota);
    localStorage.setItem("conatacoch_flota", JSON.stringify(nuevaFlota));
  };

  const finalizarServicio = (patente) => {
    const nuevaFlota = flota.map((m) =>
      m.patente === patente ? { ...m, estado: "En garita", salida: "--:--" } : m
    );
    setFlota(nuevaFlota);
    localStorage.setItem("conatacoch_flota", JSON.stringify(nuevaFlota));
  };

  const reportarIncidente = (nivel, tipo, detalle) => {
    const nuevaAlerta = {
      id: Date.now(),
      patente: infoLineaActual.patente,
      conductor: infoLineaActual.conductor,
      nivel,
      tipo,
      detalle,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    const lista = [nuevaAlerta, ...alertasSOS];
    setAlertasSOS(lista);
    localStorage.setItem("conatacoch_sos", JSON.stringify(lista));
  };

  const resolverAlerta = (id) => {
    const lista = alertasSOS.filter(a => a.id !== id);
    setAlertasSOS(lista);
    localStorage.setItem("conatacoch_sos", JSON.stringify(lista));
  };

  return (
    <TransportContext.Provider
      value={{
        flota,
        catalogoLineas,
        lineaActivaId,
        infoLineaActual,
        cuposActuales,
        avisoMaleteroSilla,
        alertasSOS,
        ultimoAbordaje,
        cambiarLineaActiva,
        toggleAvisoMaletero,
        registrarAbordaje,
        ajustarAsientosManual,
        autorizarInicioRuta,
        finalizarServicio,
        reportarIncidente,
        resolverAlerta
      }}
    >
      {children}
    </TransportContext.Provider>
  );
};

export const useTransport = () => useContext(TransportContext);