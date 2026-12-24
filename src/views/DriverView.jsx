import React, { useState, useEffect, useRef } from "react";
import { useTransport } from "../context/TransportContext";
import MapaConatacoch from "../components/MapaConatacoch";
import { 
  Plus, Minus, ArrowLeft, 
  ShieldAlert, KeyRound, Check, X, Navigation, Banknote, Lock, Mail, Menu, LogOut, Receipt, Smartphone, MapPin
} from "lucide-react";
import { API_URL } from "../config/api";

const limpiarTextoUI = (valor) => {
  if (valor === null || valor === undefined) return "";
  return String(valor)
    .replace(/Nﾚ@EZ/gi, "NUÑEZ")
    .replace(/NÑEZ/g, "NUÑEZ")
    .replace(/ﾚ@/g, "UÑ")
    .replace(/ﾁ/g, "Á")
    .replace(/ﾓ/g, "Ó")
    .replace(/([A-ZÁÉÍÓÚÑ])\^([A-ZÁÉÍÓÚÑ])/g, "$1Í$2")
    .replace(/PAST\/N/gi, "PASTÚN")
    .replace(/CORT\/S/gi, "CORTÚS")
    .replace(/COFR\/([A-ZÁÉÍÓÚÑ]|$)/gi, "COFRÉ$1")
    .replace(/([A-ZÁÉÍÓÚÑ])\/([A-ZÁÉÍÓÚÑ])/g, "$1É$2")
    .replace(/([A-ZÁÉÍÓÚ])\?([A-ZÁÉÍÓÚ])/g, "$1Ñ$2")
    .replace(/([A-Za-zÁÉÍÓÚáéíóú])\?([a-záéíóú])/g, "$1ñ$2")
    .replace(/\s+/g, " ")
    .trim();
};

// Genera un tono doble suave mediante Web Audio API cuando llega una solicitud de viaje
const reproducirTonoSolicitud = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const tocarNota = (frecuencia, inicio, duracion) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frecuencia, ctx.currentTime + inicio);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + inicio);
      gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + inicio + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inicio + duracion);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + inicio);
      osc.stop(ctx.currentTime + inicio + duracion);
    };

    tocarNota(659.25, 0, 0.18);     // Mi5
    tocarNota(880.0, 0.2, 0.28);     // La5
  } catch (_) {}
};

export default function DriverView() {
  const { 
    infoLineaActual, 
    cuposActuales, 
    avisoMaleteroSilla, 
    toggleAvisoMaletero, 
    ajustarAsientosManual, 
    reportarIncidente, 
    registrarAbordaje,
    finalizarServicio
  } = useTransport();

  const [conductorAutenticado, setConductorAutenticado] = useState(null);
  const [correoLogin, setCorreoLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [errorLogin, setErrorLogin] = useState("");
  const [validandoLogin, setValidandoLogin] = useState(false);

  const [subVista, setSubVista] = useState("cobros");
  const [menuHamburguesaAbierto, setMenuHamburguesaAbierto] = useState(false);
  const [finalizandoServicio, setFinalizandoServicio] = useState(false);
  const [pagosDelDia, setPagosDelDia] = useState([]);

  const [modalSOS, setModalSOS] = useState(false);
  const [modalManualAsientos, setModalManualAsientos] = useState(false);
  const [modalCodigoPIN, setModalCodigoPIN] = useState(false);
  
  const [pinDictado, setPinDictado] = useState("");
  const [errorPin, setErrorPin] = useState("");

  const [solicitudCabina, setSolicitudCabina] = useState(null);
  const [avisoParadero, setAvisoParadero] = useState(null);
  const ultimoAvisoIdRef = useRef(null);

  useEffect(() => {
    if (!avisoParadero) return;
    const timer = setTimeout(() => setAvisoParadero(null), 6500);
    return () => clearTimeout(timer);
  }, [avisoParadero]);

  const registrarPagoEnActividad = (metodo, monto, detalle) => {
    const nuevoPago = {
      id: Date.now() + Math.random(),
      hora: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      metodo,
      monto: Number(monto) || 1200,
      detalle: limpiarTextoUI(detalle || "Pasaje ruta")
    };
    setPagosDelDia((prev) => [nuevoPago, ...prev]);
  };

  const handleLoginConductor = async (e) => {
    e.preventDefault();
    setErrorLogin("");
    setValidandoLogin(true);

    const correoLimpio = correoLogin.trim().toLowerCase();
    const passLimpia = passwordLogin.trim();

    if (!correoLimpio || !passLimpia) {
      setErrorLogin("Ingresa tu correo y contraseña.");
      setValidandoLogin(false);
      return;
    }

    try {
      const resLogin = await fetch(`${API_URL}/api/conductor/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: correoLimpio, password: passLimpia })
      });

      const dataLogin = await resLogin.json().catch(() => ({}));

      if (resLogin.ok && dataLogin.ok && dataLogin.conductor) {
        const limpio = {
          ...dataLogin.conductor,
          nombre: limpiarTextoUI(dataLogin.conductor.nombre),
          patente: limpiarTextoUI(dataLogin.conductor.patente || "S/P"),
          linea: limpiarTextoUI(dataLogin.conductor.linea || "Línea 1024")
        };
        setConductorAutenticado(limpio);
        setPagosDelDia([]);
        setValidandoLogin(false);
        return;
      }

      if (resLogin.status === 401 || resLogin.status === 403) {
        setErrorLogin(dataLogin.mensaje || "Credenciales inválidas o cuenta inactiva.");
        setValidandoLogin(false);
        return;
      }

      const resLista = await fetch(`${API_URL}/api/conductores?q=${encodeURIComponent(correoLimpio)}&limit=5`);
      if (!resLista.ok) {
        setErrorLogin("No se pudo conectar con el servidor de conductores.");
        setValidandoLogin(false);
        return;
      }

      const respuestaLista = await resLista.json();
      const listaConductores = Array.isArray(respuestaLista)
        ? respuestaLista
        : (respuestaLista.items || []);

      const encontrado = listaConductores.find((c) => {
        const correoRegistrado = String(
          c.CORREO_ELECTRONICO || c.correo_electronico || c.correo || c.CORREO || ""
        ).trim().toLowerCase();
        return correoRegistrado === correoLimpio;
      });

      if (!encontrado) {
        setErrorLogin("Acceso denegado: este correo no pertenece a un conductor registrado por administración.");
        setValidandoLogin(false);
        return;
      }

      const claveDemo = import.meta.env.VITE_DEMO_PASSWORD;
      const claveOk = Boolean(claveDemo) && passLimpia === claveDemo;
      if (!claveOk) {
        setErrorLogin("Contraseña incorrecta.");
        setValidandoLogin(false);
        return;
      }

      const conductorNormalizado = {
        ...encontrado,
        nombre: limpiarTextoUI(encontrado.nombre || encontrado.NOMBRE_COMPLETO || "Conductor Oficial CONATACOCH"),
        patente: limpiarTextoUI(encontrado.patente || encontrado.PATENTE || "S/P"),
        linea: limpiarTextoUI(encontrado.linea || "Línea 1024")
      };
      setConductorAutenticado(conductorNormalizado);
      setPagosDelDia([]);
    } catch (err) {
      setErrorLogin("Error de conexión con el backend.");
    } finally {
      setValidandoLogin(false);
    }
  };

  const handleFinalizarServicio = async () => {
    if (!conductorAutenticado || finalizandoServicio) return;
    const confirmar = window.confirm(
      `¿Deseas finalizar tu servicio en el móvil #${patenteMovil}? Tu estado pasará a INACTIVO en el panel de Administración.`
    );
    if (!confirmar) return;

    setFinalizandoServicio(true);
    try {
      await fetch(`${API_URL}/api/conductor/finalizar-servicio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idConductor: conductorAutenticado.id,
          idVehiculo: conductorAutenticado.idVehiculo || null,
          patente: conductorAutenticado.patente
        })
      });

      if (finalizarServicio && conductorAutenticado.patente) {
        finalizarServicio(conductorAutenticado.patente);
      }
    } catch (err) {
      console.error("Error al notificar término de servicio:", err);
    } finally {
      setFinalizandoServicio(false);
      setMenuHamburguesaAbierto(false);
      setConductorAutenticado(null);
      setPasswordLogin("");
      setSubVista("cobros");
    }
  };

  // Escucha solicitudes de viaje (con sonido) y avisos temporales de pasajeros esperando en paradero
  useEffect(() => {
    if (!conductorAutenticado) return;
    const intervalo = setInterval(async () => {
      try {
        const [resSol, resAviso] = await Promise.all([
          fetch(`${API_URL}/api/viaje/pendiente`),
          fetch(`${API_URL}/api/paradero/aviso-activo`)
        ]);

        if (resSol.ok) {
          const data = await resSol.json();
          setSolicitudCabina(prev => {
            if (!data || !data.id_solicitud) return null;
            if (!prev || prev.id_solicitud !== data.id_solicitud) {
              reproducirTonoSolicitud();
              return data;
            }
            return prev;
          });
        }

        if (resAviso.ok) {
          const aviso = await resAviso.json();
          if (aviso?.id_aviso && aviso.id_aviso !== ultimoAvisoIdRef.current) {
            ultimoAvisoIdRef.current = aviso.id_aviso;
            if (aviso.requiereSilla) toggleAvisoMaletero(true);
            setAvisoParadero(aviso);
          }
        }
      } catch (err) {}
    }, 1500); 
    return () => clearInterval(intervalo);
  }, [conductorAutenticado]);

  if (!conductorAutenticado) {
    return (
      <div className="flex justify-center bg-[#F8FAFC] sm:bg-slate-900 min-h-[100dvh] sm:min-h-screen sm:py-4 select-none font-sans relative">
        <div className="w-full h-[100dvh] sm:w-[390px] sm:h-[844px] bg-[#F8FAFC] sm:rounded-[48px] sm:shadow-2xl flex flex-col justify-center px-6 overflow-hidden relative sm:border-[6px] sm:border-slate-700">
          <div className="hidden sm:flex absolute top-2 left-1/2 -translate-x-1/2 w-28 h-7 bg-black rounded-full z-50 items-center justify-between px-3">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-900"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-blue-950/60"></div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-100">
            <div className="flex flex-col items-center mb-6">
              <img
                src="/logo-conatacoch-inicio.png"
                alt="CONATACOCH"
                className="w-38 h-auto object-contain mb-3"
              />
              <h1 className="text-xl font-black text-slate-900">Ingreso Conductor</h1>
              <p className="text-sm text-slate-400 text-center mt-1">
                Acceso exclusivo para conductores registrados por administración
              </p>
            </div>

            <form onSubmit={handleLoginConductor} className="space-y-4">
              <div>
                <label className="text-sm font-bold text-slate-600 block mb-1">
                  Correo electrónico
                </label>
                <div className="flex items-center border border-slate-200 rounded-2xl px-3 py-2.5 bg-slate-50 focus-within:border-[#2EA843]">
                  <Mail className="w-5 h-5 text-slate-400 mr-2 shrink-0" />
                  <input
                    type="email"
                    required
                    placeholder="conductor@conatacoch.cl"
                    value={correoLogin}
                    onChange={(e) => setCorreoLogin(e.target.value)}
                    className="w-full text-sm font-semibold text-slate-800 bg-transparent outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-600 block mb-1">
                  Contraseña
                </label>
                <div className="flex items-center border border-slate-200 rounded-2xl px-3 py-2.5 bg-slate-50 focus-within:border-[#2EA843]">
                  <Lock className="w-5 h-5 text-slate-400 mr-2 shrink-0" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={passwordLogin}
                    onChange={(e) => setPasswordLogin(e.target.value)}
                    className="w-full text-sm font-semibold text-slate-800 bg-transparent outline-none"
                  />
                </div>
              </div>

              {errorLogin && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[13.5px] font-bold p-3 rounded-2xl">
                  {errorLogin}
                </div>
              )}

              <button
                type="submit"
                disabled={validandoLogin}
                className="w-full bg-[#2EA843] hover:bg-emerald-600 disabled:opacity-60 text-white font-black py-3 rounded-2xl shadow-md text-[17.5px] transition"
              >
                {validandoLogin ? "Validando..." : "Iniciar sesión"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const procesarAbordaje = async (aceptar) => {
    if (aceptar && cuposActuales > 0) {
      registrarAbordaje(solicitudCabina.metodoPago, solicitudCabina.tarifa, solicitudCabina.destino, solicitudCabina.requiereSilla);
      registrarPagoEnActividad(solicitudCabina.metodoPago || "RUTPAY", solicitudCabina.tarifa || tarifaActiva, solicitudCabina.destino);
      if (solicitudCabina.requiereSilla) toggleAvisoMaletero(true);
    } else if (aceptar && cuposActuales <= 0) {
      alert("No puedes aceptar, la capacidad máxima está llena.");
      return;
    }
    
    setSolicitudCabina(null);
    try {
      await fetch(`${API_URL}/api/viaje/responder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aceptar })
      });
    } catch (e) {}
  };

  // Envía la alerta SOS tanto al contexto local como al backend para que AdminView la reciba en tiempo real
  const handleEnviarSOS = async (nivel, tipo, detalle) => {
    reportarIncidente(nivel, tipo, detalle);
    setModalSOS(false);
    try {
      await fetch(`${API_URL}/api/sos/emitir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patente: conductorAutenticado?.patente || "S/P",
          conductor: conductorAutenticado?.nombre || "Conductor Oficial",
          nivel,
          tipo,
          detalle
        })
      });
    } catch (_) {}
  };

  const handleCobroEfectivoRapido = () => {
    if (cuposActuales <= 0) { alert("Capacidad completa: No quedan asientos disponibles."); return; }
    const monto = infoLineaActual?.tarifa || 1200;
    const destino = infoLineaActual?.sentido || "Centro";
    registrarAbordaje("EFECTIVO", monto, destino, false);
    registrarPagoEnActividad("EFECTIVO", monto, destino);
  };

  const presionarNumero = (num) => { if (pinDictado.length < 4) { setPinDictado(prev => prev + num); setErrorPin(""); } };
  const borrarNumero = () => setPinDictado(prev => prev.slice(0, -1));

  const validarPinPasajero = async () => {
    if (pinDictado.length !== 4) {
      setErrorPin("Debes ingresar los 4 números completos.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/rutpay/validar-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinDictado })
      });
      const data = await res.json();

      if (!res.ok || data.ok === false) {
        setErrorPin(data.mensaje || "PIN inválido.");
        return;
      }

      const monto = data.tarifa || infoLineaActual?.tarifa || 1200;
      const ok = registrarAbordaje("RUTPAY", monto, "Centro (PIN RUTpay)", data.requiereSilla || avisoMaleteroSilla);
      if (ok) {
        registrarPagoEnActividad("RUTPAY", monto, `PIN RUTpay #${pinDictado}`);
        setModalCodigoPIN(false);
        setPinDictado("");
      } else {
        alert("Vehículo lleno.");
      }
    } catch (_) {
      setErrorPin("Error al validar el PIN con BancoEstado.");
    }
  };

  const patenteMovil = limpiarTextoUI(conductorAutenticado?.patente || "S/P");
  const nombreConductor = limpiarTextoUI(conductorAutenticado?.nombre || "Conductor Oficial CONATACOCH");
  const lineaTexto = limpiarTextoUI(conductorAutenticado?.linea || infoLineaActual?.nombre?.split(" · ")[0] || "Línea 1024");
  const tarifaActiva = infoLineaActual?.tarifa || 1200;

  const totalRecaudadoDia = pagosDelDia.reduce((acc, p) => acc + p.monto, 0);
  const totalRutpayDia = pagosDelDia.filter((p) => p.metodo === "RUTPAY").reduce((acc, p) => acc + p.monto, 0);
  const totalEfectivoDia = pagosDelDia.filter((p) => p.metodo !== "RUTPAY").reduce((acc, p) => acc + p.monto, 0);

  return (
    <div className="flex justify-center bg-[#F8FAFC] sm:bg-slate-900 min-h-[100dvh] sm:min-h-screen sm:py-4 select-none font-sans relative">
      <div className="w-full h-[100dvh] sm:w-[390px] sm:h-[844px] bg-[#F8FAFC] sm:rounded-[48px] sm:shadow-2xl flex flex-col justify-between overflow-hidden relative sm:border-[6px] sm:border-slate-700">
        
        <div className="hidden sm:flex absolute top-2 left-1/2 -translate-x-1/2 w-28 h-7 bg-black rounded-full z-50 items-center justify-between px-3">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900"></div><div className="w-2.5 h-2.5 rounded-full bg-blue-950/60"></div>
        </div>

        {/* AVISO TEMPORAL DE PASAJERO ESPERANDO EN PARADERO */}
        {avisoParadero && !solicitudCabina && (
          <div className="absolute top-11 left-3.5 right-3.5 z-[65] animate-in slide-in-from-top duration-300">
            <div className="bg-slate-900/95 border border-amber-400/70 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-2.5 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 block">
                    Pasajero esperando en paradero
                  </span>
                  <p className="text-sm font-extrabold text-white truncate">
                    {avisoParadero.paradero}
                  </p>
                  {avisoParadero.requiereSilla && (
                    <span className="text-[11px] font-bold text-amber-200 block">
                      ♿ Requiere maletero libre
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAvisoParadero(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* MENÚ HAMBURGUESA DESLIZANTE */}
        {menuHamburguesaAbierto && (
          <div className="absolute inset-0 z-[80] flex">
            <div className="w-[305px] h-full bg-white shadow-2xl flex flex-col justify-between p-5 pt-12 animate-in slide-in-from-left duration-200">
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-[15px] font-black uppercase tracking-widest text-[#2EA843]">
                    MENÚ DE CABINA
                  </span>
                  <button
                    type="button"
                    onClick={() => setMenuHamburguesaAbierto(false)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="bg-[#2EA843] rounded-2xl p-3.5 text-white shadow-sm mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center font-black text-lg shrink-0">
                      {nombreConductor.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm leading-snug truncate">{nombreConductor}</h3>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="bg-white text-slate-900 font-mono font-black text-[13.5px] px-2 py-0.5 rounded-md">
                          {patenteMovil}
                        </span>
                        <span className="text-[13.5px] font-bold opacity-90 truncate">{lineaTexto}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-black text-[13.5px] uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Receipt className="w-6 h-6 text-[#2EA843]" /> Actividad del Día
                    </h4>
                    <span className="text-[13.5px] font-extrabold text-slate-400">
                      {pagosDelDia.length} {pagosDelDia.length === 1 ? "pago" : "pagos"}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 mb-3">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[13.5px] font-bold text-slate-500 uppercase">Total turno</span>
                      <span className="text-xl font-black text-[#2EA843]">
                        ${totalRecaudadoDia.toLocaleString("es-CL")}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-200 text-[13.5px]">
                      <div className="flex items-center justify-between bg-blue-50/70 px-2 py-1 rounded-lg">
                        <span className="font-bold text-blue-700">RUTpay</span>
                        <span className="font-black text-blue-900">${totalRutpayDia.toLocaleString("es-CL")}</span>
                      </div>
                      <div className="flex items-center justify-between bg-emerald-50/80 px-2 py-1 rounded-lg">
                        <span className="font-bold text-emerald-700">Efectivo</span>
                        <span className="font-black text-emerald-900">${totalEfectivoDia.toLocaleString("es-CL")}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {pagosDelDia.length === 0 ? (
                      <div className="text-center py-8 px-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        <p className="text-sm font-bold text-slate-500">Sin pagos registrados aún</p>
                        <p className="text-[13.5px] text-slate-400 mt-1">
                          Los cobros en efectivo, PIN digital y solicitudes aceptadas aparecerán aquí.
                        </p>
                      </div>
                    ) : (
                      pagosDelDia.map((pago) => (
                        <div
                          key={pago.id}
                          className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                pago.metodo === "RUTPAY"
                                  ? "bg-blue-100 text-blue-600"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {pago.metodo === "RUTPAY" ? (
                                <Smartphone className="w-6 h-6" />
                              ) : (
                                <Banknote className="w-6 h-6" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-slate-800 truncate">
                                {pago.detalle}
                              </div>
                              <div className="text-[13px] font-bold text-slate-400">
                                {pago.hora} · {pago.metodo}
                              </div>
                            </div>
                          </div>
                          <span className="font-black text-sm text-slate-900 shrink-0">
                            +${pago.monto.toLocaleString("es-CL")}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleFinalizarServicio}
                  disabled={finalizandoServicio}
                  className="w-full bg-rose-600 hover:bg-rose-700 active:scale-98 text-white font-black py-3.5 rounded-2xl shadow-md flex items-center justify-center gap-2 text-[17px] transition disabled:opacity-60"
                >
                  <LogOut className="w-6 h-6" />
                  {finalizandoServicio ? "Finalizando turno..." : "Finalizar Servicio"}
                </button>
              </div>
            </div>

            <div
              onClick={() => setMenuHamburguesaAbierto(false)}
              className="flex-1 bg-black/50 backdrop-blur-[1px]"
            />
          </div>
        )}

        {/* MODAL OSCURO DE SOLICITUD DE VIAJE (CON SONIDO AL APARECER) */}
        {solicitudCabina && (
          <div className="absolute inset-0 bg-black/80 z-[70] flex items-center justify-center p-4">
            <div className="bg-slate-900 border-2 border-[#2EA843] rounded-3xl p-6 w-full shadow-2xl text-white">
              <h3 className="text-[#2EA843] font-black uppercase mb-4 text-center tracking-widest text-[18px] animate-pulse">Solicitud de Viaje</h3>
              <div className="bg-slate-800 p-4 rounded-xl text-[16px] space-y-3 mb-5 border border-slate-700">
                <div className="flex justify-between"><span className="text-slate-400">Destino:</span><b className="truncate ml-2">{limpiarTextoUI(solicitudCabina.destino)}</b></div>
                <div className="flex justify-between"><span className="text-slate-400">Pago:</span><b className="text-blue-400">{solicitudCabina.metodoPago}</b></div>
                <div className="flex justify-between"><span className="text-slate-400">Tarifa:</span><b className="text-amber-400">${solicitudCabina.tarifa}</b></div>
                {solicitudCabina.requiereSilla && (<div className="bg-amber-500/20 text-amber-300 font-bold p-2 rounded-lg text-[16px] mt-2 text-center">♿ Requiere Maletero Libre</div>)}
              </div>
              <div className="flex gap-3">
                <button onClick={() => procesarAbordaje(false)} className="flex-1 bg-rose-600 hover:bg-rose-700 active:scale-95 transition text-white font-bold py-3.5 rounded-xl shadow-md">Rechazar</button>
                <button onClick={() => procesarAbordaje(true)} disabled={cuposActuales <= 0} className="flex-1 bg-[#2EA843] hover:bg-emerald-600 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3.5 rounded-xl shadow-lg">Aceptar</button>
              </div>
            </div>
          </div>
        )}

        {/* VISTA 1: COBROS Y ASIENTOS */}
        {subVista === "cobros" && (
          <div className="flex-1 flex flex-col justify-between p-4 pt-12 overflow-y-auto">
            <div className="bg-[#2EA843] rounded-3xl p-4 text-white shadow-md flex justify-between items-center gap-2 relative overflow-hidden">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMenuHamburguesaAbierto(true)}
                  title="Menú y Actividad"
                  className="p-2 rounded-xl bg-white/20 hover:bg-white/30 active:scale-95 text-white shrink-0 mt-0.5 transition"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-black uppercase tracking-widest opacity-90 block truncate">
                    CONATACOCH · {lineaTexto}
                  </span>
                  <h2 className="text-base font-extrabold flex items-center gap-1.5 mt-0.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shrink-0"></span>
                    <span className="truncate">Móvil #{patenteMovil}</span>
                  </h2>
                  <span className="text-[14px] opacity-90 block truncate">{nombreConductor}</span>
                </div>
              </div>

              <div className="relative shrink-0">
                <span className="absolute -inset-1 rounded-2xl bg-red-500 opacity-75 blur-sm animate-ping"></span>
                <button onClick={() => setModalSOS(true)} className="relative bg-gradient-to-br from-red-500 to-rose-700 hover:from-red-600 hover:to-rose-800 active:scale-95 text-white font-black px-5 py-5 rounded-2xl text-xs tracking-wider shadow-xl flex flex-col items-center justify-center border border-red-300/40">
                  <span className="text-[30px] font-black leading-tight drop-shadow">SOS</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 mt-2.5">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-[13px] font-black uppercase tracking-wider text-slate-400 block">ASIENTOS DISPONIBLES</span>
                  <div className="text-5xl font-black text-[#2EA843] leading-tight">{cuposActuales} <span className="text-slate-300 font-semibold text-5xl">/ 4</span></div>
                </div>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((num) => (<div key={num} className={`w-5 h-5 rounded-full transition-all duration-300 ${num > cuposActuales ? "bg-[#E11D48] shadow-sm shadow-rose-300" : "bg-[#2EA843] shadow-sm shadow-emerald-200"}`}></div>))}
                </div>
              </div>
              <p className="text-[14px] text-slate-400 mt-1.5 font-medium">Tarifa activa: <strong>${tarifaActiva} CLP</strong></p>
            </div>

            <div className="bg-white rounded-3xl p-3.5 shadow-sm border border-slate-100 mt-2.5 text-center flex flex-col items-center">
              <span className="text-[12px] font-black uppercase tracking-wider text-slate-400">RUTPAY · BANCOESTADO</span>
              <h3 className="font-extrabold text-slate-800 text-[15px] mt-0.5">Código QR en Cabina · {patenteMovil}</h3>
              <div className="p-2 bg-white rounded-xl my-1.5 shadow-sm border border-slate-200">
                <svg className="w-28 h-28" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="100" height="100" fill="white" /><rect x="6" y="6" width="26" height="26" fill="#1C1C1C" rx="4" /><rect x="11" y="11" width="16" height="16" fill="white" rx="2" /><rect x="15" y="15" width="8" height="8" fill="#1C1C1C" rx="1" /><rect x="68" y="6" width="26" height="26" fill="#1C1C1C" rx="4" /><rect x="73" y="11" width="16" height="16" fill="white" rx="2" /><rect x="77" y="15" width="8" height="8" fill="#1C1C1C" rx="1" /><rect x="6" y="68" width="26" height="26" fill="#1C1C1C" rx="4" /><rect x="11" y="73" width="16" height="16" fill="white" rx="2" /><rect x="15" y="77" width="8" height="8" fill="#1C1C1C" rx="1" /><rect x="38" y="8" width="6" height="6" fill="#1C1C1C" /><rect x="48" y="14" width="6" height="6" fill="#1C1C1C" /><rect x="56" y="8" width="6" height="6" fill="#1C1C1C" /><rect x="38" y="24" width="6" height="6" fill="#1C1C1C" /><rect x="48" y="28" width="6" height="6" fill="#1C1C1C" /><rect x="10" y="38" width="6" height="6" fill="#1C1C1C" /><rect x="22" y="42" width="6" height="6" fill="#1C1C1C" /><rect x="38" y="40" width="8" height="8" fill="#1C1C1C" /><rect x="52" y="40" width="8" height="8" fill="#1C1C1C" /><rect x="68" y="38" width="6" height="6" fill="#1C1C1C" /><rect x="80" y="42" width="6" height="6" fill="#1C1C1C" /><rect x="38" y="54" width="6" height="6" fill="#1C1C1C" /><rect x="48" y="58" width="6" height="6" fill="#1C1C1C" /><rect x="60" y="54" width="6" height="6" fill="#1C1C1C" /><rect x="38" y="68" width="6" height="6" fill="#1C1C1C" /><rect x="50" y="72" width="8" height="8" fill="#1C1C1C" /><rect x="66" y="68" width="6" height="6" fill="#1C1C1C" /><rect x="78" y="74" width="8" height="8" fill="#1C1C1C" /><rect x="42" y="84" width="6" height="6" fill="#1C1C1C" /><rect x="58" y="82" width="6" height="6" fill="#1C1C1C" /><rect x="74" y="84" width="6" height="6" fill="#1C1C1C" /><rect x="86" y="84" width="6" height="6" fill="#1C1C1C" />
                </svg>
              </div>
              <div className="w-full pt-4 border-t border-slate-100 flex items-center justify-center">
                <button onClick={() => { setPinDictado(""); setErrorPin(""); setModalCodigoPIN(true); }} className="border border-[#2EA843] bg-emerald-50/50 hover:bg-emerald-100 text-[#2EA843] font-bold text-[16px] px-4 py-2 rounded-xl transition flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" /> Validar PIN Digital
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-2.5">
              <button onClick={handleCobroEfectivoRapido} disabled={cuposActuales <= 0} className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-5 rounded-2xl shadow flex items-center justify-center gap-1.5 text-[16px] transition">
                <Banknote className="w-5 h-5" /> Efectivo (${tarifaActiva})
              </button>
              <button onClick={() => setModalManualAsientos(true)} className="bg-slate-800 hover:bg-slate-900 active:scale-95 text-white font-extrabold py-3 rounded-2xl shadow flex items-center justify-center gap-1 text-[16px] transition">
                Ajuste de Asientos
              </button>
            </div>

            <button onClick={() => setSubVista("navegacion")} className="w-full bg-[#2EA843] hover:bg-emerald-600 active:scale-98 transition text-white font-black py-5 rounded-2xl shadow-md mt-2 flex items-center justify-center gap-2 text-[17px]">
              Ver Mapa de Rutas y Desvíos
            </button>
          </div>
        )}

        {/* VISTA 2: NAVEGACIÓN */}
        {subVista === "navegacion" && (
          <div className="flex-1 flex flex-col justify-between relative bg-[#E5EAE8] overflow-hidden">
            <div className="absolute inset-0 z-0">
              <MapaConatacoch
                modo="conductor"
                centroInicial={[-70.6508, -33.4862]}
                zoom={15.5}
                seguirGpsUsuario={true}
                rutaCoords={[
                  [-70.662, -33.495],
                  [-70.655, -33.489],
                  [-70.6508, -33.4862],
                  [-70.642, -33.478]
                ]}
              />
            </div>

            <div className="relative z-20 pointer-events-none">
              <div className="bg-[#2EA843] pt-12 pb-4 px-5 rounded-b-3xl text-white shadow-md flex justify-between items-center gap-2 pointer-events-auto">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[18px] font-extrabold flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shrink-0"></span>
                    <span className="truncate">En Ruta — #{patenteMovil} ({lineaTexto})</span>
                  </h2>
                  <span className="text-[15px] opacity-90 font-medium block truncate">
                    {limpiarTextoUI(infoLineaActual?.variante || infoLineaActual?.sentido || "Recorrido oficial")}
                  </span>
                </div>
                <div className="relative shrink-0">
                  <span className="absolute -inset-1 rounded-2xl bg-red-500 opacity-75 blur-sm animate-ping"></span>
                  <button onClick={() => setModalSOS(true)} className="relative bg-gradient-to-br from-red-500 to-rose-700 text-white font-black px-5 py-5 rounded-2xl text-xs tracking-wider shadow-xl flex flex-col items-center justify-center">
                    <span className="text-[30px] font-black leading-tight">SOS</span>
                  </button>
                </div>
              </div>

              <div className="px-4 mt-3">
                <div className="bg-[#FFF8E6]/95 backdrop-blur-sm border border-amber-200 rounded-2xl p-3 shadow-md flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-xl shrink-0 shadow-sm">!</div>
                  <div>
                    <h4 className="font-extrabold text-amber-900 text-[15px]">Desvío de tránsito en Av. Matta</h4>
                    <p className="text-[13.5px] text-amber-700 font-medium">Tomar variante autorizada por calle Carmen</p>
                  </div>
                </div>
              </div>

              <div className="px-5 mt-2">
                <span className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[15px] font-black text-slate-800 shadow-sm border border-slate-200 inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#2EA843]"></span>Cupos: <strong className="text-[#2EA843]">{cuposActuales}/4 libres</strong>
                </span>
              </div>
            </div>

            <div className="bg-white rounded-t-[36px] p-5 shadow-2xl z-30 relative">
              <div className="flex justify-between items-center mb-3">
                <div>
                  <span className="text-[13px] font-black uppercase tracking-wider text-slate-400 block">PRÓXIMA PARADA OFICIAL</span>
                  <h3 className="text-xl font-black text-slate-800">Garita Sur</h3>
                </div>
                <span className="bg-emerald-50 text-[#2EA843] font-black text-[16px] px-3 py-1.5 rounded-full border border-emerald-100 flex items-center gap-1">
                  <Navigation className="w-4 h-4" /> ETA {infoLineaActual?.eta || "5 min"}
                </span>
              </div>
              <button onClick={() => setSubVista("cobros")} className="w-full bg-[#2EA843] hover:bg-emerald-600 active:scale-98 transition text-white font-extrabold py-4 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-[18.5px]">
                <ArrowLeft className="w-6 h-6" /> Ir a Cobros y Asientos
              </button>
            </div>
          </div>
        )}

        {/* MODAL VALIDAR PIN */}
        {modalCodigoPIN && (
          <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl text-center animate-in zoom-in-95">
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center gap-1.5 text-slate-800"><KeyRound className="w-5 h-5 text-[#2EA843]" /><h3 className="font-black text-xl">Validar PIN RUTpay</h3></div>
                <button onClick={() => setModalCodigoPIN(false)} className="text-slate-400"><X className="w-5 h-5" /></button>
              </div>
              <p className="text-[14px] text-slate-500 mb-3">Digita el código de 4 dígitos generado por el pasajero:</p>
              <div className="flex justify-center gap-3 my-2">
                {[0, 1, 2, 3].map((idx) => (<div key={idx} className={`w-16 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-black transition-all ${pinDictado[idx] ? "border-[#2EA843] bg-emerald-50 text-slate-900" : "border-slate-200 bg-slate-50 text-slate-300"} ${errorPin ? "border-red-400 bg-red-50" : ""}`}>{pinDictado[idx] || "•"}</div>))}
              </div>
              {errorPin && (<span className="text-[12px] text-red-500 font-bold block mb-1">{errorPin}</span>)}
              <div className="grid grid-cols-3 gap-2 mt-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (<button key={n} onClick={() => presionarNumero(String(n))} className="h-14 bg-slate-100 hover:bg-slate-200 active:scale-95 font-black text-slate-800 rounded-xl text-xl transition">{n}</button>))}
                <button onClick={borrarNumero} className="h-14 bg-slate-100 hover:bg-slate-200 font-bold text-slate-600 rounded-xl text-sm transition">Borrar</button>
                <button onClick={() => presionarNumero("0")} className="h-14 bg-slate-100 hover:bg-slate-200 font-black text-slate-800 rounded-xl text-xl transition">0</button>
                <button onClick={validarPinPasajero} className="h-14 bg-[#2EA843] hover:bg-emerald-600 active:scale-95 text-white font-bold rounded-xl flex items-center justify-center shadow"><Check className="w-7 h-7" /></button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL AJUSTE DE ASIENTOS */}
        {modalManualAsientos && (
          <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl text-center">
              <h3 className="font-black text-slate-800 text-xl">Ajuste Directo de Capacidad</h3>
              <p className="text-[18px] text-slate-400 mt-1 mb-4">Suma o resta cupos en cabina:</p>
              <div className="text-5xl font-black text-[#2EA843] mb-4">{cuposActuales} <span className="text-slate-300 text-5xl">/ 4</span></div>
              <div className="flex justify-center gap-4">
                <button onClick={() => ajustarAsientosManual(-1)} disabled={cuposActuales <= 0} className="w-16 h-14 rounded-2xl bg-[#E11D48] active:scale-95 text-white flex items-center justify-center font-black text-xl shadow disabled:opacity-40 transition"><Minus className="w-7 h-7" /></button>
                <button onClick={() => ajustarAsientosManual(1)} disabled={cuposActuales >= 4} className="w-16 h-14 rounded-2xl bg-[#2EA843] active:scale-95 text-white flex items-center justify-center font-black text-xl shadow disabled:opacity-40 transition"><Plus className="w-7 h-7" /></button>
              </div>
              <button onClick={() => setModalManualAsientos(false)} className="w-full mt-5 bg-slate-900 text-white font-bold py-4 rounded-xl text-xl">Cerrar</button>
            </div>
          </div>
        )}

        {/* MODAL SOS */}
        {modalSOS && (
          <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center gap-2 text-[#E11D48] mb-2">
                <ShieldAlert className="w-7 h-7" />
                <h3 className="font-black text-xl">Alerta de Emergencia</h3>
              </div>
              <p className="text-[15px] text-slate-500 mb-4">Selecciona el nivel de gravedad para la administración:</p>
              <div className="space-y-2">
                <button onClick={() => handleEnviarSOS("LEVE", "Falla Mecánica", "Pinchazo / Falla menor")} className="w-full text-left p-3 rounded-2xl border border-amber-200 bg-amber-50 hover:bg-amber-100 transition active:scale-98">
                  <div className="font-extrabold text-[17px] text-amber-900">🟡 Nivel 1: Leve / Asistencia</div><div className="text-[16px] text-amber-700">Falla mecánica / Desvío obligatorio</div>
                </button>
                <button onClick={() => handleEnviarSOS("CRITICO", "Pánico", "Asalto o emergencia médica")} className="w-full text-left p-3 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 transition active:scale-98">
                  <div className="font-extrabold text-[17px] text-rose-900">🔴 Nivel 2: Crítico / Pánico SOS</div><div className="text-[16px] text-rose-700">Asalto en curso / Emergencia grave</div>
                </button>
              </div>
              <button onClick={() => setModalSOS(false)} className="w-full mt-4 text-[17px] font-bold text-slate-400 py-2">Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}