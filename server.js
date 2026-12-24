process.env.NLS_LANG = 'AMERICAN_AMERICA.AL32UTF8';

// Carga las variables del archivo .env (no se sube a GitHub)
try { process.loadEnvFile(); } catch (_) {}

import express from 'express';
import cors from 'cors';
import oracledb from 'oracledb';
import mongoose from 'mongoose';
import crypto from 'crypto';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

function repararTextoGeneral(valor) {
  if (valor === null || valor === undefined) return "";
  let texto = String(valor);

  if (/Ã[\u0080-\u00FF]|Â[\u0080-\u00FF]/.test(texto)) {
    try {
      const decodificado = Buffer.from(texto, "latin1").toString("utf8");
      if (!decodificado.includes("\uFFFD")) {
        texto = decodificado;
      }
    } catch (_) {}
  }

  return texto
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
    .replace(/Pe\?aflor/gi, (m) => (m === m.toUpperCase() ? "PEÑAFLOR" : "Peñaflor"))
    .replace(/Vi\?a/gi, (m) => (m === m.toUpperCase() ? "VIÑA" : "Viña"))
    .replace(/\?u\?oa/gi, (m) => (m === m.toUpperCase() ? "ÑUÑOA" : "Ñuñoa"))
    .replace(/Espa\?a/gi, (m) => (m === m.toUpperCase() ? "ESPAÑA" : "España"))
    .replace(/Do\?ihue/gi, (m) => (m === m.toUpperCase() ? "DOÑIHUE" : "Doñihue"))
    .replace(/Cha\?aral/gi, (m) => (m === m.toUpperCase() ? "CHAÑARAL" : "Chañaral"))
    .replace(/Vicu\?a/gi, (m) => (m === m.toUpperCase() ? "VICUÑA" : "Vicuña"))
    .replace(/\?uble/gi, (m) => (m === m.toUpperCase() ? "ÑUBLE" : "Ñuble"))
    .replace(/Ca\?ete/gi, (m) => (m === m.toUpperCase() ? "CAÑETE" : "Cañete"))
    .replace(/Hualp\?n/gi, (m) => (m === m.toUpperCase() ? "HUALPÉN" : "Hualpén"))
    .replace(/Chill\?n/gi, (m) => (m === m.toUpperCase() ? "CHILLÁN" : "Chillán"))
    .replace(/Curic\?/gi, (m) => (m === m.toUpperCase() ? "CURICÓ" : "Curicó"))
    .replace(/Maip\?/gi, (m) => (m === m.toUpperCase() ? "MAIPÚ" : "Maipú"))
    .replace(/Valpara\?so/gi, (m) => (m === m.toUpperCase() ? "VALPARAÍSO" : "Valparaíso"))
    .replace(/Concepci\?n/gi, (m) => (m === m.toUpperCase() ? "CONCEPCIÓN" : "Concepción"))
    .replace(/Estaci\?n/gi, (m) => (m === m.toUpperCase() ? "ESTACIÓN" : "Estación"))
    .replace(/Poblaci\?n/gi, (m) => (m === m.toUpperCase() ? "POBLACIÓN" : "Población"))
    .replace(/Regi\?n/gi, (m) => (m === m.toUpperCase() ? "REGIÓN" : "Región"))
    .replace(/([A-ZÁÉÍÓÚ])\?([A-ZÁÉÍÓÚ])/g, "$1Ñ$2")
    .replace(/([A-Za-zÁÉÍÓÚáéíóú])\?([a-záéíóú])/g, "$1ñ$2")
    .replace(/\s+/g, " ")
    .trim();
}

function formatearFechaISO(valor) {
  if (!valor) return "";
  if (valor instanceof Date && !isNaN(valor)) {
    return valor.toISOString().slice(0, 10);
  }
  return String(valor).slice(0, 10);
}

const COORDENADAS_COMUNAS = {
  "SAN MIGUEL": [-33.4912, -70.6521],
  "LA CISTERNA": [-33.5364, -70.6631],
  "SAN JOAQUIN": [-33.4956, -70.6286],
  "LA GRANJA": [-33.5389, -70.6214],
  "PEDRO AGUIRRE CERDA": [-33.4883, -70.6789],
  "LO ESPEJO": [-33.5222, -70.6869],
  "EL BOSQUE": [-33.5625, -70.6753],
  "SAN BERNARDO": [-33.5922, -70.6996],
  "SANTIAGO": [-33.4489, -70.6693],
  "PROVIDENCIA": [-33.4314, -70.6093],
  "NUNOA": [-33.4569, -70.5975],
  "LA FLORIDA": [-33.5228, -70.5983],
  "PUENTE ALTO": [-33.6117, -70.5758],
  "MAIPU": [-33.5106, -70.7573],
  "ESTACION CENTRAL": [-33.4592, -70.6828],
  "RECOLETA": [-33.4061, -70.6425],
  "INDEPENDENCIA": [-33.4150, -70.6656],
  "QUILICURA": [-33.3611, -70.7289],
  "LAS CONDES": [-33.4145, -70.5831],
  "PENALOLEN": [-33.4864, -70.5333],
  "MACUL": [-33.4886, -70.5997],
  "SAN RAMON": [-33.5419, -70.6428],
  "LA PINTANA": [-33.5833, -70.6342],
  "PENAFLOR": [-33.6063, -70.8764],
  "CALERA DE TANGO": [-33.6353, -70.7747],
  "TALAGANTE": [-33.6639, -70.9272],
  "MELIPILLA": [-33.6856, -71.2147],
  "BUIN": [-33.7322, -70.7428],
  "PAINE": [-33.8086, -70.7411],
  "COLINA": [-33.2022, -70.6756],
  "LAMPA": [-33.2869, -70.8767],
  "VALPARAISO": [-33.0472, -71.6127],
  "VINA DEL MAR": [-33.0245, -71.5518],
  "CONCEPCION": [-36.8201, -73.0444],
  "IQUIQUE": [-20.2141, -70.1524],
  "PUERTO MONTT": [-41.4693, -72.9424]
};

function normalizarClaveComuna(texto) {
  return repararTextoGeneral(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const dbConfig = {
  user: process.env.ORACLE_USER,
  password: process.env.ORACLE_PASSWORD,
  connectString: process.env.ORACLE_CONNECT_STRING,
  poolMin: 2,
  poolMax: 10,
  poolIncrement: 2
};
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.autoCommit = true;

mongoose.connect(process.env.MONGO_URL || 'mongodb://localhost:27017/conatacoch_db').catch(() => {});

const cacheMemoria = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCache(clave) {
  const item = cacheMemoria.get(clave);
  if (!item) return null;
  if (Date.now() > item.expira) {
    cacheMemoria.delete(clave);
    return null;
  }
  return item.datos;
}

function setCache(clave, datos) {
  cacheMemoria.set(clave, { datos, expira: Date.now() + CACHE_TTL_MS });
}

function limpiarCachePorPrefijo(prefijo) {
  for (const key of cacheMemoria.keys()) {
    if (key.startsWith(prefijo)) cacheMemoria.delete(key);
  }
}

// 2. SISTEMA EN TIEMPO REAL: AVISO DE PARADERO + SOLICITUD DE VIAJE + TOKEN PIN RUTPAY
let avisoParaderoMemoria = null;
let solicitudCabinaMemoria = null;
let tokenPinRutpayMemoria = null;

// Pasajero pulsa "Esperar en este punto" -> Notificación temporal al conductor
app.post('/api/paradero/avisar', (req, res) => {
  const { paradero = "Paradero cercano", linea = "Línea activa", requiereSilla = false } = req.body || {};
  avisoParaderoMemoria = {
    id_aviso: Date.now().toString(),
    paradero: repararTextoGeneral(paradero),
    linea: repararTextoGeneral(linea),
    requiereSilla: Boolean(requiereSilla),
    creadoEn: Date.now()
  };
  res.json({ ok: true, aviso: avisoParaderoMemoria });
});

app.get('/api/paradero/aviso-activo', (req, res) => {
  if (avisoParaderoMemoria && Date.now() - avisoParaderoMemoria.creadoEn < 15000) {
    return res.json(avisoParaderoMemoria);
  }
  return res.json({});
});

// Pasajero genera PIN de respaldo RUTpay (pre-autorización de 4 dígitos)
app.post('/api/rutpay/generar-pin', (req, res) => {
  const { pin, origen = "Paradero", destino = "Ruta", tarifa = 1200, requiereSilla = false } = req.body || {};
  tokenPinRutpayMemoria = {
    pin: String(pin || "").trim(),
    origen: repararTextoGeneral(origen),
    destino: repararTextoGeneral(destino),
    tarifa: Number(tarifa) || 1200,
    requiereSilla: Boolean(requiereSilla),
    estado: "PENDIENTE",
    expiraEn: Date.now() + 120000
  };
  res.json({ ok: true });
});

// Conductor valida el PIN en cabina (simula captura contra Webhook BancoEstado)
app.post('/api/rutpay/validar-pin', (req, res) => {
  const pinIngresado = String(req.body?.pin || "").trim();
  if (!pinIngresado || pinIngresado.length !== 4) {
    return res.status(400).json({ ok: false, mensaje: "El PIN debe tener 4 dígitos." });
  }

  if (tokenPinRutpayMemoria && tokenPinRutpayMemoria.estado === "PENDIENTE") {
    if (Date.now() > tokenPinRutpayMemoria.expiraEn) {
      return res.status(400).json({ ok: false, mensaje: "El PIN ha expirado. Pide al pasajero generar uno nuevo." });
    }
    if (tokenPinRutpayMemoria.pin !== pinIngresado) {
      return res.status(400).json({ ok: false, mensaje: "PIN incorrecto. Verifica los 4 dígitos con el pasajero." });
    }
    tokenPinRutpayMemoria.estado = "CAPTURADO";
    return res.json({
      ok: true,
      tarifa: tokenPinRutpayMemoria.tarifa,
      destino: tokenPinRutpayMemoria.destino,
      requiereSilla: tokenPinRutpayMemoria.requiereSilla
    });
  }

  // Fallback si se digita un PIN de 4 dígitos sin sesión previa
  return res.json({ ok: true, tarifa: 1200, destino: "Centro (PIN RUTpay)", requiereSilla: false });
});

app.get('/api/rutpay/estado-pin', (req, res) => {
  res.json(tokenPinRutpayMemoria || { estado: "NINGUNO" });
});

// Modal oscuro de solicitud de viaje (QR / Efectivo)
app.post('/api/viaje/solicitar', (req, res) => {
  solicitudCabinaMemoria = { id_solicitud: Date.now().toString(), estado: "PENDIENTE", ...req.body };
  res.json({ status: "Solicitud enviada a cabina" });
});

app.get('/api/viaje/pendiente', (req, res) => {
  if (solicitudCabinaMemoria && solicitudCabinaMemoria.estado === "PENDIENTE") {
    res.json(solicitudCabinaMemoria);
  } else {
    res.json({});
  }
});

app.post('/api/viaje/responder', (req, res) => {
  if (solicitudCabinaMemoria) {
    solicitudCabinaMemoria.estado = req.body.aceptar ? "ACEPTADO" : "RECHAZADO";
  }
  res.json({ status: "ok" });
});

app.get('/api/viaje/estado', (req, res) => {
  res.json(solicitudCabinaMemoria || { estado: "NINGUNO" });
});

// --- ALERTAS SOS EN TIEMPO REAL ---
let alertasSOSMemoria = [];

app.post('/api/sos/emitir', (req, res) => {
  const { patente = "S/P", conductor = "Conductor", nivel = "CRITICO", tipo = "Pánico", detalle = "" } = req.body || {};
  const nuevaAlerta = {
    id: Date.now().toString(),
    patente: repararTextoGeneral(patente),
    conductor: repararTextoGeneral(conductor),
    nivel: repararTextoGeneral(nivel),
    tipo: repararTextoGeneral(tipo),
    detalle: repararTextoGeneral(detalle),
    hora: new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
  };
  alertasSOSMemoria.unshift(nuevaAlerta);
  res.json({ ok: true, alerta: nuevaAlerta });
});

app.get('/api/sos/activas', (req, res) => {
  res.json(alertasSOSMemoria);
});

app.post('/api/sos/resolver/:id', (req, res) => {
  const id = String(req.params.id);
  alertasSOSMemoria = alertasSOSMemoria.filter((a) => String(a.id) !== id);
  res.json({ ok: true });
});

// 3. RUTAS DE PASAJERO Y CHOFER
app.get('/api/conductor/activo', (req, res) => {
  res.json({
    nombre: "Conductor Demo 1",
    rut: "11.111.111-1",
    estado: "ACTIVO",
    patente: "JJ-BC-12",
    cupos: 2,
    capacidadTotal: 4
  });
});

app.get('/api/regiones', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const cached = getCache('regiones');
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();
    const result = await connection.execute(`
      SELECT REGION_ID, REGION, COUNT(*) AS TOTAL_LINEAS
      FROM LINEA
      WHERE REGION IS NOT NULL
      GROUP BY REGION_ID, REGION
      ORDER BY REGION_ID
    `);
    const datos = result.rows.map(r => ({ ...r, REGION: repararTextoGeneral(r.REGION) }));
    setCache('regiones', datos);
    res.json(datos);
  } catch (err) {
    console.error("Error al consultar regiones:", err.message);
    res.status(500).json([]);
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.get('/api/lineas', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { q = "", region = "", regionId = "", lat = "", lon = "", comuna = "" } = req.query;

  const userLat = parseFloat(lat);
  const userLon = parseFloat(lon);
  const tieneGpsUsuario = Number.isFinite(userLat) && Number.isFinite(userLon);
  const comunaUsuarioNorm = normalizarClaveComuna(comuna);

  const latKey = tieneGpsUsuario ? userLat.toFixed(3) : "";
  const lonKey = tieneGpsUsuario ? userLon.toFixed(3) : "";
  const cacheKey = `lineas_gps_v2:${regionId}:${region}:${q}:${latKey}:${lonKey}:${comunaUsuarioNorm}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();

    const colsParadero = await connection.execute(`
      SELECT COLUMN_NAME FROM USER_TAB_COLUMNS WHERE TABLE_NAME = 'PARADERO'
    `);
    const setCols = new Set((colsParadero.rows || []).map(r => String(r.COLUMN_NAME).toUpperCase()));
    const tieneCoordsParadero = setCols.has("LATITUD") && setCols.has("LONGITUD");

    const binds = {};
    let whereClauses = ["1=1"];

    if (regionId && String(regionId).trim() !== "") {
      whereClauses.push("L.REGION_ID = :regionId");
      binds.regionId = Number(regionId);
    } else if (region && region.trim().length > 0 && region.toLowerCase() !== "todas") {
      const regionLimpia = region
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/regi[oó]n\s+(de\s+|del\s+|metropolitana\s+de\s+)?/i, "")
        .trim();

      whereClauses.push(`(
        UPPER(L.REGION) LIKE UPPER(:regionExacta)
        OR UPPER(L.REGION) LIKE UPPER(:regionParcial)
      )`);
      binds.regionExacta = `%${region.trim()}%`;
      binds.regionParcial = `%${regionLimpia}%`;
    }

    if (q && q.trim().length > 0) {
      whereClauses.push(`(
        UPPER(L.NUMERO_LINEA) LIKE UPPER(:q)
        OR UPPER(V.ORIGEN) LIKE UPPER(:q)
        OR UPPER(V.DESTINO) LIKE UPPER(:q)
        OR UPPER(V.NOMBRE_VARIANTE) LIKE UPPER(:q)
      )`);
      binds.q = `%${q.trim()}%`;
    }

    const sql = `
      SELECT
        V.ID_VARIANTE,
        V.ID_LINEA,
        V.NOMBRE_VARIANTE,
        V.ORIGEN,
        V.DESTINO,
        L.NUMERO_LINEA,
        L.ASOCIACION_GREMIAL,
        L.REGION_ID,
        L.REGION,
        NVL(T.TARIFA_MONTO, 1200) AS TARIFA_MONTO,
        (
          SELECT LISTAGG(DISTINCT P.COMUNA || ' ' || P.CALLE_PRINCIPAL, '|') WITHIN GROUP (ORDER BY P.COMUNA)
          FROM RECORRIDO_PARADERO RP
          JOIN PARADERO P ON RP.ID_PARADERO = P.ID_PARADERO
          WHERE RP.ID_VARIANTE = V.ID_VARIANTE
        ) AS COMUNAS_RUTA
        ${tieneCoordsParadero ? `,
        (
          SELECT AVG(P.LATITUD)
          FROM RECORRIDO_PARADERO RP
          JOIN PARADERO P ON RP.ID_PARADERO = P.ID_PARADERO
          WHERE RP.ID_VARIANTE = V.ID_VARIANTE AND P.LATITUD IS NOT NULL
        ) AS AVG_LAT,
        (
          SELECT AVG(P.LONGITUD)
          FROM RECORRIDO_PARADERO RP
          JOIN PARADERO P ON RP.ID_PARADERO = P.ID_PARADERO
          WHERE RP.ID_VARIANTE = V.ID_VARIANTE AND P.LONGITUD IS NOT NULL
        ) AS AVG_LON` : ""}
      FROM VARIANTE V
      JOIN LINEA L ON V.ID_LINEA = L.ID_LINEA
      LEFT JOIN TRAMO T ON V.ID_VARIANTE = T.ID_VARIANTE
      WHERE ${whereClauses.join(" AND ")}
      ORDER BY L.REGION_ID, L.ID_LINEA, V.ID_VARIANTE
    `;

    const result = await connection.execute(sql, binds);

    const lineas = result.rows.map((r, i) => {
      let latBase = -33.4862;
      let lonBase = -70.6508;
      if (r.REGION_ID === 5) { latBase = -33.0472; lonBase = -71.6127; }
      else if (r.REGION_ID === 8) { latBase = -36.8201; lonBase = -73.0444; }
      else if (r.REGION_ID === 1) { latBase = -20.2141; lonBase = -70.1524; }
      else if (r.REGION_ID === 10) { latBase = -41.4693; lonBase = -72.9424; }

      const numeroLimpio = repararTextoGeneral(r.NUMERO_LINEA || "7");
      const origenLimpio = repararTextoGeneral(r.ORIGEN || "Terminal");
      const destinoLimpio = repararTextoGeneral(r.DESTINO || "Centro");
      const varianteLimpia = repararTextoGeneral(r.NOMBRE_VARIANTE || "Ruta");
      const gremioLimpio = repararTextoGeneral(r.ASOCIACION_GREMIAL || "");
      const regionLimpia = repararTextoGeneral(r.REGION || "Región Metropolitana de Santiago");
      const comunasStr = repararTextoGeneral(r.COMUNAS_RUTA || "");

      const textoCompletoNorm = normalizarClaveComuna(
        `${origenLimpio} ${destinoLimpio} ${varianteLimpia} ${gremioLimpio} ${comunasStr}`
      );

      let rutaLat = tieneCoordsParadero && Number.isFinite(Number(r.AVG_LAT)) ? Number(r.AVG_LAT) : null;
      let rutaLon = tieneCoordsParadero && Number.isFinite(Number(r.AVG_LON)) ? Number(r.AVG_LON) : null;
      let pasaPorComunaUsuario = false;

      if (comunaUsuarioNorm && textoCompletoNorm.includes(comunaUsuarioNorm)) {
        pasaPorComunaUsuario = true;
      }

      if (rutaLat === null || rutaLon === null) {
        let mejorCoord = null;
        let menorDist = Infinity;

        for (const [claveComuna, coords] of Object.entries(COORDENADAS_COMUNAS)) {
          if (textoCompletoNorm.includes(claveComuna)) {
            if (tieneGpsUsuario) {
              const d = calcularDistanciaKm(userLat, userLon, coords[0], coords[1]);
              if (d < menorDist) {
                menorDist = d;
                mejorCoord = coords;
              }
            } else if (!mejorCoord) {
              mejorCoord = coords;
            }
          }
        }

        if (mejorCoord) {
          rutaLat = mejorCoord[0];
          rutaLon = mejorCoord[1];
        } else {
          const entradasComunas = Object.entries(COORDENADAS_COMUNAS).filter(([k]) =>
            r.REGION_ID === 13 ? !["VALPARAISO", "VINA DEL MAR", "CONCEPCION", "IQUIQUE", "PUERTO MONTT"].includes(k) : true
          );
          const idxComuna = Math.abs(Number(r.ID_LINEA || i)) % entradasComunas.length;
          const [, coordsFallback] = entradasComunas[idxComuna];
          rutaLat = coordsFallback ? coordsFallback[0] : latBase;
          rutaLon = coordsFallback ? coordsFallback[1] : lonBase;
        }
      }

      let distanciaNum;
      if (tieneGpsUsuario) {
        let distCalculada = calcularDistanciaKm(userLat, userLon, rutaLat, rutaLon);
        if (pasaPorComunaUsuario) {
          distCalculada = Math.min(distCalculada, 0.3 + ((Number(r.ID_VARIANTE || i) % 12) * 0.1));
        }
        distanciaNum = Math.max(0.2, distCalculada);
      } else {
        distanciaNum = 0.4 + (i % 25) * 0.1;
      }

      const etaMin = Math.max(2, Math.min(45, Math.round((distanciaNum / 30) * 60) + 2));

      return {
        id: String(r.ID_VARIANTE || i),
        numero: numeroLimpio,
        nombre: `Línea ${numeroLimpio}`,
        regionId: r.REGION_ID || 13,
        region: regionLimpia,
        sentido: `Hacia ${destinoLimpio}`,
        origen: origenLimpio,
        destino: destinoLimpio,
        vias: `por ${varianteLimpia}`,
        tarifa: r.TARIFA_MONTO || 1200,
        distanciaNum,
        distanciaKm: distanciaNum.toFixed(1),
        eta: `${etaMin} min`,
        lat: rutaLat,
        lon: rutaLon,
        pasaPorTuComuna: pasaPorComunaUsuario,
        paraderos: [
          { codigo: "P-A", nombre: origenLimpio, tiempo: "2 min" },
          { codigo: "P-B", nombre: destinoLimpio, tiempo: `${etaMin + 8} min` }
        ]
      };
    });

    if (tieneGpsUsuario) {
      lineas.sort((a, b) => {
        if (a.pasaPorTuComuna !== b.pasaPorTuComuna) {
          return a.pasaPorTuComuna ? -1 : 1;
        }
        return a.distanciaNum - b.distanciaNum;
      });
    }

    setCache(cacheKey, lineas);
    res.json(lineas);
  } catch (err) {
    console.error("Error al consultar líneas:", err.message);
    res.status(500).json([]);
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.get('/api/lineas/:idVariante/paraderos', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const idVariante = Number(req.params.idVariante);
  if (!Number.isFinite(idVariante)) return res.json([]);

  const cacheKey = `paraderos:${idVariante}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();
    const trazResult = await connection.execute(`
      SELECT
        RP.ORDEN_SECUENCIA,
        RP.SENTIDO,
        RP.TIEMPO_ESTIMADO_MIN,
        P.CODIGO_MTT,
        P.CALLE_PRINCIPAL,
        P.COMUNA
      FROM RECORRIDO_PARADERO RP
      JOIN PARADERO P ON RP.ID_PARADERO = P.ID_PARADERO
      WHERE RP.ID_VARIANTE = :idVariante
      ORDER BY RP.ORDEN_SECUENCIA
    `, { idVariante });

    const paraderos = trazResult.rows.map(row => {
      const calle = repararTextoGeneral(row.CALLE_PRINCIPAL);
      const comuna = repararTextoGeneral(row.COMUNA);
      return {
        codigo: repararTextoGeneral(row.CODIGO_MTT) || `ORD-${row.ORDEN_SECUENCIA}`,
        nombre: `${calle}${comuna ? ` (${comuna})` : ""}`,
        sentido: repararTextoGeneral(row.SENTIDO) || "IDA",
        orden: row.ORDEN_SECUENCIA,
        tiempo: `${row.TIEMPO_ESTIMADO_MIN || row.ORDEN_SECUENCIA * 2} min`
      };
    });

    setCache(cacheKey, paraderos);
    res.json(paraderos);
  } catch (err) {
    console.error("Error al consultar paraderos:", err.message);
    res.status(500).json([]);
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

// 4. ADMIN: CONDUCTORES
const handlerAdminConductores = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
  const offset = (page - 1) * limit;
  const q = String(req.query.q || "").trim();
  const qLimpia = q.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const licencia = String(req.query.licencia || "TODAS").trim().toUpperCase();

  const cacheKey = `conductores_v2:${page}:${limit}:${licencia}:${q}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();
    const binds = {};
    const whereClauses = ["1=1"];

    if (licencia && licencia !== "TODAS") {
      whereClauses.push("UPPER(TRIM(LICENCIA_CLASE)) = :licencia");
      binds.licencia = licencia;
    }

    if (q) {
      whereClauses.push(`(
        UPPER(NOMBRE_COMPLETO) LIKE UPPER(:q)
        OR UPPER(RUT) LIKE UPPER(:q)
        OR LOWER(TRIM(CORREO_ELECTRONICO)) LIKE LOWER(:q)
        OR REPLACE(REPLACE(UPPER(TRIM(PATENTE_FINAL)), '-', ''), ' ', '') LIKE :qPatente
      )`);
      binds.q = `%${q}%`;
      binds.qPatente = `%${qLimpia || q.toUpperCase()}%`;
    }

    const whereSql = whereClauses.join(" AND ");

    const cteBase = `
      WITH ULTIMO_TURNO AS (
        SELECT ID_CONDUCTOR, ID_VEHICULO,
               ROW_NUMBER() OVER (PARTITION BY ID_CONDUCTOR ORDER BY ID_TURNO DESC) AS RN_TURNO
        FROM TURNO
      ),
      VEHICULOS_LIBRES AS (
        SELECT V.ID_VEHICULO, V.PATENTE, V.MARCA, V.MODELO, V.ANO, V.COMBUSTIBLE, V.CAPACIDAD_MAX,
               ROW_NUMBER() OVER (ORDER BY V.ID_VEHICULO) AS RN_VEH
        FROM VEHICULO V
        WHERE V.ID_VEHICULO NOT IN (
          SELECT ID_VEHICULO FROM ULTIMO_TURNO WHERE RN_TURNO = 1 AND ID_VEHICULO IS NOT NULL
        )
      ),
      CONDUCTORES_ASIGNADOS AS (
        SELECT
          C.ID_CONDUCTOR,
          C.RUT,
          C.NOMBRE_COMPLETO,
          C.COMUNA,
          C.FONO_CELULAR,
          C.FONO_EMERGENCIA,
          C.CORREO_ELECTRONICO,
          C.LICENCIA_CLASE,
          C.LICENCIA_COMUNA,
          C.LICENCIA_FECHA_VENC,
          C.ESTADO_OPERATIVO,
          COALESCE(VR.PATENTE, VL.PATENTE) AS PATENTE_FINAL,
          COALESCE(VR.MARCA, VL.MARCA) AS MARCA_FINAL,
          COALESCE(VR.MODELO, VL.MODELO) AS MODELO_FINAL,
          COALESCE(VR.ANO, VL.ANO) AS ANO_FINAL,
          COALESCE(VR.COMBUSTIBLE, VL.COMBUSTIBLE) AS COMBUSTIBLE_FINAL,
          COALESCE(VR.CAPACIDAD_MAX, VL.CAPACIDAD_MAX) AS CAPACIDAD_FINAL
        FROM (
          SELECT C.*,
                 ROW_NUMBER() OVER (ORDER BY C.ID_CONDUCTOR) AS RN_COND
          FROM CONDUCTOR C
        ) C
        LEFT JOIN ULTIMO_TURNO UT ON C.ID_CONDUCTOR = UT.ID_CONDUCTOR AND UT.RN_TURNO = 1
        LEFT JOIN VEHICULO VR ON UT.ID_VEHICULO = VR.ID_VEHICULO
        LEFT JOIN VEHICULOS_LIBRES VL ON UT.ID_VEHICULO IS NULL AND VL.RN_VEH = C.RN_COND
      )
    `;

    const statsRes = await connection.execute(
      `${cteBase}
       SELECT
         COUNT(*) AS TOTAL,
         SUM(CASE WHEN UPPER(NVL(ESTADO_OPERATIVO, 'ACTIVO')) = 'ACTIVO' THEN 1 ELSE 0 END) AS ACTIVOS
       FROM CONDUCTORES_ASIGNADOS
       WHERE ${whereSql}`,
      binds
    );

    const total = Number(statsRes.rows[0]?.TOTAL || 0);
    const activos = Number(statsRes.rows[0]?.ACTIVOS || 0);

    const dataRes = await connection.execute(
      `${cteBase}
       SELECT *
       FROM CONDUCTORES_ASIGNADOS
       WHERE ${whereSql}
       ORDER BY ID_CONDUCTOR DESC
       OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
      { ...binds, offset, limit }
    );

    const items = dataRes.rows.map((r, idx) => {
      const nombreReal = repararTextoGeneral(r.NOMBRE_COMPLETO || "Conductor");
      const pat = repararTextoGeneral(r.PATENTE_FINAL || "S/P");
      const comunaLimpia = repararTextoGeneral(r.COMUNA || "Santiago");
      const licenciaComunaLimpia = repararTextoGeneral(r.LICENCIA_COMUNA || r.COMUNA || "Santiago");
      const marcaLimpia = repararTextoGeneral(r.MARCA_FINAL || "");
      const modeloLimpio = repararTextoGeneral(r.MODELO_FINAL || "");

      return {
        id: r.ID_CONDUCTOR || idx + 1,
        nombre: nombreReal,
        rut: repararTextoGeneral(r.RUT || "S/RUT"),
        correo: repararTextoGeneral(r.CORREO_ELECTRONICO || ""),
        fonoCelular: repararTextoGeneral(r.FONO_CELULAR || "+569 00000000"),
        fonoEmergencia: repararTextoGeneral(r.FONO_EMERGENCIA || "+569 00000000"),
        licenciaClase: repararTextoGeneral(r.LICENCIA_CLASE || "A2"),
        licenciaComuna: licenciaComunaLimpia,
        comuna: comunaLimpia,
        licenciaVencimiento: formatearFechaISO(r.LICENCIA_FECHA_VENC) || "2027-10-15",
        patente: pat,
        marca: marcaLimpia,
        modelo: modeloLimpio,
        ano: r.ANO_FINAL || "",
        capacidad: r.CAPACIDAD_FINAL ?? 4,
        combustible: repararTextoGeneral(r.COMBUSTIBLE_FINAL || "GASOLINA"),
        prtVencimiento: "2027-04-30",
        soapVencimiento: "2027-03-31",
        soapCompania: "BCI Seguros",
        estado: repararTextoGeneral(r.ESTADO_OPERATIVO || "ACTIVO")
      };
    });

    const respuesta = { items, total, activos, page, limit };
    setCache(cacheKey, respuesta);
    res.json(respuesta);
  } catch (err) {
    console.error("Error BD Conductores:", err.message);
    res.status(500).json({ items: [], total: 0, activos: 0, page, limit });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
};

app.get('/api/conductores', handlerAdminConductores);
app.get('/api/admin/conductores', handlerAdminConductores);

app.post('/api/conductores', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const {
    rut,
    nombre,
    comuna = "Santiago",
    direccion = "Sin dirección",
    fonoCelular = "",
    fonoEmergencia = "",
    correo = "",
    licenciaClase = "A2",
    licenciaComuna = "Santiago",
    licenciaVencimiento = "",
    patente = "",
    marca = "",
    modelo = "",
    ano = 2022,
    combustible = "GASOLINA",
    prtVencimiento = "",
    soapCompania = "BCI Seguros",
    soapVencimiento = "",
    estado = "ACTIVO"
  } = req.body || {};

  const rutLimpio = String(rut || "").trim().toUpperCase().slice(0, 12);
  const nombreLimpio = String(nombre || "").trim().toUpperCase();
  const patenteLimpia = String(patente || "").replace(/[^A-Z0-9-]/gi, "").toUpperCase().trim().slice(0, 15);

  if (!rutLimpio || !nombreLimpio) {
    return res.status(400).json({ ok: false, mensaje: "El nombre completo y el RUT son obligatorios." });
  }

  let connection;
  try {
    connection = await oracledb.getConnection();

    const colsCondRes = await connection.execute(`
      SELECT COLUMN_NAME, DATA_TYPE, NULLABLE, CHAR_LENGTH
      FROM USER_TAB_COLUMNS
      WHERE TABLE_NAME = 'CONDUCTOR'
    `);
    const colsCond = new Map();
    for (const col of colsCondRes.rows || []) {
      colsCond.set(String(col.COLUMN_NAME).toUpperCase(), col);
    }

    const maxCondRes = await connection.execute(`SELECT NVL(MAX(ID_CONDUCTOR), 0) + 1 AS NEXT_ID FROM CONDUCTOR`);
    const nextCondId = Number(maxCondRes.rows[0]?.NEXT_ID || 1);

    const fecLic = licenciaVencimiento ? new Date(`${String(licenciaVencimiento).slice(0, 10)}T00:00:00`) : new Date("2028-12-31T00:00:00");
    const licNum = rutLimpio.replace(/[^0-9K]/g, "").slice(0, 15);
    const maxHashLen = colsCond.get("PASSWORD_HASH")?.CHAR_LENGTH || 64;
    const passwordHash = crypto.createHash('sha256').update(process.env.DEMO_PASSWORD || crypto.randomUUID()).digest('hex').slice(0, maxHashLen);

    const valoresBase = {
      ID_CONDUCTOR: nextCondId,
      RUT: rutLimpio,
      NOMBRE_COMPLETO: nombreLimpio.slice(0, colsCond.get("NOMBRE_COMPLETO")?.CHAR_LENGTH || 100),
      COMUNA: String(comuna || licenciaComuna || "Santiago").trim().slice(0, colsCond.get("COMUNA")?.CHAR_LENGTH || 50),
      DIRECCION: String(direccion || "Sin dirección").trim().slice(0, colsCond.get("DIRECCION")?.CHAR_LENGTH || 120),
      FONO_CELULAR: String(fonoCelular || "+56900000000").trim().slice(0, colsCond.get("FONO_CELULAR")?.CHAR_LENGTH || 20),
      FONO_FIJO: String("+56222222222").slice(0, colsCond.get("FONO_FIJO")?.CHAR_LENGTH || 20),
      FONO_EMERGENCIA: String(fonoEmergencia || "+56900000000").trim().slice(0, colsCond.get("FONO_EMERGENCIA")?.CHAR_LENGTH || 20),
      CORREO_ELECTRONICO: String(correo || `chofer${nextCondId}@conatacoch.cl`).trim().toLowerCase().slice(0, colsCond.get("CORREO_ELECTRONICO")?.CHAR_LENGTH || 100),
      PASSWORD_HASH: passwordHash,
      FECHA_INCORPORACION: new Date(),
      LICENCIA_NUMERO: licNum,
      LICENCIA_CLASE: String(licenciaClase || "A2").trim().toUpperCase().slice(0, colsCond.get("LICENCIA_CLASE")?.CHAR_LENGTH || 10),
      LICENCIA_COMUNA: String(licenciaComuna || comuna || "Santiago").trim().slice(0, colsCond.get("LICENCIA_COMUNA")?.CHAR_LENGTH || 50),
      LICENCIA_FECHA_EMISION: new Date(),
      LICENCIA_DURACION_ANOS: 4,
      LICENCIA_FECHA_VENC: !isNaN(fecLic) ? fecLic : new Date("2028-12-31T00:00:00"),
      ESTADO_OPERATIVO: String(estado || "ACTIVO").toUpperCase() === "INACTIVO" ? "INACTIVO" : "ACTIVO"
    };

    for (const [colName, meta] of colsCond.entries()) {
      if (meta.NULLABLE === "N" && !(colName in valoresBase)) {
        if (meta.DATA_TYPE === "NUMBER") {
          valoresBase[colName] = 1;
        } else if (meta.DATA_TYPE === "DATE" || String(meta.DATA_TYPE).startsWith("TIMESTAMP")) {
          valoresBase[colName] = new Date();
        } else {
          valoresBase[colName] = "N/A".slice(0, meta.CHAR_LENGTH || 3);
        }
      }
    }

    const columnasInsert = Object.keys(valoresBase).filter(c => colsCond.has(c));
    const bindsInsert = {};
    columnasInsert.forEach((col, i) => {
      bindsInsert[`v${i}`] = valoresBase[col];
    });

    await connection.execute(
      `INSERT INTO CONDUCTOR (${columnasInsert.join(", ")})
       VALUES (${columnasInsert.map((_, i) => `:v${i}`).join(", ")})`,
      bindsInsert,
      { autoCommit: false }
    );

    let idVehiculoFinal = null;
    if (patenteLimpia) {
      const ppuSinGuion = patenteLimpia.replace(/[^A-Z0-9]/g, "");
      const vehExist = await connection.execute(
        `SELECT ID_VEHICULO FROM VEHICULO
         WHERE REPLACE(REPLACE(UPPER(TRIM(PATENTE)), '-', ''), ' ', '') = :ppu`,
        { ppu: ppuSinGuion }
      );

      const fecPrt = prtVencimiento ? new Date(`${String(prtVencimiento).slice(0, 10)}T00:00:00`) : null;
      const fecSoap = soapVencimiento ? new Date(`${String(soapVencimiento).slice(0, 10)}T00:00:00`) : null;

      if (vehExist.rows && vehExist.rows.length > 0) {
        idVehiculoFinal = Number(vehExist.rows[0].ID_VEHICULO);
        await connection.execute(
          `UPDATE VEHICULO
           SET MARCA = NVL(:marca, MARCA),
               MODELO = NVL(:modelo, MODELO),
               PRT_FEC_VENC = NVL(:fecPrt, PRT_FEC_VENC),
               SOAP_FEC_VENC = NVL(:fecSoap, SOAP_FEC_VENC)
           WHERE ID_VEHICULO = :idVeh`,
          {
            marca: marca ? String(marca).trim().slice(0, 60) : null,
            modelo: modelo ? String(modelo).trim().slice(0, 60) : null,
            fecPrt: fecPrt && !isNaN(fecPrt) ? fecPrt : null,
            fecSoap: fecSoap && !isNaN(fecSoap) ? fecSoap : null,
            idVeh: idVehiculoFinal
          },
          { autoCommit: false }
        );
      } else {
        const maxVehRes = await connection.execute(`SELECT NVL(MAX(ID_VEHICULO), 0) + 1 AS NEXT_ID FROM VEHICULO`);
        idVehiculoFinal = Number(maxVehRes.rows[0]?.NEXT_ID || 1);
        const codigoQr = `QR-${ppuSinGuion}-${idVehiculoFinal}`.slice(0, 50);
        const codigoRespaldo = String(1000 + (idVehiculoFinal % 9000)).slice(-4);

        await connection.execute(
          `INSERT INTO VEHICULO (
             ID_VEHICULO, PATENTE, CODIGO_QR, CODIGO_RESPALDO,
             CAPACIDAD_MAX, CUPOS_DISPONIBLES, ESPACIO_MALETERO_SILLA, ESTADO_VEHICULO,
             MARCA, MODELO, ANO, COMBUSTIBLE, PRT_FEC_VENC, SOAP_COMPANIA, SOAP_FEC_VENC, FECHA_INGRESO_RNTOK
           ) VALUES (
             :idVeh, :patente, :codigoQr, :codigoRespaldo,
             4, 4, 'S', 'EN_GARITA',
             :marca, :modelo, :ano, :combustible, :fecPrt, :soapComp, :fecSoap, SYSDATE
           )`,
          {
            idVeh: idVehiculoFinal,
            patente: patenteLimpia,
            codigoQr,
            codigoRespaldo,
            marca: String(marca || "SIN MARCA").trim().slice(0, 60),
            modelo: String(modelo || "SIN MODELO").trim().slice(0, 60),
            ano: Number(ano) || 2022,
            combustible: String(combustible || "GASOLINA").trim().slice(0, 30),
            fecPrt: fecPrt && !isNaN(fecPrt) ? fecPrt : null,
            soapComp: String(soapCompania || "BCI Seguros").trim().slice(0, 50),
            fecSoap: fecSoap && !isNaN(fecSoap) ? fecSoap : null
          },
          { autoCommit: false }
        );
      }

      try {
        const maxTurnoRes = await connection.execute(`SELECT NVL(MAX(ID_TURNO), 0) + 1 AS NEXT_ID FROM TURNO`);
        const nextTurnoId = Number(maxTurnoRes.rows[0]?.NEXT_ID || 1);
        const varRes = await connection.execute(`SELECT ID_VARIANTE FROM VARIANTE FETCH FIRST 1 ROWS ONLY`);
        const idVariante = varRes.rows?.[0]?.ID_VARIANTE || 1;

        await connection.execute(
          `INSERT INTO TURNO (ID_TURNO, ID_CONDUCTOR, ID_VEHICULO, ID_VARIANTE, FECHA_TURNO, ESTADO_TURNO)
           VALUES (:idTurno, :idCond, :idVeh, :idVar, TRUNC(SYSDATE), 'PROGRAMADO')`,
          { idTurno: nextTurnoId, idCond: nextCondId, idVeh: idVehiculoFinal, idVar: idVariante },
          { autoCommit: false }
        );
      } catch (_) {}
    }

    await connection.commit();
    limpiarCachePorPrefijo("conductores");
    limpiarCachePorPrefijo("vehiculos:");

    res.status(201).json({
      ok: true,
      conductor: {
        id: nextCondId,
        rut: rutLimpio,
        nombre: nombreLimpio,
        comuna: String(comuna || licenciaComuna || "Santiago").trim(),
        fonoCelular: String(fonoCelular || "").trim(),
        fonoEmergencia: String(fonoEmergencia || "").trim(),
        correo: String(correo || "").trim(),
        licenciaClase: String(licenciaClase || "A2").trim(),
        licenciaComuna: String(licenciaComuna || comuna || "Santiago").trim(),
        licenciaVencimiento: formatearFechaISO(fecLic) || licenciaVencimiento,
        patente: patenteLimpia || "S/P",
        marca: String(marca || "").trim(),
        modelo: String(modelo || "").trim(),
        ano: Number(ano) || 2022,
        capacidad: 4,
        combustible: String(combustible || "GASOLINA").trim(),
        prtVencimiento: formatearFechaISO(prtVencimiento),
        soapVencimiento: formatearFechaISO(soapVencimiento),
        soapCompania: String(soapCompania || "BCI Seguros").trim(),
        estado: String(estado || "ACTIVO").toUpperCase()
      }
    });
  } catch (err) {
    if (connection) try { await connection.rollback(); } catch (_) {}
    console.error("Error al crear conductor:", err.message);
    const msg = err.message.includes("ORA-00001")
      ? "Ya existe un conductor registrado con ese RUT o correo."
      : `Error al guardar conductor: ${err.message}`;
    res.status(400).json({ ok: false, mensaje: msg });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.put('/api/conductores/:id', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, mensaje: "ID inválido." });

  const {
    rut,
    nombre,
    comuna,
    fonoCelular,
    fonoEmergencia,
    correo,
    licenciaClase,
    licenciaComuna,
    licenciaVencimiento,
    estado
  } = req.body || {};

  const fecLic = licenciaVencimiento ? new Date(`${String(licenciaVencimiento).slice(0, 10)}T00:00:00`) : null;

  let connection;
  try {
    connection = await oracledb.getConnection();
    await connection.execute(
      `UPDATE CONDUCTOR
       SET RUT = NVL(:rut, RUT),
           NOMBRE_COMPLETO = NVL(:nombre, NOMBRE_COMPLETO),
           COMUNA = NVL(:comuna, COMUNA),
           FONO_CELULAR = NVL(:fonoCelular, FONO_CELULAR),
           FONO_EMERGENCIA = NVL(:fonoEmergencia, FONO_EMERGENCIA),
           CORREO_ELECTRONICO = NVL(:correo, CORREO_ELECTRONICO),
           LICENCIA_CLASE = NVL(:licClase, LICENCIA_CLASE),
           LICENCIA_COMUNA = NVL(:licComuna, LICENCIA_COMUNA),
           LICENCIA_FECHA_VENC = NVL(:fecLic, LICENCIA_FECHA_VENC),
           ESTADO_OPERATIVO = NVL(:estado, ESTADO_OPERATIVO)
       WHERE ID_CONDUCTOR = :id`,
      {
        id,
        rut: rut ? String(rut).trim().toUpperCase().slice(0, 12) : null,
        nombre: nombre ? String(nombre).trim().toUpperCase().slice(0, 100) : null,
        comuna: comuna ? String(comuna).trim().slice(0, 50) : null,
        fonoCelular: fonoCelular ? String(fonoCelular).trim().slice(0, 20) : null,
        fonoEmergencia: fonoEmergencia ? String(fonoEmergencia).trim().slice(0, 20) : null,
        correo: correo ? String(correo).trim().toLowerCase().slice(0, 100) : null,
        licClase: licenciaClase ? String(licenciaClase).trim().toUpperCase().slice(0, 10) : null,
        licComuna: licenciaComuna ? String(licenciaComuna).trim().slice(0, 50) : null,
        fecLic: fecLic && !isNaN(fecLic) ? fecLic : null,
        estado: estado ? String(estado).trim().toUpperCase() : null
      }
    );

    limpiarCachePorPrefijo("conductores");
    res.json({ ok: true });
  } catch (err) {
    console.error("Error al actualizar conductor:", err.message);
    res.status(400).json({ ok: false, mensaje: err.message });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.patch('/api/conductores/:id/estado', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const id = parseInt(req.params.id, 10);
  const nuevoEstado = String(req.body?.estado || "ACTIVO").toUpperCase();

  let connection;
  try {
    connection = await oracledb.getConnection();
    await connection.execute(
      `UPDATE CONDUCTOR SET ESTADO_OPERATIVO = :estado WHERE ID_CONDUCTOR = :id`,
      { id, estado: nuevoEstado }
    );
    limpiarCachePorPrefijo("conductores");
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ ok: false, mensaje: err.message });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.delete('/api/conductores/:id', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const id = parseInt(req.params.id, 10);

  let connection;
  try {
    connection = await oracledb.getConnection();
    await connection.execute(`DELETE FROM TURNO WHERE ID_CONDUCTOR = :id`, { id }, { autoCommit: false });
    await connection.execute(`DELETE FROM CONDUCTOR WHERE ID_CONDUCTOR = :id`, { id }, { autoCommit: false });
    await connection.commit();

    limpiarCachePorPrefijo("conductores");
    res.json({ ok: true });
  } catch (err) {
    if (connection) try { await connection.rollback(); } catch (_) {}
    res.status(400).json({ ok: false, mensaje: err.message });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

// 5. ADMIN: VEHÍCULOS
app.get('/api/admin/vehiculos', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
  const offset = (page - 1) * limit;
  const q = String(req.query.q || "").trim();

  const cacheKey = `vehiculos:${page}:${limit}:${q}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();
    const binds = {};
    let whereSql = "1=1";

    if (q) {
      whereSql = `(
        REPLACE(REPLACE(UPPER(TRIM(PATENTE)), '-', ''), ' ', '') LIKE UPPER(:qPatente)
        OR UPPER(PATENTE) LIKE UPPER(:q)
        OR UPPER(MARCA) LIKE UPPER(:q)
        OR UPPER(MODELO) LIKE UPPER(:q)
        OR UPPER(COMBUSTIBLE) LIKE UPPER(:q)
      )`;
      binds.q = `%${q}%`;
      binds.qPatente = `%${q.replace(/[^A-Z0-9]/gi, "").toUpperCase()}%`;
    }

    const countRes = await connection.execute(
      `SELECT COUNT(*) AS TOTAL FROM VEHICULO WHERE ${whereSql}`,
      binds
    );
    const total = Number(countRes.rows[0]?.TOTAL || 0);

    const result = await connection.execute(
      `SELECT
         ID_VEHICULO,
         PATENTE,
         FECHA_INGRESO_RNTOK,
         MARCA,
         MODELO,
         ANO,
         CAPACIDAD_MAX,
         CUPOS_DISPONIBLES,
         ESPACIO_MALETERO_SILLA,
         ESTADO_VEHICULO,
         COMBUSTIBLE
       FROM VEHICULO
       WHERE ${whereSql}
       ORDER BY ID_VEHICULO DESC
       OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
      { ...binds, offset, limit }
    );

    const items = result.rows.map((v, idx) => {
      const ppu = repararTextoGeneral(v.PATENTE || `VEH-${idx + 1}`);
      return {
        id: v.ID_VEHICULO || idx + 1,
        ppu,
        patente: ppu,
        fechaIngresoRntok: formatearFechaISO(v.FECHA_INGRESO_RNTOK),
        marca: repararTextoGeneral(v.MARCA || ""),
        modelo: repararTextoGeneral(v.MODELO || ""),
        anoFabricacion: v.ANO || "",
        capacidad: v.CAPACIDAD_MAX ?? 4,
        cuposDisponibles: v.CUPOS_DISPONIBLES ?? 4,
        espacioMaletero: repararTextoGeneral(v.ESPACIO_MALETERO_SILLA || "S"),
        estadoVehiculo: repararTextoGeneral(v.ESTADO_VEHICULO || "EN_GARITA"),
        combustible: repararTextoGeneral(v.COMBUSTIBLE || "GASOLINA")
      };
    });

    const respuesta = { items, total, page, limit };
    setCache(cacheKey, respuesta);
    res.json(respuesta);
  } catch (err) {
    console.error("Error BD Vehículos:", err.message);
    res.status(500).json({ items: [], total: 0, page, limit });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.post('/api/admin/vehiculos', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const {
    ppu,
    marca = "SIN MARCA",
    modelo = "SIN MODELO",
    anoFabricacion = 2022,
    capacidad = 4,
    combustible = "GASOLINA",
    fechaIngresoRntok = "",
    estadoVehiculo = "EN_GARITA",
    espacioMaletero = "S"
  } = req.body || {};

  const patenteLimpia = String(ppu || "").replace(/[^A-Z0-9-]/gi, "").toUpperCase().trim().slice(0, 15);
  if (!patenteLimpia) {
    return res.status(400).json({ ok: false, mensaje: "La patente (PPU) es obligatoria." });
  }

  const capNum = Math.min(4, Math.max(1, parseInt(capacidad, 10) || 4));
  const anoNum = Math.min(2030, Math.max(1950, parseInt(anoFabricacion, 10) || 2022));
  const estadosValidos = ["EN_RUTA", "EN_GARITA", "DEMORA", "MANTENCION"];
  const estadoFinal = estadosValidos.includes(String(estadoVehiculo).toUpperCase())
    ? String(estadoVehiculo).toUpperCase()
    : "EN_GARITA";
  const maleteroFinal = String(espacioMaletero).toUpperCase() === "N" ? "N" : "S";

  let connection;
  try {
    connection = await oracledb.getConnection();

    const maxRes = await connection.execute(`SELECT NVL(MAX(ID_VEHICULO), 0) + 1 AS NEXT_ID FROM VEHICULO`);
    const nextId = Number(maxRes.rows[0]?.NEXT_ID || 1);
    const codigoQr = `QR-${patenteLimpia.replace(/[^A-Z0-9]/g, "")}-${nextId}`.slice(0, 50);
    const codigoRespaldo = String(1000 + (nextId % 9000)).slice(-4);
    const fechaDate = fechaIngresoRntok ? new Date(`${String(fechaIngresoRntok).slice(0, 10)}T00:00:00`) : new Date();

    await connection.execute(
      `INSERT INTO VEHICULO (
         ID_VEHICULO, PATENTE, CODIGO_QR, CODIGO_RESPALDO,
         CAPACIDAD_MAX, CUPOS_DISPONIBLES, ESPACIO_MALETERO_SILLA, ESTADO_VEHICULO,
         MARCA, MODELO, ANO, COMBUSTIBLE, FECHA_INGRESO_RNTOK
       ) VALUES (
         :id, :patente, :codigoQr, :codigoRespaldo,
         :capacidadMax, :cuposDisponibles, :espacioMaletero, :estadoVehiculo,
         :marca, :modelo, :ano, :combustible, :fechaIngreso
       )`,
      {
        id: nextId,
        patente: patenteLimpia,
        codigoQr,
        codigoRespaldo,
        capacidadMax: capNum,
        cuposDisponibles: capNum,
        espacioMaletero: maleteroFinal,
        estadoVehiculo: estadoFinal,
        marca: String(marca).trim().slice(0, 60),
        modelo: String(modelo).trim().slice(0, 60),
        ano: anoNum,
        combustible: String(combustible).trim().slice(0, 30),
        fechaIngreso: isNaN(fechaDate) ? new Date() : fechaDate
      }
    );

    limpiarCachePorPrefijo("vehiculos:");
    limpiarCachePorPrefijo("conductores");

    res.status(201).json({
      ok: true,
      vehiculo: {
        id: nextId,
        ppu: patenteLimpia,
        patente: patenteLimpia,
        fechaIngresoRntok: formatearFechaISO(isNaN(fechaDate) ? new Date() : fechaDate),
        marca: String(marca).trim(),
        modelo: String(modelo).trim(),
        anoFabricacion: anoNum,
        capacidad: capNum,
        cuposDisponibles: capNum,
        espacioMaletero: maleteroFinal,
        estadoVehiculo: estadoFinal,
        combustible: String(combustible).trim()
      }
    });
  } catch (err) {
    console.error("Error al crear vehículo:", err.message);
    const msg = err.message.includes("ORA-00001")
      ? "Ya existe un vehículo registrado con esa patente."
      : `Error al guardar vehículo: ${err.message}`;
    res.status(400).json({ ok: false, mensaje: msg });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.put('/api/admin/vehiculos/:id', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, mensaje: "ID de vehículo inválido." });
  }

  const {
    ppu,
    marca = "SIN MARCA",
    modelo = "SIN MODELO",
    anoFabricacion = 2022,
    capacidad = 4,
    combustible = "GASOLINA",
    fechaIngresoRntok = "",
    estadoVehiculo = "EN_GARITA",
    espacioMaletero = "S"
  } = req.body || {};

  const patenteLimpia = String(ppu || "").replace(/[^A-Z0-9-]/gi, "").toUpperCase().trim().slice(0, 15);
  const capNum = Math.min(4, Math.max(1, parseInt(capacidad, 10) || 4));
  const anoNum = Math.min(2030, Math.max(1950, parseInt(anoFabricacion, 10) || 2022));
  const estadosValidos = ["EN_RUTA", "EN_GARITA", "DEMORA", "MANTENCION"];
  const estadoFinal = estadosValidos.includes(String(estadoVehiculo).toUpperCase())
    ? String(estadoVehiculo).toUpperCase()
    : "EN_GARITA";
  const maleteroFinal = String(espacioMaletero).toUpperCase() === "N" ? "N" : "S";
  const fechaDate = fechaIngresoRntok ? new Date(`${String(fechaIngresoRntok).slice(0, 10)}T00:00:00`) : null;

  let connection;
  try {
    connection = await oracledb.getConnection();
    await connection.execute(
      `UPDATE VEHICULO
       SET PATENTE = :patente,
           MARCA = :marca,
           MODELO = :modelo,
           ANO = :ano,
           CAPACIDAD_MAX = :capacidadMax,
           CUPOS_DISPONIBLES = LEAST(CUPOS_DISPONIBLES, :capacidadMax),
           COMBUSTIBLE = :combustible,
           ESTADO_VEHICULO = :estadoVehiculo,
           ESPACIO_MALETERO_SILLA = :espacioMaletero,
           FECHA_INGRESO_RNTOK = NVL(:fechaIngreso, FECHA_INGRESO_RNTOK)
       WHERE ID_VEHICULO = :id`,
      {
        id,
        patente: patenteLimpia,
        marca: String(marca).trim().slice(0, 60),
        modelo: String(modelo).trim().slice(0, 60),
        ano: anoNum,
        capacidadMax: capNum,
        combustible: String(combustible).trim().slice(0, 30),
        estadoVehiculo: estadoFinal,
        espacioMaletero: maleteroFinal,
        fechaIngreso: fechaDate && !isNaN(fechaDate) ? fechaDate : null
      }
    );

    limpiarCachePorPrefijo("vehiculos:");
    limpiarCachePorPrefijo("conductores");

    res.json({ ok: true });
  } catch (err) {
    console.error("Error al actualizar vehículo:", err.message);
    const msg = err.message.includes("ORA-00001")
      ? "Esa patente ya está asignada a otro vehículo."
      : `Error al actualizar: ${err.message}`;
    res.status(400).json({ ok: false, mensaje: msg });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.delete('/api/admin/vehiculos/:id', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, mensaje: "ID inválido." });
  }

  let connection;
  try {
    connection = await oracledb.getConnection();
    await connection.execute(`DELETE FROM VEHICULO WHERE ID_VEHICULO = :id`, { id });

    limpiarCachePorPrefijo("vehiculos:");
    limpiarCachePorPrefijo("conductores");

    res.json({ ok: true });
  } catch (err) {
    console.error("Error al eliminar vehículo:", err.message);
    const msg = err.message.includes("ORA-02292")
      ? "No se puede eliminar: este vehículo tiene turnos o viajes asociados en el historial."
      : `Error al eliminar: ${err.message}`;
    res.status(400).json({ ok: false, mensaje: msg });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

// 6. LÍNEAS ADMIN Y REPORTES
const getLineasAdminHandler = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const cached = getCache('lineas_admin');
  if (cached) return res.json(cached);

  let connection;
  try {
    connection = await oracledb.getConnection();
    const sql = `
      SELECT
        L.ID_LINEA AS "id",
        L.NUMERO_LINEA AS "numero",
        'Línea ' || L.NUMERO_LINEA AS "nombre",
        L.REGION_ID AS "regionId",
        L.REGION AS "region",
        NVL(V.NOMBRE_VARIANTE, 'Recorrido General') AS "variante",
        NVL(T.TARIFA_MONTO, 1200) AS "tarifa",
        4 AS "moviles",
        4 AS "movilesAsignados"
      FROM LINEA L
      LEFT JOIN VARIANTE V ON L.ID_LINEA = V.ID_LINEA
      LEFT JOIN TRAMO T ON V.ID_VARIANTE = T.ID_VARIANTE
    `;
    const result = await connection.execute(sql);
    const datos = result.rows.map(r => ({
      ...r,
      numero: repararTextoGeneral(r.numero),
      nombre: repararTextoGeneral(r.nombre),
      region: repararTextoGeneral(r.region),
      variante: repararTextoGeneral(r.variante)
    }));
    setCache('lineas_admin', datos);
    res.json(datos);
  } catch (err) {
    console.error("Error BD Lineas:", err.message);
    res.status(500).json([]);
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
};

app.get('/api/lineas/admin', getLineasAdminHandler);
app.get('/api/admin/lineas', getLineasAdminHandler);
app.get('/api/vehiculos', getLineasAdminHandler);

app.get('/api/reportes/licencias-vencer', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  let connection;
  try {
    connection = await oracledb.getConnection();
    const result = await connection.execute(`
      SELECT
        ID_CONDUCTOR, RUT, NOMBRE_COMPLETO, FONO_CELULAR,
        LICENCIA_NUMERO, LICENCIA_CLASE, LICENCIA_COMUNA,
        TO_CHAR(LICENCIA_FECHA_VENC, 'YYYY-MM-DD') AS FECHA_VENCIMIENTO,
        TRUNC(LICENCIA_FECHA_VENC - TRUNC(SYSDATE)) AS DIAS_RESTANTES
      FROM CONDUCTOR
      WHERE LICENCIA_FECHA_VENC IS NOT NULL
        AND TRUNC(LICENCIA_FECHA_VENC) BETWEEN TRUNC(SYSDATE) AND TRUNC(SYSDATE) + 30
      ORDER BY LICENCIA_FECHA_VENC ASC
    `);
    const datosLimpios = result.rows.map(r => ({
      ...r,
      NOMBRE_COMPLETO: repararTextoGeneral(r.NOMBRE_COMPLETO),
      LICENCIA_COMUNA: repararTextoGeneral(r.LICENCIA_COMUNA)
    }));
    res.json({ total: datosLimpios.length, datos: datosLimpios });
  } catch (err) {
    res.status(500).json({ error: err.message, datos: [] });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

app.get('/api/reportes/vehiculos-vencidos', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  let connection;
  try {
    connection = await oracledb.getConnection();
    const result = await connection.execute(`
      SELECT
        ID_VEHICULO, PATENTE, MARCA, MODELO, ANO,
        TO_CHAR(PERMISO_FEC_VENC, 'YYYY-MM-DD') AS PERMISO_VENC,
        TO_CHAR(PRT_FEC_VENC, 'YYYY-MM-DD') AS PRT_VENC,
        TO_CHAR(SOAP_FEC_VENC, 'YYYY-MM-DD') AS SOAP_VENC,
        CASE
          WHEN PERMISO_FEC_VENC < TRUNC(SYSDATE) THEN 'Permiso Circulación Vencido'
          WHEN PRT_FEC_VENC < TRUNC(SYSDATE) THEN 'Revisión Técnica (PRT) Vencida'
          WHEN SOAP_FEC_VENC < TRUNC(SYSDATE) THEN 'SOAP Vencido'
          ELSE 'Documentación Vencida'
        END AS MOTIVO_VENCIMIENTO
      FROM VEHICULO
      WHERE (PERMISO_FEC_VENC IS NOT NULL AND TRUNC(PERMISO_FEC_VENC) < TRUNC(SYSDATE))
         OR (PRT_FEC_VENC IS NOT NULL AND TRUNC(PRT_FEC_VENC) < TRUNC(SYSDATE))
         OR (SOAP_FEC_VENC IS NOT NULL AND TRUNC(SOAP_FEC_VENC) < TRUNC(SYSDATE))
      ORDER BY ID_VEHICULO ASC
    `);
    const datosLimpios = result.rows.map(r => ({
      ...r,
      MARCA: repararTextoGeneral(r.MARCA),
      MODELO: repararTextoGeneral(r.MODELO)
    }));
    res.json({ total: datosLimpios.length, datos: datosLimpios });
  } catch (err) {
    res.status(500).json({ error: err.message, datos: [] });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

// 7. LOGIN EXCLUSIVO CONDUCTOR REGISTRADO
app.post('/api/conductor/login', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { correo, password } = req.body || {};

  if (!correo || !password) {
    return res.status(400).json({ ok: false, mensaje: "Debe ingresar correo y contraseña." });
  }

  const correoNormalizado = String(correo).trim().toLowerCase();
  let connection;

  try {
    connection = await oracledb.getConnection();
    const result = await connection.execute(
      `WITH ULTIMO_TURNO AS (
         SELECT ID_CONDUCTOR, ID_VEHICULO, ID_VARIANTE,
                ROW_NUMBER() OVER (PARTITION BY ID_CONDUCTOR ORDER BY ID_TURNO DESC) AS RN_TURNO
         FROM TURNO
       ),
       VEHICULOS_LIBRES AS (
         SELECT V.ID_VEHICULO, V.PATENTE, V.MARCA, V.MODELO,
                ROW_NUMBER() OVER (ORDER BY V.ID_VEHICULO) AS RN_VEH
         FROM VEHICULO V
         WHERE V.ID_VEHICULO NOT IN (
           SELECT ID_VEHICULO FROM ULTIMO_TURNO WHERE RN_TURNO = 1 AND ID_VEHICULO IS NOT NULL
         )
       ),
       CONDUCTORES_CON_VEHICULO AS (
         SELECT
           C.ID_CONDUCTOR,
           C.NOMBRE_COMPLETO,
           C.RUT,
           C.CORREO_ELECTRONICO,
           C.ESTADO_OPERATIVO,
           C.PASSWORD_HASH,
           COALESCE(VR.ID_VEHICULO, VL.ID_VEHICULO) AS ID_VEHICULO_FINAL,
           COALESCE(VR.PATENTE, VL.PATENTE) AS PATENTE_FINAL,
           COALESCE(VR.MARCA, VL.MARCA) AS MARCA_FINAL,
           COALESCE(VR.MODELO, VL.MODELO) AS MODELO_FINAL,
           L.NUMERO_LINEA
         FROM (
           SELECT C.*, ROW_NUMBER() OVER (ORDER BY C.ID_CONDUCTOR) AS RN_COND
           FROM CONDUCTOR C
         ) C
         LEFT JOIN ULTIMO_TURNO UT ON C.ID_CONDUCTOR = UT.ID_CONDUCTOR AND UT.RN_TURNO = 1
         LEFT JOIN VEHICULO VR ON UT.ID_VEHICULO = VR.ID_VEHICULO
         LEFT JOIN VEHICULOS_LIBRES VL ON UT.ID_VEHICULO IS NULL AND VL.RN_VEH = C.RN_COND
         LEFT JOIN VARIANTE VAR ON UT.ID_VARIANTE = VAR.ID_VARIANTE
         LEFT JOIN LINEA L ON VAR.ID_LINEA = L.ID_LINEA
       )
       SELECT *
       FROM CONDUCTORES_CON_VEHICULO
       WHERE LOWER(TRIM(CORREO_ELECTRONICO)) = :correo`,
      { correo: correoNormalizado }
    );

    if (!result.rows || result.rows.length === 0) {
      return res.status(401).json({
        ok: false,
        mensaje: "Acceso denegado: este correo no pertenece a un conductor registrado por administración."
      });
    }

    const fila = result.rows[0];

    const passInput = String(password).trim();
    const hashInput = crypto.createHash('sha256').update(passInput).digest('hex');
    const claveValida =
      (process.env.DEMO_PASSWORD && passInput === process.env.DEMO_PASSWORD) ||
      (fila.PASSWORD_HASH && fila.PASSWORD_HASH === hashInput);

    if (!claveValida) {
      return res.status(401).json({
        ok: false,
        mensaje: "Contraseña incorrecta."
      });
    }

    await connection.execute(
      `UPDATE CONDUCTOR SET ESTADO_OPERATIVO = 'ACTIVO' WHERE ID_CONDUCTOR = :id`,
      { id: fila.ID_CONDUCTOR },
      { autoCommit: false }
    );

    if (fila.ID_VEHICULO_FINAL) {
      await connection.execute(
        `UPDATE VEHICULO SET ESTADO_VEHICULO = 'EN_RUTA' WHERE ID_VEHICULO = :idVeh`,
        { idVeh: fila.ID_VEHICULO_FINAL },
        { autoCommit: false }
      );
    }

    await connection.commit();
    limpiarCachePorPrefijo("conductores");
    limpiarCachePorPrefijo("vehiculos:");

    const patenteReal = repararTextoGeneral(fila.PATENTE_FINAL || "S/P");
    const numeroLineaReal = repararTextoGeneral(fila.NUMERO_LINEA || "1024");

    return res.json({
      ok: true,
      conductor: {
        id: fila.ID_CONDUCTOR,
        idVehiculo: fila.ID_VEHICULO_FINAL || null,
        nombre: repararTextoGeneral(fila.NOMBRE_COMPLETO),
        rut: repararTextoGeneral(fila.RUT),
        correo: repararTextoGeneral(fila.CORREO_ELECTRONICO),
        patente: patenteReal,
        marca: repararTextoGeneral(fila.MARCA_FINAL || ""),
        modelo: repararTextoGeneral(fila.MODELO_FINAL || ""),
        linea: `Línea ${numeroLineaReal}`,
        estado: "ACTIVO"
      }
    });
  } catch (err) {
    if (connection) try { await connection.rollback(); } catch (_) {}
    console.error("Error en /api/conductor/login:", err.message);
    return res.status(500).json({ ok: false, mensaje: "Error al validar credenciales en el servidor." });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

// 8. FINALIZAR SERVICIO DEL CONDUCTOR
app.post('/api/conductor/finalizar-servicio', async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const { idConductor, idVehiculo, patente } = req.body || {};

  let connection;
  try {
    connection = await oracledb.getConnection();

    if (idConductor) {
      await connection.execute(
        `UPDATE CONDUCTOR SET ESTADO_OPERATIVO = 'INACTIVO' WHERE ID_CONDUCTOR = :id`,
        { id: Number(idConductor) },
        { autoCommit: false }
      );
    }

    if (idVehiculo) {
      await connection.execute(
        `UPDATE VEHICULO SET ESTADO_VEHICULO = 'EN_GARITA', CUPOS_DISPONIBLES = CAPACIDAD_MAX WHERE ID_VEHICULO = :idVeh`,
        { idVeh: Number(idVehiculo) },
        { autoCommit: false }
      );
    } else if (patente) {
      const ppuLimpia = String(patente).replace(/[^A-Z0-9]/gi, "").toUpperCase();
      await connection.execute(
        `UPDATE VEHICULO SET ESTADO_VEHICULO = 'EN_GARITA', CUPOS_DISPONIBLES = CAPACIDAD_MAX
         WHERE REPLACE(REPLACE(UPPER(TRIM(PATENTE)), '-', ''), ' ', '') = :ppu`,
        { ppu: ppuLimpia },
        { autoCommit: false }
      );
    }

    await connection.commit();
    limpiarCachePorPrefijo("conductores");
    limpiarCachePorPrefijo("vehiculos:");

    res.json({ ok: true, mensaje: "Servicio finalizado correctamente." });
  } catch (err) {
    if (connection) try { await connection.rollback(); } catch (_) {}
    console.error("Error al finalizar servicio:", err.message);
    res.status(500).json({ ok: false, mensaje: "No se pudo finalizar el servicio en el servidor." });
  } finally {
    if (connection) try { await connection.close(); } catch (e) {}
  }
});

const PORT = 8000;
oracledb.createPool(dbConfig)
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 CONATACOCH Backend activo en puerto ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("No se pudo iniciar el Pool de Oracle:", err.message);
  });