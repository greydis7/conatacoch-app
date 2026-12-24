import React, { useState, useEffect, useRef } from "react";
import { useTransport } from "../context/TransportContext";
import {
  Search, MapPin, ChevronRight, Car, RotateCcw, Star,
  ArrowLeft, Smartphone, Banknote, CheckCircle2, X, User, Check, KeyRound, Camera
} from "lucide-react";
import MapaConatacoch from "../components/MapaConatacoch";
import CustomSelect from "../components/CustomSelect";
import { API_URL } from "../config/api";

export default function PassengerView() {
  const {
    lineasMTT = [],
    lineaActivaId,
    infoLineaActual,
    cuposActuales,
    avisoMaleteroSilla,
    cambiarLineaActiva,
    toggleAvisoMaletero
  } = useTransport();

  const [lineasOracle, setLineasOracle] = useState([]);
  const [cargandoLineas, setCargandoLineas] = useState(true);

  const catalogoLineas = lineasOracle.length > 0
    ? lineasOracle
    : (!cargandoLineas && lineasMTT.length > 0 ? lineasMTT : []);

  const [tabActual, setTabActual] = useState("inicio");
  const [modalExplorar, setModalExplorar] = useState(null);
  const [modalAuth, setModalAuth] = useState(false);
  const [buscadorActivo, setBuscadorActivo] = useState(false);
  const [busquedaTexto, setBusquedaTexto] = useState("");
  const [busquedaDebounced, setBusquedaDebounced] = useState("");

  const [modalCamaraQR, setModalCamaraQR] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [modalGenerarCodigo, setModalGenerarCodigo] = useState(false);
  const [codigoGenerado, setCodigoGenerado] = useState("");
  const [segundosExpiracion, setSegundosExpiracion] = useState(120);

  const [metodoPago, setMetodoPago] = useState("RUTPAY");
  const [estadoSolicitud, setEstadoSolicitud] = useState("INICIAL");
  const [paradaPedida, setParadaPedida] = useState(false);
  const [paraderoSeleccionado, setParaderoSeleccionado] = useState("");

  const [usuario, setUsuario] = useState(null);
  const [formRegistro, setFormRegistro] = useState({ correo: "", password: "" });
  const [favoritos, setFavoritos] = useState([]);
  const [recientes, setRecientes] = useState([]);
  const [historialViajes, setHistorialViajes] = useState([]);

  const [rutaSeleccionada, setRutaSeleccionada] = useState(null);
  const [paraderosCache, setParaderosCache] = useState({});
  const [cargandoParaderos, setCargandoParaderos] = useState(false);
  const [modalRecorridoCompleto, setModalRecorridoCompleto] = useState(false);

  const regionGuardada = typeof window !== "undefined"
    ? localStorage.getItem("conatacoch_region")
    : null;

  const [regionActual, setRegionActual] = useState(
    regionGuardada || "Región Metropolitana de Santiago"
  );
  const [coordsUsuario, setCoordsUsuario] = useState(null);
  const [comunaUsuario, setComunaUsuario] = useState("");
  const [mostrarModalGpsPermiso, setMostrarModalGpsPermiso] = useState(false);
  const [regionesDisponibles, setRegionesDisponibles] = useState([
    { REGION_ID: 1, REGION: "Región de Tarapacá" },
    { REGION_ID: 2, REGION: "Región de Antofagasta" },
    { REGION_ID: 3, REGION: "Región de Atacama" },
    { REGION_ID: 4, REGION: "Región de Coquimbo" },
    { REGION_ID: 5, REGION: "Región de Valparaíso" },
    { REGION_ID: 6, REGION: "Región del Libertador General Bernardo O'Higgins" },
    { REGION_ID: 7, REGION: "Región del Maule" },
    { REGION_ID: 8, REGION: "Región del Biobío" },
    { REGION_ID: 9, REGION: "Región de La Araucanía" },
    { REGION_ID: 10, REGION: "Región de Los Lagos" },
    { REGION_ID: 11, REGION: "Región Aysén del General Carlos Ibáñez del Campo" },
    { REGION_ID: 12, REGION: "Región de Magallanes y de la Antártica Chilena" },
    { REGION_ID: 13, REGION: "Región Metropolitana de Santiago" },
    { REGION_ID: 14, REGION: "Región de Los Ríos" },
    { REGION_ID: 15, REGION: "Región de Arica y Parinacota" },
    { REGION_ID: 16, REGION: "Región de Ñuble" }
  ]);

  const gpsIniciadoRef = useRef(false);

  const detectarRegionAutomatica = () => {
    if (!navigator.geolocation) {
      setMostrarModalGpsPermiso(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setCoordsUsuario({ lat: latitude, lon: longitude });
        setMostrarModalGpsPermiso(false);

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3500);
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
            { signal: controller.signal }
          );
          clearTimeout(timeoutId);
          const geo = await res.json();
          const addr = geo?.address || {};
          const regionDetectada = addr.state || "Región Metropolitana de Santiago";
          const comunaDetectada =
            addr.town || addr.city_district || addr.suburb || addr.city || addr.municipality || "";

          localStorage.setItem("conatacoch_region", regionDetectada);
          setRegionActual((prev) => (prev !== regionDetectada ? regionDetectada : prev));
          setComunaUsuario(comunaDetectada);
        } catch {}
      },
      () => {
        setMostrarModalGpsPermiso(true);
      },
      { enableHighAccuracy: true, maximumAge: 60000, timeout: 6000 }
    );
  };

  useEffect(() => {
    fetch(`${API_URL}/api/regiones`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setRegionesDisponibles(data);
        }
      })
      .catch(() => {});

    if (!gpsIniciadoRef.current) {
      gpsIniciadoRef.current = true;
      detectarRegionAutomatica();
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setBusquedaDebounced(busquedaTexto.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [busquedaTexto]);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoLineas(true);

    const params = new URLSearchParams();
    if (regionActual && regionActual !== "TODAS") {
      params.set("region", regionActual);
    }
    if (busquedaDebounced.length > 0) {
      params.set("q", busquedaDebounced);
    }
    if (coordsUsuario?.lat && coordsUsuario?.lon) {
      params.set("lat", String(coordsUsuario.lat));
      params.set("lon", String(coordsUsuario.lon));
    }
    if (comunaUsuario) {
      params.set("comuna", comunaUsuario);
    }

    fetch(`${API_URL}/api/lineas?${params.toString()}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLineasOracle(data);
          setRutaSeleccionada((prev) => {
            if (data.length === 0) return null;
            if (!prev) return data[0];
            return data.find((item) => item.id === prev.id) || data[0];
          });
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Error al cargar líneas por región:", err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoLineas(false);
        }
      });

    return () => controller.abort();
  }, [regionActual, busquedaDebounced, coordsUsuario, comunaUsuario]);

  const rutaActiva = rutaSeleccionada || catalogoLineas[0] || null;
  const paraderosDeRuta = (rutaActiva?.id && paraderosCache[rutaActiva.id])
    ? paraderosCache[rutaActiva.id]
    : (rutaActiva?.paraderos || []);

  const cargarParaderosDeLinea = async (lineaObj) => {
    if (!lineaObj?.id) return;
    if (paraderosCache[lineaObj.id]) return;

    setCargandoParaderos(true);
    try {
      const res = await fetch(`${API_URL}/api/lineas/${lineaObj.id}/paraderos`);
      if (res.ok) {
        const datos = await res.json();
        if (Array.isArray(datos) && datos.length > 0) {
          setParaderosCache((prev) => ({ ...prev, [lineaObj.id]: datos }));
          setParaderoSeleccionado((actual) => actual || datos[0].nombre);
        }
      }
    } catch {
    } finally {
      setCargandoParaderos(false);
    }
  };

  useEffect(() => {
    if (paraderosDeRuta.length > 0) {
      setParaderoSeleccionado(paraderosDeRuta[0].nombre);
    } else if (rutaActiva?.origen) {
      setParaderoSeleccionado(rutaActiva.origen);
    }
  }, [rutaActiva?.id]);

  useEffect(() => {
    if ((tabActual === "mapa" || modalRecorridoCompleto || modalExplorar === "paraderos") && rutaActiva?.id) {
      cargarParaderosDeLinea(rutaActiva);
    }
  }, [tabActual, modalRecorridoCompleto, modalExplorar, rutaActiva?.id]);

  useEffect(() => {
    let interval = null;
    if (estadoSolicitud === "ENVIADO") {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`${API_URL}/api/viaje/estado`);
          const data = await res.json();

          if (data.estado === "ACEPTADO") {
            setEstadoSolicitud("ACEPTADO");
            setParadaPedida(false);

            const nuevoViaje = {
              id: Date.now(),
              fecha: "Hoy, " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              linea: rutaActiva?.nombre || infoLineaActual?.nombre || "Ruta seleccionada",
              tramo: (rutaActiva?.tarifa || 1200) === 1200 ? "Centro" : "Local",
              metodo: metodoPago,
              monto: rutaActiva?.tarifa || 1200
            };
            setHistorialViajes((prev) => [nuevoViaje, ...prev]);

            setTimeout(() => setEstadoSolicitud("INICIAL"), 4000);
          } else if (data.estado === "RECHAZADO") {
            setEstadoSolicitud("RECHAZADO");
            setParadaPedida(false);
          }
        } catch (err) {}
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [estadoSolicitud, metodoPago, rutaActiva, infoLineaActual]);

  useEffect(() => {
    if (!modalGenerarCodigo) return;
    const intervalPin = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/api/rutpay/estado-pin`);
        const data = await res.json();
        if (data.estado === "CAPTURADO" && data.pin === codigoGenerado) {
          setModalGenerarCodigo(false);
          setEstadoSolicitud("ACEPTADO");
          setParadaPedida(false);

          const nuevoViaje = {
            id: Date.now(),
            fecha: "Hoy, " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            linea: rutaActiva?.nombre || infoLineaActual?.nombre || "Ruta seleccionada",
            tramo: (rutaActiva?.tarifa || 1200) === 1200 ? "Centro" : "Local",
            metodo: "RUTPAY",
            monto: rutaActiva?.tarifa || 1200
          };
          setHistorialViajes((prev) => [nuevoViaje, ...prev]);
          setTimeout(() => setEstadoSolicitud("INICIAL"), 4000);
        }
      } catch (_) {}
    }, 1000);
    return () => clearInterval(intervalPin);
  }, [modalGenerarCodigo, codigoGenerado, rutaActiva, infoLineaActual]);

  useEffect(() => {
    let intervalo = null;
    if (modalGenerarCodigo && segundosExpiracion > 0) {
      intervalo = setInterval(() => setSegundosExpiracion((prev) => prev - 1), 1000);
    } else if (segundosExpiracion === 0) {
      clearInterval(intervalo);
    }
    return () => clearInterval(intervalo);
  }, [modalGenerarCodigo, segundosExpiracion]);

  const handleEsperarEnPunto = async () => {
    setParadaPedida(true);
    const puntoElegido = paraderoSeleccionado || rutaActiva?.origen || "Paradero cercano";

    try {
      await fetch(`${API_URL}/api/paradero/avisar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paradero: puntoElegido,
          linea: rutaActiva?.nombre || "Línea activa",
          requiereSilla: avisoMaleteroSilla
        })
      });
    } catch (_) {}
  };

  const handleAbrirGeneradorCodigo = async () => {
    const nuevoPin = Math.floor(1000 + Math.random() * 9000).toString();
    setCodigoGenerado(nuevoPin);
    setSegundosExpiracion(120);
    setModalGenerarCodigo(true);

    try {
      await fetch(`${API_URL}/api/rutpay/generar-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: nuevoPin,
          origen: paraderoSeleccionado || rutaActiva?.origen || "Origen",
          destino: rutaActiva?.nombre || "Ruta seleccionada",
          tarifa: rutaActiva?.tarifa || 1200,
          requiereSilla: avisoMaleteroSilla
        })
      });
    } catch (_) {}
  };

  const seleccionarRuta = (rutaObj, destinoTexto) => {
    if (!rutaObj) return;
    setRutaSeleccionada(rutaObj);
    if (rutaObj.id) {
      cambiarLineaActiva(rutaObj.id);
      cargarParaderosDeLinea(rutaObj);
    }
    const paraderosDisponibles = paraderosCache[rutaObj.id] || rutaObj.paraderos || [];
    if (paraderosDisponibles.length > 0) {
      setParaderoSeleccionado(paraderosDisponibles[0].nombre);
    }
    const nuevoReciente = {
      id: Date.now(),
      destino: destinoTexto || rutaObj.destino || rutaObj.vias || "Destino",
      linea: rutaObj.nombre
    };
    setRecientes([nuevoReciente, ...recientes.filter((r) => r.linea !== rutaObj.nombre)].slice(0, 5));
    setBuscadorActivo(false);
    setBusquedaTexto("");
    setTabActual("mapa");
    setEstadoSolicitud("INICIAL");
    setParadaPedida(false);
  };

  const toggleFavorito = (nombre) => {
    if (!nombre) return;
    if (favoritos.includes(nombre)) {
      setFavoritos(favoritos.filter((f) => f !== nombre));
    } else {
      setFavoritos([...favoritos, nombre]);
    }
  };

  const handleRegistro = (e) => {
    e.preventDefault();
    if (!formRegistro.correo || !formRegistro.password) return;
    setUsuario({ nombre: formRegistro.correo.split("@")[0], correo: formRegistro.correo });
    setModalAuth(false);
    setFormRegistro({ correo: "", password: "" });
  };

  const enviarSolicitudCabina = async () => {
    if (!paradaPedida) return;
    setEstadoSolicitud("ENVIADO");
    try {
      await fetch(`${API_URL}/api/viaje/solicitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origen: paraderoSeleccionado || rutaActiva?.origen || "Origen",
          destino: rutaActiva?.nombre || "Ruta seleccionada",
          metodoPago,
          tarifa: rutaActiva?.tarifa || 1200,
          requiereSilla: avisoMaleteroSilla
        })
      });
    } catch (e) {
      console.log("Error de red");
    }
  };

  const simularEscaneoSticker = async () => {
    setEscaneando(true);
    try {
      await fetch(`${API_URL}/api/viaje/solicitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origen: paraderoSeleccionado || rutaActiva?.origen || "Origen",
          destino: rutaActiva?.nombre || "Ruta seleccionada",
          metodoPago: "RUTPAY",
          tarifa: rutaActiva?.tarifa || 1200,
          requiereSilla: avisoMaleteroSilla
        })
      });
    } catch (e) {}

    setTimeout(() => {
      setEscaneando(false);
      setModalCamaraQR(false);
      setEstadoSolicitud("ENVIADO");
    }, 1000);
  };

  return (
    <div className="flex justify-center bg-[#F8FAFC] sm:bg-slate-900 min-h-[100dvh] sm:min-h-screen sm:py-4 select-none font-sans relative">
      <div className="w-full h-[100dvh] sm:w-[390px] sm:h-[844px] bg-[#F8FAFC] sm:rounded-[48px] sm:shadow-2xl flex flex-col justify-between overflow-hidden relative sm:border-[6px] sm:border-slate-700">
        <div className="hidden sm:flex absolute top-2 left-1/2 -translate-x-1/2 w-28 h-7 bg-black rounded-full z-50 items-center justify-between px-3">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900" />
          <div className="w-2.5 h-2.5 rounded-full bg-blue-950/60" />
        </div>

        {/* PANTALLA 1: INICIO (SCROLLBAR OCULTA PARA QUE EL BLOQUE VERDE CUBRA EL 100% DEL ANCHO) */}
        {tabActual === "inicio" && (
          <div className="flex-1 min-h-0 overflow-y-auto pb-24 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-full bg-[#2EA843] pt-12 pb-6 px-5 rounded-b-[36px] text-white shadow-sm relative">
              <div className="flex justify-between items-center mb-4">
                <img
                  src="/logo-conatacoch-2.png"
                  alt="CONATACOCH"
                  className="h-14 w-auto object-contain bg-white/95 px-2.5 py-1 rounded-2xl shadow-sm"
                />
                <button onClick={() => setModalAuth(true)} className="bg-white/20 hover:bg-white/30 text-white rounded-full px-3 py-1.5 text-[16px] font-bold flex items-center gap-1.5 transition">
                  <User className="w-5 h-5" />
                  {usuario ? usuario.nombre : "Ingresar"}
                </button>
              </div>

              <h1 className="text-[26px] font-black tracking-tight mb-4 leading-tight">¿A dónde vas hoy?</h1>

              <div className="relative">
                <div className="bg-white rounded-2xl p-2 pl-4 flex items-center shadow-sm text-slate-800">
                  <Search className="w-6 h-6 text-slate-400 mr-2" />
                  <input
                    type="text"
                    placeholder="Busca tu línea o destino..."
                    value={busquedaTexto}
                    onFocus={() => setBuscadorActivo(true)}
                    onChange={(e) => setBusquedaTexto(e.target.value)}
                    className="w-full text-[18px] font-semibold outline-none bg-transparent placeholder:text-slate-400"
                  />
                  {buscadorActivo ? (
                    <button onClick={() => { setBuscadorActivo(false); setBusquedaTexto(""); }} className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={() => detectarRegionAutomatica()} title="Actualizar mi GPS" className="w-11 h-11 rounded-xl bg-[#2EA843] flex items-center justify-center text-white shrink-0 active:scale-95 transition">
                      <MapPin className="w-5 h-5" />
                    </button>
                  )}
                </div>

                {buscadorActivo && (
                  <div className="absolute top-14 left-0 right-0 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-50 text-slate-800 max-h-72 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <span className="text-[11.5px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                      Rutas en {regionActual === "TODAS" ? "todas las regiones" : regionActual}
                    </span>
                    <div className="space-y-1.5">
                      {catalogoLineas.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 text-center">No hay rutas para este filtro.</p>
                      ) : (
                        catalogoLineas.slice(0, 30).map((ruta) => (
                          <div key={ruta.id} onClick={() => seleccionarRuta(ruta, ruta.destino)} className="p-2 hover:bg-slate-50 rounded-xl cursor-pointer flex justify-between items-center transition">
                            <div className="flex items-center gap-2 truncate pr-2">
                              <Car className="w-5 h-5 text-[#2EA843] shrink-0" />
                              <div className="truncate">
                                <h5 className="font-bold text-sm truncate">{ruta.nombre}</h5>
                                <p className="text-[13px] text-slate-400 truncate">{ruta.sentido || ruta.vias}</p>
                              </div>
                            </div>
                            <span className="text-[13px] font-bold text-[#2EA843] bg-emerald-50 px-2 py-0.5 rounded-lg shrink-0">
                              ${ruta.tarifa || 1200}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 mt-4 text-[15px] font-bold px-0.5">
                <div onClick={() => rutaActiva && seleccionarRuta(rutaActiva)} className="flex items-center gap-1.5 opacity-95 cursor-pointer hover:underline shrink-0">
                  <MapPin className="w-5 h-5" /> Explorar en mapa
                </div>

                {/* PÍLDORA DE UBICACIÓN DEL PASAJERO AGRANDADA */}
                <div className="w-48">
                  <CustomSelect
                    compact
                    value={regionActual}
                    onChange={(nuevaRegion) => {
                      setRegionActual(nuevaRegion);
                      if (nuevaRegion !== "TODAS") {
                        localStorage.setItem("conatacoch_region", nuevaRegion);
                      }
                    }}
                    buttonClassName="!py-1.5 !px-3.5 !text-[14px] !font-extrabold"
                    menuClassName="!w-64 !left-auto !right-0"
                    options={[
                      { value: "TODAS", label: "🇨🇱 Todo Chile (16 regiones)" },
                      ...regionesDisponibles.map((reg) => ({
                        value: reg.REGION,
                        label: comunaUsuario && reg.REGION === regionActual
                          ? `📍 ${comunaUsuario}`
                          : reg.REGION
                              .replace("Región Metropolitana de ", "")
                              .replace("Región de ", "")
                              .replace("Región del ", "")
                              .replace("Región ", "")
                      }))
                    ]}
                  />
                </div>
              </div>
            </div>

            <div className="px-5 mt-5">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h3 className="font-extrabold text-slate-800 text-[16px] leading-tight">Explorar</h3>
                  <p className="text-[14.5px] text-slate-400 font-medium">Recorridos registrados</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div onClick={() => setModalExplorar("lineas")} className="bg-[#FFF8EE] p-3.5 rounded-2xl cursor-pointer hover:shadow-sm active:scale-95 transition border border-amber-100/60">
                  <div className="flex justify-between items-start mb-2">
                    <span className="p-2 bg-amber-100/70 rounded-xl text-amber-700"><Car className="w-5 h-5" /></span>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-[15px]">Líneas activas</h4>
                  <span className="text-[13px] text-amber-600 font-semibold">{catalogoLineas.length} recorridos</span>
                </div>
                <div onClick={() => setModalExplorar("paraderos")} className="bg-[#F4F0FF] p-3.5 rounded-2xl cursor-pointer hover:shadow-sm active:scale-95 transition border border-purple-100/60">
                  <div className="flex justify-between items-start mb-2">
                    <span className="p-2 bg-purple-100/70 rounded-xl text-purple-700"><MapPin className="w-5 h-5" /></span>
                    <ChevronRight className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-[15px]">Tramos de ruta</h4>
                  <span className="text-[13px] text-purple-600 font-semibold">
                    {paraderosDeRuta.length > 2 ? `${paraderosDeRuta.length} puntos` : "Ver tramos"}
                  </span>
                </div>
                <div onClick={() => setModalExplorar("favoritos")} className="bg-[#FFF0F4] p-3.5 rounded-2xl cursor-pointer hover:shadow-sm active:scale-95 transition border border-pink-100/60">
                  <div className="flex justify-between items-start mb-2">
                    <span className="p-2 bg-pink-100/70 rounded-xl text-pink-700"><Star className="w-5 h-5" /></span>
                    <ChevronRight className="w-3.5 h-3.5 text-pink-400" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-[15px]">Favoritos</h4>
                  <span className="text-[13px] text-pink-500 font-semibold">{favoritos.length} guardadas</span>
                </div>
                <div onClick={() => setModalExplorar("recientes")} className="bg-[#F0FBF7] p-3.5 rounded-2xl cursor-pointer hover:shadow-sm active:scale-95 transition border border-emerald-100/60">
                  <div className="flex justify-between items-start mb-2">
                    <span className="p-2 bg-emerald-100/70 rounded-xl text-emerald-700"><RotateCcw className="w-5 h-5" /></span>
                    <ChevronRight className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-[15px]">Recientes</h4>
                  <span className="text-[13px] text-emerald-600 font-semibold">{recientes.length} consultas</span>
                </div>
              </div>
            </div>

            <div className="px-5 mt-5">
              <div className="flex justify-between items-center mb-3">
                <span className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  <MapPin className="w-5 h-5 text-[#2EA843]" /> Rutas cerca de ti
                </span>
                <span onClick={() => setModalExplorar("lineas")} className="text-sm text-[#2EA843] font-bold cursor-pointer hover:underline">
                  Ver todas ({catalogoLineas.length})
                </span>
              </div>

              {cargandoLineas ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="bg-white rounded-2xl p-3.5 border border-slate-100 animate-pulse flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-200" />
                        <div className="space-y-1.5">
                          <div className="h-3 w-28 bg-slate-200 rounded" />
                          <div className="h-2.5 w-40 bg-slate-100 rounded" />
                        </div>
                      </div>
                      <div className="h-6 w-14 bg-slate-100 rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : catalogoLineas.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No se encontraron rutas para esta región.</p>
              ) : (
                catalogoLineas.slice(0, 3).map((ruta) => (
                  <div key={ruta.id} onClick={() => seleccionarRuta(ruta)} className="bg-white rounded-2xl p-3.5 mb-2.5 shadow-sm border border-slate-100 flex items-center justify-between cursor-pointer active:scale-98 transition hover:border-emerald-300">
                    <div className="flex items-center gap-3 overflow-hidden pr-2">
                      <div className="w-10 h-10 rounded-xl bg-[#2EA843] text-white flex items-center justify-center font-bold shrink-0">
                        <Car className="w-5 h-5" />
                      </div>
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-extrabold text-slate-800 text-sm truncate">{ruta.nombre}</h4>
                          <span className="text-[13px] text-slate-500 font-bold shrink-0">a {ruta.distanciaKm || "0.4"} km</span>
                        </div>
                        <p className="text-[14px] text-slate-800 font-bold truncate">{ruta.sentido || `Hacia ${ruta.destino}`}</p>
                        <p className="text-[12.5px] text-slate-400 truncate">{ruta.vias}</p>
                        <p className="text-[14px] text-slate-600 font-medium mt-0.5">
                          Llega en {ruta.eta || "3 min"} ·{" "}
                          <strong className="text-[#2EA843] font-bold">
                            {ruta.id === lineaActivaId ? cuposActuales : 2} cupos libres
                          </strong>
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-black text-[#2EA843] bg-emerald-50 px-2.5 py-1 rounded-xl shrink-0">
                      ${ruta.tarifa || 1200}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* PANTALLA 2: MAPA EN VIVO */}
        {tabActual === "mapa" && (
          <div className="flex-1 min-h-0 relative flex flex-col justify-between overflow-hidden">
            <div className="absolute top-10 left-4 z-20">
              <button
                onClick={() => setTabActual("inicio")}
                className="w-11 h-11 rounded-full bg-white shadow-md flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full flex-1 min-h-0 bg-[#E5EAE8] relative overflow-hidden">
              <MapaConatacoch
                modo="pasajero"
                centroInicial={[
                  rutaActiva?.lon || coordsUsuario?.lon || -70.6521,
                  rutaActiva?.lat || coordsUsuario?.lat || -33.4912
                ]}
                zoom={14.5}
                seguirGpsUsuario={true}
                rutaCoords={[
                  [
                    (rutaActiva?.lon || coordsUsuario?.lon || -70.6521) - 0.008,
                    (rutaActiva?.lat || coordsUsuario?.lat || -33.4912) - 0.006
                  ],
                  [
                    rutaActiva?.lon || coordsUsuario?.lon || -70.6521,
                    rutaActiva?.lat || coordsUsuario?.lat || -33.4912
                  ],
                  [
                    (rutaActiva?.lon || coordsUsuario?.lon || -70.6521) + 0.009,
                    (rutaActiva?.lat || coordsUsuario?.lat || -33.4912) + 0.007
                  ]
                ]}
                vehiculos={[
                  {
                    patente: "JJ-BC-12",
                    conductor: "Conductor Demo 1",
                    lat: rutaActiva?.lat || coordsUsuario?.lat || -33.4912,
                    lon: rutaActiva?.lon || coordsUsuario?.lon || -70.6521,
                    estado: "En ruta",
                    cupos: rutaActiva?.cupos || cuposActuales
                  }
                ]}
              />
            </div>

            <div className="bg-white rounded-t-[36px] p-5 shadow-2xl z-30 border-t border-slate-100 max-h-[65%] overflow-y-auto shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />
              <div className="flex justify-between items-start mb-3">
                <div className="max-w-[250px]">
                  <span className="bg-[#2EA843] text-white text-[15px] font-black px-2 py-0.5 rounded-md inline-block mb-1">
                    {rutaActiva?.nombre || "Línea"}
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-sm leading-tight">
                    {rutaActiva?.sentido || "Recorrido"}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{rutaActiva?.vias || ""}</p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorito(rutaActiva?.nombre || "")}
                  title={
                    rutaActiva && favoritos.includes(rutaActiva.nombre)
                      ? "Quitar de favoritos"
                      : "Guardar en favoritos"
                  }
                  className={`p-2 rounded-2xl border transition active:scale-95 shrink-0 ${
                    rutaActiva && favoritos.includes(rutaActiva.nombre)
                      ? "bg-amber-50 border-amber-200 text-amber-400"
                      : "bg-slate-50 border-slate-200 text-slate-400 hover:text-amber-400"
                  }`}
                >
                  <Star
                    className={`w-5 h-5 ${
                      rutaActiva && favoritos.includes(rutaActiva.nombre) ? "fill-amber-400 text-amber-400" : ""
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center mb-5">
                <div className="bg-slate-50 py-2 rounded-2xl border border-slate-100">
                  <div className="text-[16px] font-black text-slate-800">{rutaActiva?.eta || "3 min"}</div>
                  <div className="text-[12px] uppercase tracking-wider text-slate-400 font-bold">LLEGADA</div>
                </div>
                <div className="bg-emerald-50 py-2 rounded-2xl border border-emerald-100">
                  <div className="text-[16px] font-black text-[#2EA843]">{rutaActiva?.cupos || cuposActuales} libres</div>
                  <div className="text-[12px] uppercase tracking-wider text-[#2EA843] font-bold">ASIENTOS</div>
                </div>
                <div className="bg-slate-50 py-2 rounded-2xl border border-slate-100">
                  <div className="text-[16px] font-black text-slate-800">${rutaActiva?.tarifa || 1200}</div>
                  <div className="text-[12px] uppercase tracking-wider text-slate-400 font-bold">TARIFA D.212</div>
                </div>
              </div>

              <div className="mb-5 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[12px] font-black uppercase tracking-wider text-slate-500">
                    RECORRIDO ({cargandoParaderos ? "Cargando..." : `${paraderosDeRuta.length} TRAMOS`})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      cargarParaderosDeLinea(rutaActiva);
                      setModalRecorridoCompleto(true);
                    }}
                    className="px-3 py-1 rounded-xl bg-[#2EA843] hover:bg-emerald-600 text-white text-sm font-extrabold shadow-sm transition"
                  >
                    Ver recorrido
                  </button>
                </div>

                <div className="relative pl-5 space-y-2.5 before:content-[''] before:absolute before:left-2 before:top-1.5 before:bottom-1.5 before:w-0.5 before:bg-[#2EA843]">
                  <div className="relative">
                    <span className="absolute -left-5 top-1 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#2EA843]" />
                    <span className="text-[12px] font-black text-slate-400 uppercase block">INICIO DE RUTA</span>
                    <p className="text-sm font-extrabold text-slate-800">{rutaActiva?.origen || "Origen"}</p>
                  </div>
                  <div className="relative">
                    <span className="absolute -left-5 top-1 w-2.5 h-2.5 rounded-full bg-[#2EA843]" />
                    <span className="text-[12px] font-black text-slate-400 uppercase block">FIN DE RUTA</span>
                    <p className="text-sm font-extrabold text-slate-800">{rutaActiva?.destino || "Destino"}</p>
                  </div>
                </div>
              </div>

              {estadoSolicitud === "INICIAL" ? (
                <>
                  <div onClick={() => toggleAvisoMaletero(!avisoMaleteroSilla)} className={`p-3 rounded-2xl border-2 transition-all duration-300 cursor-pointer flex items-center justify-between mb-3 shadow-sm select-none ${avisoMaleteroSilla ? "bg-emerald-50/70 border-[#2EA843] ring-2 ring-emerald-500/20" : "bg-slate-50 border-slate-200 hover:border-slate-300"}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xl font-bold shadow-sm transition-all duration-300 ${avisoMaleteroSilla ? "bg-[#2EA843] text-white scale-105" : "bg-white text-slate-600"}`}>♿</div>
                      <div>
                        <h5 className="font-extrabold text-slate-800 text-[14px] leading-tight">Viaje accesible (Maletero)</h5>
                        <p className="text-[15px] text-slate-400 mt-0.5">{avisoMaleteroSilla ? "Avisando a cabina" : "Avisar si llevas silla de ruedas"}</p>
                      </div>
                    </div>
                    <div className={`w-11 h-6 rounded-full transition-colors duration-300 p-0.5 flex items-center ${avisoMaleteroSilla ? "bg-[#2EA843] justify-end" : "bg-slate-300 justify-start"}`}>
                      <div className="w-5 h-5 rounded-full bg-white shadow-md transform transition-transform" />
                    </div>
                  </div>

                  <div className={`p-3.5 rounded-2xl border-2 mb-3 transition-all ${paradaPedida ? "bg-emerald-50 border-[#2EA843]" : "bg-amber-50/70 border-amber-300"}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[12px] font-black uppercase tracking-wider text-slate-600">
                        1. UBICACIÓN DE ABORDAJE
                      </span>
                      {paradaPedida && (
                        <span className="text-[13px] font-black text-[#2EA843] bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
                          ✓ Conductor avisado
                        </span>
                      )}
                    </div>

                    {!paradaPedida ? (
                      <>
                        {paraderosDeRuta.length > 0 ? (
                          <div className="mb-2.5">
                            <CustomSelect
                              value={paraderoSeleccionado}
                              onChange={(val) => setParaderoSeleccionado(val)}
                              buttonClassName="!rounded-xl !py-2.5 !px-3 !text-[14px] !border-slate-200"
                              options={paraderosDeRuta.map((p, idx) => ({
                                value: p.nombre,
                                label: `#${p.orden || idx + 1} [${p.sentido || "IDA"}] ${p.nombre}`
                              }))}
                            />
                          </div>
                        ) : (
                          <input
                            type="text"
                            placeholder="Indica tu punto de abordaje"
                            value={paraderoSeleccionado}
                            onChange={(e) => setParaderoSeleccionado(e.target.value)}
                            className="w-full text-[14px] font-bold text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5 mb-2.5 outline-none focus:border-[#2EA843]"
                          />
                        )}

                        <button
                          type="button"
                          onClick={handleEsperarEnPunto}
                          className="w-full bg-slate-900 hover:bg-slate-800 active:scale-98 text-white font-extrabold py-3 rounded-xl text-[16px] flex items-center justify-center gap-2 shadow transition"
                        >
                          <MapPin className="w-6 h-6 text-[#2EA843]" /> Esperar en este punto
                        </button>
                      </>
                    ) : (
                      <div className="flex justify-between items-center">
                        <div className="truncate pr-2">
                          <p className="font-extrabold text-[14px] text-emerald-950 truncate">{paraderoSeleccionado}</p>
                          <p className="text-[13px] text-emerald-700 font-medium">Conductor notificado de tu paradero...</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setParadaPedida(false)}
                          className="text-[14px] font-bold text-slate-500 underline shrink-0"
                        >
                          Cambiar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className={`transition-opacity duration-300 ${!paradaPedida ? "opacity-40 pointer-events-none select-none" : "opacity-100"}`}>
                    <div className="mb-3">
                      <span className="text-[12.5px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                        2. MÉTODO DE PAGO {!paradaPedida && "(Pide parada primero)"}
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button onClick={() => setMetodoPago("RUTPAY")} className={`py-2.5 px-3 rounded-2xl font-bold flex items-center justify-center gap-1.5 transition ${metodoPago === "RUTPAY" ? "bg-[#2EA843] text-[16px] text-white shadow-sm" : "bg-white border border-slate-200 text-[16px] text-slate-600"}`}>
                          <Smartphone className="w-6 h-9" /> RUTpay / QR
                        </button>
                        <button onClick={() => setMetodoPago("EFECTIVO")} className={`py-2.5 px-3 rounded-2xl font-bold flex items-center justify-center gap-1.5 transition ${metodoPago === "EFECTIVO" ? "bg-[#2EA843] text-[16px] text-white shadow-sm" : "bg-white border border-slate-200 text-[16px] text-slate-600"}`}>
                          <Banknote className="w-4 h-9" /> Efectivo
                        </button>
                      </div>
                    </div>

                    {metodoPago === "RUTPAY" ? (
                      <div>
                        <button onClick={() => setModalCamaraQR(true)} className="w-full bg-[#2EA843] hover:bg-emerald-600 active:scale-98 transition text-white font-extrabold py-3.5 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-[18px]">
                          <Camera className="w-4 h-9" /> Escanear QR del Colectivo
                        </button>
                        <div className="flex justify-center mt-2.5">
                          <button onClick={handleAbrirGeneradorCodigo} className="text-[17px] font-bold text-[#2EA843] hover:underline flex items-center gap-1.5">
                            <KeyRound className="w-5 h-5" /> ¿Falla tu cámara? Generar PIN
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-center">
                        <div className="flex items-center justify-center gap-1 text-amber-900 font-extrabold text-sm mb-2">
                          <Banknote className="w-6 h-6 text-amber-600" /> Confirmar Efectivo Directo
                        </div>
                        <button onClick={enviarSolicitudCabina} className="w-full bg-amber-500 hover:bg-amber-600 active:scale-98 transition text-white font-extrabold py-2.5 rounded-xl shadow text-[16px]">
                          Notificar Subida al Conductor
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : estadoSolicitud === "ENVIADO" ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center mt-2 animate-in slide-in-from-bottom">
                  <div className="text-amber-500 mb-2 flex justify-center">
                    <div className="w-10 h-10 rounded-full border-4 border-amber-400 border-t-transparent animate-spin" />
                  </div>
                  <h4 className="font-extrabold text-amber-900 text-[16.5px]">Esperando a Cabina...</h4>
                  <p className="text-[15px] text-amber-700 mt-1 font-medium">El chofer está validando el espacio y pago.</p>
                  <button onClick={() => { setEstadoSolicitud("INICIAL"); setParadaPedida(false); }} className="mt-4 text-sm font-bold text-amber-600 underline">
                    Cancelar Solicitud
                  </button>
                </div>
              ) : estadoSolicitud === "ACEPTADO" ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center mt-2 animate-in zoom-in">
                  <div className="text-[#2EA843] mb-2 flex justify-center">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <h4 className="font-extrabold text-emerald-900 text-[16.5px]">¡Viaje Confirmado!</h4>
                  <p className="text-[15px] text-emerald-700 mt-1 font-medium">Sube al colectivo, el chofer te ha aceptado.</p>
                </div>
              ) : (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-center mt-2 animate-in zoom-in">
                  <div className="text-rose-500 mb-2 flex justify-center">
                    <X className="w-10 h-10" />
                  </div>
                  <h4 className="font-extrabold text-rose-900 text-sm">Viaje Rechazado</h4>
                  <p className="text-[11px] text-rose-700 mt-1 font-medium">Vehículo lleno o rechazado. Por favor, espere al siguiente colectivo.</p>
                  <button onClick={() => { setEstadoSolicitud("INICIAL"); setParadaPedida(false); }} className="mt-4 text-xs font-bold text-rose-600 underline">
                    Intentar de nuevo
                  </button>
                </div>
              )}

              <div className="h-28 w-full shrink-0" />
            </div>
          </div>
        )}

        {/* PANTALLA 3: MIS VIAJES */}
        {tabActual === "mis_viajes" && (
          <div className="flex-1 min-h-0 flex flex-col p-5 pt-12 overflow-y-auto pb-24 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <h2 className="text-xl font-black text-slate-800 mb-1">Mis Viajes Realizados</h2>
            <p className="text-[16px] text-slate-400 mb-4">Comprobantes y abordajes registrados en CONATACOCH</p>
            <div className="space-y-3">
              {historialViajes.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Aún no tienes viajes registrados en esta sesión.</p>
              ) : (
                historialViajes.map((viaje) => (
                  <div key={viaje.id} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#2EA843] flex items-center justify-center font-bold">
                        <Car className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-[16px] text-slate-800">{viaje.linea}</h4>
                        <p className="text-[14px] text-slate-400 font-medium">{viaje.fecha} · Tramo {viaje.tramo}</p>
                        <span className={`inline-block mt-1 text-[12px] font-black px-2 py-0.5 rounded-md ${viaje.metodo === "RUTPAY" ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-700"}`}>
                          {viaje.metodo === "RUTPAY" ? "📱 RUTpay BancoEstado" : "💵 Efectivo al chofer"}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-slate-800">${viaje.monto}</span>
                      <span className="text-[14px] text-emerald-600 font-bold flex items-center gap-0.5 justify-end mt-1">
                        <Check className="w-5 h-5" /> Pagado
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* MODAL DE PERMISO GPS */}
        {mostrarModalGpsPermiso && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-5">
            <div className="bg-white rounded-3xl p-6 w-full max-w-xs shadow-2xl text-center animate-in zoom-in-95">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#2EA843] flex items-center justify-center mx-auto mb-3">
                <MapPin className="w-7 h-7" />
              </div>
              <h3 className="font-black text-lg text-slate-900">Activa tu ubicación GPS</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Para mostrarte los colectivos que pasan más cerca de tu calle y comuna en tiempo real, activa la ubicación en tu navegador.
              </p>
              <div className="flex gap-2 mt-5">
                <button
                  type="button"
                  onClick={() => setMostrarModalGpsPermiso(false)}
                  className="flex-1 py-3 rounded-2xl bg-slate-100 text-slate-600 font-bold text-xs"
                >
                  Más tarde
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMostrarModalGpsPermiso(false);
                    detectarRegionAutomatica();
                  }}
                  className="flex-1 py-3 rounded-2xl bg-[#2EA843] text-white font-black text-xs shadow-md"
                >
                  Activar GPS
                </button>
              </div>
            </div>
          </div>
        )}

        {/* POP-UP CON EL RECORRIDO COMPLETO */}
        {modalRecorridoCompleto && (
          <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-4 w-full max-w-[360px] max-h-[78vh] flex flex-col shadow-2xl">
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-black uppercase text-[#2EA843] block">
                    {rutaActiva?.region || "Región"}
                  </span>
                  <h3 className="font-black text-sm text-slate-800">
                    {rutaActiva?.nombre} · {rutaActiva?.vias || "Recorrido"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalRecorridoCompleto(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 overflow-y-auto flex-1 space-y-2 pr-1">
                {cargandoParaderos ? (
                  <p className="text-xs text-slate-400 text-center py-8">Cargando paraderos del recorrido...</p>
                ) : paraderosDeRuta.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Esta variante no tiene tramos registrados en RECORRIDO_PARADERO.
                  </p>
                ) : (
                  paraderosDeRuta.map((parada, idx) => (
                    <div
                      key={`${parada.codigo}-${parada.orden || idx}-${idx}`}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2"
                    >
                      <div className="text-[13px]">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="font-black text-slate-900">#{parada.orden || idx + 1}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11.5px] font-black ${
                              parada.sentido === "REGRESO"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {parada.sentido || "IDA"}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">{parada.codigo}</span>
                        </div>
                        <p className="font-bold text-slate-800 leading-snug">{parada.nombre}</p>
                      </div>
                      <span className="text-[13px] font-bold text-slate-500 shrink-0">{parada.tiempo}</span>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => setModalRecorridoCompleto(false)}
                className="mt-3 w-full bg-slate-900 text-white font-extrabold py-2.5 rounded-xl text-[16px]"
              >
                Cerrar recorrido
              </button>
            </div>
          </div>
        )}

        {/* MODAL 1: ESCANEAR QR */}
        {modalCamaraQR && (
          <div className="absolute inset-0 bg-black/80 z-50 flex flex-col justify-between p-6 animate-in fade-in">
            <div className="flex justify-between items-center text-white pt-6">
              <span className="text-xs font-bold">Escanear Sticker del Colectivo</span>
              <button onClick={() => setModalCamaraQR(false)} className="text-white"><X className="w-6 h-6" /></button>
            </div>
            <div className="flex flex-col items-center justify-center my-auto">
              <div className="w-60 h-60 border-2 border-[#2EA843] rounded-3xl relative flex items-center justify-center overflow-hidden bg-slate-900/60 shadow-2xl">
                <div className="absolute inset-x-0 h-1 bg-[#2EA843] animate-pulse" />
                <div className="text-center p-4">
                  <Camera className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
                  <p className="text-white text-[15px] font-bold leading-tight">Apunta al código QR pegado en cabina</p>
                  <span className="text-[13px] text-emerald-300 font-mono mt-1 block">{rutaActiva?.nombre || "Móvil"}</span>
                </div>
              </div>
              <p className="text-slate-400 text-sm text-center mt-4">{escaneando ? "Validando transacción RUTpay..." : "Enfoca el código para transferir"}</p>
            </div>
            <button onClick={simularEscaneoSticker} disabled={escaneando} className="w-full bg-[#2EA843] hover:bg-emerald-600 text-white font-extrabold py-3.5 rounded-2xl shadow-lg text-[17px]">
              {escaneando ? "Procesando con BancoEstado..." : "Capturar Código de Cabina"}
            </button>
          </div>
        )}

        {/* MODAL 2: GENERAR PIN */}
        {modalGenerarCodigo && (
          <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl text-center animate-in zoom-in-95">
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center gap-1.5 text-slate-800">
                  <KeyRound className="w-5 h-5 text-[#2EA843]" />
                  <h3 className="font-black text-xl">PIN de Respaldo Digital</h3>
                </div>
                <button onClick={() => setModalGenerarCodigo(false)} className="text-slate-400"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-[15px] text-slate-500 mb-3 text-center">Díctale estos <strong>4 dígitos</strong> al chofer para registrar tu RUTpay si la cámara no enfoca el QR:</p>
              <div className="bg-emerald-50 border-2 border-dashed border-[#2EA843] rounded-2xl py-4 my-2">
                <span className="text-4xl font-mono font-black text-slate-900 tracking-widest">{codigoGenerado}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-[15px] text-slate-400 font-semibold mb-3">
                <RotateCcw className="w-5 h-5 text-[#2EA843]" /> Válido por: <strong className="text-sm text-slate-700">{segundosExpiracion}s</strong>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleAbrirGeneradorCodigo} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-[17px] transition">Nuevo PIN</button>
                <button type="button" onClick={() => setModalGenerarCodigo(false)} className="flex-1 bg-[#2EA843] hover:bg-emerald-600 text-white font-black py-2.5 rounded-xl text-[17px] shadow-md transition">Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL EXPLORAR Y OTROS */}
        {modalExplorar && (
          <div className="absolute inset-0 bg-black/60 z-50 flex flex-col justify-end">
            <div className="bg-white rounded-t-[36px] p-5 max-h-[500px] overflow-y-auto animate-in slide-in-from-bottom">
              <div className="flex justify-between items-center mb-3 pb-2 border-b">
                <h3 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">
                  {modalExplorar === "lineas" && "Líneas Activas"}
                  {modalExplorar === "paraderos" && `Tramos · ${rutaActiva?.nombre || ""}`}
                  {modalExplorar === "favoritos" && "Tus Rutas Favoritas"}
                  {modalExplorar === "recientes" && "Búsquedas Recientes"}
                </h3>
                <button onClick={() => setModalExplorar(null)} className="p-1 rounded-full text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              {modalExplorar === "lineas" && (
                <div className="space-y-2">
                  {catalogoLineas.slice(0, 60).map((r) => (
                    <div key={r.id} onClick={() => { setModalExplorar(null); seleccionarRuta(r); }} className="p-3 bg-slate-50 hover:bg-emerald-50 rounded-2xl cursor-pointer flex justify-between items-center transition border border-slate-100">
                      <div className="truncate pr-2">
                        <h4 className="font-extrabold text-sm text-slate-800 truncate">{r.nombre}</h4>
                        <p className="text-[13px] text-slate-500 truncate">{r.sentido || r.vias}</p>
                      </div>
                      <span className="text-sm font-black text-[#2EA843] shrink-0">${r.tarifa || 1200}</span>
                    </div>
                  ))}
                </div>
              )}
              {modalExplorar === "paraderos" && (
                <div className="space-y-2">
                  {cargandoParaderos ? (
                    <p className="text-sm text-slate-400 text-center py-6">Cargando tramos...</p>
                  ) : paraderosDeRuta.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No hay tramos registrados para esta variante.</p>
                  ) : (
                    paraderosDeRuta.map((p, idx) => (
                      <div key={`${p.codigo}-${p.orden || idx}-${idx}`} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 truncate">
                          <MapPin className="w-4 h-4 text-purple-600 shrink-0" />
                          <div className="truncate">
                            <h4 className="font-extrabold text-sm text-slate-800 truncate">
                              #{p.orden || idx + 1} [{p.sentido || "IDA"}] {p.nombre}
                            </h4>
                            <p className="text-[11px] text-slate-400 font-medium">{p.codigo}</p>
                          </div>
                        </div>
                        <span className="text-[12.5px] font-bold text-slate-500 shrink-0">{p.tiempo}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
              {modalExplorar === "favoritos" && (
                <div className="space-y-2">
                  {favoritos.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">No tienes rutas guardadas.</p>
                  ) : (
                    favoritos.map((fav, i) => {
                      const matchRuta = catalogoLineas.find((r) => r.nombre === fav) || catalogoLineas[0];
                      return (
                        <div key={i} onClick={() => { setModalExplorar(null); matchRuta && seleccionarRuta(matchRuta); }} className="p-3 bg-pink-50/50 border border-pink-100 rounded-2xl cursor-pointer flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <Star className="w-4 h-4 text-pink-500 fill-pink-500" />
                            <h4 className="font-bold text-sm text-slate-800">{fav}</h4>
                          </div>
                          <ChevronRight className="w-4 h-4 text-pink-400" />
                        </div>
                      );
                    })
                  )}
                </div>
              )}
              {modalExplorar === "recientes" && (
                <div className="space-y-2">
                  {recientes.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">No hay búsquedas recientes.</p>
                  ) : (
                    recientes.map((rec) => {
                      const matchRuta = catalogoLineas.find((r) => r.nombre === rec.linea) || catalogoLineas[0];
                      return (
                        <div key={rec.id} onClick={() => { setModalExplorar(null); matchRuta && seleccionarRuta(matchRuta, rec.destino); }} className="p-3 bg-emerald-50/40 border border-emerald-100 rounded-2xl cursor-pointer flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <RotateCcw className="w-4 h-4 text-[#2EA843]" />
                            <div>
                              <h4 className="font-bold text-sm text-slate-800">{rec.destino}</h4>
                              <span className="text-[12.5px] text-slate-400">{rec.linea}</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-emerald-400" />
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL 4: PERFIL */}
        {modalAuth && (
          <div className="absolute inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h3 className="font-black text-xl text-slate-800">{usuario ? "Perfil del Pasajero" : "Crear Cuenta Pasajero"}</h3>
                  <p className="text-[15px] text-slate-400">Para guardar tus favoritos y ver viajes</p>
                </div>
                <button onClick={() => setModalAuth(false)} className="text-slate-400"><X className="w-5 h-5" /></button>
              </div>
              {usuario ? (
                <div className="text-center py-4">
                  <div className="w-16 h-16 bg-emerald-100 text-[#2EA843] rounded-full mx-auto flex items-center justify-center font-black text-xl mb-2">
                    {usuario.nombre.charAt(0).toUpperCase()}
                  </div>
                  <h4 className="font-black text-xl text-slate-800">{usuario.nombre}</h4>
                  <p className="text-sm text-slate-500 font-medium">{usuario.correo}</p>
                  <button onClick={() => { setUsuario(null); setModalAuth(false); }} className="mt-4 text-[16px] font-bold text-rose-600 underline">
                    Cerrar sesión
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRegistro} className="space-y-3 text-xs">
                  <div>
                    <label className="text-[15px] font-bold text-slate-500">Correo Electrónico:</label>
                    <input type="email" placeholder="correo@ejemplo.com" value={formRegistro.correo} onChange={(e) => setFormRegistro({ ...formRegistro, correo: e.target.value })} className="w-full border text-sm rounded-xl p-3.5 outline-none mt-3 focus:border-[#2EA843]" required />
                  </div>
                  <div>
                    <label className="text-[15px] font-bold text-slate-500">Contraseña:</label>
                    <input type="password" placeholder="Crea una contraseña segura" value={formRegistro.password} onChange={(e) => setFormRegistro({ ...formRegistro, password: e.target.value })} className="w-full border text-sm rounded-xl p-3.5 outline-none mt-3 focus:border-[#2EA843]" required />
                  </div>
                  <button type="submit" className="w-full bg-[#2EA843] hover:bg-emerald-600 text-white text-[16px] font-extrabold py-5 rounded-xl shadow-md mt-2 transition">
                    Registrarse y Continuar
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-100 px-6 py-2.5 flex justify-between items-center z-40">
          <button onClick={() => setTabActual("inicio")} className={`flex flex-col items-center gap-0.5 text-[15px] font-bold transition ${tabActual === "inicio" ? "text-[#2EA843]" : "text-slate-400"}`}>
            <div className="w-5 h-5 flex items-center justify-center">🏠</div>Inicio
          </button>
          <button onClick={() => { setTabActual("mapa"); setEstadoSolicitud("INICIAL"); setParadaPedida(false); }} className={`flex flex-col items-center gap-0.5 text-[15px] font-bold transition ${tabActual === "mapa" ? "text-[#2EA843]" : "text-slate-400"}`}>
            <div className="w-5 h-5 flex items-center justify-center">🗺️</div>Mapa
          </button>
          <button onClick={() => setTabActual("mis_viajes")} className={`flex flex-col items-center gap-0.5 text-[15px] font-bold transition ${tabActual === "mis_viajes" ? "text-[#2EA843]" : "text-slate-400"}`}>
            <div className="w-5 h-5 flex items-center justify-center">📋</div>Mis viajes
          </button>
          <button onClick={() => setModalAuth(true)} className="flex flex-col items-center gap-0.5 text-[15px] font-bold text-slate-400 hover:text-slate-600 transition">
            <div className="w-5 h-5 flex items-center justify-center">⚙️</div>Cuenta
          </button>
        </div>
      </div>
    </div>
  );
}