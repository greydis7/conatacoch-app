import React, { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { LocateFixed } from "lucide-react";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || "";

export default function MapaConatacoch({
  modo = "pasajero", // "pasajero" | "conductor" | "admin"
  centroInicial = [-70.6508, -33.4862], // [lng, lat]
  zoom = 14,
  rutaCoords = [], // Array de [lng, lat] para dibujar la línea del recorrido
  paraderos = [], // Array de { nombre, lat, lon, orden }
  vehiculos = [], // Array de { patente, conductor, lat, lon, estado, cupos }
  seguirGpsUsuario = true,
  mostrarBotonGps = true,
  className = "w-full h-full"
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const fleetMarkersRef = useRef(new Map());
  const stopMarkersRef = useRef([]);
  const [ubicacionUsuario, setUbicacionUsuario] = useState(null);
  const [mapaListo, setMapaListo] = useState(false);
  const [rutaCallejera, setRutaCallejera] = useState([]);

  // 1. Inicializar instancia de Mapbox
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    if (!mapboxgl.accessToken) {
      console.warn("Falta VITE_MAPBOX_TOKEN en el archivo .env");
      return;
    }

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: modo === "conductor"
        ? "mapbox://styles/mapbox/navigation-day-v1"
        : "mapbox://styles/mapbox/streets-v12",
      center: centroInicial,
      zoom,
      pitch: modo === "conductor" ? 45 : 0,
      attributionControl: false
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("load", () => {
      map.addSource("ruta-linea", {
        type: "geojson",
        data: {
          type: "Feature",
          geometry: { type: "LineString", coordinates: [] }
        }
      });

      map.addLayer({
        id: "ruta-linea-borde",
        type: "line",
        source: "ruta-linea",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#14532d", "line-width": 8, "line-opacity": 0.25 }
      });

      map.addLayer({
        id: "ruta-linea-principal",
        type: "line",
        source: "ruta-linea",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#2EA843", "line-width": 5 }
      });

      setMapaListo(true);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      setMapaListo(false);
    };
  }, []);

  // 2. Rastreo GPS real del dispositivo (watchPosition)
  useEffect(() => {
    if (!seguirGpsUsuario || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = [pos.coords.longitude, pos.coords.latitude];
        setUbicacionUsuario(coords);

        if (!mapRef.current) return;

        if (!userMarkerRef.current) {
          const el = document.createElement("div");
          el.className = "relative flex items-center justify-center w-6 h-6";
          el.innerHTML = `
            <span class="absolute w-6 h-6 rounded-full bg-blue-500/30 animate-ping"></span>
            <span class="relative w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow-md"></span>
          `;
          userMarkerRef.current = new mapboxgl.Marker({ element: el })
            .setLngLat(coords)
            .setPopup(new mapboxgl.Popup({ offset: 15 }).setHTML("<b>Tu ubicación GPS</b>"))
            .addTo(mapRef.current);

          if (modo !== "admin") {
            mapRef.current.flyTo({ center: coords, zoom: 15, duration: 1200 });
          }
        } else {
          userMarkerRef.current.setLngLat(coords);
        }
      },
      (err) => {
        console.warn("GPS no disponible o sin permisos:", err.message);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [seguirGpsUsuario, modo]);

  // 3. Actualizar centro cuando cambia la ruta/región seleccionada
  useEffect(() => {
    if (!mapaListo || !mapRef.current) return;
    if (centroInicial && Array.isArray(centroInicial) && centroInicial.length === 2) {
      mapRef.current.flyTo({ center: centroInicial, zoom, duration: 900 });
    }
  }, [centroInicial[0], centroInicial[1], zoom, mapaListo]);

  // 4. Consultar ruta real calle por calle en Mapbox Directions API
  useEffect(() => {
    const coords = Array.isArray(rutaCoords)
      ? rutaCoords.filter((c) => Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]))
      : [];

    if (coords.length < 2 || !mapboxgl.accessToken) {
      setRutaCallejera(coords);
      return;
    }

    const controller = new AbortController();
    const waypoints = coords.slice(0, 25).map((c) => `${c[0]},${c[1]}`).join(";");
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${waypoints}?geometries=geojson&overview=full&access_token=${mapboxgl.accessToken}`;

    fetch(url, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        const geometriaReal = data?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(geometriaReal) && geometriaReal.length > 0) {
          setRutaCallejera(geometriaReal);
        } else {
          setRutaCallejera(coords);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setRutaCallejera(coords);
        }
      });

    return () => controller.abort();
  }, [JSON.stringify(rutaCoords)]);

  // 5. Dibujar trazado de la ruta por calles y paraderos
  useEffect(() => {
    if (!mapaListo || !mapRef.current) return;

    stopMarkersRef.current.forEach((m) => m.remove());
    stopMarkersRef.current = [];

    const source = mapRef.current.getSource("ruta-linea");
    if (source) {
      source.setData({
        type: "Feature",
        geometry: { type: "LineString", coordinates: rutaCallejera }
      });
    }

    (paraderos || []).forEach((p, idx) => {
      const lat = Number(p.lat);
      const lon = Number(p.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

      const el = document.createElement("div");
      el.className = "w-3 h-3 rounded-full bg-white border-2 border-[#2EA843] shadow cursor-pointer";
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([lon, lat])
        .setPopup(
          new mapboxgl.Popup({ offset: 12 }).setHTML(
            `<div style="font-size:11px;font-weight:700;color:#0f172a;">#${p.orden || idx + 1} ${p.nombre}</div>`
          )
        )
        .addTo(mapRef.current);
      stopMarkersRef.current.push(marker);
    });
  }, [rutaCallejera, paraderos, mapaListo]);

  // 6. Renderizar y mover vehículos en vivo (Flota en Admin / Colectivo en Pasajero)
  useEffect(() => {
    if (!mapaListo || !mapRef.current) return;

    const patentesActuales = new Set();

    (vehiculos || []).forEach((v) => {
      const lat = Number(v.lat);
      const lon = Number(v.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

      const key = v.patente || String(v.id);
      patentesActuales.add(key);

      const enDemora = v.estado === "Demora" || v.estado === "DEMORA";
      const bgBadge = enDemora ? "#f59e0b" : "#2EA843";

      if (fleetMarkersRef.current.has(key)) {
        fleetMarkersRef.current.get(key).setLngLat([lon, lat]);
      } else {
        const el = document.createElement("div");
        el.innerHTML = `
          <div style="background:${bgBadge};color:white;font-weight:900;font-size:10px;padding:3px 8px;border-radius:9999px;box-shadow:0 4px 10px rgba(0,0,0,0.25);border:2px solid white;display:flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer;">
            🚕 ${key}
          </div>
        `;
        const popupHtml = `
          <div style="font-size:11px;color:#0f172a;">
            <strong>Móvil ${key}</strong><br/>
            ${v.conductor ? `Conductor: ${v.conductor}<br/>` : ""}
            Estado: <b>${v.estado || "En ruta"}</b>
            ${v.cupos !== undefined ? `<br/>Cupos libres: <b>${v.cupos}/4</b>` : ""}
          </div>
        `;
        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([lon, lat])
          .setPopup(new mapboxgl.Popup({ offset: 14 }).setHTML(popupHtml))
          .addTo(mapRef.current);

        fleetMarkersRef.current.set(key, marker);
      }
    });

    for (const [key, marker] of fleetMarkersRef.current.entries()) {
      if (!patentesActuales.has(key)) {
        marker.remove();
        fleetMarkersRef.current.delete(key);
      }
    }
  }, [vehiculos, mapaListo]);

  const centrarEnMiGps = () => {
    if (!mapRef.current) return;
    if (ubicacionUsuario) {
      mapRef.current.flyTo({ center: ubicacionUsuario, zoom: 15.5, duration: 900 });
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const coords = [pos.coords.longitude, pos.coords.latitude];
        setUbicacionUsuario(coords);
        mapRef.current.flyTo({ center: coords, zoom: 15.5, duration: 900 });
      });
    }
  };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!mapboxgl.accessToken ? (
        <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center p-4 text-center">
          <p className="text-xs font-extrabold text-slate-700">Falta configurar VITE_MAPBOX_TOKEN en .env</p>
          <p className="text-[11px] text-slate-400 mt-1">Agrega tu token gratuito de Mapbox para activar el mapa GPS.</p>
        </div>
      ) : (
        <>
          <div ref={mapContainerRef} className="w-full h-full" />
          {mostrarBotonGps && (
            <button
              type="button"
              onClick={centrarEnMiGps}
              title="Centrar en mi ubicación GPS"
              className={`absolute right-2.5 z-20 bg-[#2EA843] hover:bg-emerald-600 text-white p-2.5 rounded-full shadow-lg border-2 border-white transition active:scale-95 ${
                modo === "conductor"
                  ? "bottom-44"
                  : modo === "pasajero"
                  ? "bottom-24"
                  : "bottom-24"
              }`}
            >
              <LocateFixed className={modo === "admin" ? "w-6 h-6 text-white" : "w-7 h-7 text-white"} />
            </button>
          )}
        </>
      )}
    </div>
  );
}