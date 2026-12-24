import React, { useEffect, useState } from "react";

export default function SplashScreen({
  subtitulo = "APP CONDUCTOR",
  onFinish,
  duracionMs = 2100
}) {
  const [desvaneciendo, setDesvaneciendo] = useState(false);

  useEffect(() => {
    // Inicia el fade-out suave 450ms antes de desmontar
    const timerFade = setTimeout(() => {
      setDesvaneciendo(true);
    }, Math.max(800, duracionMs - 450));

    const timerFin = setTimeout(() => {
      if (onFinish) onFinish();
    }, duracionMs);

    return () => {
      clearTimeout(timerFade);
      clearTimeout(timerFin);
    };
  }, [duracionMs, onFinish]);

  return (
    <div
      className={`absolute inset-0 z-[100] bg-white flex flex-col items-center justify-center px-6 overflow-hidden transition-all duration-500 ease-out ${
        desvaneciendo ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      <div className="anim-entrada-logo flex flex-col items-center">
        {/* LOGO VECTORIAL CONATACOCH CON COLECTIVO ANIMADO */}
        <svg
          width="240"
          height="110"
          viewBox="0 0 320 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
        >
          {/* Letra C verde gruesa fija */}
          <path
            d="M192 38C184 24 169 16 152 16C125 16 104 37 104 64C104 91 125 112 152 112C169 112 184 104 192 90"
            stroke="#16A34A"
            strokeWidth="22"
            strokeLinecap="butt"
          />

          {/* Estela verde de aceleración */}
          <g className="anim-estela" opacity="0">
            <rect x="118" y="60" width="28" height="3" rx="1.5" fill="#2EA843" />
            <rect x="112" y="67" width="36" height="3" rx="1.5" fill="#86EFAC" />
            <rect x="122" y="74" width="22" height="2.5" rx="1.25" fill="#2EA843" />
          </g>

          {/* Grupo del colectivo que rueda hacia la derecha */}
          <g className="anim-carro-rodando">
            {/* Antena / Letrero techo taxi colectivo */}
            <rect x="155" y="42" width="3" height="7" rx="1" fill="#0F172A" />
            <rect x="151" y="46" width="11" height="4" rx="1.5" fill="#0F172A" />

            {/* Carrocería negra */}
            <path
              d="M132 67C132 63 135 60 139 60H145L152 50H174L182 60H191C195 60 198 63 198 67V73C198 75 196 77 194 77H136C134 77 132 75 132 73V67Z"
              fill="#0F172A"
            />

            {/* Ventanas blancas */}
            <path d="M153 52.5H162V59.5H148.5L153 52.5Z" fill="#FFFFFF" />
            <path d="M164.5 52.5H172.5L177.5 59.5H164.5V52.5Z" fill="#FFFFFF" />

            {/* Franja lateral verde característica */}
            <rect x="145" y="62" width="36" height="7" rx="2" fill="#2EA843" />

            {/* Luz delantera amarilla al acelerar */}
            <circle cx="196.5" cy="65" r="2" fill="#FACC15" />

            {/* Rueda trasera */}
            <g className="anim-rueda">
              <circle cx="146" cy="77" r="7.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="146" cy="77" r="3" fill="#FFFFFF" />
              <line x1="146" y1="74" x2="146" y2="80" stroke="#0F172A" strokeWidth="1.2" />
            </g>

            {/* Rueda delantera */}
            <g className="anim-rueda">
              <circle cx="184" cy="77" r="7.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="184" cy="77" r="3" fill="#FFFFFF" />
              <line x1="184" y1="74" x2="184" y2="80" stroke="#0F172A" strokeWidth="1.2" />
            </g>
          </g>
        </svg>

        {/* Marca tipográfica */}
        <div className="text-[30px] font-black tracking-tight text-slate-950 leading-none -mt-2">
          conatacoch
        </div>

        {/* Subtítulo dinámico por vista */}
        <span className="text-[11px] font-extrabold tracking-[0.22em] text-blue-600 uppercase mt-4">
          {subtitulo}
        </span>
      </div>
    </div>
  );
}