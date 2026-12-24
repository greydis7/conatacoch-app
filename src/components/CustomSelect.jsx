import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = "Seleccionar...",
  className = "",
  buttonClassName = "",
  menuClassName = "",
  compact = false
}) {
  const [abierto, setAbierto] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickFuera = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, []);

  const opcionSeleccionada = options.find((opt) => String(opt.value) === String(value));

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 text-left transition outline-none ${
          compact
            ? "bg-white/20 hover:bg-white/30 text-white rounded-full px-3 py-1 text-xs font-extrabold"
            : "bg-white border border-slate-200 hover:border-[#2EA843] focus:border-[#2EA843] rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm"
        } ${buttonClassName}`}
      >
        <span className="truncate">
          {opcionSeleccionada ? opcionSeleccionada.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            abierto ? "rotate-180" : ""
          } ${compact ? "text-white" : "text-slate-400"}`}
        />
      </button>

      {abierto && (
        <div
          className={`absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-[90] max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-150 ${menuClassName}`}
        >
          {options.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-400 text-center font-medium">
              Sin opciones disponibles
            </div>
          ) : (
            options.map((opt) => {
              const activo = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setAbierto(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition ${
                    activo
                      ? "bg-emerald-50/90 text-[#2EA843] font-extrabold"
                      : "text-slate-700 font-semibold hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {activo && <Check className="w-4 h-4 text-[#2EA843] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}