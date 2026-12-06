require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '4h';

if (!MONGO_URI || !JWT_SECRET) {
  console.error('ERROR CRÍTICO: Faltan variables de entorno MONGO_URI o JWT_SECRET en .env');
  process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Bloquear acceso HTTP público a archivos sensibles, servidor, env y archivos JSON crudos
app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  const bloqueados = [
    '/server.js',
    '/package.json',
    '/package-lock.json',
    '/ecosystem.config.cjs',
    '/nginx.conf.example',
    '/.env',
    '/.env.example',
    '/.gitignore'
  ];
  if (
    lower.startsWith('/.') ||
    bloqueados.includes(lower) ||
    lower.startsWith('/json_') ||
    lower.endsWith('.cjs')
  ) {
    return res.status(403).json({ mensaje: 'Acceso restringido.' });
  }
  next();
});

// Servir archivos estáticos del frontend
app.use(express.static(__dirname));

const clienteMongo = new MongoClient(MONGO_URI, {
  maxPoolSize: 20,
  minPoolSize: 2,
  serverSelectionTimeoutMS: 5000
});

let db;
let clientesCollection;
let encargadosCollection;
let adminCollection;
let preciosConfigCache = null;

// =============================================================================
// UTILIDADES DE SEGURIDAD, SANITIZACIÓN Y FECHAS
// =============================================================================

const esHashBcrypt = (valor) => typeof valor === 'string' && /^\$2[aby]\$\d{2}\$/.test(valor);

function construirFiltroId(idParam) {
  const condiciones = [{ id: String(idParam) }];
  if (/^\d+$/.test(String(idParam))) {
    condiciones.push({ id: Number(idParam) });
  }
  if (ObjectId.isValid(idParam) && String(idParam).length === 24) {
    condiciones.push({ _id: new ObjectId(idParam) });
  }
  return { $or: condiciones };
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function esAdminCeroDoc(doc, rol) {
  if (!doc || rol !== 'admin') return false;
  const correo = (doc.correo || doc.usuario || '').toLowerCase();
  return Boolean(doc.isAdminCero) || correo === 'admin0@mail.com' || doc.id === 'ADM-01';
}

const IDIOMAS_SOPORTADOS = ['es', 'en', 'he', 'zh', 'hi', 'ar', 'fr', 'pt', 'ru', 'ja', 'de'];
const COLORES_GATO = ['negro', 'blanco', 'naranja', 'tricolor', 'sphynx', 'siames'];

const UBICACION_DEFAULT = {
  nombre: 'Universidad Diego Portales · FIC',
  direccion: 'Av. Ejército Libertador 441, Santiago, Chile',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Facultad+de+Ingenieria+y+Ciencias+Universidad+Diego+Portales+Ejercito+441+Santiago'
};

function sanitizarGatoConfig(cfg) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  return {
    color: COLORES_GATO.includes(c.color) ? c.color : 'negro',
    lentes: Boolean(c.lentes),
    gorro: Boolean(c.gorro),
    collar: Boolean(c.collar),
    corbatin: Boolean(c.corbatin),
    bufanda: Boolean(c.bufanda)
  };
}

function sanitizarUsuario(doc, rolOverride) {
  if (!doc) return null;
  const rol = rolOverride || doc.rol || 'cliente';
  const correo = (doc.correo || doc.usuario || '').toLowerCase();
  const isAdminCero = esAdminCeroDoc(doc, rol);

  return {
    id: doc.id !== undefined ? String(doc.id) : String(doc._id),
    nombre: doc.nombre || doc.usuario || '',
    nickname: doc.nickname || '',
    correo,
    rol,
    isAdminCero,
    master: Boolean(doc.master || isAdminCero),
    idioma: IDIOMAS_SOPORTADOS.includes(doc.idioma) ? doc.idioma : 'es',
    fechaNacimiento: doc.fechaNacimiento || '',
    turno: doc.turno || '',
    fotoPerfil: doc.fotoPerfil || '',
    gatoConfig: sanitizarGatoConfig(doc.gatoConfig),
    activo: doc.activo !== false,
    fechaRegistro: doc.fechaRegistro || null
  };
}

function esFechaCalendarioValida(fn) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fn)) return false;
  const [y, m, d] = fn.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d && dt <= new Date();
}

function obtenerMesDia(fechaStr) {
  if (!fechaStr || typeof fechaStr !== 'string') return null;
  const match = fechaStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return `${match[2]}-${match[3]}`; // MM-DD
}

function esCumpleanosEnFecha(fechaNacimiento, fechaObjetivo) {
  const mdNac = obtenerMesDia(fechaNacimiento);
  if (!mdNac) return false;
  const hoyISO = new Date().toISOString().slice(0, 10);
  const mdObjetivo = obtenerMesDia(fechaObjetivo || hoyISO);
  if (!mdObjetivo) return false;
  return mdNac === mdObjetivo;
}

function validarHorarioOperativo(horaStr) {
  if (!horaStr || !/^\d{2}:\d{2}$/.test(horaStr)) return false;
  const h = parseInt(horaStr.split(':')[0], 10);
  return (h >= 10 && h <= 23) || (h >= 0 && h <= 2);
}

async function buscarUsuarioPorCorreo(correoNorm) {
  const regex = new RegExp(`^${escapeRegex(correoNorm)}$`, 'i');
  const query = { $or: [{ correo: regex }, { usuario: regex }] };
  const [adm, enc, cli] = await Promise.all([
    adminCollection.findOne(query),
    encargadosCollection.findOne(query),
    clientesCollection.findOne(query)
  ]);
  if (adm) return { doc: adm, rol: 'admin', col: adminCollection };
  if (enc) return { doc: enc, rol: 'encargado', col: encargadosCollection };
  if (cli) return { doc: cli, rol: 'cliente', col: clientesCollection };
  return null;
}

async function buscarUsuarioPorId(idParam) {
  const filtro = construirFiltroId(idParam);
  const [adm, enc, cli] = await Promise.all([
    adminCollection.findOne(filtro),
    encargadosCollection.findOne(filtro),
    clientesCollection.findOne(filtro)
  ]);
  if (adm) return { doc: adm, rol: 'admin', col: adminCollection };
  if (enc) return { doc: enc, rol: 'encargado', col: encargadosCollection };
  if (cli) return { doc: cli, rol: 'cliente', col: clientesCollection };
  return null;
}

// =============================================================================
// MIDDLEWARES DE AUTENTICACIÓN JWT Y AUTORIZACIÓN
// =============================================================================

async function autenticarJWT(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ mensaje: 'No autorizado: falta el token Bearer.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ mensaje: 'No autorizado: token vacío.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ mensaje: 'Token inválido o expirado. Inicia sesión nuevamente.' });
    }

    const colMap = {
      admin: adminCollection,
      encargado: encargadosCollection,
      cliente: clientesCollection
    };
    const col = colMap[decoded.rol];
    if (!col) {
      return res.status(401).json({ mensaje: 'Token inválido: rol desconocido.' });
    }

    const filtro = {
      $or: [
        ...construirFiltroId(decoded.id).$or,
        { correo: decoded.correo }
      ]
    };
    const userDoc = await col.findOne(filtro);

    if (!userDoc) {
      return res.status(401).json({ mensaje: 'Sesión inválida: el usuario ya no existe.' });
    }
    if (userDoc.activo === false) {
      return res.status(401).json({ mensaje: 'Cuenta deshabilitada.' });
    }

    req.user = sanitizarUsuario(userDoc, decoded.rol);
    req.userCol = col;
    req.userDoc = userDoc;
    next();
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al validar autenticación.' });
  }
}

function requerirRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({ mensaje: 'Acceso prohibido: permisos insuficientes.' });
    }
    next();
  };
}

// =============================================================================
// 1. RUTAS PÚBLICAS (ÚNICAMENTE REGISTRO E INICIO DE SESIÓN)
// =============================================================================

// POST /api/registro (Pública)
app.post('/api/registro', async (req, res) => {
  try {
    const nombre = (req.body.nombre || '').trim();
    const nickname = (req.body.nickname || '').trim();
    const correo = (req.body.correo || req.body.usuario || '').trim().toLowerCase();
    const password = String(req.body.password || req.body.clave || req.body.pass || '').trim();
    const fechaNacimiento = (req.body.fechaNacimiento || '').trim();
    const idioma = IDIOMAS_SOPORTADOS.includes(req.body.idioma) ? req.body.idioma : 'es';

    if (!nombre || nombre.length < 2 || nombre.length > 80) {
      return res.status(400).json({ mensaje: 'Ingresa un nombre válido (2 a 80 caracteres).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      return res.status(400).json({ mensaje: 'Ingresa un correo electrónico válido.' });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ mensaje: 'La contraseña debe tener al menos 4 caracteres.' });
    }
    if (fechaNacimiento && !esFechaCalendarioValida(fechaNacimiento)) {
      return res.status(400).json({ mensaje: 'Fecha de nacimiento inválida o futura (YYYY-MM-DD).' });
    }

    const existente = await buscarUsuarioPorCorreo(correo);
    if (existente) {
      return res.status(409).json({ mensaje: 'Este correo ya se encuentra registrado.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const nuevoCliente = {
      id: 'CLI-' + Date.now().toString().slice(-5),
      nombre,
      nickname: nickname || nombre.split(' ')[0],
      usuario: correo,
      correo,
      passwordHash,
      fechaNacimiento,
      idioma,
      activo: true,
      fechaRegistro: new Date()
    };

    await clientesCollection.insertOne(nuevoCliente);
    return res.status(201).json({
      mensaje: 'Usuario registrado correctamente. Ya puedes iniciar sesión.',
      usuario: sanitizarUsuario(nuevoCliente, 'cliente')
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al registrar usuario: ' + error.message });
  }
});

// POST /api/login (Pública)
app.post('/api/login', async (req, res) => {
  try {
    const correo = (req.body.correo || req.body.usuario || '').trim().toLowerCase();
    const password = String(req.body.password || req.body.clave || req.body.pass || '').trim();

    if (!correo || !password) {
      return res.status(400).json({ mensaje: 'Completa correo y contraseña.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      return res.status(400).json({ mensaje: 'Ingresa un correo electrónico válido.' });
    }

    const encontrado = await buscarUsuarioPorCorreo(correo);
    if (!encontrado) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
    }

    const { doc, rol } = encontrado;
    if (doc.activo === false) {
      return res.status(403).json({ mensaje: 'Esta cuenta se encuentra deshabilitada.' });
    }

    const hashGuardado = doc.passwordHash;
    if (!hashGuardado || !(await bcrypt.compare(password, hashGuardado))) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
    }

    const usuarioSanitizado = sanitizarUsuario(doc, rol);
    const token = jwt.sign(
      {
        id: usuarioSanitizado.id,
        correo: usuarioSanitizado.correo,
        rol: usuarioSanitizado.rol,
        isAdminCero: usuarioSanitizado.isAdminCero
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.json({
      mensaje: 'Acceso aceptado.',
      token,
      expiresIn: JWT_EXPIRES_IN,
      usuario: usuarioSanitizado
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al iniciar sesión: ' + error.message });
  }
});

// =============================================================================
// 2. RUTAS PROTEGIDAS: PERFIL DE USUARIO (CUALQUIER ROL AUTENTICADO)
// =============================================================================

app.get('/api/perfil', autenticarJWT, async (req, res) => {
  return res.json(req.user);
});

app.put('/api/perfil', autenticarJWT, async (req, res) => {
  try {
    const { nombre, nickname, idioma, fechaNacimiento, fotoPerfil, gatoConfig, passwordActual, passwordNueva } = req.body;
    const updates = {};

    if (nombre !== undefined) {
      const nom = String(nombre).trim();
      if (nom.length < 2) {
        return res.status(400).json({ mensaje: 'El nombre debe tener al menos 2 caracteres.' });
      }
      updates.nombre = nom;
    }

    if (nickname !== undefined) {
      updates.nickname = String(nickname).trim().slice(0, 40);
    }

    if (idioma !== undefined) {
      if (!IDIOMAS_SOPORTADOS.includes(idioma)) {
        return res.status(400).json({ mensaje: 'Idioma no soportado.' });
      }
      updates.idioma = idioma;
    }

    if (gatoConfig !== undefined) {
      updates.gatoConfig = sanitizarGatoConfig(gatoConfig);
    }

    if (fechaNacimiento !== undefined) {
      const fn = String(fechaNacimiento).trim();
      if (fn !== '' && !esFechaCalendarioValida(fn)) {
        return res.status(400).json({ mensaje: 'Fecha de nacimiento inválida o futura (YYYY-MM-DD).' });
      }
      updates.fechaNacimiento = fn;
    }

    if (fotoPerfil !== undefined) {
      const fp = String(fotoPerfil || '').trim();
      if (fp === '') {
        updates.fotoPerfil = '';
      } else if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(fp) && fp.length <= 800000) {
        updates.fotoPerfil = fp;
      } else {
        return res.status(400).json({ mensaje: 'La imagen de perfil debe ser PNG, JPG o WEBP válida (máx. 600 KB).' });
      }
    }

    if (passwordNueva !== undefined && String(passwordNueva).trim() !== '') {
      const nueva = String(passwordNueva).trim();
      if (nueva.length < 4) {
        return res.status(400).json({ mensaje: 'La nueva contraseña debe tener al menos 4 caracteres.' });
      }
      if (!passwordActual) {
        return res.status(400).json({ mensaje: 'Debes ingresar tu contraseña actual para cambiarla.' });
      }
      const coincide = await bcrypt.compare(String(passwordActual).trim(), req.userDoc.passwordHash || '');
      if (!coincide) {
        return res.status(400).json({ mensaje: 'La contraseña actual no es correcta.' });
      }
      updates.passwordHash = await bcrypt.hash(nueva, 10);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ mensaje: 'No se enviaron datos para actualizar.' });
    }

    await req.userCol.updateOne({ _id: req.userDoc._id }, { $set: updates });
    const actualizado = await req.userCol.findOne({ _id: req.userDoc._id });

    return res.json({
      mensaje: 'Perfil y configuraciones actualizados correctamente.',
      usuario: sanitizarUsuario(actualizado, req.user.rol)
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al actualizar el perfil: ' + error.message });
  }
});

// =============================================================================
// 3. RUTAS PROTEGIDAS: RESERVAS / REGISTROS (AUTORIZACIÓN POR USUARIO)
// =============================================================================

async function obtenerTarifasActuales() {
  const doc = await db.collection('precios').findOne({});
  if (!doc) {
    return { horaBase: 2500, horaExtra: 1000, gatoBase: 0, gatoExtra: 1500, bebida: 1200, snack: 800, imprimir: 150 };
  }
  return doc.tarifas || doc;
}

async function listarReservasHandler(req, res) {
  try {
    const query = req.user.rol === 'cliente'
      ? { $or: [{ usuarioId: req.user.id }, { correo: req.user.correo }] }
      : {};
    const lista = await db.collection('reservas').find(query).sort({ _id: -1 }).toArray();
    return res.json(lista);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar reservas.' });
  }
}

async function obtenerReservaPorIdHandler(req, res) {
  try {
    const filtro = construirFiltroId(req.params.id);
    const reserva = await db.collection('reservas').findOne(filtro);
    if (!reserva) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada.' });
    }
    if (
      req.user.rol === 'cliente' &&
      reserva.usuarioId !== req.user.id &&
      (reserva.correo || '').toLowerCase() !== req.user.correo
    ) {
      return res.status(403).json({ mensaje: 'Acceso prohibido: este registro pertenece a otro usuario.' });
    }
    return res.json(reserva);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar la reserva.' });
  }
}

async function crearReservaHandler(req, res) {
  try {
    const fecha = (req.body.fecha || '').trim();
    const horas = parseInt(req.body.horas, 10);
    const gato = (req.body.gato || '').trim();
    const pcPreferido = (req.body.pcPreferido || req.body.pc || '').trim();
    const bebidas = Math.max(0, parseInt(req.body.bebidas || 0, 10) || 0);
    const snacks = Math.max(0, parseInt(req.body.snacks || 0, 10) || 0);
    const notas = (req.body.notas || '').trim().slice(0, 200);

    if (!fecha || !Number.isFinite(horas) || horas < 1 || horas > 24) {
      return res.status(400).json({ mensaje: 'Debes indicar una fecha y una duración válida (1 a 24 horas).' });
    }

    const tarifas = await obtenerTarifasActuales();
    const costoHoras = horas * (Number(tarifas.horaBase) || 2500);
    const costoGato = gato ? (Number(tarifas.gatoBase) || 0) : 0;
    const costoBebidas = bebidas * (Number(tarifas.bebida) || 1200);
    const costoSnacks = snacks * (Number(tarifas.snack) || 800);
    const subtotal = costoHoras + costoGato + costoBebidas + costoSnacks;

    let usuarioId = req.user.id;
    let correoAsociado = req.user.correo;
    let nombreCliente = (req.body.nombre || req.user.nombre || req.user.nickname).trim();
    let fechaNac = req.user.fechaNacimiento || '';

    if (req.user.rol !== 'cliente') {
      correoAsociado = (req.body.correo || req.user.correo).trim().toLowerCase();
      if (req.body.correo) {
        const clienteMatch = await clientesCollection.findOne({ correo: correoAsociado });
        if (clienteMatch) {
          usuarioId = clienteMatch.id || String(clienteMatch._id);
          fechaNac = clienteMatch.fechaNacimiento || '';
        } else {
          usuarioId = 'PRESENCIAL';
        }
      } else {
        usuarioId = 'PRESENCIAL';
      }
    }

    const aplicaCumpleanos = esCumpleanosEnFecha(fechaNac, fecha);
    const descuentoPorcentaje = aplicaCumpleanos ? 20 : 0;
    const descuentoMonto = aplicaCumpleanos ? Math.round(subtotal * 0.2) : 0;
    const montoFinal = Math.max(0, subtotal - descuentoMonto);

    const extrasPartes = [];
    extrasPartes.push(gato ? `Acompañante: ${gato}` : 'Sin acompañante');
    if (pcPreferido) extrasPartes.push(`Equipo: ${pcPreferido}`);
    if (bebidas > 0) extrasPartes.push(`Bebidas x${bebidas}`);
    if (snacks > 0) extrasPartes.push(`Snacks x${snacks}`);
    if (aplicaCumpleanos) extrasPartes.push('🎂 20% Dto. Cumpleaños');

    const nuevaReserva = {
      id: Date.now(),
      usuarioId,
      correo: correoAsociado,
      nombre: nombreCliente,
      fecha,
      horas,
      gato,
      pcPreferido,
      bebidas,
      snacks,
      notas,
      subtotal,
      descuentoPorcentaje,
      descuentoMonto,
      esCumpleanos: aplicaCumpleanos,
      monto: montoFinal,
      extras: extrasPartes.join(' · '),
      estado: 'Pendiente',
      fechaCreacion: new Date()
    };

    await db.collection('reservas').insertOne(nuevaReserva);
    return res.status(201).json({
      mensaje: aplicaCumpleanos
        ? '¡Reserva confirmada con 20% de descuento por tu cumpleaños!'
        : 'Reserva registrada exitosamente en CyberCaté.',
      reserva: nuevaReserva
    });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al registrar reserva: ' + err.message });
  }
}

async function actualizarReservaHandler(req, res) {
  try {
    const filtro = construirFiltroId(req.params.id);
    const reserva = await db.collection('reservas').findOne(filtro);
    if (!reserva) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada.' });
    }

    if (req.user.rol === 'cliente') {
      if (reserva.usuarioId !== req.user.id && (reserva.correo || '').toLowerCase() !== req.user.correo) {
        return res.status(403).json({ mensaje: 'Acceso prohibido: no puedes modificar reservas de otro usuario.' });
      }
      if (req.body.estado !== 'Cancelada') {
        return res.status(403).json({ mensaje: 'Solo puedes cancelar tus reservas pendientes.' });
      }
      if (reserva.estado !== 'Pendiente') {
        return res.status(400).json({ mensaje: 'Solo se pueden cancelar reservas en estado Pendiente.' });
      }
    }

    const updates = {};
    const estadosValidos = ['Pendiente', 'Activa', 'Completada', 'Cancelada'];
    if (req.body.estado) {
      if (!estadosValidos.includes(req.body.estado)) {
        return res.status(400).json({ mensaje: 'Estado de reserva inválido.' });
      }
      updates.estado = req.body.estado;
    }

    await db.collection('reservas').updateOne({ _id: reserva._id }, { $set: updates });
    const actualizada = await db.collection('reservas').findOne({ _id: reserva._id });
    return res.json({ mensaje: 'Reserva actualizada.', reserva: actualizada });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al actualizar reserva.' });
  }
}

async function eliminarReservaHandler(req, res) {
  try {
    const filtro = construirFiltroId(req.params.id);
    const reserva = await db.collection('reservas').findOne(filtro);
    if (!reserva) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada.' });
    }

    if (
      req.user.rol === 'cliente' &&
      reserva.usuarioId !== req.user.id &&
      (reserva.correo || '').toLowerCase() !== req.user.correo
    ) {
      return res.status(403).json({ mensaje: 'Acceso prohibido: no puedes eliminar reservas de otro usuario.' });
    }

    await db.collection('reservas').deleteOne({ _id: reserva._id });
    return res.json({ mensaje: 'Reserva eliminada correctamente.' });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al eliminar reserva.' });
  }
}

app.get('/api/reservas', autenticarJWT, listarReservasHandler);
app.get('/api/reservas/:id', autenticarJWT, obtenerReservaPorIdHandler);
app.post('/api/reservas', autenticarJWT, crearReservaHandler);
app.patch('/api/reservas/:id', autenticarJWT, actualizarReservaHandler);
app.delete('/api/reservas/:id', autenticarJWT, eliminarReservaHandler);

// Alias /api/registros para compatibilidad directa con pruebas de rúbrica
app.get('/api/registros', autenticarJWT, listarReservasHandler);
app.get('/api/registros/:id', autenticarJWT, obtenerReservaPorIdHandler);
app.post('/api/registros', autenticarJWT, crearReservaHandler);
app.patch('/api/registros/:id', autenticarJWT, actualizarReservaHandler);
app.delete('/api/registros/:id', autenticarJWT, eliminarReservaHandler);

// =============================================================================
// 4. RUTAS PROTEGIDAS: GATOS, EQUIPOS PC Y PRECIOS
// =============================================================================

app.get('/api/gatos', autenticarJWT, async (req, res) => {
  try {
    const gatos = await db.collection('gatos').find({}).sort({ id: 1 }).toArray();
    return res.json(gatos);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar gatos.' });
  }
});

app.post('/api/gatos', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const nombre = (req.body.nombre || '').trim();
    const tipo = (req.body.tipo || '').trim();
    if (!nombre || !tipo) {
      return res.status(400).json({ mensaje: 'Faltan nombre y raza/tipo del acompañante.' });
    }

    const nuevoId = `CAT-${Date.now().toString().slice(-4)}`;
    const nuevoGato = {
      id: nuevoId,
      nombre,
      tipo,
      descripcion: String(req.body.descripcion || `Me llamo ${nombre}, soy de raza ${tipo}, soy muy tierno y me gusta que me acaricien mientras disfrutas en CyberCaté.`).trim(),
      llego: 'Sí',
      horario: req.body.horario || '10:00 - 18:00',
      estado: 'Disponible',
      asignacion: 'Ninguna'
    };

    await db.collection('gatos').insertOne(nuevoGato);
    return res.status(201).json({ mensaje: 'Acompañante registrado correctamente.', id: nuevoId, gato: nuevoGato });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al agregar acompañante.' });
  }
});

async function actualizarGatoHandler(req, res) {
  try {
    const gatoId = req.params.id;
    const gato = await db.collection('gatos').findOne(construirFiltroId(gatoId));
    if (!gato) {
      return res.status(404).json({ mensaje: 'Acompañante no encontrado.' });
    }

    const { nombre, tipo, estado, horario, llego, asignacion } = req.body;
    const updateData = {};

    if (nombre !== undefined && req.user.rol === 'admin') updateData.nombre = String(nombre).trim();
    if (tipo !== undefined && req.user.rol === 'admin') updateData.tipo = String(tipo).trim();

    if (llego !== undefined) {
      if (gato.estado === 'Ocupado' && llego === 'No') {
        return res.status(400).json({ mensaje: 'No puedes marcar como ausente a un gato asignado a un cliente.' });
      }
      updateData.llego = llego === 'Sí' ? 'Sí' : 'No';
      if (!estado) {
        updateData.estado = updateData.llego === 'Sí' ? 'Disponible' : 'No disponible';
      }
    }

    if (horario !== undefined) {
      const partes = String(horario).split(' - ');
      if (partes.length !== 2 || !validarHorarioOperativo(partes[0].trim()) || !validarHorarioOperativo(partes[1].trim())) {
        return res.status(400).json({ mensaje: 'Horario inválido. El cibercafé opera de 10:00 a 02:00 hrs.' });
      }
      updateData.horario = `${partes[0].trim()} - ${partes[1].trim()}`;
    }

    if (estado !== undefined) updateData.estado = estado;
    if (asignacion !== undefined) updateData.asignacion = asignacion;

    await db.collection('gatos').updateOne({ _id: gato._id }, { $set: updateData });
    const actualizado = await db.collection('gatos').findOne({ _id: gato._id });
    return res.json({ mensaje: 'Acompañante actualizado correctamente.', gato: actualizado });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al actualizar el acompañante.' });
  }
}

app.put('/api/gatos/:id', autenticarJWT, requerirRol('encargado', 'admin'), actualizarGatoHandler);
app.patch('/api/gatos/:id', autenticarJWT, requerirRol('encargado', 'admin'), actualizarGatoHandler);

app.delete('/api/gatos/:id', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const resultado = await db.collection('gatos').deleteOne(construirFiltroId(req.params.id));
    if (resultado.deletedCount === 0) return res.status(404).json({ mensaje: 'Acompañante no encontrado.' });
    return res.json({ mensaje: 'Acompañante eliminado correctamente.' });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al eliminar el acompañante.' });
  }
});

// --- Equipos PCs ---
app.get('/api/pcs', autenticarJWT, async (req, res) => {
  try {
    const pcs = await db.collection('pcs').find({}).sort({ id: 1 }).toArray();
    return res.json(pcs);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar PCs.' });
  }
});

app.post('/api/pcs', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const id = (req.body.id || '').trim();
    const estado = req.body.estado || 'Disponible';
    const categoria = (req.body.categoria || 'Estándar').trim();
    if (!id) return res.status(400).json({ mensaje: 'Falta el ID del equipo.' });

    const existe = await db.collection('pcs').findOne({ id });
    if (existe) return res.status(409).json({ mensaje: 'Este ID de PC ya existe.' });

    const nuevoPC = { id, estado, categoria };
    await db.collection('pcs').insertOne(nuevoPC);
    return res.status(201).json({ mensaje: 'PC agregado correctamente.', pc: nuevoPC });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al agregar el PC.' });
  }
});

app.patch('/api/pcs/:id', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const pc = await db.collection('pcs').findOne(construirFiltroId(req.params.id));
    if (!pc) return res.status(404).json({ mensaje: 'PC no encontrado.' });
    if (pc.estado === 'Ocupado' && req.body.estado === 'Mantenimiento') {
      return res.status(400).json({ mensaje: 'Termina la sesión activa antes de pasar el equipo a mantenimiento.' });
    }

    const nuevoEstado = req.body.estado || (pc.estado === 'Disponible' ? 'Mantenimiento' : 'Disponible');
    const updates = { estado: nuevoEstado };
    if (req.body.categoria) updates.categoria = req.body.categoria;

    await db.collection('pcs').updateOne({ _id: pc._id }, { $set: updates });
    return res.json({ mensaje: 'Estado del PC actualizado.', nuevoEstado });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al actualizar el PC.' });
  }
});

app.delete('/api/pcs/:id', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const pc = await db.collection('pcs').findOne(construirFiltroId(req.params.id));
    if (!pc) return res.status(404).json({ mensaje: 'PC no encontrado.' });
    if (pc.estado === 'Ocupado') {
      return res.status(400).json({ mensaje: 'No puedes eliminar un PC con una sesión activa.' });
    }
    await db.collection('pcs').deleteOne({ _id: pc._id });
    return res.json({ mensaje: 'PC eliminado correctamente.' });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al eliminar el PC.' });
  }
});

// --- Precios, Tarifas y Configuración de Anuncios ---
app.get('/api/precios', autenticarJWT, async (req, res) => {
  try {
    if (preciosConfigCache) {
      return res.json(preciosConfigCache);
    }
    const doc = await db.collection('precios').findOne({});
    const frasesDocs = await db.collection('chatbot_frases').find({}).toArray();
    const frasesGato = frasesDocs.length > 0
      ? frasesDocs.map(f => f.texto)
      : ['Miau 🐾', 'Miau, miau miau 😺', 'Miau~ purrrr... miau 🧶'];
    if (!doc) {
      const def = {
        tarifas: await obtenerTarifasActuales(),
        itemsExtra: [],
        catalogo: [],
        frasesGato,
        anuncios: { activo: false, modo: 'permanente', intervaloPopoutSeg: 2, titulo: 'HOURTZ', url: 'http://184.197.72.83/' },
        mascota: { activo: true, alcance: 'todos' },
        cursorPatita: { activo: true },
        ubicacion: UBICACION_DEFAULT
      };
      preciosConfigCache = def;
      return res.json(def);
    }
    const payload = {
      ...doc,
      itemsExtra: Array.isArray(doc.itemsExtra) ? doc.itemsExtra : [],
      frasesGato,
      anuncios: {
        activo: false,
        modo: 'permanente',
        intervaloPopoutSeg: 2,
        titulo: 'HOURTZ',
        url: 'http://184.197.72.83/',
        ...(doc.anuncios || {})
      },
      mascota: { activo: true, alcance: 'todos', ...(doc.mascota || {}) },
      cursorPatita: doc.cursorPatita || { activo: true },
      ubicacion: doc.ubicacion || UBICACION_DEFAULT
    };
    preciosConfigCache = payload;
    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar precios.' });
  }
});

async function actualizarPreciosHandler(req, res) {
  try {
    const body = req.body.tarifas || req.body;
    const campos = ['horaBase', 'horaExtra', 'gatoBase', 'gatoExtra', 'bebida', 'snack', 'imprimir'];
    const tarifasLimpias = {};

    for (const campo of campos) {
      if (body[campo] !== undefined) {
        const val = Number(body[campo]);
        if (!Number.isFinite(val) || val < 0) {
          return res.status(400).json({ mensaje: `Valor inválido para ${campo}.` });
        }
        tarifasLimpias[campo] = val;
      }
    }

    const updates = {};
    if (Object.keys(tarifasLimpias).length > 0) {
      updates.tarifas = tarifasLimpias;
    }

    if (req.body.itemsExtra !== undefined) {
      const lista = Array.isArray(req.body.itemsExtra) ? req.body.itemsExtra : [];
      updates.itemsExtra = lista.slice(0, 60).map((it, idx) => ({
        id: String(it.id || `ITEM-${Date.now()}-${idx}`).trim().slice(0, 40),
        nombre: String(it.nombre || '').trim().slice(0, 80),
        categoria: String(it.categoria || 'Snack').trim().slice(0, 40),
        precio: Math.max(0, Number(it.precio) || 0)
      })).filter(it => it.nombre);
    }

    // Configuración global de anuncios en MongoDB (activo, modo: 'permanente' | 'popout', intervaloPopoutSeg)
    if (req.body.anuncios !== undefined) {
      const an = req.body.anuncios || {};
      const seg = Math.min(60, Math.max(1, parseInt(an.intervaloPopoutSeg, 10) || 2));
      updates.anuncios = {
        activo: Boolean(an.activo),
        modo: an.modo === 'popout' ? 'popout' : 'permanente',
        intervaloPopoutSeg: seg,
        titulo: String(an.titulo || 'Hourtz'),
        url: String(an.url || 'http://184.197.72.83/'),
        actualizadoPor: req.user.correo,
        fechaActualizacion: new Date()
      };
    }

    if (req.body.mascota !== undefined) {
      const m = req.body.mascota || {};
      const alcancesValidos = ['todos', 'cliente', 'encargado', 'admin', 'ninguno'];
      const alcance = alcancesValidos.includes(m.alcance) ? m.alcance : (m.activo === false ? 'ninguno' : 'todos');
      updates.mascota = {
        activo: alcance !== 'ninguno' && m.activo !== false,
        alcance,
        actualizadoPor: req.user.correo,
        fechaActualizacion: new Date()
      };
    }

    if (req.user.isAdminCero && req.body.cursorPatita !== undefined) {
      const cp = req.body.cursorPatita || {};
      updates.cursorPatita = {
        activo: Boolean(cp.activo),
        actualizadoPor: req.user.correo,
        fechaActualizacion: new Date()
      };
    }

    if (req.user.isAdminCero && req.body.ubicacion !== undefined) {
      const ub = req.body.ubicacion || {};
      const nombreUb = String(ub.nombre || UBICACION_DEFAULT.nombre).trim().slice(0, 100);
      const dirUb = String(ub.direccion || UBICACION_DEFAULT.direccion).trim().slice(0, 180);
      const customMaps = String(ub.mapsUrl || '').trim();
      updates.ubicacion = {
        nombre: nombreUb,
        direccion: dirUb,
        mapsUrl: /^https?:\/\//i.test(customMaps)
          ? customMaps
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dirUb || nombreUb)}`,
        actualizadoPor: req.user.correo,
        fechaActualizacion: new Date()
      };
    }

    const existente = await db.collection('precios').findOne({});
    if (existente) {
      const mergedTarifas = updates.tarifas ? { ...(existente.tarifas || {}), ...updates.tarifas } : existente.tarifas;
      const setObj = {};
      if (mergedTarifas) setObj.tarifas = mergedTarifas;
      if (updates.itemsExtra !== undefined) setObj.itemsExtra = updates.itemsExtra;
      if (updates.anuncios) setObj.anuncios = updates.anuncios;
      if (updates.mascota) setObj.mascota = updates.mascota;
      if (updates.cursorPatita) setObj.cursorPatita = updates.cursorPatita;
      if (updates.ubicacion) setObj.ubicacion = updates.ubicacion;
      await db.collection('precios').updateOne({ _id: existente._id }, { $set: setObj });
    } else {
      await db.collection('precios').updateOne({}, { $set: updates }, { upsert: true });
    }

    const docActualizado = await db.collection('precios').findOne({});
    const frasesDocs = await db.collection('chatbot_frases').find({}).toArray();
    const frasesGato = frasesDocs.length > 0
      ? frasesDocs.map(f => f.texto)
      : ['Miau 🐾', 'Miau, miau miau 😺', 'Miau~ purrrr... miau 🧶'];
    preciosConfigCache = {
      ...docActualizado,
      itemsExtra: Array.isArray(docActualizado.itemsExtra) ? docActualizado.itemsExtra : [],
      frasesGato,
      anuncios: {
        activo: false,
        modo: 'permanente',
        intervaloPopoutSeg: 2,
        titulo: 'HOURTZ',
        url: 'http://184.197.72.83/',
        ...(docActualizado.anuncios || {})
      },
      mascota: docActualizado.mascota || { activo: true, alcance: 'todos' },
      cursorPatita: docActualizado.cursorPatita || { activo: true },
      ubicacion: docActualizado.ubicacion || UBICACION_DEFAULT
    };
    return res.json({
      mensaje: 'Configuración actualizada correctamente.',
      tarifas: preciosConfigCache.tarifas,
      itemsExtra: preciosConfigCache.itemsExtra,
      anuncios: preciosConfigCache.anuncios,
      mascota: preciosConfigCache.mascota,
      cursorPatita: preciosConfigCache.cursorPatita,
      ubicacion: preciosConfigCache.ubicacion
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al actualizar precios y configuración: ' + error.message });
  }
}

app.post('/api/precios', autenticarJWT, requerirRol('admin'), actualizarPreciosHandler);
app.put('/api/precios', autenticarJWT, requerirRol('admin'), actualizarPreciosHandler);

// --- Buzón de Sugerencias (Clientes -> Encargado y Admin) ---
app.post('/api/sugerencias', autenticarJWT, async (req, res) => {
  try {
    const mensaje = String(req.body.mensaje || '').trim();
    if (!mensaje || mensaje.length < 3) {
      return res.status(400).json({ mensaje: 'Escribe una sugerencia de al menos 3 caracteres.' });
    }
    const anonimo = Boolean(req.body.anonimo);
    const nueva = {
      id: `SUG-${Date.now()}`,
      mensaje: mensaje.slice(0, 600),
      anonimo,
      autorNombre: anonimo ? 'Anónimo' : (req.user.nombre || req.user.nickname || 'Cliente'),
      autorCorreo: anonimo ? '' : (req.user.correo || ''),
      estado: 'pendiente',
      fechaCreacion: new Date(),
      horaStr: new Date().toLocaleString('es-CL')
    };
    await db.collection('sugerencias').insertOne(nueva);
    return res.status(201).json({ mensaje: '¡Gracias! Tu sugerencia fue enviada al buzón.', sugerencia: nueva });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al enviar sugerencia.' });
  }
});

app.get('/api/sugerencias', autenticarJWT, requerirRol('admin', 'encargado'), async (req, res) => {
  try {
    const filtro = req.user.rol === 'encargado' ? { estado: 'pendiente' } : {};
    const lista = await db.collection('sugerencias').find(filtro).sort({ fechaCreacion: -1 }).limit(100).toArray();
    return res.json(lista);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar sugerencias.' });
  }
});

app.patch('/api/sugerencias/:id', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const filtro = construirFiltroId(req.params.id);
    const r = await db.collection('sugerencias').updateOne(filtro, { $set: { estado: 'solucionado' } });
    if (r.matchedCount === 0) return res.status(404).json({ mensaje: 'Sugerencia no encontrada.' });
    return res.json({ mensaje: 'Sugerencia marcada como solucionada.' });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al actualizar sugerencia.' });
  }
});

app.delete('/api/sugerencias/:id', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const filtro = construirFiltroId(req.params.id);
    const r = await db.collection('sugerencias').deleteOne(filtro);
    if (r.deletedCount === 0) return res.status(404).json({ mensaje: 'Sugerencia no encontrada.' });
    return res.json({ mensaje: 'Sugerencia eliminada.' });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al eliminar sugerencia.' });
  }
});

app.delete('/api/sugerencias', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    await db.collection('sugerencias').deleteMany({});
    return res.json({ mensaje: 'Todas las sugerencias fueron eliminadas.' });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al limpiar sugerencias.' });
  }
});

// =============================================================================
// 5. RUTAS PROTEGIDAS: SESIONES EN VIVO Y CIERRES DE CAJA (ENCARGADO / ADMIN)
// =============================================================================

app.get('/api/sesiones', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const sesiones = await db.collection('sesiones')
      .find({ cerrado: { $ne: true } })
      .sort({ _id: -1 })
      .toArray();
    return res.json(sesiones);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar sesiones.' });
  }
});

app.post('/api/sesiones', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const nombre = (req.body.nombre || '').trim();
    const pcId = (req.body.pc || req.body.pcId || '').trim();
    const horas = parseInt(req.body.horas, 10) || 1;
    const gato = (req.body.gato || '').trim();
    const bebidas = Math.max(0, parseInt(req.body.bebidas || 0, 10) || 0);
    const snacks = Math.max(0, parseInt(req.body.snacks || 0, 10) || 0);
    const reservaId = req.body.reservaId || null;

    if (!nombre || !pcId) {
      return res.status(400).json({ mensaje: 'Nombre del cliente y PC son obligatorios.' });
    }

    const pc = await db.collection('pcs').findOne({ id: pcId });
    if (!pc) return res.status(404).json({ mensaje: 'PC no encontrado.' });
    if (pc.estado !== 'Disponible') {
      return res.status(409).json({ mensaje: `El equipo ${pcId} no está disponible (${pc.estado}).` });
    }

    let gatoDoc = null;
    if (gato) {
      gatoDoc = await db.collection('gatos').findOne({ nombre: gato });
      if (!gatoDoc || gatoDoc.estado !== 'Disponible') {
        return res.status(409).json({ mensaje: `El acompañante ${gato} no está disponible.` });
      }
    }

    const tarifas = await obtenerTarifasActuales();
    let monto = horas * (Number(tarifas.horaBase) || 2500) +
      (gato ? (Number(tarifas.gatoBase) || 0) : 0) +
      bebidas * (Number(tarifas.bebida) || 1200) +
      snacks * (Number(tarifas.snack) || 800);

    // Si proviene de una reserva con descuento aplicado, respetar ese monto si corresponde
    if (reservaId) {
      const resv = await db.collection('reservas').findOne(construirFiltroId(reservaId));
      if (resv && typeof resv.monto === 'number') {
        monto = resv.monto;
        await db.collection('reservas').updateOne({ _id: resv._id }, { $set: { estado: 'Completada' } });
      }
    }

    const sesionId = 'SES-' + Date.now();
    const horaInicioStr = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

    const nuevaSesion = {
      id: sesionId,
      nombre,
      pc: pcId,
      gato: gato || 'Sin acompañante',
      horas,
      bebidas,
      snacks,
      monto,
      horaInicioStr,
      activo: true,
      cerrado: false,
      encargadoCorreo: req.user.correo,
      fechaCreacion: new Date()
    };

    await db.collection('sesiones').insertOne(nuevaSesion);
    await db.collection('pcs').updateOne(
      { _id: pc._id },
      {
        $set: {
          estado: 'Ocupado',
          cliente: nombre,
          gato: gato || 'Sin acompañante',
          horaInicioStr,
          sesionId
        }
      }
    );

    if (gatoDoc) {
      await db.collection('gatos').updateOne(
        { _id: gatoDoc._id },
        { $set: { estado: 'Ocupado', asignacion: `Cliente: ${nombre}` } }
      );
    }

    return res.status(201).json({ mensaje: 'Sesión iniciada correctamente.', sesion: nuevaSesion });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al iniciar sesión: ' + err.message });
  }
});

app.patch('/api/sesiones/:id/modificar', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const pcId = req.params.id;
    const { gatoCambio, horasExtra = 0, bebidasExtra = 0, snacksExtra = 0 } = req.body;

    const pc = await db.collection('pcs').findOne({ id: pcId, estado: 'Ocupado' });
    if (!pc) return res.status(404).json({ mensaje: 'No hay una sesión activa en ese PC.' });

    const sesion = await db.collection('sesiones').findOne({
      $or: [{ id: pc.sesionId }, { pc: pcId, activo: true }]
    });

    let gatoFinal = pc.gato || 'Sin acompañante';

    if (gatoCambio) {
      if (pc.gato && pc.gato !== 'Sin acompañante') {
        await db.collection('gatos').updateOne(
          { nombre: pc.gato },
          { $set: { estado: 'Disponible', asignacion: 'Ninguna' } }
        );
      }

      if (gatoCambio === 'QUITAR') {
        gatoFinal = 'Sin acompañante';
      } else {
        const gNuevo = await db.collection('gatos').findOne({ nombre: gatoCambio });
        if (!gNuevo || gNuevo.estado !== 'Disponible') {
          return res.status(409).json({ mensaje: `El acompañante ${gatoCambio} no está disponible.` });
        }
        await db.collection('gatos').updateOne(
          { _id: gNuevo._id },
          { $set: { estado: 'Ocupado', asignacion: `Cliente: ${pc.cliente}` } }
        );
        gatoFinal = gatoCambio;
      }
    }

    const tarifas = await obtenerTarifasActuales();
    const hEx = Math.max(0, parseInt(horasExtra, 10) || 0);
    const bEx = Math.max(0, parseInt(bebidasExtra, 10) || 0);
    const sEx = Math.max(0, parseInt(snacksExtra, 10) || 0);
    const costoExtra =
      hEx * (Number(tarifas.horaExtra) || 1000) +
      bEx * (Number(tarifas.bebida) || 1200) +
      sEx * (Number(tarifas.snack) || 800);

    await db.collection('pcs').updateOne({ _id: pc._id }, { $set: { gato: gatoFinal } });

    const horaPedidoStr = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const detallesPedidos = [];
    if (hEx > 0) detallesPedidos.push(`+${hEx} hora(s) extra`);
    if (bEx > 0) detallesPedidos.push(`+${bEx} bebida(s)`);
    if (sEx > 0) detallesPedidos.push(`+${sEx} snack(s)`);
    if (gatoCambio) detallesPedidos.push(gatoCambio === 'QUITAR' ? 'Quitó acompañante' : `Cambio de acompañante a ${gatoFinal}`);

    const registrosLog = detallesPedidos.map((det, idx) => ({
      id: `PED-${Date.now()}-${idx}`,
      sesionId: sesion ? sesion.id : pc.sesionId,
      pc: pcId,
      cliente: pc.cliente || 'Cliente',
      detalle: det,
      horaStr: horaPedidoStr,
      fecha: new Date()
    }));

    if (registrosLog.length > 0) {
      await db.collection('pedidos_log').insertMany(registrosLog);
    }

    if (sesion) {
      await db.collection('sesiones').updateOne(
        { _id: sesion._id },
        {
          $set: { gato: gatoFinal },
          $inc: { horas: hEx, bebidas: bEx, snacks: sEx, monto: costoExtra }
        }
      );
    }

    return res.json({ mensaje: 'Sesión actualizada correctamente.', gato: gatoFinal, costoExtra, pedidosAgregados: registrosLog });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al modificar la sesión.' });
  }
});

app.get('/api/sesiones/pedidos', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const lista = await db.collection('pedidos_log').find({}).sort({ fecha: -1 }).limit(60).toArray();
    return res.json(lista);
  } catch {
    return res.status(500).json({ mensaje: 'Error al consultar historial de pedidos.' });
  }
});

app.patch('/api/sesiones/:id/terminar', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const pcId = req.params.id;
    const pc = await db.collection('pcs').findOne({ id: pcId });
    if (!pc) return res.status(404).json({ mensaje: 'PC no encontrado.' });

    if (pc.gato && pc.gato !== 'Sin acompañante') {
      await db.collection('gatos').updateOne(
        { nombre: pc.gato },
        { $set: { estado: 'Disponible', asignacion: 'Ninguna' } }
      );
    }

    await db.collection('sesiones').updateMany(
      { $or: [{ id: pc.sesionId }, { pc: pcId, activo: true }] },
      {
        $set: {
          activo: false,
          horaFinStr: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
        }
      }
    );

    await db.collection('pcs').updateOne(
      { _id: pc._id },
      {
        $set: { estado: 'Disponible' },
        $unset: { cliente: '', gato: '', horaInicioStr: '', sesionId: '' }
      }
    );

    return res.json({ mensaje: `Sesión en ${pcId} finalizada correctamente.` });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al terminar la sesión.' });
  }
});

app.get('/api/cierres', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const cierres = await db.collection('cierres_caja').find({}).sort({ _id: -1 }).toArray();
    return res.json(cierres);
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar cierres.' });
  }
});

app.post('/api/cierres', autenticarJWT, requerirRol('encargado', 'admin'), async (req, res) => {
  try {
    const pcsOcupados = await db.collection('pcs').countDocuments({ estado: 'Ocupado' });
    if (pcsOcupados > 0) {
      return res.status(400).json({ mensaje: 'Hay sesiones de PC activas. Finalízalas antes de cerrar caja.' });
    }

    const sesionesTurno = await db.collection('sesiones').find({ cerrado: { $ne: true } }).toArray();
    if (sesionesTurno.length === 0) {
      return res.status(400).json({ mensaje: 'No hay registros de clientes en este turno para cerrar la caja.' });
    }

    const total = sesionesTurno.reduce((acc, s) => acc + (Number(s.monto) || 0), 0);
    const nuevoCierre = {
      id: Date.now(),
      fecha: new Date().toLocaleString('es-CL'),
      correo: req.user.correo,
      encargadoNombre: req.user.nombre,
      clientes: sesionesTurno.length,
      total,
      fechaRegistro: new Date()
    };

    await db.collection('cierres_caja').insertOne(nuevoCierre);
    await db.collection('sesiones').updateMany(
      { _id: { $in: sesionesTurno.map(s => s._id) } },
      { $set: { cerrado: true } }
    );

    return res.status(201).json({ mensaje: 'Cierre de caja registrado correctamente.', cierre: nuevoCierre });
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al registrar cierre de caja.' });
  }
});

// =============================================================================
// 6. RUTAS PROTEGIDAS: GESTIÓN DE CUENTAS (ADMIN Y ADMIN CERO)
// =============================================================================

app.get('/api/cuentas', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const [admins, encargados, clientes] = await Promise.all([
      adminCollection.find({}).toArray(),
      encargadosCollection.find({}).toArray(),
      clientesCollection.find({}).toArray()
    ]);

    const lista = [
      ...admins.map(u => sanitizarUsuario(u, 'admin')),
      ...encargados.map(u => sanitizarUsuario(u, 'encargado')),
      ...clientes.map(u => sanitizarUsuario(u, 'cliente'))
    ];
    return res.json(lista);
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al consultar cuentas: ' + error.message });
  }
});

// Alias /api/usuarios (solo admin autenticado, nunca expone hashes)
app.get('/api/usuarios', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const [admins, encargados, clientes] = await Promise.all([
      adminCollection.find({}).toArray(),
      encargadosCollection.find({}).toArray(),
      clientesCollection.find({}).toArray()
    ]);

    const lista = [
      ...admins.map(u => sanitizarUsuario(u, 'admin')),
      ...encargados.map(u => sanitizarUsuario(u, 'encargado')),
      ...clientes.map(u => sanitizarUsuario(u, 'cliente'))
    ];
    return res.json(lista);
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al consultar usuarios.' });
  }
});

app.get('/api/encargados', autenticarJWT, requerirRol('admin'), async (req, res) => {
  try {
    const encargados = await encargadosCollection.find({}).toArray();
    return res.json(encargados.map(u => sanitizarUsuario(u, 'encargado')));
  } catch (err) {
    return res.status(500).json({ mensaje: 'Error al consultar encargados.' });
  }
});

async function crearCuentaHandler(req, res) {
  try {
    const rolSolicitado = req.path.includes('/encargados') ? 'encargado' : (req.body.rol || 'encargado').toLowerCase();
    if (!['admin', 'encargado', 'cliente'].includes(rolSolicitado)) {
      return res.status(400).json({ mensaje: 'Rol inválido.' });
    }

    if (rolSolicitado === 'admin' && !req.user.isAdminCero) {
      return res.status(403).json({ mensaje: 'Solo Admin Cero tiene permisos para crear cuentas de Administrador.' });
    }

    const nombre = (req.body.nombre || '').trim();
    const nickname = (req.body.nickname || '').trim();
    const correo = (req.body.correo || '').trim().toLowerCase();
    const password = String(req.body.pass || req.body.password || req.body.clave || '').trim();
    const turno = (req.body.turno || 'Por definir').trim();

    if (!nombre || nombre.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || password.length < 4) {
      return res.status(400).json({ mensaje: 'Nombre (mín. 2 caracteres), correo válido y contraseña (mín. 4 caracteres) son obligatorios.' });
    }

    const existe = await buscarUsuarioPorCorreo(correo);
    if (existe) {
      return res.status(409).json({ mensaje: 'Ya existe una cuenta registrada con ese correo.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const sufijo = Date.now().toString().slice(-4);

    if (rolSolicitado === 'admin') {
      const nuevoAdm = {
        id: `ADM-${sufijo}`,
        nombre,
        nickname: nickname || nombre.split(' ')[0],
        correo,
        usuario: correo,
        passwordHash,
        master: Boolean(req.body.master),
        isAdminCero: false,
        idioma: 'es',
        activo: true,
        fechaRegistro: new Date()
      };
      await adminCollection.insertOne(nuevoAdm);
      return res.status(201).json({
        mensaje: 'Administrador registrado correctamente.',
        cuenta: sanitizarUsuario(nuevoAdm, 'admin')
      });
    }

    if (rolSolicitado === 'cliente') {
      const nuevoCli = {
        id: `CLI-${sufijo}`,
        nombre,
        nickname: nickname || nombre.split(' ')[0],
        correo,
        usuario: correo,
        passwordHash,
        fechaNacimiento: req.body.fechaNacimiento || '',
        idioma: 'es',
        activo: true,
        fechaRegistro: new Date()
      };
      await clientesCollection.insertOne(nuevoCli);
      return res.status(201).json({
        mensaje: 'Cliente registrado correctamente.',
        cuenta: sanitizarUsuario(nuevoCli, 'cliente')
      });
    }

    const nuevoEncargado = {
      id: `ENC-${sufijo}`,
      nombre,
      nickname: nickname || nombre.split(' ')[0],
      correo,
      usuario: correo,
      passwordHash,
      turno,
      idioma: 'es',
      activo: true,
      fechaRegistro: new Date()
    };
    await encargadosCollection.insertOne(nuevoEncargado);
    return res.status(201).json({
      mensaje: 'Encargado registrado correctamente.',
      encargado: sanitizarUsuario(nuevoEncargado, 'encargado'),
      cuenta: sanitizarUsuario(nuevoEncargado, 'encargado')
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'No se pudo registrar la cuenta: ' + error.message });
  }
}

app.post('/api/cuentas', autenticarJWT, requerirRol('admin'), crearCuentaHandler);
app.post('/api/encargados', autenticarJWT, requerirRol('admin'), crearCuentaHandler);

async function editarCuentaHandler(req, res) {
  try {
    const objetivo = await buscarUsuarioPorId(req.params.id);
    if (!objetivo) {
      return res.status(404).json({ mensaje: 'Cuenta no encontrada.' });
    }

    const { doc, rol, col } = objetivo;

    if (rol === 'admin' && !req.user.isAdminCero) {
      return res.status(403).json({ mensaje: 'Acceso prohibido: solo Admin Cero puede editar cuentas de Administrador.' });
    }

    const updates = {};
    if (req.body.nombre !== undefined) {
      const nom = String(req.body.nombre).trim();
      if (nom.length < 2) return res.status(400).json({ mensaje: 'Nombre inválido.' });
      updates.nombre = nom;
    }
    if (req.body.nickname !== undefined) {
      updates.nickname = String(req.body.nickname).trim();
    }
    if (req.body.correo !== undefined) {
      const nuevoCorreo = String(req.body.correo).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nuevoCorreo)) {
        return res.status(400).json({ mensaje: 'Correo inválido.' });
      }
      if (nuevoCorreo !== (doc.correo || '').toLowerCase()) {
        const duplicado = await buscarUsuarioPorCorreo(nuevoCorreo);
        if (duplicado) return res.status(409).json({ mensaje: 'Ese correo ya está en uso por otra cuenta.' });
      }
      updates.correo = nuevoCorreo;
      updates.usuario = nuevoCorreo;
    }
    if (req.body.turno !== undefined && rol === 'encargado') {
      updates.turno = String(req.body.turno).trim();
    }
    if (req.body.fechaNacimiento !== undefined && rol === 'cliente') {
      updates.fechaNacimiento = String(req.body.fechaNacimiento).trim();
    }
    if (req.body.master !== undefined && rol === 'admin' && req.user.isAdminCero) {
      if (!esAdminCeroDoc(doc, 'admin')) {
        updates.master = Boolean(req.body.master);
      }
    }

    const nuevaPass = String(req.body.pass || req.body.password || req.body.clave || '').trim();
    if (nuevaPass !== '') {
      if (nuevaPass.length < 4) {
        return res.status(400).json({ mensaje: 'La nueva contraseña debe tener al menos 4 caracteres.' });
      }
      updates.passwordHash = await bcrypt.hash(nuevaPass, 10);
    }

    await col.updateOne({ _id: doc._id }, { $set: updates, $unset: { pass: '', clave: '', password: '' } });
    const actualizado = await col.findOne({ _id: doc._id });

    return res.json({
      mensaje: 'Cuenta actualizada correctamente.',
      cuenta: sanitizarUsuario(actualizado, rol)
    });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al actualizar la cuenta.' });
  }
}

app.put('/api/cuentas/:id', autenticarJWT, requerirRol('admin'), editarCuentaHandler);
app.put('/api/encargados/:id', autenticarJWT, requerirRol('admin'), editarCuentaHandler);

async function eliminarCuentaHandler(req, res) {
  try {
    const objetivo = await buscarUsuarioPorId(req.params.id);
    if (!objetivo) {
      return res.status(404).json({ mensaje: 'Cuenta no encontrada.' });
    }

    const { doc, rol, col } = objetivo;

    if (rol === 'admin') {
      if (!req.user.isAdminCero) {
        return res.status(403).json({ mensaje: 'Acceso prohibido: solo Admin Cero puede eliminar cuentas de Administrador.' });
      }
      if (esAdminCeroDoc(doc, 'admin') || String(doc.id) === String(req.user.id)) {
        return res.status(400).json({ mensaje: 'No es posible eliminar la cuenta principal Admin Cero.' });
      }
    }

    await col.deleteOne({ _id: doc._id });
    return res.json({ mensaje: 'Cuenta eliminada correctamente.' });
  } catch (error) {
    return res.status(500).json({ mensaje: 'Error al eliminar la cuenta.' });
  }
}

app.delete('/api/cuentas/:id', autenticarJWT, requerirRol('admin'), eliminarCuentaHandler);
app.delete('/api/encargados/:id', autenticarJWT, requerirRol('admin'), eliminarCuentaHandler);

// =============================================================================
// 7. MIGRACIÓN SEGURA DE CONTRASEÑAS Y SEED INICIAL EN MONGODB
// =============================================================================

function leerJSONSemilla(nombreArchivo) {
  const ruta = path.join(__dirname, nombreArchivo);
  if (!fs.existsSync(ruta)) return null;
  try {
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch {
    return null;
  }
}

async function migrarColeccionUsuarios(col, archivoSemilla, rol) {
  const count = await col.countDocuments();
  if (count === 0) {
    const semilla = leerJSONSemilla(archivoSemilla);
    if (Array.isArray(semilla) && semilla.length > 0) {
      const docs = [];
      for (const item of semilla) {
        const rawPass = item.passwordHash || item.pass || item.clave || item.password || '1234';
        const passwordHash = esHashBcrypt(rawPass) ? rawPass : await bcrypt.hash(String(rawPass), 10);
        const correo = (item.correo || item.usuario || '').toLowerCase();
        const doc = {
          id: item.id !== undefined ? String(item.id) : undefined,
          nombre: item.nombre || '',
          nickname: item.nickname || (item.nombre ? item.nombre.split(' ')[0] : ''),
          correo,
          usuario: correo,
          passwordHash,
          idioma: 'es',
          activo: true
        };
        if (rol === 'admin') {
          doc.master = Boolean(item.master);
          doc.isAdminCero = correo === 'admin0@mail.com' || item.id === 'ADM-01';
        }
        if (rol === 'encargado') {
          doc.turno = item.turno || 'Por definir';
        }
        if (rol === 'cliente') {
          doc.fechaNacimiento = item.fechaNacimiento || '';
        }
        docs.push(doc);
      }
      await col.insertMany(docs);
      console.log(`Semilla inicial cargada con hashes bcrypt en ${col.collectionName}`);
    }
    return;
  }

  // Migrar cualquier usuario existente que todavía tenga contraseña en texto plano
  const todos = await col.find({}).toArray();
  for (const doc of todos) {
    const updates = {};
    const unsets = {};
    const plain = doc.pass || doc.clave || doc.password;

    if (!esHashBcrypt(doc.passwordHash)) {
      const fuente = esHashBcrypt(plain) ? plain : await bcrypt.hash(String(plain || '1234'), 10);
      updates.passwordHash = fuente;
    }

    if (doc.pass !== undefined) unsets.pass = '';
    if (doc.clave !== undefined) unsets.clave = '';
    if (doc.password !== undefined) unsets.password = '';

    if (rol === 'admin' && ((doc.correo || '').toLowerCase() === 'admin0@mail.com' || doc.id === 'ADM-01') && !doc.isAdminCero) {
      updates.isAdminCero = true;
      updates.master = true;
    }

    if (Object.keys(updates).length > 0 || Object.keys(unsets).length > 0) {
      const op = {};
      if (Object.keys(updates).length > 0) op.$set = updates;
      if (Object.keys(unsets).length > 0) op.$unset = unsets;
      await col.updateOne({ _id: doc._id }, op);
    }
  }
}

async function inicializarDatosYMigrar() {
  await migrarColeccionUsuarios(adminCollection, 'Json_administradores.json', 'admin');
  await migrarColeccionUsuarios(encargadosCollection, 'Json_encargados.json', 'encargado');
  await migrarColeccionUsuarios(clientesCollection, 'Json_clientes.json', 'cliente');

  const coleccionesCatalogo = [
    { name: 'gatos', file: 'Json_acompañantes.json', isArray: true },
    { name: 'pcs', file: 'Json_pcs.json', isArray: true },
    { name: 'precios', file: 'Json_productos_precios.json', isArray: false },
    { name: 'reservas', file: 'Json_reservas.json', isArray: true },
    { name: 'cierres_caja', file: 'Json_cierre_caja.json', isArray: true }
  ];

  for (const c of coleccionesCatalogo) {
    const col = db.collection(c.name);
    if ((await col.countDocuments()) === 0) {
      const data = leerJSONSemilla(c.file);
      if (data) {
        if (c.isArray && Array.isArray(data) && data.length > 0) {
          await col.insertMany(data);
        } else if (!c.isArray) {
          await col.insertOne(data);
        }
      }
    }
  }

  // Asegurar descripciones de gatos persistidas en MongoDB Atlas
  const descripcionesDefault = {
    Estrella: 'Me llamo Estrella, soy una gatita de 5 años, soy muy tierna y me gusta que me acaricien mientras juegas.',
    Simba: 'Soy Simba, tengo 3 años y mucha energía; me encanta curiosear el teclado y acompañarte en cada partida.',
    Oreo: 'Me gusta dormir y que no me digan nada, aunque si tienes un snack siempre me acerco a saludar.',
    Mochi: 'Me gusta dormir todo el tiempo en un rincón calentito al lado de tu monitor.',
    Tory: 'Soy Tory, un gato elegante de pelaje largo; me encanta observar la pantalla contigo en silencio.',
    Milo: '¡Hola! Soy Milo, tengo 2 años, soy súper juguetón y siempre estoy listo para hacerte compañía.',
    Garfield: 'Me gusta dormir todo el tiempo y soñar con premios. Despiértame solo para acariciarme.',
    Salem: 'Soy Salem, misterioso y tranquilo; soy el mejor compañero para tus sesiones nocturnas.',
    Bella: 'Me llamo Bella, soy muy cariñosa y me encanta ronronear cuando me rascan detrás de las orejas.',
    Loki: 'Soy Loki, calentito y sociable; siempre busco un lugar cómodo cerca de ti.',
    Cleo: 'Soy Cleo, ágil y atenta; me gusta mirar cómo juegas y pedir caricias en cada pausa.',
    Nieve: 'Soy Nieve, suave como una nube; me gusta dormir y que no me digan nada.'
  };
  const gatosSinDesc = await db.collection('gatos').find({ $or: [{ descripcion: { $exists: false } }, { descripcion: '' }] }).toArray();
  for (const g of gatosSinDesc) {
    const desc = descripcionesDefault[g.nombre] || `Me llamo ${g.nombre}, soy de raza ${g.tipo || 'felina'}, soy muy tierno y me gusta que me acaricien mientras disfrutas en CyberCaté.`;
    await db.collection('gatos').updateOne({ _id: g._id }, { $set: { descripcion: desc } });
  }

  // Sembrar frases del chatbot felino en MongoDB Atlas
  const colFrases = db.collection('chatbot_frases');
  if ((await colFrases.countDocuments()) === 0) {
    await colFrases.insertMany([
      { texto: 'Miau 🐾' },
      { texto: 'Miau, miau miau 😺' },
      { texto: 'Miau~ purrrr... miau 🧶' },
      { texto: 'Miau miau! (traducción: quiero caricias) 🐾' },
      { texto: 'Miau... miau miau miau 🐟' },
      { texto: 'Prrrr miau! 😸' }
    ]);
  }
}

// =============================================================================
// 8. INICIALIZACIÓN DEL SERVIDOR
// =============================================================================
async function iniciarServidor() {
  await clienteMongo.connect();
  db = clienteMongo.db('cybercate');

  clientesCollection = db.collection('clientes');
  encargadosCollection = db.collection('encargados');
  adminCollection = db.collection('administradores');

  await inicializarDatosYMigrar();

  // Índices de alto rendimiento en MongoDB Atlas (búsquedas O(1) en logins, tokens y consultas)
  await Promise.all([
    clientesCollection.createIndex({ correo: 1 }, { unique: true }).catch(() => {}),
    clientesCollection.createIndex({ id: 1 }).catch(() => {}),
    adminCollection.createIndex({ correo: 1 }, { unique: true }).catch(() => {}),
    adminCollection.createIndex({ id: 1 }).catch(() => {}),
    encargadosCollection.createIndex({ correo: 1 }, { unique: true }).catch(() => {}),
    encargadosCollection.createIndex({ id: 1 }).catch(() => {}),
    db.collection('pcs').createIndex({ id: 1 }, { unique: true }).catch(() => {}),
    db.collection('pcs').createIndex({ estado: 1 }).catch(() => {}),
    db.collection('reservas').createIndex({ usuarioId: 1 }).catch(() => {}),
    db.collection('reservas').createIndex({ correo: 1 }).catch(() => {}),
    db.collection('reservas').createIndex({ estado: 1 }).catch(() => {}),
    db.collection('sesiones').createIndex({ pc: 1 }).catch(() => {}),
    db.collection('sesiones').createIndex({ cerrado: 1 }).catch(() => {}),
    db.collection('pedidos_log').createIndex({ fecha: -1 }).catch(() => {}),
    db.collection('cierres_caja').createIndex({ fecha: -1 }).catch(() => {}),
    db.collection('sugerencias').createIndex({ estado: 1, fechaCreacion: -1 }).catch(() => {}),
    db.collection('gatos').createIndex({ nombre: 1 }).catch(() => {})
  ]);

  console.log('Conectado exitosamente a MongoDB Atlas (Base: cybercate) con contraseñas encriptadas (bcrypt) e índices optimizados');

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`API CyberCaté escuchando en http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  iniciarServidor().catch(err => {
    console.error('Error al conectar con MongoDB Atlas:', err);
    process.exit(1);
  });
}

module.exports = { app, iniciarServidor };
