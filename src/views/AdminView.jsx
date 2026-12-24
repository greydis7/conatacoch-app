import React, { useState, useEffect } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useTransport } from "../context/TransportContext";
import MapaConatacoch from "../components/MapaConatacoch";
import CustomSelect from "../components/CustomSelect";
import { 
  Car, Clock, DollarSign, Play, StopCircle, 
  Calendar, ChevronDown, Download, ChevronRight, ShieldAlert, 
  LayoutDashboard, Radio, Activity, Wallet, Bus, Settings,
  Battery, Menu, X, Users, Plus, Edit2, Trash2, FileCheck, ShieldCheck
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

const normalizarBusqueda = (valor) => limpiarTextoUI(valor)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim();

const formatearRutChileno = (valor) => {
  const limpio = String(valor || "")
    .replace(/[^0-9kK]/g, "")
    .toUpperCase()
    .slice(0, 9);

  if (limpio.length <= 1) return limpio;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  const cuerpoConPuntos = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cuerpoConPuntos}-${dv}`.slice(0, 12);
};

export default function AdminView() {
  const { flota = [], alertasSOS = [], resolverAlerta, autorizarInicioRuta, finalizarServicio } = useTransport();
  
  const [moduloActivo, setModuloActivo] = useState("panel");
  const [subModuloConductores, setSubModuloConductores] = useState("conductores");
  const [fechaSeleccionada, setFechaSeleccionada] = useState("2026-09-29");
  const [mostrarDatePicker, setMostrarDatePicker] = useState(false);
  const [lineaSeleccionada, setLineaSeleccionada] = useState("Línea 1024 - Centro");
  const [mostrarMenuLineas, setMostrarMenuLineas] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  // Alertas SOS sincronizadas en tiempo real desde el servidor
  const [alertasSOSServidor, setAlertasSOSServidor] = useState([]);

  useEffect(() => {
    const cargarAlertasSOS = async () => {
      try {
        const res = await fetch(`${API_URL}/api/sos/activas`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) setAlertasSOSServidor(data);
        }
      } catch (_) {}
    };

    cargarAlertasSOS();
    const timer = setInterval(cargarAlertasSOS, 2000);
    return () => clearInterval(timer);
  }, []);

  const alertasTotales = [
    ...alertasSOSServidor,
    ...alertasSOS.filter((local) => !alertasSOSServidor.some((srv) => srv.id === local.id))
  ];

  const handleResolverAlertaSOS = async (id) => {
    resolverAlerta(id);
    setAlertasSOSServidor((prev) => prev.filter((a) => a.id !== id));
    try {
      await fetch(`${API_URL}/api/sos/resolver/${id}`, { method: "POST" });
    } catch (_) {}
  };

  const [flotaMapa, setFlotaMapa] = useState([
    { patente: "JJ-BC-12", conductor: "Conductor Demo 1", lat: -33.4862, lon: -70.6508, estado: "En ruta", cupos: 2 },
    { patente: "KP-LN-45", conductor: "Conductor Demo 9", lat: -33.4795, lon: -70.6442, estado: "Demora", cupos: 1 },
    { patente: "DC-PQ-33", conductor: "Conductor Demo 10", lat: -33.4920, lon: -70.6580, estado: "En ruta", cupos: 3 },
    { patente: "BCRG-95", conductor: "Conductor Demo 11", lat: -33.4730, lon: -70.6390, estado: "En ruta", cupos: 0 }
  ]);

  useEffect(() => {
    const timer = setInterval(() => {
      setFlotaMapa((prev) =>
        prev.map((v, i) => ({
          ...v,
          lat: v.lat + (i % 2 === 0 ? 0.00035 : -0.00028),
          lon: v.lon + (i % 2 === 0 ? 0.00042 : 0.00031)
        }))
      );
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  const [conductores, setConductores] = useState([]);
  const [totalConductores, setTotalConductores] = useState(0);
  const [activosConductores, setActivosConductores] = useState(0);
  const [vehiculos, setVehiculos] = useState([]);
  const [totalVehiculos, setTotalVehiculos] = useState(0);
  const [cargandoTabla, setCargandoTabla] = useState(false);

  const [filtroBusqueda, setFiltroBusqueda] = useState("");
  const [busquedaDebounced, setBusquedaDebounced] = useState("");
  const [filtroLicencia, setFiltroLicencia] = useState("TODAS");
  const [paginaActual, setPaginaActual] = useState(1);
  const registrosPorPagina = 10;

  const [modalAbierto, setModalAbierto] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);

  const initialVehiculoState = {
    id: null,
    ppu: "",
    fechaIngresoRntok: "",
    marca: "",
    modelo: "",
    anoFabricacion: "",
    capacidad: 4,
    combustible: "GASOLINA",
    estadoVehiculo: "EN_GARITA",
    espacioMaletero: "S"
  };
  const [modalVehiculoAbierto, setModalVehiculoAbierto] = useState(false);
  const [modoEdicionVehiculo, setModoEdicionVehiculo] = useState(false);
  const [formVehiculo, setFormVehiculo] = useState(initialVehiculoState);

  const [lineas, setLineas] = useState([]);
  const [filtroBusquedaLinea, setFiltroBusquedaLinea] = useState("");
  const [modalLineaAbierto, setModalLineaAbierto] = useState(false);
  const [modoEdicionLinea, setModoEdicionLinea] = useState(false);
  
  const initialLineaState = {
    id: "", nombre: "", variante: "", flotaAsignada: 0, tarifa: 1200
  };
  const [formLinea, setFormLinea] = useState(initialLineaState);

  useEffect(() => {
    const timer = setTimeout(() => {
      setBusquedaDebounced(filtroBusqueda);
      setPaginaActual(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [filtroBusqueda]);

  useEffect(() => {
    setPaginaActual(1);
  }, [filtroLicencia, subModuloConductores]);

  useEffect(() => {
    cargarLineas();
    cargarConductores(1, "", "TODAS");
    cargarVehiculos(1, "");
  }, []);

  useEffect(() => {
    if (moduloActivo !== "conductores") return;
    if (subModuloConductores === "conductores") {
      cargarConductores(paginaActual, busquedaDebounced, filtroLicencia);
    } else {
      cargarVehiculos(paginaActual, busquedaDebounced);
    }
  }, [moduloActivo, subModuloConductores, paginaActual, busquedaDebounced, filtroLicencia]);

  const cargarConductores = async (page = 1, q = "", licencia = "TODAS") => {
    setCargandoTabla(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(registrosPorPagina),
        q,
        licencia
      });
      const response = await fetch(`${API_URL}/api/conductores?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        const lista = Array.isArray(data) ? data : (data.items || []);
        setConductores(lista);
        setTotalConductores(Array.isArray(data) ? lista.length : (data.total || 0));
        setActivosConductores(Array.isArray(data) ? lista.length : (data.activos || 0));
      }
    } catch (error) {
      console.error("Error conectando al servidor backend (Conductores):", error);
    } finally {
      setCargandoTabla(false);
    }
  };

  const cargarVehiculos = async (page = 1, q = "") => {
    setCargandoTabla(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(registrosPorPagina),
        q
      });
      const response = await fetch(`${API_URL}/api/admin/vehiculos?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        const lista = Array.isArray(data) ? data : (data.items || []);
        setVehiculos(lista);
        setTotalVehiculos(Array.isArray(data) ? lista.length : (data.total || 0));
      }
    } catch (error) {
      console.error("Error conectando al servidor backend (Vehículos):", error);
    } finally {
      setCargandoTabla(false);
    }
  };

  const cargarLineas = async () => {
    try {
      const response = await fetch(`${API_URL}/api/lineas`);
      if (response.ok) {
        const data = await response.json();
        setLineas(Array.isArray(data) ? data.map(l => ({
          ...l,
          nombre: limpiarTextoUI(l.nombre),
          variante: limpiarTextoUI(l.variante || l.vias)
        })) : []);
      }
    } catch (error) {
      console.error("Error conectando al servidor backend (Líneas):", error);
    }
  };

  const abrirModalCrearVehiculo = () => {
    setModoEdicionVehiculo(false);
    setFormVehiculo(initialVehiculoState);
    setModalVehiculoAbierto(true);
  };

  const abrirModalEditarVehiculo = (vehiculo) => {
    setModoEdicionVehiculo(true);
    setFormVehiculo({
      id: vehiculo.id,
      ppu: vehiculo.ppu || vehiculo.patente || "",
      fechaIngresoRntok: vehiculo.fechaIngresoRntok || "",
      marca: vehiculo.marca || "",
      modelo: vehiculo.modelo || "",
      anoFabricacion: vehiculo.anoFabricacion || "",
      capacidad: vehiculo.capacidad ?? 4,
      combustible: vehiculo.combustible || "GASOLINA",
      estadoVehiculo: vehiculo.estadoVehiculo || "EN_GARITA",
      espacioMaletero: vehiculo.espacioMaletero || "S"
    });
    setModalVehiculoAbierto(true);
  };

  const handleGuardarVehiculo = async (e) => {
    e.preventDefault();
    try {
      const url = modoEdicionVehiculo
        ? `${API_URL}/api/admin/vehiculos/${formVehiculo.id}`
        : `${API_URL}/api/admin/vehiculos`;
      const method = modoEdicionVehiculo ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formVehiculo)
      });
      const data = await res.json();

      if (!res.ok || data.ok === false) {
        alert(data.mensaje || "No se pudo guardar el vehículo.");
        return;
      }

      setModalVehiculoAbierto(false);
      cargarVehiculos(paginaActual, busquedaDebounced);
    } catch (error) {
      alert("Error de conexión con el servidor.");
    }
  };

  const handleEliminarVehiculo = async (id, ppu) => {
    if (!window.confirm(`¿Seguro que deseas eliminar el vehículo ${ppu} del padrón?`)) return;
    try {
      const res = await fetch(`${API_URL}/api/admin/vehiculos/${id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        alert(data.mensaje || "No se pudo eliminar el vehículo.");
        return;
      }
      cargarVehiculos(paginaActual, busquedaDebounced);
    } catch (error) {
      alert("Error de conexión al eliminar.");
    }
  };

  const descargarReporteLicenciasPDF = async () => {
    try {
      const response = await fetch(`${API_URL}/api/reportes/licencias-vencer`);
      const json = await response.json();
      const filas = Array.isArray(json.datos) ? json.datos : [];

      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.text("CONATACOCH - Licencias por Vencer a 30 Días", 14, 16);
      doc.setFontSize(9);
      doc.text(`Emitido: ${new Date().toLocaleString("es-CL")} · Total: ${filas.length}`, 14, 23);

      autoTable(doc, {
        startY: 28,
        head: [["RUT", "Conductor", "Clase", "Municipalidad", "Vencimiento", "Días"]],
        body: filas.map((c) => [
          c.RUT || "",
          limpiarTextoUI(c.NOMBRE_COMPLETO || ""),
          c.LICENCIA_CLASE || "",
          limpiarTextoUI(c.LICENCIA_COMUNA || ""),
          c.FECHA_VENCIMIENTO || "",
          String(c.DIAS_RESTANTES ?? "")
        ])
      });

      doc.save("reporte_licencias_vencer_30_dias.pdf");
    } catch (error) {
      alert("No se pudo generar el PDF de licencias. Verifica que el backend esté activo.");
    }
  };

  const descargarReporteVehiculosPDF = async () => {
    try {
      const response = await fetch(`${API_URL}/api/reportes/vehiculos-vencidos`);
      const json = await response.json();
      const filas = Array.isArray(json.datos) ? json.datos : [];

      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.text("CONATACOCH - Vehículos con Documentación Vencida", 14, 16);
      doc.setFontSize(9);
      doc.text(`Emitido: ${new Date().toLocaleString("es-CL")} · Total: ${filas.length}`, 14, 23);

      autoTable(doc, {
        startY: 28,
        head: [["Patente", "Marca / Modelo", "Permiso", "PRT", "SOAP", "Motivo"]],
        body: filas.map((v) => [
          v.PATENTE || "",
          limpiarTextoUI(`${v.MARCA || ""} ${v.MODELO || ""}`).trim(),
          v.PERMISO_VENC || "-",
          v.PRT_VENC || "-",
          v.SOAP_VENC || "-",
          v.MOTIVO_VENCIMIENTO || ""
        ])
      });

      doc.save("reporte_vehiculos_documentacion_vencida.pdf");
    } catch (error) {
      alert("No se pudo generar el PDF de vehículos vencidos. Verifica que el backend esté activo.");
    }
  };

  const initialFormState = {
    id: null,
    rut: "",
    nombre: "",
    comuna: "",
    direccion: "",
    fonoCelular: "",
    fonoFijo: "",
    fonoEmergencia: "",
    correo: "",
    fechaIncorporacion: "",
    licenciaClase: "A2",
    licenciaComuna: "",
    licenciaEmision: "",
    licenciaDuracion: 4,
    licenciaVencimiento: "",
    patente: "",
    marca: "",
    modelo: "",
    ano: "",
    combustible: "GASOLINA",
    prtPlanta: "",
    prtComuna: "",
    prtVencimiento: "",
    soapCompania: "",
    soapPrima: "",
    soapVencimiento: "",
    permisoVencimiento: "",
    estado: "ACTIVO"
  };

  const [formData, setFormData] = useState(initialFormState);

  const abrirModalCrear = () => {
    setModoEdicion(false);
    setFormData(initialFormState);
    setModalAbierto(true);
  };

  const abrirModalEditar = (conductor) => {
    setModoEdicion(true);
    setFormData({
      ...initialFormState,
      ...conductor,
      rut: formatearRutChileno(conductor.rut || "")
    });
    setModalAbierto(true);
  };

  const handleEliminarConductor = async (id) => {
    if (window.confirm("¿Seguro que desea dar de baja y desvincular este conductor del sistema CONATACOCH?")) {
      try {
        await fetch(`${API_URL}/api/conductores/${id}`, { method: 'DELETE' });
        setConductores(conductores.filter((c) => c.id !== id));
        setTotalConductores(prev => Math.max(0, prev - 1));
      } catch (error) {}
    }
  };

  const handleToggleEstado = async (id) => {
    const conductor = conductores.find(c => c.id === id);
    const nuevoEstado = conductor.estado === "ACTIVO" ? "INACTIVO" : "ACTIVO";
    try {
      await fetch(`${API_URL}/api/conductores/${id}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: nuevoEstado })
      });
      setConductores(conductores.map(c => (c.id === id ? { ...c, estado: nuevoEstado } : c)));
    } catch (error) {}
  };

  const handleGuardarForm = async (e) => {
    e.preventDefault();
    try {
      if (modoEdicion) {
        const res = await fetch(`${API_URL}/api/conductores/${formData.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (!res.ok || data.ok === false) {
          alert(data.mensaje || "No se pudo actualizar el conductor.");
          return;
        }
      } else {
        const res = await fetch(`${API_URL}/api/conductores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (!res.ok || data.ok === false) {
          alert(data.mensaje || "No se pudo guardar el conductor.");
          return;
        }
      }
      setModalAbierto(false);
      cargarConductores(paginaActual, busquedaDebounced, filtroLicencia);
      cargarVehiculos(1, "");
    } catch (error) {
      alert("Error de conexión con el servidor backend.");
    }
  };

  const indicePrimerRegistro = (paginaActual - 1) * registrosPorPagina;
  const indiceUltimoRegistro = indicePrimerRegistro + registrosPorPagina;
  const totalPaginas = Math.ceil(totalConductores / registrosPorPagina);
  const totalPaginasVehiculos = Math.ceil(totalVehiculos / registrosPorPagina);

  const [paginaLineas, setPaginaLineas] = useState(1);
  const lineasPorPagina = 15;

  useEffect(() => {
    setPaginaLineas(1);
  }, [filtroBusquedaLinea]);

  const lineasFiltradas = lineas.filter((l) => {
    const consulta = normalizarBusqueda(filtroBusquedaLinea);
    return (
      normalizarBusqueda(l.nombre).includes(consulta) ||
      normalizarBusqueda(l.variante).includes(consulta)
    );
  });

  const indiceUltimoLinea = paginaLineas * lineasPorPagina;
  const indicePrimerLinea = indiceUltimoLinea - lineasPorPagina;
  const lineasPaginadas = lineasFiltradas.slice(indicePrimerLinea, indiceUltimoLinea);
  const totalPaginasLineas = Math.ceil(lineasFiltradas.length / lineasPorPagina);

  const abrirModalCrearLinea = () => {
    setModoEdicionLinea(false);
    setFormLinea({ ...initialLineaState, id: Date.now().toString().slice(-4) });
    setModalLineaAbierto(true);
  };

  const abrirModalEditarLinea = (linea) => {
    setModoEdicionLinea(true);
    setFormLinea({ ...linea });
    setModalLineaAbierto(true);
  };

  const handleEliminarLinea = async (id) => {
    if (window.confirm("¿Estás seguro de eliminar este recorrido oficial del sistema?")) {
      try {
        await fetch(`${API_URL}/api/lineas/${id}`, { method: 'DELETE' });
        setLineas(lineas.filter((l) => l.id !== id));
      } catch (error) {}
    }
  };

  const handleGuardarLinea = async (e) => {
    e.preventDefault();
    try {
      if (modoEdicionLinea) {
        await fetch(`${API_URL}/api/lineas/${formLinea.id}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formLinea)
        });
        setLineas(lineas.map((l) => (l.id === formLinea.id ? formLinea : l)));
      } else {
        const res = await fetch(`${API_URL}/api/lineas`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formLinea)
        });
        const nuevaLinea = await res.json();
        setLineas([...lineas, nuevaLinea]);
      }
      setModalLineaAbierto(false);
    } catch (error) {}
  };

  const totalActivos = flota.filter((m) => m.estado === "En ruta").length;

  const navegarModulo = (mod) => {
    setModuloActivo(mod);
    setMenuMovilAbierto(false);
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F6F5] flex flex-col md:flex-row text-slate-800 font-sans select-none text-base">
      
      {/* ENCABEZADO MÓVIL */}
      <header className="md:hidden bg-white border-b border-slate-100 px-5 py-3.5 flex justify-between items-center sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <img
            src="/logo-conatacoch-2.png"
            alt="CONATACOCH"
            className="h-11 w-auto object-contain"
          />
          <span className="text-xs text-slate-500 font-bold">Administración Gremial</span>
        </div>

        <button 
          onClick={() => setMenuMovilAbierto(!menuMovilAbierto)}
          className="p-2.5 rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 transition"
        >
          {menuMovilAbierto ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* BARRA LATERAL AMPLIADA */}
      <aside className={`
        fixed md:static top-[61px] md:top-0 left-0 bottom-0 z-30
        w-72 bg-white border-r border-slate-100 flex flex-col justify-between p-6 shrink-0
        transition-transform duration-300 ease-in-out
        ${menuMovilAbierto ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0"}
      `}>
        <div>
          <div className="hidden md:flex flex-col items-start mb-8">
            <img
              src="/logo-conatacoch-2.png"
              alt="CONATACOCH"
              className="h-16 w-auto object-contain"
            />
            <span className="text-sm text-slate-500 font-semibold mt-1.5">
              Administración gremial
            </span>
          </div>

          <span className="text-xs font-black uppercase tracking-wider text-slate-400 block mb-3.5 px-3">
            NAVEGACIÓN PRINCIPAL
          </span>

          <nav className="space-y-1.5 text-[15px] font-bold">
            <button
              onClick={() => navegarModulo("panel")}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition ${
                moduloActivo === "panel" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" />
              Panel general
            </button>

            <button
              onClick={() => navegarModulo("conductores")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl transition ${
                moduloActivo === "conductores" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <Users className="w-5 h-5 shrink-0" />
                <span>Conductores y Autos</span>
              </div>
            </button>

            <button
              onClick={() => navegarModulo("monitoreo")}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition ${
                moduloActivo === "monitoreo" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Radio className="w-5 h-5 shrink-0" />
              Monitoreo de flota
            </button>

            <button
              onClick={() => navegarModulo("frecuencias")}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition ${
                moduloActivo === "frecuencias" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Activity className="w-5 h-5 shrink-0" />
              Control de frecuencias
            </button>

            <button
              onClick={() => navegarModulo("recaudacion")}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition ${
                moduloActivo === "recaudacion" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Wallet className="w-5 h-5 shrink-0" />
              Recaudación
            </button>

            <button
              onClick={() => navegarModulo("lineas")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl transition ${
                moduloActivo === "lineas" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <Bus className="w-5 h-5 shrink-0" />
                <span>Líneas y móviles</span>
              </div>
            </button>

            <button
              onClick={() => navegarModulo("config")}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition ${
                moduloActivo === "config" ? "bg-emerald-50/80 text-[#2EA843] shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Settings className="w-5 h-5 shrink-0" />
              Configuración
            </button>
          </nav>
        </div>

        <div className="space-y-4 mt-6">
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
            <h4 className="font-extrabold text-[16px] text-slate-800">¿Necesitas ayuda?</h4>
            <p className="text-sm text-slate-500 mt-1">Centro de soporte gremial</p>
            <button className="text-sm font-extrabold text-[#2EA843] flex items-center gap-1 mt-2.5 hover:underline">
              Contactar soporte <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between pt-3.5 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 text-[#2EA843] font-black text-[16px] flex items-center justify-center">
                DS
              </div>
              <div>
                <h5 className="font-extrabold text-[16px] text-slate-800 leading-tight">David Sing</h5>
                <span className="text-sm text-slate-500">Administrador Gremial</span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </div>
        </div>
      </aside>

      {menuMovilAbierto && (
        <div 
          onClick={() => setMenuMovilAbierto(false)} 
          className="md:hidden fixed inset-0 bg-black/40 z-20"
        ></div>
      )}

      <main className="flex-1 p-5 md:p-8 overflow-y-auto w-full">
        
        {/* BANNER DE ALERTAS SOS EN TIEMPO REAL */}
        {alertasTotales.length > 0 && (
          <div className="mb-6 space-y-3">
            {alertasTotales.map((a) => (
              <div
                key={a.id}
                className="bg-red-50 border-2 border-red-500 rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-lg animate-pulse"
              >
                <div className="flex items-center gap-3.5">
                  <ShieldAlert className="w-8 h-8 text-red-600 shrink-0" />
                  <div>
                    <h3 className="font-black text-red-900 text-base">
                      ¡ALERTA SOS {a.nivel}: Móvil #{a.patente} ({limpiarTextoUI(a.conductor)})!
                    </h3>
                    <p className="text-sm text-red-700 font-medium">Motivo: {a.tipo} — {a.detalle} ({a.hora})</p>
                  </div>
                </div>
                <button
                  onClick={() => handleResolverAlertaSOS(a.id)}
                  className="bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow transition shrink-0"
                >
                  Marcar Atendida
                </button>
              </div>
            ))}
          </div>
        )}

        {/* CABECERA SUPERIOR */}
        <div className="flex flex-col xl:flex-row xl:justify-between xl:items-center gap-4 mb-7">
          <div>
            <span className="text-sm font-black text-[#2EA843] uppercase tracking-wider block">OPERACIÓN DE FLOTA</span>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight mt-0.5">
              {moduloActivo === "panel" && "Panel de Control"}
              {moduloActivo === "conductores" && "Gestión de Conductores, Licencias y Vehículos"}
              {moduloActivo === "monitoreo" && "Monitoreo de Telemetría GPS"}
              {moduloActivo === "frecuencias" && "Control y Regulación de Frecuencias"}
              {moduloActivo === "recaudacion" && "Auditoría de Recaudación y Pagos"}
              {moduloActivo === "lineas" && "Gestión de Líneas y Vehículos"}
              {moduloActivo === "config" && "Configuración Gremial y Parámetros"}
            </h1>
            <p className="text-sm text-slate-500 font-medium mt-0.5">Supervisión en tiempo real bajo Decreto 212 MTT</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 relative">
            <div className="relative">
              <button
                onClick={() => { setMostrarDatePicker(!mostrarDatePicker); setMostrarMenuLineas(false); }}
                className="bg-white border border-slate-200 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition"
              >
                <Calendar className="w-4 h-4 text-slate-400" />
                <span>{fechaSeleccionada}</span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {mostrarDatePicker && (
                <div className="absolute left-0 lg:right-0 top-13 bg-white border border-slate-200 rounded-2xl p-4 shadow-xl z-50 w-64">
                  <span className="text-xs font-black uppercase text-slate-400 block mb-2">Seleccionar Fecha</span>
                  <input
                    type="date"
                    value={fechaSeleccionada}
                    onChange={(e) => { setFechaSeleccionada(e.target.value); setMostrarDatePicker(false); }}
                    className="w-full border rounded-xl p-2.5 text-sm font-bold text-slate-800 outline-none"
                  />
                </div>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => { setMostrarMenuLineas(!mostrarMenuLineas); setMostrarDatePicker(false); }}
                className="bg-white border border-slate-200 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition"
              >
                <span>{lineaSeleccionada.split(" - ")[0]}</span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {mostrarMenuLineas && (
                <div className="absolute left-0 lg:right-0 top-13 bg-white border border-slate-200 rounded-2xl p-2.5 shadow-xl z-50 w-72 max-h-80 overflow-y-auto">
                  <div className="space-y-1">
                    {lineas.slice(0, 40).map((linea) => (
                      <div
                        key={linea.id}
                        onClick={() => { setLineaSeleccionada(linea.nombre); setMostrarMenuLineas(false); }}
                        className="p-2.5 rounded-xl text-sm cursor-pointer hover:bg-slate-50 flex justify-between items-center"
                      >
                        <span className="font-bold">{limpiarTextoUI(linea.nombre)}</span>
                        <span className="text-xs bg-slate-100 px-2 py-0.5 rounded font-semibold">4 autos</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={descargarReporteLicenciasPDF}
              className="bg-amber-600 hover:bg-amber-700 text-white font-black text-sm px-4 py-2.5 rounded-2xl shadow-sm flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" /> PDF Licencias (30d)
            </button>

            <button
              type="button"
              onClick={descargarReporteVehiculosPDF}
              className="bg-rose-600 hover:bg-rose-700 text-white font-black text-sm px-4 py-2.5 rounded-2xl shadow-sm flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" /> PDF Vehículos Vencidos
            </button>

            <button 
              onClick={() => alert(`Exportando Hoja de Ruta MTT (${lineaSeleccionada})...`)}
              className="bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm px-4 py-2.5 rounded-2xl shadow-sm flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" /> Exportar
            </button>
          </div>
        </div>

        {/* MÓDULO: CONDUCTORES Y AUTOS */}
        {moduloActivo === "conductores" && (
          <div className="space-y-6">
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#2EA843] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Conductores Registrados</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                    {totalConductores} <span className="text-sm text-slate-400 font-medium">habilitados</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <FileCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Vehículos Cargados</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                    {totalVehiculos} <span className="text-sm text-slate-400 font-medium">en padrón</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Car className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">PRT / SOAP al Día</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                    {activosConductores} <span className="text-sm text-slate-400 font-medium">en orden</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSubModuloConductores("conductores")}
                    className={`px-5 py-2.5 rounded-2xl text-sm font-black transition flex items-center gap-2 ${
                      subModuloConductores === "conductores"
                        ? "bg-[#2EA843] text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    <Users className="w-4 h-4" /> Conductores ({totalConductores})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubModuloConductores("vehiculos")}
                    className={`px-5 py-2.5 rounded-2xl text-sm font-black transition flex items-center gap-2 ${
                      subModuloConductores === "vehiculos"
                        ? "bg-[#2EA843] text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    <Car className="w-4 h-4" /> Vehículos ({totalVehiculos})
                  </button>
                </div>

                {cargandoTabla && (
                  <span className="text-sm font-bold text-[#2EA843] animate-pulse">
                    Cargando registros...
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                <div className="flex flex-1 flex-col sm:flex-row items-center gap-3">
                  <input
                    type="text"
                    placeholder={
                      subModuloConductores === "conductores"
                        ? "Buscar por nombre, RUT o patente..."
                        : "Buscar por PPU, marca, modelo o combustible..."
                    }
                    value={filtroBusqueda}
                    onChange={(e) => setFiltroBusqueda(e.target.value)}
                    className="w-full sm:max-w-sm bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                  />

                  {subModuloConductores === "conductores" && (
                    <CustomSelect
                      value={filtroLicencia}
                      onChange={(val) => setFiltroLicencia(val)}
                      className="w-full sm:w-64"
                      buttonClassName="!bg-slate-50 !rounded-2xl !py-2.5 !px-4 !text-sm !font-bold !text-slate-700"
                      options={[
                        { value: "TODAS", label: "Todas las Licencias" },
                        { value: "A2", label: "Clase A2 (Taxis Colectivos)" },
                        { value: "A3", label: "Clase A3 (Buses / Ambulancias)" }
                      ]}
                    />
                  )}
                </div>

                {subModuloConductores === "conductores" ? (
                  <button
                    onClick={abrirModalCrear}
                    className="bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm px-5 py-3 rounded-2xl shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2 transition"
                  >
                    <Plus className="w-5 h-5" /> Nuevo Conductor y Vehículo
                  </button>
                ) : (
                  <button
                    onClick={abrirModalCrearVehiculo}
                    className="bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm px-5 py-3 rounded-2xl shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2 transition"
                  >
                    <Plus className="w-5 h-5" /> Nuevo Vehículo
                  </button>
                )}
              </div>
            </div>

            {subModuloConductores === "conductores" ? (
              <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-sm font-black uppercase tracking-wider text-slate-400">
                      <th className="pb-3.5">CONDUCTOR</th>
                      <th className="pb-3.5">CONTACTO & EMERGENCIA</th>
                      <th className="pb-3.5">LICENCIA PROFESIONAL</th>
                      <th className="pb-3.5">VEHÍCULO ASIGNADO</th>
                      <th className="pb-3.5">VIGENCIA PRT / SOAP</th>
                      <th className="pb-3.5">ESTADO</th>
                      <th className="pb-3.5 text-right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {conductores.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-4">
                          <div className="font-extrabold text-slate-900 text-[15px]">{limpiarTextoUI(c.nombre)}</div>
                          <div className="text-[15px] font-mono text-slate-500 mt-0.5">{c.rut}</div>
                          <div className="text-[15px] text-slate-400">{limpiarTextoUI(c.comuna)}</div>
                        </td>
                        <td className="py-4">
                          <div className="text-slate-700 text-[15px]">📱 {c.fonoCelular}</div>
                          <div className="text-rose-600 font-bold text-[15px] mt-0.5">🚨 {c.fonoEmergencia}</div>
                          <div className="text-slate-400 text-[15px]">{c.correo}</div>
                        </td>
                        <td className="py-4">
                          <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg font-black text-[15px] border border-blue-100">
                            Clase {c.licenciaClase}
                          </span>
                          <div className="text-[15px] text-slate-600 mt-1.5">Mun: {limpiarTextoUI(c.licenciaComuna)}</div>
                          <div className="text-[15px] text-amber-600 font-bold">Vence: {c.licenciaVencimiento}</div>
                        </td>
                        <td className="py-4">
                          <span className="font-mono bg-amber-100 text-amber-900 font-black px-2.5 py-1 rounded-lg text-[15px] border border-amber-200">
                            {c.patente}
                          </span>
                          <div className="text-slate-800 font-bold text-[15px] mt-1.5">{limpiarTextoUI(c.marca)} {limpiarTextoUI(c.modelo)}</div>
                          <div className="text-[15px] text-slate-400">
                            {c.combustible || "GASOLINA"} {c.ano ? `• Año ${c.ano}` : ""} • Cap: {c.capacidad || 4}
                          </div>
                        </td>
                        <td className="py-4 text-[15px] space-y-0.5">
                          <div>PRT: <span className="font-mono text-[#2EA843] font-bold">{c.prtVencimiento}</span></div>
                          <div>SOAP: <span className="font-mono text-blue-600 font-bold">{c.soapVencimiento}</span></div>
                          <div className="text-slate-400">{c.soapCompania}</div>
                        </td>
                        <td className="py-4">
                          <button
                            onClick={() => handleToggleEstado(c.id)}
                            className={`px-3 py-1.5 rounded-full text-[15px] font-black inline-flex items-center gap-1.5 transition ${
                              c.estado === "ACTIVO"
                                ? "bg-emerald-50 text-[#2EA843] border border-emerald-100"
                                : "bg-rose-50 text-rose-600 border border-rose-100"
                            }`}
                          >
                            ● {c.estado}
                          </button>
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => abrirModalEditar(c)}
                              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                              title="Editar conductor y vehículo"
                            >
                              <Edit2 className="w-6 h-6" />
                            </button>
                            <button
                              onClick={() => handleEliminarConductor(c.id)}
                              className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
                              title="Dar de baja"
                            >
                              <Trash2 className="w-6 h-6" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 px-2 border-t border-slate-100">
                  <span className="text-sm font-medium text-slate-500">
                    Mostrando <strong className="text-slate-900">{totalConductores === 0 ? 0 : indicePrimerRegistro + 1}</strong> a <strong className="text-slate-900">{Math.min(indiceUltimoRegistro, totalConductores)}</strong> de <strong className="text-slate-900">{totalConductores}</strong> conductores
                  </span>
                  
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => setPaginaActual(prev => Math.max(prev - 1, 1))}
                      disabled={paginaActual === 1}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Anterior
                    </button>
                    <span className="text-sm font-black text-[#2EA843] bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-100">
                      {paginaActual} / {totalPaginas || 1}
                    </span>
                    <button
                      onClick={() => setPaginaActual(prev => Math.min(prev + 1, totalPaginas))}
                      disabled={paginaActual === totalPaginas || totalPaginas === 0}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[920px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-black uppercase tracking-wider text-slate-400">
                      <th className="pb-3.5">PPU</th>
                      <th className="pb-3.5">FECHA INGRESO RNTOK</th>
                      <th className="pb-3.5">MARCA</th>
                      <th className="pb-3.5">MODELO</th>
                      <th className="pb-3.5">AÑO FABRICACIÓN</th>
                      <th className="pb-3.5">CAPACIDAD</th>
                      <th className="pb-3.5">COMBUSTIBLE</th>
                      <th className="pb-3.5">ESTADO</th>
                      <th className="pb-3.5 text-right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {vehiculos.map((v, idx) => (
                      <tr key={v.id || idx} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 font-mono font-black text-slate-900">{limpiarTextoUI(v.ppu || v.patente)}</td>
                        <td className="py-3.5 font-mono text-slate-600">{v.fechaIngresoRntok || "-"}</td>
                        <td className="py-3.5 font-bold text-slate-800">{limpiarTextoUI(v.marca)}</td>
                        <td className="py-3.5 text-slate-700">{limpiarTextoUI(v.modelo)}</td>
                        <td className="py-3.5 font-mono text-slate-700">{v.anoFabricacion || "-"}</td>
                        <td className="py-3.5 font-mono font-bold text-[#2EA843]">{v.capacidad ?? 4}</td>
                        <td className="py-3.5">
                          <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-bold">
                            {limpiarTextoUI(v.combustible) || "-"}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <span className={`px-3 py-1 rounded-full text-xs font-black ${
                            v.estadoVehiculo === "EN_RUTA"
                              ? "bg-emerald-50 text-[#2EA843]"
                              : v.estadoVehiculo === "MANTENCION"
                              ? "bg-rose-50 text-rose-600"
                              : "bg-amber-50 text-amber-700"
                          }`}>
                            {v.estadoVehiculo || "EN_GARITA"}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => abrirModalEditarVehiculo(v)}
                              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                              title="Editar vehículo"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarVehiculo(v.id, v.ppu || v.patente)}
                              className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
                              title="Eliminar vehículo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 px-2 border-t border-slate-100">
                  <span className="text-sm font-medium text-slate-500">
                    Mostrando <strong className="text-slate-900">{totalVehiculos === 0 ? 0 : indicePrimerRegistro + 1}</strong> a <strong className="text-slate-900">{Math.min(indiceUltimoRegistro, totalVehiculos)}</strong> de <strong className="text-slate-900">{totalVehiculos}</strong> vehículos
                  </span>
                  
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => setPaginaActual(prev => Math.max(prev - 1, 1))}
                      disabled={paginaActual === 1}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Anterior
                    </button>
                    <span className="text-sm font-black text-[#2EA843] bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-100">
                      {paginaActual} / {totalPaginasVehiculos || 1}
                    </span>
                    <button
                      onClick={() => setPaginaActual(prev => Math.min(prev + 1, totalPaginasVehiculos))}
                      disabled={paginaActual === totalPaginasVehiculos || totalPaginasVehiculos === 0}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* MODAL CREAR / EDITAR CONDUCTOR */}
            {modalAbierto && (
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
                <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl my-8 border border-slate-100">
                  <div className="flex justify-between items-center pb-3.5 border-b border-slate-100 mb-5">
                    <h3 className="font-black text-slate-900 text-lg">
                      {modoEdicion ? "Actualizar Registro de Conductor y Vehículo" : "Incorporar Conductor Oficial MTT"}
                    </h3>
                    <button 
                      type="button"
                      onClick={() => setModalAbierto(false)}
                      className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleGuardarForm} className="space-y-5">
                    <div>
                      <span className="text-xs font-black uppercase text-[#2EA843] block mb-2.5">
                        1. DATOS PERSONALES Y CONTACTO
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Nombre Completo *</label>
                          <input
                            type="text"
                            placeholder="Ej. Juan Pérez González"
                            required
                            value={formData.nombre}
                            onChange={(e) => setFormData({ ...formData, nombre: e.target.value.toUpperCase() })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">RUT (máx. 12 caracteres) *</label>
                          <input
                            type="text"
                            placeholder="Ej. 12.345.678-9"
                            maxLength={12}
                            required
                            value={formData.rut}
                            onChange={(e) => setFormData({ ...formData, rut: formatearRutChileno(e.target.value) })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-mono font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Fono Celular *</label>
                          <input
                            type="tel"
                            placeholder="Ej. +569 8765 4321"
                            required
                            value={formData.fonoCelular}
                            onChange={(e) => setFormData({ ...formData, fonoCelular: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Fono Emergencia *</label>
                          <input
                            type="tel"
                            placeholder="Ej. +569 1234 5678"
                            required
                            value={formData.fonoEmergencia}
                            onChange={(e) => setFormData({ ...formData, fonoEmergencia: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs text-slate-500 font-bold block mb-1">Correo Electrónico *</label>
                          <input
                            type="email"
                            placeholder="Ej. conductor@conatacoch.cl"
                            required
                            value={formData.correo}
                            onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-xs font-black uppercase text-[#2EA843] block mb-2.5">
                        2. LICENCIA PROFESIONAL (LEY DE TRÁNSITO)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Clase Licencia *</label>
                          <CustomSelect
                            value={formData.licenciaClase}
                            onChange={(val) => setFormData({ ...formData, licenciaClase: val })}
                            placeholder="Selecciona clase..."
                            buttonClassName="!bg-slate-50 !rounded-xl !p-3 !text-sm !font-bold"
                            options={[
                              { value: "A2", label: "Clase A2 (Colectivos)" },
                              { value: "A3", label: "Clase A3 (Buses / Taxis)" }
                            ]}
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Comuna Emisora *</label>
                          <input
                            type="text"
                            placeholder="Ej. San Miguel"
                            required
                            value={formData.licenciaComuna}
                            onChange={(e) => setFormData({ ...formData, licenciaComuna: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Vencimiento Licencia *</label>
                          <input
                            type="date"
                            required
                            value={formData.licenciaVencimiento}
                            onChange={(e) => setFormData({ ...formData, licenciaVencimiento: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <span className="text-xs font-black uppercase text-[#2EA843] block mb-2.5">
                        3. AUTOMÓVIL ASIGNADO, PRT Y SOAP
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Patente (PPU) *</label>
                          <input
                            type="text"
                            placeholder="Ej. BCRG95"
                            required
                            value={formData.patente}
                            onChange={(e) => setFormData({ ...formData, patente: e.target.value.toUpperCase() })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-mono font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Marca *</label>
                          <input
                            type="text"
                            placeholder="Ej. Toyota"
                            required
                            value={formData.marca}
                            onChange={(e) => setFormData({ ...formData, marca: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Modelo *</label>
                          <input
                            type="text"
                            placeholder="Ej. Yaris GLI 1.5"
                            required
                            value={formData.modelo}
                            onChange={(e) => setFormData({ ...formData, modelo: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div>
                          <label className="text-xs text-slate-500 font-bold block mb-1">Vencimiento PRT *</label>
                          <input
                            type="date"
                            required
                            value={formData.prtVencimiento}
                            onChange={(e) => setFormData({ ...formData, prtVencimiento: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs text-slate-500 font-bold block mb-1">Vencimiento SOAP *</label>
                          <input
                            type="date"
                            required
                            value={formData.soapVencimiento}
                            onChange={(e) => setFormData({ ...formData, soapVencimiento: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setModalAbierto(false)}
                        className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm rounded-xl shadow-md transition"
                      >
                        {modoEdicion ? "Actualizar Conductor" : "Guardar Conductor"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* MODAL CREAR / EDITAR VEHÍCULO */}
            {modalVehiculoAbierto && (
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
                <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl my-8 border border-slate-100">
                  <div className="flex justify-between items-center pb-3.5 border-b border-slate-100 mb-5">
                    <h3 className="font-black text-slate-900 text-lg">
                      {modoEdicionVehiculo ? "Editar Vehículo" : "Registrar Nuevo Vehículo"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModalVehiculoAbierto(false)}
                      className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleGuardarVehiculo} className="space-y-4 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Patente (PPU) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Ej. BCRG95"
                          value={formVehiculo.ppu}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, ppu: e.target.value.toUpperCase() })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Fecha Ingreso RNTOK</label>
                        <input
                          type="date"
                          value={formVehiculo.fechaIngresoRntok}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, fechaIngresoRntok: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Marca *</label>
                        <input
                          type="text"
                          required
                          placeholder="Ej. Toyota"
                          value={formVehiculo.marca}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, marca: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Modelo *</label>
                        <input
                          type="text"
                          required
                          placeholder="Ej. Yaris"
                          value={formVehiculo.modelo}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, modelo: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Año Fabricación *</label>
                        <input
                          type="number"
                          min="1950"
                          max="2030"
                          placeholder="Ej. 2022"
                          required
                          value={formVehiculo.anoFabricacion}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, anoFabricacion: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Capacidad (máx. 4) *</label>
                        <input
                          type="number"
                          min="1"
                          max="4"
                          placeholder="4"
                          required
                          value={formVehiculo.capacidad}
                          onChange={(e) => setFormVehiculo({ ...formVehiculo, capacidad: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono font-bold text-slate-800 outline-none focus:border-[#2EA843]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Combustible</label>
                        <CustomSelect
                          value={formVehiculo.combustible}
                          onChange={(val) => setFormVehiculo({ ...formVehiculo, combustible: val })}
                          buttonClassName="!bg-slate-50 !rounded-xl !p-3 !text-sm !font-bold"
                          options={[
                            { value: "GASOLINA", label: "GASOLINA" },
                            { value: "DIESEL", label: "DIESEL" },
                            { value: "HIBRIDO", label: "HÍBRIDO" },
                            { value: "ELECTRICO", label: "ELÉCTRICO" },
                            { value: "GAS", label: "GAS" }
                          ]}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1">Estado Operativo</label>
                        <CustomSelect
                          value={formVehiculo.estadoVehiculo}
                          onChange={(val) => setFormVehiculo({ ...formVehiculo, estadoVehiculo: val })}
                          buttonClassName="!bg-slate-50 !rounded-xl !p-3 !text-sm !font-bold"
                          options={[
                            { value: "EN_GARITA", label: "EN_GARITA" },
                            { value: "EN_RUTA", label: "EN_RUTA" },
                            { value: "DEMORA", label: "DEMORA" },
                            { value: "MANTENCION", label: "MANTENCIÓN" }
                          ]}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setModalVehiculoAbierto(false)}
                        className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-[#2EA843] hover:bg-emerald-600 text-white font-black rounded-xl shadow-md transition"
                      >
                        {modoEdicionVehiculo ? "Guardar Cambios" : "Crear Vehículo"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
        )}

        {/* MÓDULO: PANEL GENERAL */}
        {moduloActivo === "panel" && (
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#2EA843] flex items-center justify-center shrink-0">
                  <Car className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Vehículos activos</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                    {totalActivos} <span className="text-sm text-slate-400 font-medium">de 42</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#2EA843] flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Frecuencia promedio</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">5,6 min</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#2EA843] flex items-center justify-center shrink-0">
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Recaudación diaria</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">$456.000</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-bold uppercase block">Alertas activas</span>
                  <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">{alertasTotales.length}</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 mb-6">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2.5">
                    Seguimiento de flota
                    <span className="bg-emerald-50 text-[#2EA843] text-xs font-black px-3 py-1 rounded-full border border-emerald-100">
                      ● En vivo
                    </span>
                  </h2>
                  <p className="text-sm text-slate-400 font-medium mt-0.5">{lineaSeleccionada}</p>
                </div>
              </div>

              <div className="relative w-full h-[360px] md:h-[430px] rounded-2xl overflow-hidden border border-slate-100">
                <MapaConatacoch
                  modo="admin"
                  centroInicial={[-70.6508, -33.4862]}
                  zoom={13.5}
                  seguirGpsUsuario={false}
                  rutaCoords={[
                    [-70.665, -33.498],
                    [-70.658, -33.492],
                    [-70.6508, -33.4862],
                    [-70.6442, -33.4795],
                    [-70.635, -33.470]
                  ]}
                  vehiculos={flotaMapa}
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-5">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Control de Frecuencia</h2>
                  <p className="text-sm text-slate-400 font-medium">Despacho de Garita en vivo</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[650px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-sm font-black uppercase tracking-wider text-slate-400">
                      <th className="pb-3.5">MÓVIL</th>
                      <th className="pb-3.5">CONDUCTOR</th>
                      <th className="pb-3.5">SALIDA</th>
                      <th className="pb-3.5">OCUPACIÓN</th>
                      <th className="pb-3.5">ESTADO</th>
                      <th className="pb-3.5 text-right">GESTIÓN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {flota.map((movil) => (
                      <tr key={movil.patente} className="hover:bg-slate-50/80 transition">
                        <td className="py-4 font-extrabold text-slate-900 text-[15px]">{movil.patente}</td>
                        <td className="py-4 text-slate-700 text-[15px]">{limpiarTextoUI(movil.conductor)}</td>
                        <td className="py-4 text-slate-500 font-mono text-[15px]">{movil.salida}</td>
                        <td className="py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${movil.cupos === 0 ? "bg-[#E11D48]" : "bg-[#2EA843]"}`}
                                style={{ width: `${((4 - movil.cupos) / 4) * 100}%` }}
                              ></div>
                            </div>
                            <span className="text-[16px] font-extrabold text-slate-700">{4 - movil.cupos}/4</span>
                          </div>
                        </td>
                        <td className="py-4">
                          <span
                            className={`px-3 py-1 rounded-full text-sm font-black inline-flex items-center gap-1.5 ${
                              movil.estado === "En ruta"
                                ? "bg-emerald-50 text-[#2EA843]"
                                : movil.estado === "Demora"
                                ? "bg-amber-50 text-amber-600"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            ● {movil.estado}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          {movil.estado === "En garita" ? (
                            <button
                              onClick={() => autorizarInicioRuta(movil.patente)}
                              className="bg-[#2EA843] hover:bg-emerald-600 text-white font-extrabold text-sm px-3.5 py-2 rounded-xl shadow-sm inline-flex items-center gap-1.5 transition"
                            >
                              <Play className="w-6 h-6" /> Salida
                            </button>
                          ) : (
                            <button
                              onClick={() => finalizarServicio(movil.patente)}
                              className="bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-sm px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 transition"
                            >
                              <StopCircle className="w-6 h-6" /> Cierre
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: MONITOREO DE FLOTA */}
        {moduloActivo === "monitoreo" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">En línea</span>
                <div className="text-2xl font-black text-slate-900 mt-1">{totalActivos} terminales</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">Velocidad Promedio</span>
                <div className="text-2xl font-black text-slate-900 mt-1">34,2 km/h</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">Batería 12V</span>
                <div className="text-2xl font-black text-slate-900 mt-1">100% en carga</div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 overflow-x-auto">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">Telemetría de Cabina</h2>
              <table className="w-full text-left text-sm min-w-[560px]">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-black uppercase text-slate-400">
                    <th className="pb-3.5">Móvil</th>
                    <th className="pb-3.5">Conductor</th>
                    <th className="pb-3.5">Velocidad</th>
                    <th className="pb-3.5">Batería</th>
                    <th className="pb-3.5 text-right">GPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {flota.filter(m => m.estado === "En ruta").map(m => (
                    <tr key={m.patente} className="hover:bg-slate-50">
                      <td className="py-4 font-bold text-[15px]">{m.patente}</td>
                      <td className="py-4 text-[15px]">{limpiarTextoUI(m.conductor)}</td>
                      <td className="py-4 font-mono font-bold">38 km/h</td>
                      <td className="py-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                          <Battery className="w-4 h-4" /> 98%
                        </span>
                      </td>
                      <td className="py-4 text-right text-emerald-600 font-bold">● Activo</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MÓDULO: CONTROL DE FRECUENCIAS */}
        {moduloActivo === "frecuencias" && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-3 mb-5">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Cumplimiento D. 212 MTT</h2>
                  <p className="text-sm text-slate-400">Frecuencia mínima obligatoria por cartola</p>
                </div>
                <span className="bg-emerald-50 text-[#2EA843] px-3.5 py-1.5 rounded-xl text-sm font-black">
                  100% CUMPLIDO
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border">
                  <span className="text-xs text-slate-400 font-bold block">META MTT</span>
                  <div className="text-2xl font-black text-slate-800 mt-1">5,0 autos/h</div>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <span className="text-xs text-[#2EA843] font-bold block">ACTUAL EN RUTA</span>
                  <div className="text-2xl font-black text-[#2EA843] mt-1">5,6 autos/h</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border">
                  <span className="text-xs text-slate-400 font-bold block">INTERVALO</span>
                  <div className="text-2xl font-black text-slate-800 mt-1">10,7 min</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: RECAUDACIÓN */}
        {moduloActivo === "recaudacion" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">Total Diario</span>
                <div className="text-2xl font-black text-slate-900 mt-1">$456.000 CLP</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">RUTpay (60%)</span>
                <div className="text-2xl font-black text-blue-600 mt-1">$273.600 CLP</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <span className="text-xs text-slate-400 font-bold uppercase">Efectivo (40%)</span>
                <div className="text-2xl font-black text-emerald-600 mt-1">$182.400 CLP</div>
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: LÍNEAS Y MÓVILES */}
        {moduloActivo === "lineas" && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
              <div className="flex flex-1 items-center gap-3">
                <input
                  type="text"
                  placeholder="Buscar línea o variante (ej. 1024, Centro)..."
                  value={filtroBusquedaLinea}
                  onChange={(e) => setFiltroBusquedaLinea(e.target.value)}
                  className="w-full sm:max-w-md bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#2EA843]"
                />
              </div>

              <button
                onClick={abrirModalCrearLinea}
                className="bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm px-5 py-3 rounded-2xl shadow-md flex items-center justify-center gap-2 transition"
              >
                <Plus className="w-5 h-5" /> Agregar Línea
              </button>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {lineasPaginadas.map(linea => (
                  <div key={linea.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50 relative group">
                    <div className="flex justify-between items-start mb-1.5">
                      <span className="font-black text-base text-slate-900">{limpiarTextoUI(linea.nombre)}</span>
                      <span className="bg-emerald-100 text-[#2EA843] font-bold text-xs px-2.5 py-1 rounded-lg">
                        {linea.flotaAsignada || 4} Móviles
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{limpiarTextoUI(linea.variante)}</p>
                    
                    <div className="flex justify-between items-center mt-2.5 pt-2.5 border-t border-slate-200">
                      <span className="text-base font-black text-[#2EA843]">${linea.tarifa} CLP</span>
                      <div className="flex gap-1.5">
                        <button onClick={() => abrirModalEditarLinea(linea)} className="p-2 bg-slate-200/70 rounded-xl text-slate-600 hover:text-slate-800 hover:bg-slate-200 transition" title="Editar">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleEliminarLinea(linea.id)} className="p-2 bg-rose-50 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-100 transition" title="Eliminar">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {lineasFiltradas.length > lineasPorPagina && (
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 mt-4 px-2 border-t border-slate-100">
                  <span className="text-sm font-medium text-slate-500">
                    Mostrando <strong className="text-slate-900">{lineasFiltradas.length === 0 ? 0 : indicePrimerLinea + 1}</strong> a <strong className="text-slate-900">{Math.min(indiceUltimoLinea, lineasFiltradas.length)}</strong> de <strong className="text-slate-900">{lineasFiltradas.length}</strong> líneas
                  </span>
                  
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => setPaginaLineas(prev => Math.max(prev - 1, 1))}
                      disabled={paginaLineas === 1}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Anterior
                    </button>
                    <span className="text-sm font-black text-[#2EA843] bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-100">
                      {paginaLineas} / {totalPaginasLineas || 1}
                    </span>
                    <button
                      onClick={() => setPaginaLineas(prev => Math.min(prev + 1, totalPaginasLineas))}
                      disabled={paginaLineas === totalPaginasLineas || totalPaginasLineas === 0}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </div>

            {modalLineaAbierto && (
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
                <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl my-8 border border-slate-100">
                  <div className="flex justify-between items-center pb-3.5 border-b border-slate-100 mb-5">
                    <h3 className="font-black text-slate-900 text-lg">
                      {modoEdicionLinea ? "Editar Línea Oficial" : "Nueva Línea Oficial"}
                    </h3>
                    <button onClick={() => setModalLineaAbierto(false)} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <form onSubmit={handleGuardarLinea} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500">Nombre de la Línea:</label>
                      <input type="text" placeholder="Ej. Línea 1024 - Centro" required value={formLinea.nombre} onChange={(e) => setFormLinea({ ...formLinea, nombre: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 focus:border-[#2EA843] outline-none mt-1" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500">Recorrido o Variante:</label>
                      <input type="text" placeholder="Ej. Terminal Sur ↔ Plaza de Armas" required value={formLinea.variante} onChange={(e) => setFormLinea({ ...formLinea, variante: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 focus:border-[#2EA843] outline-none mt-1" />
                    </div>
                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="text-xs font-bold text-slate-500">Flota Autorizada:</label>
                        <input type="number" min="0" required value={formLinea.flotaAsignada} onChange={(e) => setFormLinea({ ...formLinea, flotaAsignada: parseInt(e.target.value) })} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 focus:border-[#2EA843] outline-none mt-1" />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500">Tarifa Fija (CLP):</label>
                        <input type="number" min="0" required value={formLinea.tarifa} onChange={(e) => setFormLinea({ ...formLinea, tarifa: parseInt(e.target.value) })} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold text-[#2EA843] focus:border-[#2EA843] outline-none mt-1" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                      <button type="button" onClick={() => setModalLineaAbierto(false)} className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition">Cancelar</button>
                      <button type="submit" className="px-6 py-2.5 bg-[#2EA843] hover:bg-emerald-600 text-white font-black text-sm rounded-xl shadow-md transition">Guardar Línea</button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MÓDULO: CONFIGURACIÓN */}
        {moduloActivo === "config" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm max-w-2xl">
            <h2 className="text-lg font-extrabold text-slate-900 mb-5">Parámetros Operativos</h2>
            <div className="space-y-4 text-base">
              <div className="flex justify-between items-center py-3 border-b">
                <span className="font-medium text-slate-700">Tarifa Diurna Base</span>
                <span className="font-mono font-bold bg-slate-100 px-3 py-1.5 rounded-xl text-sm">$1.200 CLP</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b">
                <span className="font-medium text-slate-700">Tolerancia de Retraso</span>
                <span className="font-mono font-bold bg-slate-100 px-3 py-1.5 rounded-xl text-sm">3 min</span>
              </div>
              <div className="flex justify-between items-center py-3">
                <span className="font-medium text-slate-700">Webhook BancoEstado</span>
                <span className="text-emerald-600 font-bold bg-emerald-50 px-3 py-1 rounded-xl text-sm">200 OK</span>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}