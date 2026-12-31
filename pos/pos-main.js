/* ARAMO POS · main.js del POS de Windows, igual al original, corriendo en el navegador.
   Generado por build_pos.py: solo cambia Electron/disco por la versión web (pos-web.js). */
window.POS_MAIN = function (H) {
// main.js — Electron main process con sql.js (WebAssembly, sin compilación nativa)
'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = H.electron;
const path   = H.path;
const fs     = H.fs;
const https  = H.https;
const crypto = H.crypto;
const process = H.process, __dirname = '';

const isDev = process.env.NODE_ENV === 'development';

// ──────────────────────────────────────────────
// BASE DE DATOS (sql.js — WebAssembly)
// ──────────────────────────────────────────────
let db;
let dbFilePath;
let CONFIG_FABRICA = []; // los ajustes con que nace una caja nueva (pos-dia.js: comoNueva)
let _inTransaction = false; // evita que saveDB() llame db.export() dentro de BEGIN/COMMIT

// ─ Helpers que imitan la API de better-sqlite3 ─
function prepare(sql) {
  return {
    run(...args) {
      const params = (args.length === 1 && Array.isArray(args[0])) ? args[0] : args.flat();
      db.run(sql, params.length ? params : []);
      // No persistir mientras hay una transacción activa; db.export() puede
      // interferir con el estado interno de sql.js durante BEGIN…COMMIT.
      if (!_inTransaction) saveDB();
      const r = db.exec('SELECT last_insert_rowid()');
      return { lastInsertRowid: r[0]?.values?.[0]?.[0] ?? null };
    },
    get(...args) {
      const params = (args.length === 1 && Array.isArray(args[0])) ? args[0] : args.flat();
      const stmt = db.prepare(sql);
      if (params.length) stmt.bind(params);
      const row = stmt.step() ? stmt.getAsObject() : null;
      stmt.free();
      return row;
    },
    all(...args) {
      const params = (args.length === 1 && Array.isArray(args[0])) ? args[0] : args.flat();
      const stmt = db.prepare(sql);
      if (params.length) stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    },
  };
}

function dbExec(sql) {
  db.run(sql);
  saveDB();
}

function saveDB() {
  // web: no se exporta en cada cambio; pos-web.js guarda en el dispositivo y sube a la nube
  if (!db) return;
  H.cambio();
}

// ──────────────────────────────────────────────
// BACKUPS
// ──────────────────────────────────────────────
function backupDir() {
  return path.join(app.getPath('documents'), 'ARAMO POS', 'Backups');
}

function backupDB() {
  if (!db || !dbFilePath) return { ok: false, error: 'DB no inicializada' };
  try {
    saveDB(); // garantizar que el archivo en disco esté actualizado

    const now    = new Date();
    const fecha  = now.toISOString().slice(0, 10);                  // 2026-06-13
    const hora   = now.toTimeString().slice(0, 5).replace(':', ''); // 1430
    const nombre = `backup_pos_aramo_${fecha}_${hora}.db`;

    const dir = backupDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const destLocal = path.join(dir, nombre);
    fs.copyFileSync(dbFilePath, destLocal);

    // Copia a carpeta de nube si está configurada y existe
    try {
      const r = prepare('SELECT valor FROM configuracion WHERE clave = ?').get(['backup_carpeta_nube']);
      const nubeDir = r?.valor;
      if (nubeDir && fs.existsSync(nubeDir)) {
        fs.copyFileSync(dbFilePath, path.join(nubeDir, nombre));
      }
    } catch(_) {}

    // Mantener solo los últimos 30 respaldos
    try {
      const archivos = fs.readdirSync(dir)
        .filter(f => f.startsWith('backup_pos_aramo_') && f.endsWith('.db'))
        .sort(); // fecha ISO ordena bien alfanuméricamente
      if (archivos.length > 30) {
        for (const f of archivos.slice(0, archivos.length - 30)) {
          try { fs.unlinkSync(path.join(dir, f)); } catch(_) {}
        }
      }
    } catch(_) {}

    return { ok: true, nombre, ruta: destLocal };
  } catch (err) {
    console.error('[backup] Error:', err.message);
    return { ok: false, error: err.message };
  }
}

function backupDiario() {
  try {
    const hoy = new Date().toISOString().slice(0, 10);
    const dir = backupDir();
    if (!fs.existsSync(dir)) { backupDB(); return; }
    const existe = fs.readdirSync(dir)
      .some(f => f.startsWith(`backup_pos_aramo_${hoy}`) && f.endsWith('.db'));
    if (!existe) backupDB();
  } catch(e) {}
}

function registrarMovimiento({ producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo = '', costo_unitario = 0, usuario = '' }) {
  try {
    prepare(`
      INSERT INTO movimientos_inventario
        (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, costo_unitario, usuario)
      VALUES (?,?,?,?,?,?,?,?)
    `).run([producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, costo_unitario, usuario]);
  } catch(e) {
    console.error('[kardex]', e.message);
  }
}

function transaction(fn) {
  return (...args) => {
    _inTransaction = true;
    db.run('BEGIN');
    try {
      const result = fn(...args);
      db.run('COMMIT');
      _inTransaction = false;
      saveDB(); // persistir solo tras el COMMIT exitoso
      return result;
    } catch (originalError) {
      _inTransaction = false;
      try {
        db.run('ROLLBACK');
      } catch (_rollbackErr) {
        // El ROLLBACK puede fallar si sql.js ya revirtió internamente;
        // ignoramos ese error secundario y relanzamos el error original.
      }
      throw originalError;
    }
  };
}

async function initDB() {
  // web: la base viene del dispositivo o de la nube (pos-web.js)
  const SQL = await H.sql();
  dbFilePath = 'web';
  const buf = H.bytes();
  if (db) { try { db.close(); } catch (_) {} } // web: al traer una copia nueva, la vieja se libera
  db = buf ? new SQL.Database(buf) : new SQL.Database();

  db.run('PRAGMA foreign_keys = ON');

  // ── Schema ──
  db.run(`CREATE TABLE IF NOT EXISTS configuracion (
    clave TEXT PRIMARY KEY, valor TEXT NOT NULL DEFAULT ''
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS categorias (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE,
    color  TEXT DEFAULT '#4CAF50'
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS productos (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo            TEXT,
    nombre            TEXT NOT NULL,
    descripcion       TEXT DEFAULT '',
    precio            REAL NOT NULL DEFAULT 0,
    costo             REAL DEFAULT 0,
    stock             REAL DEFAULT 0,
    stock_minimo      REAL DEFAULT 0,
    unidad            TEXT DEFAULT 'unidad',
    precios_unidad    TEXT DEFAULT '{}',
    tasa_impuesto     REAL DEFAULT 0,
    categoria_id      INTEGER REFERENCES categorias(id),
    activo            INTEGER DEFAULT 1,
    fecha_creacion    TEXT DEFAULT (datetime('now','localtime')),
    fecha_modificacion TEXT DEFAULT (datetime('now','localtime'))
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS cajas (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_apertura         TEXT DEFAULT (datetime('now','localtime')),
    fecha_cierre           TEXT,
    monto_apertura         REAL DEFAULT 0,
    monto_cierre_calculado REAL DEFAULT 0,
    monto_cierre_real      REAL DEFAULT 0,
    diferencia             REAL DEFAULT 0,
    estado                 TEXT DEFAULT 'abierta',
    notas_apertura         TEXT DEFAULT '',
    notas_cierre           TEXT DEFAULT '',
    usuario                TEXT DEFAULT 'Admin'
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS arqueo_detalle (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    caja_id          INTEGER REFERENCES cajas(id),
    tipo             TEXT NOT NULL,
    denominacion     REAL NOT NULL,
    tipo_denominacion TEXT NOT NULL,
    cantidad         INTEGER DEFAULT 0,
    subtotal         REAL DEFAULT 0
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS ventas (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    numero          TEXT UNIQUE NOT NULL,
    fecha           TEXT DEFAULT (datetime('now','localtime')),
    subtotal        REAL NOT NULL DEFAULT 0,
    descuento_total REAL DEFAULT 0,
    impuesto        REAL DEFAULT 0,
    total           REAL NOT NULL DEFAULT 0,
    metodo_pago     TEXT DEFAULT 'efectivo',
    monto_recibido  REAL DEFAULT 0,
    cambio          REAL DEFAULT 0,
    estado          TEXT DEFAULT 'completada',
    caja_id         INTEGER,
    cliente_nombre  TEXT DEFAULT '',
    cliente_cedula  TEXT DEFAULT '',
    notas           TEXT DEFAULT ''
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS venta_items (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    venta_id              INTEGER REFERENCES ventas(id),
    producto_id           INTEGER REFERENCES productos(id),
    nombre                TEXT NOT NULL,
    precio_unitario       REAL NOT NULL,
    cantidad              REAL NOT NULL,
    unidad                TEXT NOT NULL,
    tasa_impuesto         REAL DEFAULT 0,
    descuento             REAL DEFAULT 0,
    subtotal              REAL NOT NULL,
    promocion_id          INTEGER,
    promocion_descripcion TEXT DEFAULT ''
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS promociones (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre          TEXT NOT NULL,
    descripcion     TEXT DEFAULT '',
    tipo            TEXT NOT NULL,
    valor           REAL DEFAULT 0,
    precio_especial REAL DEFAULT 0,
    producto_id     INTEGER REFERENCES productos(id),
    fecha_inicio    TEXT,
    fecha_fin       TEXT,
    activo          INTEGER DEFAULT 1,
    fecha_creacion  TEXT DEFAULT (datetime('now','localtime'))
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS cajeros (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre     TEXT NOT NULL,
    cedula     TEXT DEFAULT '',
    pin_hash   TEXT NOT NULL,
    pin_salt   TEXT NOT NULL,
    rol        TEXT DEFAULT 'cajero',
    estado     TEXT DEFAULT 'activo',
    color      TEXT DEFAULT '#1565C0',
    created_at TEXT DEFAULT (datetime('now','localtime'))
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS facturas_electronicas (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    venta_id           INTEGER UNIQUE REFERENCES ventas(id),
    clave              TEXT UNIQUE,
    numero_consecutivo TEXT,
    tipo_documento     TEXT DEFAULT '01',
    xml_enviado        TEXT DEFAULT '',
    xml_respuesta      TEXT DEFAULT '',
    estado             TEXT DEFAULT 'pendiente',
    fecha_envio        TEXT,
    fecha_respuesta    TEXT,
    mensaje_hacienda   TEXT DEFAULT '',
    fecha_creacion     TEXT DEFAULT (datetime('now','localtime'))
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id    INTEGER REFERENCES productos(id),
    tipo           TEXT NOT NULL,
    cantidad       REAL NOT NULL,
    stock_anterior REAL NOT NULL DEFAULT 0,
    stock_nuevo    REAL NOT NULL DEFAULT 0,
    motivo         TEXT DEFAULT '',
    costo_unitario REAL DEFAULT 0,
    usuario        TEXT DEFAULT '',
    fecha          TEXT DEFAULT (datetime('now','localtime'))
  )`);

  // ── Config por defecto ──
  const configs = [
    ['empresa_nombre','ARAMO Frutas y Verduras'],
    ['empresa_cedula','3101000000'],
    ['empresa_tipo_cedula','02'],
    ['empresa_telefono',''],
    ['empresa_correo',''],
    ['empresa_direccion','San José, Costa Rica'],
    ['empresa_provincia','1'],
    ['empresa_canton','01'],
    ['empresa_distrito','01'],
    ['empresa_actividad','011101'],
    ['moneda','CRC'],
    ['siguiente_numero','1'],
    ['hacienda_usuario',''],
    ['hacienda_password',''],
    ['hacienda_ambiente','stag'],
    ['mostrar_impuesto','0'],
    ['sinpe_numero',''],
    ['sinpe_destinos',''],
  ];
  CONFIG_FABRICA = configs;
  for (const [k, v] of configs) {
    db.run('INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)', [k, v]);
  }

  // ── Categorías ──
  const cats = [
    ['Frutas','#FF9800'],['Verduras','#4CAF50'],['Hierbas','#8BC34A'],
    ['Raíces','#795548'],['Cítricos','#FFC107'],['Lácteos','#90CAF9'],
    ['Granos','#FFD54F'],['Otros','#9E9E9E'],['Despensa','#A1887F'],
  ];
  for (const [n, c] of cats) {
    db.run('INSERT OR IGNORE INTO categorias (nombre, color) VALUES (?, ?)', [n, c]);
  }

  // Migración: columna codigo_cabys
  try { db.run('ALTER TABLE productos ADD COLUMN codigo_cabys TEXT DEFAULT ""'); } catch(e) {}

  // Migraciones cajeros (para DBs anteriores sin la tabla)
  try { db.run('ALTER TABLE cajeros ADD COLUMN cedula TEXT DEFAULT ""'); } catch(e) {}

  // Migraciones ventas — columnas de pago mixto
  try { db.run('ALTER TABLE ventas ADD COLUMN pago_efectivo REAL DEFAULT 0'); } catch(e) {}
  try { db.run('ALTER TABLE ventas ADD COLUMN pago_tarjeta  REAL DEFAULT 0'); } catch(e) {}
  try { db.run('ALTER TABLE ventas ADD COLUMN pago_sinpe    REAL DEFAULT 0'); } catch(e) {}

  // Migraciones — descuentos manuales
  try { db.run('ALTER TABLE cajeros     ADD COLUMN desc_max_pct    REAL DEFAULT 10'); } catch(e) {}
  try { db.run('ALTER TABLE ventas      ADD COLUMN desc_global_pct   REAL DEFAULT 0'); } catch(e) {}
  try { db.run('ALTER TABLE ventas      ADD COLUMN desc_global_monto REAL DEFAULT 0'); } catch(e) {}
  try { db.run('ALTER TABLE venta_items ADD COLUMN desc_manual_pct   REAL DEFAULT 0'); } catch(e) {}

  // Migraciones — metadatos de anulación
  try { db.run('ALTER TABLE ventas ADD COLUMN anulado_por    TEXT DEFAULT NULL'); } catch(e) {}
  try { db.run('ALTER TABLE ventas ADD COLUMN anulado_fecha  TEXT DEFAULT NULL'); } catch(e) {}
  try { db.run('ALTER TABLE ventas ADD COLUMN anulado_motivo TEXT DEFAULT NULL'); } catch(e) {}

  // Migración — emoji por producto
  try { db.run('ALTER TABLE productos ADD COLUMN emoji TEXT DEFAULT ""'); } catch(e) {}
  try { db.run("ALTER TABLE productos ADD COLUMN precios_unidad TEXT DEFAULT '{}'"); } catch(e) {}

  // Migraciones — producto genérico / CABYS por línea
  try { db.run('ALTER TABLE venta_items ADD COLUMN cabys_codigo      TEXT    DEFAULT ""'); } catch(e) {}
  try { db.run('ALTER TABLE venta_items ADD COLUMN producto_generico INTEGER DEFAULT 0');  } catch(e) {}

  // Migración — permisos individuales por cajero
  try { db.run("ALTER TABLE cajeros ADD COLUMN permisos TEXT DEFAULT '{}'"); } catch(e) {}

  // web · fiado: teléfono del cliente en la venta y los pagos que va haciendo
  try { db.run('ALTER TABLE ventas ADD COLUMN cliente_tel TEXT DEFAULT ""'); } catch(e) {}
  db.run(`CREATE TABLE IF NOT EXISTS fiado_pagos (
    id INTEGER PRIMARY KEY AUTOINCREMENT, cliente TEXT NOT NULL, tel TEXT DEFAULT '', monto REAL NOT NULL,
    metodo TEXT DEFAULT 'efectivo', sinpe_destino TEXT DEFAULT '', caja_id INTEGER, usuario TEXT DEFAULT '',
    notas TEXT DEFAULT '', estado TEXT DEFAULT 'ok', fecha TEXT DEFAULT (datetime('now','localtime'))
  )`);
  // web · caja compartida: lo que ya se hizo de la fila (para no hacer nada dos veces)
  db.run(`CREATE TABLE IF NOT EXISTS pos_cola_hecho (
    id TEXT PRIMARY KEY, c TEXT DEFAULT '', estado TEXT DEFAULT 'hecho', res TEXT DEFAULT '', disp TEXT DEFAULT '',
    fecha TEXT DEFAULT (datetime('now','localtime'))
  )`);

  // Migración — a quién le hicieron el SINPE (texto "Nombre · teléfono", NULL si no hubo SINPE)
  try { db.run('ALTER TABLE ventas ADD COLUMN sinpe_destino TEXT DEFAULT NULL'); } catch(e) {}
  // Cobros que llegan del Mostrador: el id del cobro (pedido|fecha) evita registrar dos veces la misma venta
  try { db.run('ALTER TABLE ventas ADD COLUMN origen_id TEXT DEFAULT NULL'); } catch(e) {}

  // Factura electrónica pedida en la venta (dueño, 27 dic 2026): a nombre de quién va. La clave y el número los pone Hacienda, no esta app.
  for (const k of ['receptor_nombre', 'receptor_cedula', 'receptor_tipo', 'receptor_correo', 'receptor_actividad'])
    try { db.run(`ALTER TABLE facturas_electronicas ADD COLUMN ${k} TEXT DEFAULT ''`); } catch(e) {}
  db.run(`CREATE TABLE IF NOT EXISTS clientes_factura (
    cedula TEXT PRIMARY KEY, tipo TEXT DEFAULT '', nombre TEXT DEFAULT '', correo TEXT DEFAULT '', actividad TEXT DEFAULT '',
    fecha TEXT DEFAULT (datetime('now','localtime'))
  )`);

  // Migración — catálogo de ARAMO: a qué producto de ARAMO corresponde y si lo agregó el catálogo
  try { db.run("ALTER TABLE productos ADD COLUMN catalogo_id TEXT DEFAULT ''"); } catch(e) {}
  try { db.run("ALTER TABLE productos ADD COLUMN origen TEXT DEFAULT ''"); } catch(e) {}

  // Migración — el costo del producto en el momento de la venta (Control total: cuánto costó lo que se vendió, aunque el costo cambie después)
  try { db.run('ALTER TABLE venta_items ADD COLUMN costo_unitario REAL DEFAULT NULL'); } catch(e) {}

  // Migración (2026-11-30) — quién vendió (el que se identificó con su PIN en el POS celular): es el responsable de esa venta
  try { db.run("ALTER TABLE ventas ADD COLUMN vendedor TEXT DEFAULT ''"); } catch(e) {}
  // Migración (2026-11-30) — el departamento de un producto suelto (Verdurería o Bodega), escogido al cobrarlo en el POS celular
  try { db.run("ALTER TABLE venta_items ADD COLUMN departamento TEXT DEFAULT ''"); } catch(e) {}
  // Migración (2026-12-25) — quién hizo cada cosa: el registro (pos-registro.js), quién tiene la caja a cargo ahora y quién la cerró,
  // y los precios que cambiaron (antes vivían en un solo aparato: por eso no salían en el POS celular)
  try { db.run("ALTER TABLE cajas ADD COLUMN encargado TEXT DEFAULT ''"); } catch(e) {}
  try { db.run("ALTER TABLE cajas ADD COLUMN cerro TEXT DEFAULT ''"); } catch(e) {}
  db.run(`CREATE TABLE IF NOT EXISTS registro (
    id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT DEFAULT (datetime('now','localtime')), quien TEXT DEFAULT '', que TEXT DEFAULT '',
    detalle TEXT DEFAULT '', antes TEXT DEFAULT '', despues TEXT DEFAULT '', ap TEXT DEFAULT '', ref TEXT DEFAULT '', aut TEXT DEFAULT ''
  )`);
  db.run('CREATE INDEX IF NOT EXISTS registro_fecha ON registro (fecha)');
  db.run('CREATE TABLE IF NOT EXISTS precio_notas (pid INTEGER PRIMARY KEY, datos TEXT NOT NULL)');
  // Migración (2026-12-30) — la plata que SALE del cajón (punto 1 del dueño): las salidas anotadas a mano y, solas, las devoluciones y
  // anulaciones en efectivo. `entro` y `venta_caja`: cuándo y en qué turno había entrado esa plata, así un turno ya cerrado no cambia.
  db.run(`CREATE TABLE IF NOT EXISTS caja_efectivo (
    id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT DEFAULT (datetime('now','localtime')), caja_id INTEGER, venta_caja INTEGER,
    venta_id INTEGER, entro TEXT DEFAULT '', tipo TEXT DEFAULT 'otro', monto REAL NOT NULL, motivo TEXT DEFAULT '', quien TEXT DEFAULT '',
    aut TEXT DEFAULT '', estado TEXT DEFAULT 'ok', anulada_por TEXT DEFAULT '', anulada_fecha TEXT DEFAULT ''
  )`);
  // Migración (2026-12-03) — artículo ya devuelto: no se devuelve dos veces ni vuelve al stock otra vez al anular la venta
  try { db.run('ALTER TABLE venta_items ADD COLUMN devuelto INTEGER DEFAULT 0'); } catch(e) {}

  // Admin por defecto si no existe ningún administrador
  const adminCnt = prepare(`SELECT COUNT(*) AS n FROM cajeros WHERE rol = 'administrador'`).get();
  if (!adminCnt || adminCnt.n === 0) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update('1234' + salt).digest('hex');
    prepare(`INSERT INTO cajeros (nombre, cedula, pin_hash, pin_salt, rol, estado, color)
             VALUES (?,?,?,?,?,?,?)`)
      .run(['Administrador', '', hash, salt, 'administrador', 'activo', '#1a472a']);
  }

  // ── Productos de muestra ──
  const cnt = prepare('SELECT COUNT(*) AS n FROM productos').get();
  if (!cnt || cnt.n === 0) {
    const prodData = [
      ['001','Manzana Roja',    1200,750, 50,5, 'kg',     1],
      ['002','Banano',           500,300,100,10,'kg',     1],
      ['003','Papaya',          1400,900, 20,3, 'kg',     1],
      ['004','Piña',            1800,1200,15,2, 'unidad', 1],
      ['005','Sandía',          2000,1300,10,2, 'unidad', 1],
      ['006','Naranja',          800,500, 40,5, 'kg',     5],
      ['007','Limón',            600,350, 30,5, 'kg',     5],
      ['008','Zanahoria',        700,450, 30,5, 'kg',     2],
      ['009','Tomate',           900,580, 25,5, 'kg',     2],
      ['010','Lechuga',          800,500, 20,3, 'unidad', 2],
      ['011','Chile Dulce',     1200,800, 15,3, 'kg',     2],
      ['012','Pepino',           600,380, 20,3, 'kg',     2],
      ['013','Brócoli',         1500,1000,10,2, 'unidad', 2],
      ['014','Repollo',          700,450, 15,3, 'unidad', 2],
      ['015','Culantro',         500,300, 30,5, 'unidad', 3],
      ['016','Apio',             600,380, 20,3, 'unidad', 3],
      ['017','Yuca',             600,380, 20,5, 'kg',     4],
      ['018','Ñame',            1000,650, 10,2, 'kg',     4],
      ['019','Camote',           700,450, 15,3, 'kg',     4],
      ['020','Plátano Maduro',   500,300, 50,10,'kg',     1],
    ];
    for (const r of prodData) {
      db.run(
        'INSERT INTO productos (codigo,nombre,precio,costo,stock,stock_minimo,unidad,categoria_id) VALUES (?,?,?,?,?,?,?,?)',
        r
      );
    }
  }

  saveDB();
}

// Número de venta
function generarNumeroVenta(prefijo = 'VTA') {
  const cfg = prepare('SELECT valor FROM configuracion WHERE clave = ?').get(['siguiente_numero']);
  const n = parseInt(cfg?.valor || '1', 10);
  db.run('UPDATE configuracion SET valor = ? WHERE clave = ?', [String(n + 1), 'siguiente_numero']);
  const now = new Date();
  const fecha = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  return `${prefijo}-${fecha}-${String(n).padStart(4,'0')}`;
}

// ──────────────────────────────────────────────
// VENTANA
// ──────────────────────────────────────────────
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366, height: 768,
    minWidth: 1024, minHeight: 600,
    title: 'ARAMO Frutas y Verduras - POS',
    backgroundColor: '#1B5E20',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  mainWindow.maximize();
  mainWindow.setMenuBarVisibility(false);

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  // Interceptar cierre de ventana para mostrar opciones de caja
  mainWindow.on('close', (e) => {
    const caja = prepare(`SELECT * FROM cajas WHERE estado='abierta' LIMIT 1`).get();
    if (!caja) return; // sin caja abierta → cierre normal
    e.preventDefault(); // bloquear cierre inmediato
    mainWindow.webContents.send('app:before-close', {
      cajero:         caja.usuario,
      fecha_apertura: caja.fecha_apertura,
    });
  });
}

// Renderer pide cerrar definitivamente (tras arqueo o salir sin cerrar)
ipcMain.on('app:force-close', () => {
  if (mainWindow) {
    mainWindow.removeAllListeners('close'); // evitar que el interceptor vuelva a disparar
    mainWindow.close();
  }
});

app.whenReady().then(async () => {
  try {
    await initDB();
    backupDiario();
    createWindow();
  } catch (err) {
    dialog.showErrorBox('Error al iniciar', `No se pudo inicializar la base de datos:\n${err.message}`);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (db) saveDB();
  if (process.platform !== 'darwin') app.quit();
});

// ──────────────────────────────────────────────
// IPC — CATEGORÍAS
// ──────────────────────────────────────────────
ipcMain.handle('categorias:listar', () =>
  prepare('SELECT * FROM categorias ORDER BY nombre').all()
);

// ──────────────────────────────────────────────
// IPC — PRODUCTOS
// ──────────────────────────────────────────────
// siempre en orden alfabético de verdad (Á con la A, ñ después de la n, sin importar mayúsculas): SQLite ordena por código de letra
const porNombre = (a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base', numeric: true });
ipcMain.handle('productos:listar', () =>
  prepare(`
    SELECT p.*, c.nombre AS categoria_nombre, c.color AS categoria_color
    FROM productos p
    LEFT JOIN categorias c ON p.categoria_id = c.id
    WHERE p.activo = 1 ORDER BY p.nombre
  `).all().sort(porNombre)
);

ipcMain.handle('productos:buscar', (_, q) => {
  const like = `%${q}%`;
  return prepare(`
    SELECT p.*, c.nombre AS categoria_nombre
    FROM productos p
    LEFT JOIN categorias c ON p.categoria_id = c.id
    WHERE p.activo = 1 AND (p.nombre LIKE ? OR p.codigo LIKE ?)
    ORDER BY p.nombre
  `).all([like, like]).sort(porNombre).slice(0, 30);
});

ipcMain.handle('productos:obtener', (_, id) =>
  prepare(`
    SELECT p.*, c.nombre AS categoria_nombre
    FROM productos p LEFT JOIN categorias c ON p.categoria_id = c.id
    WHERE p.id = ?
  `).get([id])
);

ipcMain.handle('productos:crear', (_, d) => {
  const r = prepare(`
    INSERT INTO productos (codigo,nombre,descripcion,precio,costo,stock,stock_minimo,unidad,precios_unidad,tasa_impuesto,categoria_id,codigo_cabys,emoji)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run([d.codigo||'', d.nombre, d.descripcion||'', d.precio, d.costo||0, d.stock||0, d.stock_minimo||0, d.unidad, d.precios_unidad||'{}', d.tasa_impuesto||0, d.categoria_id||null, d.codigo_cabys||'', d.emoji||'']);
  return { id: r.lastInsertRowid, ...d };
});

ipcMain.handle('productos:actualizar', (_, id, d) => {
  // Lo que no viene en `d` se queda como está en ESTA base. Antes el POS celular mandaba el producto entero con el stock
  // y el costo de su copia (atrasada) y, al cambiar solo un precio, devolvía el stock a lo que tenía su copia.
  d = d || {};
  const _act = prepare('SELECT * FROM productos WHERE id = ?').get([id]) || {};
  for (const k of ['codigo','nombre','descripcion','precio','costo','stock','stock_minimo','unidad','tasa_impuesto','categoria_id','codigo_cabys','emoji'])
    if (!Object.prototype.hasOwnProperty.call(d, k)) d = { ...d, [k]: _act[k] };
  prepare(`
    UPDATE productos SET
      codigo=?, nombre=?, descripcion=?, precio=?, costo=?, stock=?, stock_minimo=?,
      unidad=?, tasa_impuesto=?, categoria_id=?, codigo_cabys=?, emoji=?,
      fecha_modificacion=datetime('now','localtime')
    WHERE id=?
  `).run([d.codigo||'', d.nombre, d.descripcion||'', d.precio, d.costo||0, d.stock||0, d.stock_minimo||0, d.unidad, d.tasa_impuesto||0, d.categoria_id||null, d.codigo_cabys||'', d.emoji||'', id]);
  if (Object.prototype.hasOwnProperty.call(d || {}, 'precios_unidad')) {
    prepare('UPDATE productos SET precios_unidad=? WHERE id=?').run([d.precios_unidad || '{}', id]);
  }
  return { id, ...d };
});

ipcMain.handle('productos:crear_lote', (_, lista) => {
  return transaction(() => {
    const resultados = [];
    for (const d of lista) {
      const r = prepare(`
        INSERT INTO productos (codigo,nombre,descripcion,precio,costo,stock,stock_minimo,unidad,tasa_impuesto,categoria_id,codigo_cabys)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
      `).run([d.codigo||'', d.nombre, d.descripcion||'', d.precio, d.costo||0, d.stock||0, d.stock_minimo||0, d.unidad||'unidad', d.tasa_impuesto||0, d.categoria_id||null, d.codigo_cabys||'']);
      resultados.push({ id: r.lastInsertRowid, nombre: d.nombre });
    }
    return resultados;
  })();
});

ipcMain.handle('productos:eliminar', (_, id) => {
  prepare('UPDATE productos SET activo = 0 WHERE id = ?').run([id]);
  return { ok: true };
});

ipcMain.handle('productos:ajustar_stock', (_, id, cantidad) => {
  prepare('UPDATE productos SET stock = stock + ? WHERE id = ?').run([cantidad, id]);
  return prepare('SELECT stock FROM productos WHERE id = ?').get([id]);
});

// ──────────────────────────────────────────────
// IPC — PROMOCIONES
// ──────────────────────────────────────────────
ipcMain.handle('promociones:listar', () =>
  prepare(`
    SELECT pr.*, p.nombre AS producto_nombre
    FROM promociones pr LEFT JOIN productos p ON pr.producto_id = p.id
    ORDER BY pr.activo DESC, pr.nombre
  `).all()
);

ipcMain.handle('promociones:activas', (_, productoId) => {
  const hoy = new Date().toISOString().slice(0, 10);
  return prepare(`
    SELECT * FROM promociones
    WHERE activo = 1
      AND (producto_id = ? OR producto_id IS NULL)
      AND (fecha_inicio IS NULL OR fecha_inicio <= ?)
      AND (fecha_fin IS NULL OR fecha_fin >= ?)
  `).all([productoId, hoy, hoy]);
});

ipcMain.handle('promociones:crear', (_, d) => {
  const r = prepare(`
    INSERT INTO promociones (nombre,descripcion,tipo,valor,precio_especial,producto_id,fecha_inicio,fecha_fin,activo)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run([d.nombre, d.descripcion||'', d.tipo, d.valor||0, d.precio_especial||0, d.producto_id||null, d.fecha_inicio||null, d.fecha_fin||null, d.activo??1]);
  return { id: r.lastInsertRowid, ...d };
});

ipcMain.handle('promociones:actualizar', (_, id, d) => {
  prepare(`
    UPDATE promociones SET
      nombre=?, descripcion=?, tipo=?, valor=?, precio_especial=?,
      producto_id=?, fecha_inicio=?, fecha_fin=?, activo=?
    WHERE id=?
  `).run([d.nombre, d.descripcion||'', d.tipo, d.valor||0, d.precio_especial||0, d.producto_id||null, d.fecha_inicio||null, d.fecha_fin||null, d.activo??1, id]);
  return { id, ...d };
});

ipcMain.handle('promociones:eliminar', (_, id) => {
  prepare('DELETE FROM promociones WHERE id = ?').run([id]);
  return { ok: true };
});

// ──────────────────────────────────────────────
// SINPE por destinatario (ventas completadas). Mismo criterio de monto que el resto:
// ventas con pago_* usan pago_sinpe; las viejas sin reparto usan el total si fueron 'sinpe'.
// ──────────────────────────────────────────────
const SQL_MONTO_SINPE = `CASE WHEN (pago_efectivo+pago_tarjeta+pago_sinpe)>0 THEN pago_sinpe
               WHEN metodo_pago='sinpe' THEN total ELSE 0 END`;
// Lo que cada venta completada deja en cada método, en colones enteros y SIN el vuelto (la suma da el total):
//  · efectivo / tarjeta / sinpe: todo el total en ese método (pago_efectivo guarda lo que el cliente entregó, vuelto incluido: no sirve);
//  · mixto: tarjeta y SINPE como se guardaron (sin pasar del total) y el efectivo es lo que falta para el total;
//  · fiado y otros: nada de esto (el fiado no es plata que entró).
// pos-dia.js (partir) hace la misma cuenta: la pantalla Caja, el cierre y el resumen del día dan lo mismo.
const SQL_TARJETA = `CASE metodo_pago WHEN 'tarjeta' THEN ROUND(total)
    WHEN 'mixto' THEN MIN(ROUND(total), MAX(0, ROUND(pago_tarjeta))) ELSE 0 END`;
const SQL_SINPE = `CASE metodo_pago WHEN 'sinpe' THEN ROUND(total)
    WHEN 'mixto' THEN MIN(ROUND(total) - MIN(ROUND(total), MAX(0, ROUND(pago_tarjeta))), MAX(0, ROUND(pago_sinpe))) ELSE 0 END`;
const SQL_EFECTIVO = `CASE metodo_pago WHEN 'efectivo' THEN ROUND(total)
    WHEN 'mixto' THEN ROUND(total) - MIN(ROUND(total), MAX(0, ROUND(pago_tarjeta)))
      - MIN(ROUND(total) - MIN(ROUND(total), MAX(0, ROUND(pago_tarjeta))), MAX(0, ROUND(pago_sinpe))) ELSE 0 END`;
function sinpePorDestino(where, params) {
  return prepare(`
    SELECT COALESCE(NULLIF(TRIM(sinpe_destino),''),'Sin destinatario') AS destino,
      COUNT(*) AS num_ventas, COALESCE(SUM(${SQL_MONTO_SINPE}),0) AS monto
    FROM ventas
    WHERE estado = 'completada' AND (${SQL_MONTO_SINPE}) > 0 AND ${where}
    GROUP BY 1 ORDER BY monto DESC
  `).all(params);
}

// ──────────────────────────────────────────────
// web · FIADO: ventas al fiado (metodo_pago = 'fiado') y los pagos que el cliente va haciendo
// ──────────────────────────────────────────────
function claveCliente(nombre, tel) {
  const t = String(tel || '').replace(/\D/g, '').replace(/^506(?=\d{8}$)/, '');
  if (t.length === 8) return 't' + t;
  return 'n' + String(nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
function abonosCaja(cajaId) {
  const r = prepare(`SELECT COALESCE(SUM(CASE WHEN metodo='efectivo' THEN monto END),0) AS efectivo,
      COALESCE(SUM(CASE WHEN metodo='sinpe' THEN monto END),0) AS sinpe,
      COALESCE(SUM(CASE WHEN metodo='tarjeta' THEN monto END),0) AS tarjeta, COUNT(*) AS n
    FROM fiado_pagos WHERE caja_id = ? AND estado = 'ok'`).get([cajaId]);
  return { efectivo: +r?.efectivo || 0, sinpe: +r?.sinpe || 0, tarjeta: +r?.tarjeta || 0, n: +r?.n || 0 };
}
// En la caja: lo que se cobró de fiados entra con su forma de pago; lo vendido al fiado se muestra aparte
function sumarFiado(v, cajaId) {
  const ab = abonosCaja(cajaId);
  const fi = prepare(`SELECT COALESCE(SUM(total),0) AS t, COUNT(*) AS n FROM ventas WHERE caja_id = ? AND estado = 'completada' AND metodo_pago = 'fiado'`).get([cajaId]);
  v.abonos_efectivo = ab.efectivo; v.abonos_sinpe = ab.sinpe; v.abonos_tarjeta = ab.tarjeta; v.abonos_n = ab.n;
  v.fiado = +fi?.t || 0; v.fiado_n = +fi?.n || 0;
  v.efectivo = (+v.efectivo || 0) + ab.efectivo; v.sinpe = (+v.sinpe || 0) + ab.sinpe; v.tarjeta = (+v.tarjeta || 0) + ab.tarjeta;
  return v;
}
// web · lo que salió del cajón para pagar compras del local en ese turno (Inicio → «Compras del local»), cada tienda lo suyo
function comprasCaja(cajaId) {
  try {
    const C = window.AramoCompras, t = window.POSWEB && window.POSWEB.tienda();
    if (!C || !t) return 0;
    // un módulo de una sola tienda no mira cuál se le pide y contestaría con lo de Los Ángeles: Moravia nunca resta compras ajenas
    if (t !== 'angeles' && C.lista(t).some(x => (x.tienda || 'angeles') !== t)) return 0;
    const c = prepare('SELECT fecha_apertura, fecha_cierre FROM cajas WHERE id = ?').get([cajaId]);
    return c ? C.deCaja(c.fecha_apertura, c.fecha_cierre, t) : 0;
  } catch (e) { return 0; }
}
window.posComprasCaja = comprasCaja;

// ──────────────────────────────────────────────
// web · EL EFECTIVO DEL TURNO: la ÚNICA cuenta de «Debe haber en caja». La usan la barra, el cierre, la pantalla de Caja, el relevo
// y el resumen del día. Fondo + lo que entró (neto, ya sin el vuelto) − devoluciones − compras del local − salidas.
// ──────────────────────────────────────────────
const SALIDA_TIPOS = ['gasto', 'guardado', 'cliente', 'otro'];   // las que anota una persona; las demás (devolucion, anulacion, pago) salen solas
const efectivoDe = id => +prepare(`SELECT ${SQL_EFECTIVO} AS e FROM ventas WHERE id = ? AND estado = 'completada'`).get([id])?.e || 0;
const turnoAbierto = () => prepare(`SELECT * FROM cajas WHERE estado = 'abierta' ORDER BY id DESC LIMIT 1`).get() || null;
// Se devolvió plata que ya había entrado: sale del turno abierto AHORA. Sin turno abierto no se le resta a ninguno (se cuenta al abrir).
function anotarReverso(o) {
  const monto = Math.round((+o.monto || 0) * 100) / 100;
  if (!(monto > 0)) return;
  const c = turnoAbierto();
  prepare(`INSERT INTO caja_efectivo (caja_id, venta_caja, venta_id, entro, tipo, monto, motivo, quien, aut) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run([c ? c.id : null, o.caja ?? null, o.venta ?? null, o.entro || '', o.tipo, monto, String(o.motivo || '').slice(0, 120),
      String(o.quien || o.aut || (c && (c.encargado || c.usuario)) || '').slice(0, 60), String(o.aut || '').slice(0, 60)]);
}
function efectivoTurno(cajaId) {
  const c = prepare('SELECT * FROM cajas WHERE id = ?').get([cajaId]);
  if (!c) return null;
  const vivas = +prepare(`SELECT COALESCE(SUM(${SQL_EFECTIVO}),0) AS t FROM ventas WHERE caja_id = ? AND estado = 'completada'`).get([cajaId])?.t || 0;
  // lo de este turno que después se devolvió o anuló se vuelve a sumar: ese día sí entró (y sale en el turno en que se devolvió)
  const volvio = {};
  prepare(`SELECT tipo, COALESCE(SUM(monto),0) AS t FROM caja_efectivo WHERE venta_caja = ? AND estado = 'ok' GROUP BY tipo`).all([cajaId]).forEach(r => { volvio[r.tipo] = +r.t || 0; });
  const salio = {};
  prepare(`SELECT tipo, COALESCE(SUM(monto),0) AS t FROM caja_efectivo WHERE caja_id = ? AND estado = 'ok' GROUP BY tipo`).all([cajaId]).forEach(r => { salio[r.tipo] = +r.t || 0; });
  const r2 = n => Math.round(n * 100) / 100;
  const fondo = +c.monto_apertura || 0;
  const ventas = r2(vivas + (volvio.devolucion || 0) + (volvio.anulacion || 0));
  const fiados = r2(abonosCaja(cajaId).efectivo + (volvio.pago || 0));
  const devoluciones = r2((salio.devolucion || 0) + (salio.anulacion || 0) + (salio.pago || 0) + (salio.cliente || 0));
  const salidas = r2((salio.gasto || 0) + (salio.guardado || 0) + (salio.otro || 0));
  const compras = comprasCaja(cajaId);
  return { fondo, ventas, fiados, devoluciones, compras, salidas, total: r2(fondo + ventas + fiados - devoluciones - compras - salidas) };
}
window.posEfectivoTurno = efectivoTurno;
// en el historial: lo que se devolvió en OTRO turno no le baja el efectivo al turno que lo cobró
const devueltoDespues = id => +prepare(`SELECT COALESCE(SUM(monto),0) AS t FROM caja_efectivo WHERE venta_caja = ? AND caja_id IS NOT ? AND estado = 'ok'`).get([id, id])?.t || 0;

// Lo que pinta la barra «Debe haber en caja»
ipcMain.handle('efectivo:estado', () => {
  const c = turnoAbierto();
  if (!c) return { abierta: false };
  const movimientos = prepare('SELECT id, fecha, tipo, monto, motivo, quien, estado, anulada_por FROM caja_efectivo WHERE caja_id = ? ORDER BY id DESC').all([c.id]);
  return { abierta: true, caja_id: c.id, usuario: c.encargado || c.usuario || '', desde: c.fecha_apertura, ...efectivoTurno(c.id), movimientos };
});
ipcMain.handle('efectivo:salida', (ev, d) => {
  const monto = Math.round(+d?.monto || 0), motivo = String(d?.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!(monto > 0)) return { ok: false, error: 'El monto tiene que ser mayor que cero.' };
  if (!SALIDA_TIPOS.includes(d.tipo)) return { ok: false, error: 'Escogé qué clase de salida es.' };
  if (!motivo) return { ok: false, error: 'Falta el motivo.' };
  const c = turnoAbierto();
  if (!c) return { ok: false, error: 'La caja no está abierta.' };
  const quien = String((ev && ev.quien) || c.encargado || c.usuario || '').slice(0, 60);
  const r = prepare('INSERT INTO caja_efectivo (caja_id, tipo, monto, motivo, quien) VALUES (?,?,?,?,?)').run([c.id, d.tipo, monto, motivo, quien]);
  return { ok: true, id: r.lastInsertRowid, monto, tipo: d.tipo, motivo, quien };
});
// Nunca se borra: queda «anulada» con el nombre del administrador. Solo del turno abierto (un turno cerrado no cambia).
ipcMain.handle('efectivo:anular_salida', (_, id, aut) => {
  if (!aut?.autorizo) return { ok: false, error: 'Hace falta el PIN de administrador para anular.' };
  const m = prepare('SELECT * FROM caja_efectivo WHERE id = ?').get([id]);
  if (!m || m.estado !== 'ok' || !SALIDA_TIPOS.includes(m.tipo)) return { ok: false, error: 'Esa salida ya no está.' };
  const c = turnoAbierto();
  if (!c || c.id !== m.caja_id) return { ok: false, error: 'Ese turno ya se cerró: no se puede cambiar.' };
  prepare(`UPDATE caja_efectivo SET estado = 'anulada', anulada_por = ?, anulada_fecha = datetime('now','localtime') WHERE id = ?`).run([String(aut.autorizo).slice(0, 60), id]);
  return { ok: true };
});
function conFiado(filas) { return filas.map(f => sumarFiado(f, f.id)); }
// Un «fiado» a un cliente que se llama «Desechos» no es una venta ni una deuda: es lo que se botó (igual que en pos-dia.js).
const esClienteDesechos = (metodo, nombre) => String(metodo || '').toLowerCase() === 'fiado' &&
  /^desechos?$/.test(String(nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim());
// Todos los clientes con fiado: lo que se llevó, lo que ha pagado y lo que debe (los pagos cubren primero lo más viejo)
function fiadosTodo() {
  const ventas = prepare(`SELECT v.id, v.numero, v.fecha, v.total, v.cliente_nombre, v.cliente_tel, v.notas, v.vendedor, COALESCE(NULLIF(v.vendedor,''), c.usuario) AS cajero
      FROM ventas v LEFT JOIN cajas c ON c.id = v.caja_id
      WHERE v.metodo_pago = 'fiado' AND v.estado = 'completada' ORDER BY v.fecha, v.id`).all()
    .filter(v => !esClienteDesechos('fiado', v.cliente_nombre));
  const pagos = prepare(`SELECT * FROM fiado_pagos WHERE estado = 'ok' ORDER BY fecha, id`).all();
  const M = new Map();
  const cli = (n, t) => {
    const k = claveCliente(n, t);
    if (!M.has(k)) M.set(k, { clave: k, cliente: '', tel: '', ventas: [], pagos: [], fiado: 0, pagado: 0, ultima: '' });
    const c = M.get(k), tt = String(t || '').replace(/\D/g, '').slice(-8);
    if (n && !c.cliente) c.cliente = String(n).trim();
    if (tt.length === 8 && !c.tel) c.tel = tt;
    return c;
  };
  ventas.forEach(v => { const c = cli(v.cliente_nombre, v.cliente_tel); c.ventas.push(v); c.fiado += +v.total || 0; if (v.fecha > c.ultima) c.ultima = v.fecha; });
  pagos.forEach(p => { const c = cli(p.cliente, p.tel); c.pagos.push(p); c.pagado += +p.monto || 0; if (p.fecha > c.ultima) c.ultima = p.fecha; });
  M.forEach(c => {
    let resto = c.pagado;
    c.ventas.forEach(v => { const a = Math.min(Math.max(resto, 0), +v.total || 0); v.abonado = a; v.pagada = a >= (+v.total || 0) - 0.5; resto -= a; });
    c.debe = Math.max(0, Math.round(c.fiado - c.pagado)); c.aFavor = Math.max(0, Math.round(c.pagado - c.fiado));
  });
  return [...M.values()];
}
ipcMain.handle('fiados:clientes', () =>
  fiadosTodo().map(c => ({ clave: c.clave, cliente: c.cliente, tel: c.tel, debe: c.debe, aFavor: c.aFavor, fiado: c.fiado, pagado: c.pagado, n: c.ventas.length, ultima: c.ultima,
      desde: (c.ventas.find(v => !v.pagada) || {}).fecha || '' }))   // desde cuándo debe: la compra más vieja sin terminar de pagar
    .sort((a, b) => (b.debe > 0) - (a.debe > 0) || b.debe - a.debe || String(b.ultima).localeCompare(String(a.ultima)))
);
ipcMain.handle('fiados:cliente', (_, clave) => {
  const c = fiadosTodo().find(x => x.clave === clave) || null;
  // qué se llevó en cada compra (sin lo devuelto)
  if (c) c.ventas.forEach(v => { v.items = prepare('SELECT nombre, cantidad, unidad FROM venta_items WHERE venta_id = ? AND COALESCE(devuelto,0) = 0 ORDER BY nombre').all([v.id]); });
  return c;
});
ipcMain.handle('fiados:debe', (_, nombre, tel) => { const c = fiadosTodo().find(x => x.clave === claveCliente(nombre, tel)); return c ? c.debe : 0; });
ipcMain.handle('fiados:abonar', (_, d) => {
  const monto = Math.round(+d?.monto || 0);
  if (!(monto > 0)) return { ok: false, error: 'El pago tiene que ser mayor que cero.' };
  if (!String(d?.cliente || '').trim()) return { ok: false, error: 'Falta el nombre del cliente.' };
  const caja = prepare(`SELECT id, usuario FROM cajas WHERE estado = 'abierta' ORDER BY id DESC LIMIT 1`).get();
  const metodo = ['efectivo', 'sinpe', 'tarjeta'].includes(d.metodo) ? d.metodo : 'efectivo';
  const r = prepare(`INSERT INTO fiado_pagos (cliente, tel, monto, metodo, sinpe_destino, caja_id, usuario, notas) VALUES (?,?,?,?,?,?,?,?)`)
    .run([String(d.cliente).trim().slice(0, 60), String(d.tel || '').replace(/\D/g, '').slice(-8), monto, metodo,
      metodo === 'sinpe' ? String(d.sinpe_destino || '').slice(0, 80) : '', caja ? caja.id : null, d.usuario || caja?.usuario || '', String(d.notas || '').slice(0, 120)]);
  const c = fiadosTodo().find(x => x.clave === claveCliente(d.cliente, d.tel));
  return { ok: true, id: r.lastInsertRowid, monto, metodo, debe: c ? c.debe : 0, aFavor: c ? c.aFavor : 0, caja_id: caja ? caja.id : null, fecha: prepare('SELECT fecha FROM fiado_pagos WHERE id = ?').get([r.lastInsertRowid])?.fecha };
});
ipcMain.handle('fiados:anular_pago', (ev, id, d) => {
  const p = prepare('SELECT * FROM fiado_pagos WHERE id = ?').get([id]);
  if (!p || p.estado !== 'ok') return { ok: false, error: 'Ese pago ya no está.' };
  transaction(() => {
    prepare(`UPDATE fiado_pagos SET estado = 'anulado', notas = ? WHERE id = ?`).run([(String(p.notas || '') + ' · anulado: ' + String(d?.motivo || '') + (d?.quien ? ' (' + d.quien + ')' : '')).slice(0, 200), id]);
    if ((p.metodo || 'efectivo') === 'efectivo') anotarReverso({ tipo: 'pago', monto: p.monto, caja: p.caja_id, entro: p.fecha, motivo: 'Fiado de ' + p.cliente, quien: ev && ev.quien, aut: d?.quien });
  })();
  return { ok: true };
});
// Para el resumen del día (Control): lo vendido al fiado ese día y lo que se cobró de fiados
ipcMain.handle('fiados:del_dia', (_, fecha) => {
  const todo = fiadosTodo(), ventas = [], pagos = [];
  todo.forEach(c => {
    c.ventas.forEach(v => { if (String(v.fecha).slice(0, 10) === fecha) ventas.push({ id: v.id, numero: v.numero, fecha: v.fecha, cliente: c.cliente, tel: c.tel, monto: +v.total || 0, abonado: Math.round(v.abonado || 0), pagada: !!v.pagada, cajero: v.cajero || '', vendedor: v.vendedor || v.cajero || '', responsable: v.vendedor || v.cajero || '' }); });
    c.pagos.forEach(p => { if (String(p.fecha).slice(0, 10) === fecha) pagos.push({ id: p.id, fecha: p.fecha, cliente: c.cliente, monto: +p.monto || 0, metodo: p.metodo, usuario: p.usuario || '', recibio: p.usuario || '' }); });
  });
  const suma = m => pagos.filter(p => p.metodo === m).reduce((t, p) => t + p.monto, 0);
  return { fiado: ventas.reduce((t, v) => t + v.monto, 0), ventas, pagos, cobrado: { efectivo: suma('efectivo'), sinpe: suma('sinpe'), tarjeta: suma('tarjeta'), total: pagos.reduce((t, p) => t + p.monto, 0) } };
});

// ──────────────────────────────────────────────
// IPC — CAJA
// ──────────────────────────────────────────────
ipcMain.handle('caja:actual', () =>
  prepare(`SELECT * FROM cajas WHERE estado = 'abierta' ORDER BY id DESC LIMIT 1`).get() || null
);

ipcMain.handle('caja:historial', () =>
  conFiado(prepare(`
    SELECT c.*,
      COALESCE(v.num_ventas,   0) AS num_ventas,
      COALESCE(v.total_ventas, 0) AS total_ventas,
      COALESCE(v.efectivo,     0) AS efectivo,
      COALESCE(v.tarjeta,      0) AS tarjeta,
      COALESCE(v.sinpe,        0) AS sinpe,
      COALESCE(v.descuentos,   0) AS descuentos
    FROM cajas c
    LEFT JOIN (
      SELECT caja_id,
        COUNT(*) AS num_ventas,
        COALESCE(SUM(total),0) AS total_ventas,
        COALESCE(SUM(${SQL_EFECTIVO}),0) AS efectivo,
        COALESCE(SUM(${SQL_TARJETA}),0) AS tarjeta,
        COALESCE(SUM(${SQL_SINPE}),0) AS sinpe,
        COALESCE(SUM(descuento_total),0) AS descuentos
      FROM ventas WHERE estado = 'completada'
      GROUP BY caja_id
    ) v ON v.caja_id = c.id
    ORDER BY c.id DESC LIMIT 50
  `).all()).map(f => ({ ...f, efectivo: f.efectivo + devueltoDespues(f.id) }))
);

ipcMain.handle('caja:abrir', (_, d) => {
  prepare(`UPDATE cajas SET estado='forzado_cierre', fecha_cierre=datetime('now','localtime') WHERE estado='abierta'`).run();
  const r = prepare(
    `INSERT INTO cajas (monto_apertura, notas_apertura, usuario) VALUES (?,?,?)`
  ).run([d.monto_apertura||0, d.notas_apertura||'', d.usuario||'Admin']);

  const cajaId = r.lastInsertRowid;

  if (d.denominaciones?.length) {
    for (const den of d.denominaciones) {
      if (den.cantidad > 0) {
        prepare(
          `INSERT INTO arqueo_detalle (caja_id,tipo,denominacion,tipo_denominacion,cantidad,subtotal) VALUES (?,?,?,?,?,?)`
        ).run([cajaId, 'apertura', den.denominacion, den.tipo, den.cantidad, den.cantidad * den.denominacion]);
      }
    }
  }
  return prepare('SELECT * FROM cajas WHERE id = ?').get([cajaId]);
});

ipcMain.handle('caja:cerrar', (_, id, d) => {
  // web: la misma cuenta de la barra «Debe haber en caja»
  const ef = efectivoTurno(id);
  const calculado = ef ? ef.total : (d.monto_apertura||0);
  const diferencia = (d.monto_cierre_real||0) - calculado;

  prepare(`
    UPDATE cajas SET estado='cerrada', fecha_cierre=datetime('now','localtime'),
      monto_cierre_calculado=?, monto_cierre_real=?, diferencia=?, notas_cierre=?
    WHERE id=?
  `).run([calculado, d.monto_cierre_real||0, diferencia, d.notas_cierre||'', id]);

  if (d.denominaciones?.length) {
    prepare('DELETE FROM arqueo_detalle WHERE caja_id = ? AND tipo = ?').run([id, 'cierre']);
    for (const den of d.denominaciones) {
      if (den.cantidad > 0) {
        prepare(
          `INSERT INTO arqueo_detalle (caja_id,tipo,denominacion,tipo_denominacion,cantidad,subtotal) VALUES (?,?,?,?,?,?)`
        ).run([id, 'cierre', den.denominacion, den.tipo, den.cantidad, den.cantidad * den.denominacion]);
      }
    }
  }
  const resultadoCierre = prepare('SELECT * FROM cajas WHERE id = ?').get([id]);
  backupDB();
  return resultadoCierre;
});

// Descuento máximo para la sesión activa (según cajero y rol)
ipcMain.handle('caja:descuentoMax', () => {
  const caja = prepare(`SELECT usuario FROM cajas WHERE estado = 'abierta' LIMIT 1`).get();
  if (!caja) return 100;
  const cajero = cajeroDe(caja.usuario);   // web: un nombre que no es cajero ya no queda sin tope de descuento
  if (!cajero || cajero.rol === 'administrador') return 100;
  return cajero.desc_max_pct ?? 10;
});

ipcMain.handle('caja:resumen', (_, id) => {
  const caja  = prepare('SELECT * FROM cajas WHERE id = ?').get([id]);
  const ventas = prepare(`
    SELECT COUNT(*) AS num_ventas, COALESCE(SUM(total),0) AS total_ventas,
      COALESCE(SUM(${SQL_EFECTIVO}),0) AS efectivo,
      COALESCE(SUM(${SQL_TARJETA}),0) AS tarjeta,
      COALESCE(SUM(${SQL_SINPE}),0) AS sinpe,
      COALESCE(SUM(CASE WHEN metodo_pago='fiado' THEN total ELSE 0 END),0) AS fiado,
      COALESCE(SUM(descuento_total),0) AS descuentos
    FROM ventas WHERE caja_id = ? AND estado = 'completada'
  `).get([id]);
  ventas.desechos = prepare(`SELECT COALESCE(SUM(total),0) AS t FROM ventas WHERE caja_id = ? AND estado = 'desecho'`).get([id]).t;
  ventas.sinpe_destinos = sinpePorDestino('caja_id = ?', [id]);
  sumarFiado(ventas, id);
  // «Debe haber» = apertura + efectivo. Aquí `efectivo` queda neto (sin devoluciones, compras ni salidas) porque la pantalla
  // compilada de la compu solo suma esas dos cosas; el detalle va en `cajon`
  const ef = efectivoTurno(id);
  if (ef) { ventas.cajon = ef; ventas.compras_caja = ef.compras; ventas.efectivo = ef.total - ef.fondo; }
  const denominaciones = prepare(
    'SELECT * FROM arqueo_detalle WHERE caja_id = ? ORDER BY tipo, tipo_denominacion DESC, denominacion DESC'
  ).all([id]);
  return { caja, ventas, denominaciones };
});

// ──────────────────────────────────────────────
// IPC — VENTAS
// ──────────────────────────────────────────────
// Fiado y desecho (2026-11-26)
//  · fiado: se cobra "a crédito" a nombre de un cliente (obligatorio); no entra plata a la caja.
//  · desecho: lo que se bota. Vale al COSTO (costo × cantidad), baja el stock y NO es venta ni plata:
//    queda con estado 'desecho' (todos los reportes y la caja solo cuentan 'completada') y número DES-…
function prepararVenta(data) {
  data = { ...data };
  if (data.metodo_pago === 'fiado') {
    const nombre = String(data.cliente_nombre || '').trim().slice(0, 60);
    if (!nombre) throw new Error('Falta el nombre del cliente para anotar el fiado.');
    // (2026-11-30, regla del dueño) al fiado van SIEMPRE nombre y número; el cliente «Desechos» no es un fiado de verdad
    const esDesechos = /^desechos?$/.test(nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    if (!esDesechos && String(data.cliente_tel || '').replace(/\D/g, '').slice(-8).length !== 8) throw new Error('Falta el número del cliente (8 dígitos) para anotar el fiado.');
    return { ...data, cliente_nombre: nombre, monto_recibido: 0, cambio: 0, pago_efectivo: 0, pago_tarjeta: 0, pago_sinpe: 0, sinpe_destino: '' };
  }
  if (data.metodo_pago === 'desecho') {
    const items = (data.items || []).map(it => {
      const p = it.producto_id ? prepare('SELECT costo FROM productos WHERE id = ?').get([it.producto_id]) : null;
      const costo = Math.max(0, +(p && p.costo) || 0);
      const subtotal = Math.round(costo * (+it.cantidad || 0) * 100) / 100;
      return { ...it, precio_unitario: costo, tasa_impuesto: 0, descuento: 0, subtotal, promocion_id: null, promocion_descripcion: '', desc_manual_pct: 0 };
    });
    const total = Math.round(items.reduce((s, it) => s + it.subtotal, 0) * 100) / 100;
    return { ...data, items, subtotal: total, total, descuento_total: 0, impuesto: 0, monto_recibido: 0, cambio: 0,
      pago_efectivo: 0, pago_tarjeta: 0, pago_sinpe: 0, desc_global_pct: 0, desc_global_monto: 0, sinpe_destino: '',
      cliente_nombre: '', cliente_cedula: '', notas: 'Desecho' };
  }
  return data;
}

// El costo que tiene el producto AHORA: queda guardado en la línea de la venta, así el costo de lo vendido no cambia
// si el costo sube o baja después. Sin producto o sin costo puesto: NULL (el resumen del día lo marca «falta el costo»).
// ¿La línea se vende en la misma unidad que el producto? (la caja de aguacate de un aguacate que se vende por unidad: no)
const _unidadPar = u => { const x = String(u || '').trim().toLowerCase(); return x === 'kilo' || x === 'kilos' ? 'kg' : x === 'unidades' || x === 'unid.' || x === 'u' ? 'unidad' : x === 'cajas' ? 'caja' : x; };
function mismaUnidad(item) {
  if (!item.producto_id || !item.unidad) return true;
  const p = prepare('SELECT unidad FROM productos WHERE id = ?').get([item.producto_id]);
  return !p || !p.unidad || _unidadPar(p.unidad) === _unidadPar(item.unidad);
}
function costoDelMomento(productoId) {
  if (!productoId) return null;
  const p = prepare('SELECT costo FROM productos WHERE id = ?').get([productoId]);
  const c = +(p && p.costo);
  return c > 0 ? c : null;
}

ipcMain.handle('ventas:crear', (_, data) => {
  data = prepararVenta(data);
  const crearVenta = transaction((data) => {
    // Un cobro del Mostrador que ya entró no se registra otra vez: se devuelve la venta que ya existe.
    if (data.origen_id) {
      const ya = prepare('SELECT * FROM ventas WHERE origen_id = ?').get([String(data.origen_id)]);
      if (ya) { ya.items = prepare('SELECT * FROM venta_items WHERE venta_id = ?').all([ya.id]); ya.repetida = true; return ya; }
    }
    const esDesecho = data.metodo_pago === 'desecho';
    const numero   = generarNumeroVenta(esDesecho ? 'DES' : 'VTA');
    const cajaRow  = prepare(`SELECT id, usuario FROM cajas WHERE estado='abierta' LIMIT 1`).get();
    const cajaId   = cajaRow ? cajaRow.id : null;

    const r = prepare(`
      INSERT INTO ventas
        (numero,subtotal,descuento_total,impuesto,total,metodo_pago,monto_recibido,cambio,
         caja_id,cliente_nombre,cliente_cedula,cliente_tel,notas,pago_efectivo,pago_tarjeta,pago_sinpe,
         desc_global_pct,desc_global_monto,sinpe_destino,origen_id,vendedor)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run([
      numero, data.subtotal, data.descuento_total||0, data.impuesto||0, data.total,
      data.metodo_pago||'efectivo', data.monto_recibido||0, data.cambio||0,
      cajaId, data.cliente_nombre||'', data.cliente_cedula||'', String(data.cliente_tel||'').replace(/\D/g,'').slice(-8), data.notas||'',
      data.pago_efectivo||0, data.pago_tarjeta||0, data.pago_sinpe||0,
      data.desc_global_pct||0, data.desc_global_monto||0,
      ((data.pago_sinpe||0) > 0 && data.sinpe_destino) ? String(data.sinpe_destino).slice(0, 80) : null,
      data.origen_id ? String(data.origen_id).slice(0, 120) : null,
      String(data.vendedor || '').trim().slice(0, 60),
    ]);

    const ventaId = r.lastInsertRowid;
    if (esDesecho) prepare(`UPDATE ventas SET estado='desecho' WHERE id = ?`).run([ventaId]);

    for (const item of (data.items || [])) {
      prepare(`
        INSERT INTO venta_items
          (venta_id,producto_id,nombre,precio_unitario,cantidad,unidad,tasa_impuesto,
           descuento,subtotal,promocion_id,promocion_descripcion,desc_manual_pct,
           cabys_codigo,producto_generico,costo_unitario,departamento)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run([
        ventaId, item.producto_id || null, item.nombre, item.precio_unitario,
        item.cantidad, item.unidad, item.tasa_impuesto||0,
        item.descuento||0, item.subtotal,
        item.promocion_id||null, item.promocion_descripcion||'',
        item.desc_manual_pct||0,
        item.cabys_codigo||'',
        item.producto_generico ? 1 : 0,
        mismaUnidad(item) ? costoDelMomento(item.producto_id) : null,   // en otra unidad el costo no se sabe: queda «falta el costo»
        item.departamento === 'bodega' || item.departamento === 'verduleria' ? item.departamento : '',
      ]);
      // Solo descontar stock si es producto del inventario (y en su misma unidad: 2 cajas no son 2 unidades)
      if (item.producto_id && mismaUnidad(item)) {
        const stockAnterior = prepare('SELECT stock FROM productos WHERE id = ?').get([item.producto_id])?.stock || 0;
        prepare('UPDATE productos SET stock = stock - ? WHERE id = ?').run([item.cantidad, item.producto_id]);
        registrarMovimiento({
          producto_id:    item.producto_id,
          tipo:           esDesecho ? 'ajuste' : 'venta',
          cantidad:       -item.cantidad,
          stock_anterior: stockAnterior,
          stock_nuevo:    stockAnterior - item.cantidad,
          motivo:         `${esDesecho ? 'Desecho' : 'Venta'} ${numero}`,
          costo_unitario: esDesecho ? item.precio_unitario : 0,
          usuario:        data.vendedor || cajaRow?.usuario || '',
        });
      }
    }

    const ventaRow = prepare('SELECT * FROM ventas WHERE id = ?').get([ventaId]);
    ventaRow.items = prepare('SELECT * FROM venta_items WHERE venta_id = ?').all([ventaId]);
    if (data.fe && !esDesecho) { pedirFactura(ventaId, data.fe); ventaRow.fe = facturaDe(ventaId); }
    return ventaRow;
  });

  return crearVenta(data);
});

ipcMain.handle('ventas:listar', (_, filtros = {}) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (filtros.desde) { where += ' AND DATE(v.fecha) >= ?'; params.push(filtros.desde); }
  if (filtros.hasta) { where += ' AND DATE(v.fecha) <= ?'; params.push(filtros.hasta); }
  if (filtros.estado)  { where += ' AND v.estado = ?';    params.push(filtros.estado); }
  if (filtros.caja_id) { where += ' AND v.caja_id = ?';  params.push(filtros.caja_id); }

  return prepare(`
    SELECT v.*,
      COUNT(vi.id) AS num_items,
      COALESCE(NULLIF(v.vendedor,''), c.usuario) AS cajero,   -- quien vendió; antes salía quien abrió la caja
      GROUP_CONCAT(vi.nombre, ', ') AS productos_texto
    FROM ventas v
    LEFT JOIN venta_items vi ON vi.venta_id = v.id
    LEFT JOIN cajas c ON v.caja_id = c.id
    ${where}
    GROUP BY v.id
    ORDER BY v.fecha DESC
    LIMIT 200
  `).all(params);
});

ipcMain.handle('ventas:obtener', (_, id) => {
  const venta = prepare(`
    SELECT v.*, COALESCE(NULLIF(v.vendedor,''), c.usuario) AS cajero
    FROM ventas v
    LEFT JOIN cajas c ON v.caja_id = c.id
    WHERE v.id = ?
  `).get([id]);
  if (!venta) return null;
  venta.items = prepare('SELECT * FROM venta_items WHERE venta_id = ?').all([id]);
  venta.fe = facturaDe(id);
  return venta;
});

ipcMain.handle('ventas:cajeros', () =>
  prepare(`
    SELECT DISTINCT COALESCE(NULLIF(v.vendedor,''), c.usuario) AS n FROM ventas v
    LEFT JOIN cajas c ON v.caja_id = c.id
    WHERE COALESCE(NULLIF(v.vendedor,''), c.usuario, '') != ''
    ORDER BY n
  `).all().map(r => r.n)
);

ipcMain.handle('ventas:devolver_item', (ev, ventaId, itemId, aut) => {   // aut.autorizo: el administrador que puso su PIN (lo pide pos-web.js)
  return transaction(() => {
    const item = prepare('SELECT * FROM venta_items WHERE id = ? AND venta_id = ?').get([itemId, ventaId]);
    if (!item) return { ok: false, error: 'Artículo no encontrado' };
    const vEstado = prepare('SELECT estado FROM ventas WHERE id = ?').get([ventaId]);
    if (!vEstado || vEstado.estado !== 'completada') return { ok: false, error: 'Esa venta ya no está vigente' };
    if (+item.devuelto) return { ok: false, error: 'Ese artículo ya se devolvió' };
    // lo que de verdad se cobró por ese artículo: con su parte del descuento de la venta
    const venta = prepare('SELECT total, subtotal, caja_id, fecha, numero FROM ventas WHERE id = ?').get([ventaId]);
    const antes = efectivoDe(ventaId);
    const cobrado = +venta?.subtotal > 0 ? Math.round(item.subtotal * (+venta.total || 0) / venta.subtotal * 100) / 100 : item.subtotal;
    prepare('UPDATE venta_items SET devuelto = 1 WHERE id = ?').run([itemId]);

    if (item.producto_id && mismaUnidad(item)) {   // vendido en otra unidad (p. ej. una caja) nunca bajó el stock
      const stockAnterior = prepare('SELECT stock FROM productos WHERE id = ?').get([item.producto_id])?.stock || 0;
      prepare('UPDATE productos SET stock = stock + ? WHERE id = ?').run([item.cantidad, item.producto_id]);
      const ventaInfo = prepare('SELECT numero FROM ventas WHERE id = ?').get([ventaId]);
      registrarMovimiento({
        producto_id:    item.producto_id,
        tipo:           'anulacion',
        cantidad:       item.cantidad,
        stock_anterior: stockAnterior,
        stock_nuevo:    stockAnterior + item.cantidad,
        motivo:         `Devolución ítem venta ${ventaInfo?.numero || ventaId}`,
        usuario:        (aut && aut.autorizo) || '',
      });
    }

    prepare(`UPDATE ventas SET
      total   = MAX(0, total   - ?),
      subtotal = MAX(0, subtotal - ?),
      descuento_total = MAX(0, COALESCE(descuento_total,0) - ?)
      WHERE id = ?`
    ).run([cobrado, item.subtotal, Math.max(0, item.subtotal - cobrado), ventaId]);

    const v = prepare('SELECT notas FROM ventas WHERE id = ?').get([ventaId]);
    const nota = ((v?.notas || '') + `\n[DEV] ${item.nombre} x${item.cantidad}`).trim();
    prepare('UPDATE ventas SET notas = ? WHERE id = ?').run([nota, ventaId]);

    // lo que hay que sacar del cajón es lo que bajó la parte en efectivo de esa venta
    anotarReverso({ tipo: 'devolucion', monto: antes - efectivoDe(ventaId), caja: venta.caja_id, venta: ventaId, entro: venta.fecha,
      motivo: `${item.nombre} · factura ${String(venta.numero || '').replace(/^.*-/, '')}`, quien: ev && ev.quien, aut: aut && aut.autorizo });

    return { ok: true };
  })();
});

ipcMain.handle('ventas:anular', (ev, id, data = {}) => {
  const venta = prepare('SELECT * FROM ventas WHERE id = ?').get([id]);
  if (!venta || (venta.estado !== 'completada' && venta.estado !== 'desecho')) return { ok: false };
  const ahora = new Date().toISOString();
  transaction(() => {
    const items = prepare('SELECT * FROM venta_items WHERE venta_id = ?').all([id]);
    // Devoluciones de antes de la marca `devuelto` (solo quedaron en las notas «[DEV] nombre xcant»): se cuentan una por una,
    // sin las que ya tienen la marca, para que dos líneas iguales no se salten las dos.
    const devNotas = {};
    String(venta.notas || '').split('\n').forEach(l => { const m = l.trim().match(/^\[DEV\] (.+) x([0-9.]+)$/); if (m) { const k = m[1] + ' x' + (+m[2]); devNotas[k] = (devNotas[k] || 0) + 1; } });
    items.forEach(it => { if (+it.devuelto) { const k = it.nombre + ' x' + (+it.cantidad); if (devNotas[k]) devNotas[k]--; } });
    for (const item of items) {
      // Lo ya devuelto volvió al stock en su momento, y lo vendido en otra unidad nunca lo bajó: no se suma otra vez
      if (+item.devuelto) continue;
      const kDev = item.nombre + ' x' + (+item.cantidad);
      if (devNotas[kDev] > 0) { devNotas[kDev]--; continue; }
      if (!mismaUnidad(item)) continue;
      const stockAnterior = item.producto_id
        ? (prepare('SELECT stock FROM productos WHERE id = ?').get([item.producto_id])?.stock || 0)
        : 0;
      prepare('UPDATE productos SET stock = stock + ? WHERE id = ?').run([item.cantidad, item.producto_id]);
      if (item.producto_id) {
        registrarMovimiento({
          producto_id:    item.producto_id,
          tipo:           'anulacion',
          cantidad:       item.cantidad,
          stock_anterior: stockAnterior,
          stock_nuevo:    stockAnterior + item.cantidad,
          motivo:         `Anulación venta ${venta.numero}`,
          usuario:        data.cajeroNombre || 'Administrador',
        });
      }
    }
    const antes = efectivoDe(id);
    prepare(`UPDATE ventas SET estado='anulada', anulado_por=?, anulado_fecha=?, anulado_motivo=? WHERE id=?`)
      .run([data.cajeroNombre || 'Administrador', ahora, data.motivo || '', id]);
    anotarReverso({ tipo: 'anulacion', monto: antes, caja: venta.caja_id, venta: id, entro: venta.fecha,
      motivo: 'Factura ' + String(venta.numero || '').replace(/^.*-/, '') + (data.motivo ? ' · ' + data.motivo : ''), quien: ev && ev.quien, aut: data.cajeroNombre });
  })();
  return { ok: true };
});

// ──────────────────────────────────────────────
// IPC — REPORTES
// ──────────────────────────────────────────────
// Los reportes (27 dic 2026, punto 91 del dueño). Cada tiquete en colones enteros y repartido por cómo se pagó (igual que el resumen
// del día, pos-dia.js): así «cómo pagaron» suma exactamente lo vendido. Vendido = ventas completadas; no entran anuladas, desechos ni
// lo «fiado a Desechos». El fiado cuenta como vendido; lo que se cobra de fiados va aparte (no es venta nueva).
function partirVenta(v) {
  const t = Math.round(+v.total || 0), m = String(v.metodo_pago || '').toLowerCase(), r = { efectivo: 0, sinpe: 0, tarjeta: 0, fiado: 0, otros: 0 };
  if (m === 'mixto') {
    r.tarjeta = Math.min(t, Math.max(0, Math.round(+v.pago_tarjeta || 0)));
    r.sinpe = Math.min(t - r.tarjeta, Math.max(0, Math.round(+v.pago_sinpe || 0)));
    r.efectivo = t - r.tarjeta - r.sinpe;
  } else if (m === 'efectivo' || m === 'sinpe' || m === 'tarjeta' || m === 'fiado') r[m] = t;
  else r.otros = t;
  return r;
}
ipcMain.handle('reportes:resumen', (_, desde, hasta) => {
  const filas = prepare(`SELECT v.id, v.fecha, v.total, v.descuento_total, v.impuesto, v.metodo_pago, v.estado, v.cliente_nombre,
      v.pago_tarjeta, v.pago_sinpe, v.sinpe_destino, COALESCE(NULLIF(v.vendedor,''), c.usuario, '') AS persona
    FROM ventas v LEFT JOIN cajas c ON c.id = v.caja_id WHERE DATE(v.fecha) >= ? AND DATE(v.fecha) <= ? ORDER BY v.fecha, v.id`).all([desde, hasta]);
  const partes = { efectivo: 0, sinpe: 0, tarjeta: 0, fiado: 0, otros: 0 };
  const anuladas = { n: 0, total: 0 }, dias = new Map(), metodos = new Map(), personas = new Map(), horas = new Map(), destinos = new Map();
  let n = 0, total = 0, descuentos = 0, iva = 0, desechos = 0;
  const suma = (M, k, t, base) => { const x = M.get(k) || Object.assign({ n: 0, total: 0 }, base); x.n++; x.total += t; M.set(k, x); };
  filas.forEach(v => {
    const t = Math.round(+v.total || 0);
    if (v.estado === 'desecho' || (v.estado === 'completada' && esClienteDesechos(v.metodo_pago, v.cliente_nombre))) { desechos += t; return; }
    if (v.estado === 'anulada') { if (v.metodo_pago !== 'desecho') { anuladas.n++; anuladas.total += t; } return; }
    if (v.estado !== 'completada') return;
    const p = partirVenta(v), fecha = String(v.fecha || '');
    Object.keys(partes).forEach(k => { partes[k] += p[k]; });
    n++; total += t; descuentos += Math.round(+v.descuento_total || 0); iva += +v.impuesto || 0;
    suma(dias, fecha.slice(0, 10), t);
    suma(metodos, v.metodo_pago, t);
    suma(personas, String(v.persona || '').trim() || 'Sin nombre', t);
    if (/^\d\d/.test(fecha.slice(11, 13))) suma(horas, +fecha.slice(11, 13), t);
    if (p.sinpe > 0) suma(destinos, String(v.sinpe_destino || '').trim() || 'Sin destinatario', p.sinpe);
  });
  const dev = prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(vi.subtotal),0) AS total FROM venta_items vi JOIN ventas v ON v.id = vi.venta_id
    WHERE COALESCE(vi.devuelto,0) = 1 AND v.estado = 'completada' AND DATE(v.fecha) >= ? AND DATE(v.fecha) <= ?`).get([desde, hasta]);
  const cobrado = { efectivo: 0, sinpe: 0, tarjeta: 0, total: 0, n: 0 };
  prepare(`SELECT metodo, monto FROM fiado_pagos WHERE estado = 'ok' AND DATE(fecha) >= ? AND DATE(fecha) <= ?`).all([desde, hasta])
    .forEach(p => { const m = p.metodo === 'sinpe' || p.metodo === 'tarjeta' ? p.metodo : 'efectivo', t = Math.round(+p.monto || 0); cobrado[m] += t; cobrado.total += t; cobrado.n++; });

  const stats = { total_transacciones: n, total_ventas: total, ticket_promedio: n ? Math.round(total / n) : 0, total_descuentos: descuentos, total_impuesto: Math.round(iva) };
  const porDia = [...dias].map(([dia, x]) => ({ dia, transacciones: x.n, total: x.total }));
  const porMetodo = [...metodos].map(([metodo_pago, x]) => ({ metodo_pago, transacciones: x.n, total: x.total }));
  const sinpeDestinos = [...destinos].map(([destino, x]) => ({ destino, num_ventas: x.n, monto: x.total })).sort((a, b) => b.monto - a.monto);
  const detalle = {
    partes,
    personas: [...personas].map(([nombre, x]) => ({ nombre, n: x.n, total: x.total })).sort((a, b) => b.total - a.total),
    horas: [...horas].map(([hora, x]) => ({ hora, n: x.n, total: x.total })).sort((a, b) => a.hora - b.hora),
    anuladas, devoluciones: { n: +dev.n || 0, total: Math.round(+dev.total || 0) }, desechos, cobrado,
  };

  return { stats, porDia, porMetodo, sinpeDestinos, detalle };
});

// Lo más vendido: sin lo devuelto, sin lo botado y sin el envío del Uber; con descuento al total, cada producto carga su parte.
ipcMain.handle('reportes:top_productos', (_, desde, hasta, limite = 15) =>
  prepare(`
    SELECT vi.producto_id, vi.nombre, vi.unidad,
      SUM(vi.cantidad) AS cantidad_total,
      SUM(CASE WHEN v.desc_global_monto > 0 AND s.suma > 0 THEN vi.subtotal * v.total / s.suma ELSE vi.subtotal END) AS revenue_total,
      COUNT(DISTINCT vi.venta_id) AS num_ventas
    FROM venta_items vi
    JOIN ventas v ON vi.venta_id = v.id
    JOIN (SELECT venta_id, SUM(subtotal) AS suma FROM venta_items WHERE COALESCE(devuelto,0) = 0 GROUP BY venta_id) s ON s.venta_id = v.id
    WHERE v.estado = 'completada' AND DATE(v.fecha) >= ? AND DATE(v.fecha) <= ?
      AND COALESCE(vi.devuelto,0) = 0
      AND NOT (vi.producto_id IS NULL AND vi.nombre = 'Envío Uber')
      AND NOT (v.metodo_pago = 'fiado' AND LOWER(TRIM(COALESCE(v.cliente_nombre,''))) IN ('desechos','desecho'))
    GROUP BY vi.producto_id, vi.nombre, vi.unidad
    ORDER BY revenue_total DESC LIMIT ?
  `).all([desde, hasta, limite])
);

ipcMain.handle('reportes:stock_bajo', () =>
  prepare(`SELECT * FROM productos WHERE activo = 1 AND stock <= stock_minimo ORDER BY (stock - stock_minimo) ASC`).all()
);

// ──────────────────────────────────────────────
// IPC — CONFIGURACIÓN
// ──────────────────────────────────────────────
ipcMain.handle('config:obtener_todo', () => {
  const rows = prepare('SELECT clave, valor FROM configuracion').all();
  return Object.fromEntries(rows.map(r => [r.clave, r.valor]));
});

ipcMain.handle('config:obtener', (_, clave) => {
  const r = prepare('SELECT valor FROM configuracion WHERE clave = ?').get([clave]);
  return r ? r.valor : null;
});

ipcMain.handle('config:guardar', (_, datos) => {
  for (const [k, v] of Object.entries(datos)) {
    db.run('INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)', [k, String(v)]);
  }
  saveDB();
  return { ok: true };
});

// ──────────────────────────────────────────────
// IPC — FACTURACIÓN
// ──────────────────────────────────────────────
// La que se pidió al cobrar: queda «pendiente» con los datos de quien la pidió. No se inventa clave ni número: esos los da Hacienda.
function facturaDe(ventaId) { return prepare('SELECT id,estado,receptor_nombre,receptor_cedula,receptor_correo,numero_consecutivo FROM facturas_electronicas WHERE venta_id = ?').get([ventaId]) || null; }
function pedirFactura(ventaId, d) {
  const s = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n), ced = s(d && d.cedula, 20).replace(/\D/g, ''), nom = s(d && d.nombre, 100);
  if (ced.length < 9 || ced.length > 12 || nom.length < 3) return { error: 'Faltan la cédula o el nombre de quien pide la factura' };
  const v = prepare('SELECT id, estado FROM ventas WHERE id = ?').get([ventaId]);
  if (!v || v.estado !== 'completada') return { error: 'Esa venta ya no está' };
  const ya = prepare('SELECT id, estado FROM facturas_electronicas WHERE venta_id = ?').get([ventaId]), D = [nom, ced, s(d.tipo, 2), s(d.correo, 120), s(d.actividad, 12)];
  if (ya && ya.estado === 'enviada') return { error: 'Esa factura ya está hecha en Hacienda' };
  if (ya) prepare(`UPDATE facturas_electronicas SET receptor_nombre=?, receptor_cedula=?, receptor_tipo=?, receptor_correo=?, receptor_actividad=?, estado='pendiente', clave=NULL, numero_consecutivo=NULL WHERE id=?`).run([...D, ya.id]);
  else prepare(`INSERT INTO facturas_electronicas (venta_id,estado,receptor_nombre,receptor_cedula,receptor_tipo,receptor_correo,receptor_actividad) VALUES (?,'pendiente',?,?,?,?,?)`).run([ventaId, ...D]);
  prepare('UPDATE ventas SET cliente_cedula = ? WHERE id = ?').run([ced, ventaId]);
  prepare(`INSERT OR REPLACE INTO clientes_factura (cedula,tipo,nombre,correo,actividad,fecha) VALUES (?,?,?,?,?,datetime('now','localtime'))`).run([ced, D[2], nom, D[3], D[4]]);
  return facturaDe(ventaId);
}
ipcMain.handle('facturas:pedir', (_, ventaId, d) => transaction(() => pedirFactura(ventaId, d))());
// Una persona dice que ya la hizo en Hacienda (y con cuál número), que todavía no, o que ya no la quieren
ipcMain.handle('facturas:marcar', (_, id, estado, numero) => {
  if (!['pendiente', 'enviada', 'anulada'].includes(estado)) return { error: 'estado' };
  prepare(`UPDATE facturas_electronicas SET estado=?, numero_consecutivo=?, fecha_envio=${estado === 'enviada' ? "datetime('now','localtime')" : estado === 'anulada' ? 'fecha_envio' : 'NULL'} WHERE id=?`)
    .run([estado, estado === 'anulada' ? (prepare('SELECT numero_consecutivo AS n FROM facturas_electronicas WHERE id=?').get([id]) || {}).n || null : String(numero || '').trim().slice(0, 60) || null, id]);
  return { ok: true };
});
ipcMain.handle('facturas:quitar', (_, id) => { const f = prepare('SELECT estado FROM facturas_electronicas WHERE id=?').get([id]); if (f && f.estado === 'enviada') return { error: 'Esa factura ya está hecha en Hacienda' }; prepare('DELETE FROM facturas_electronicas WHERE id=?').run([id]); return { ok: true }; });
// La libreta: quién ha pedido factura antes, por cédula o por nombre
ipcMain.handle('facturas:clientes', (_, q) => {
  const s = String(q || '').trim(), n = s.replace(/\D/g, '');
  if (/[a-záéíóúñ]/i.test(s)) return prepare('SELECT * FROM clientes_factura ORDER BY nombre').all().filter(c => llano(c.nombre).includes(llano(s))).slice(0, 6);
  return n ? prepare('SELECT * FROM clientes_factura WHERE cedula LIKE ? ORDER BY nombre LIMIT 6').all([n + '%']) : [];
});
function llano(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

ipcMain.handle('facturas:listar', () =>
  prepare(`
    SELECT fe.*, v.numero AS venta_numero, v.total AS venta_total, v.fecha AS venta_fecha, v.estado AS venta_estado, v.cliente_nombre
    FROM facturas_electronicas fe
    JOIN ventas v ON fe.venta_id = v.id
    ORDER BY fe.fecha_creacion DESC LIMIT 100
  `).all()
);

ipcMain.handle('facturas:crear', (_, ventaId) => {
  const venta = prepare('SELECT * FROM ventas WHERE id = ?').get([ventaId]);
  if (!venta) return { error: 'Venta no encontrada' };
  const existe = prepare('SELECT id FROM facturas_electronicas WHERE venta_id = ?').get([ventaId]);
  if (existe) return { error: 'Ya existe una factura para esta venta' };

  const cfgRows = prepare('SELECT clave, valor FROM configuracion').all();
  const config  = Object.fromEntries(cfgRows.map(r => [r.clave, r.valor]));

  const numCfg  = prepare(`SELECT valor FROM configuracion WHERE clave = 'siguiente_numero'`).get();
  const num     = parseInt(numCfg?.valor || '2', 10) - 1;
  const consec  = `00100001010${String(num).padStart(10,'0')}`;

  const now = new Date();
  const dd  = String(now.getDate()).padStart(2,'0');
  const mm  = String(now.getMonth()+1).padStart(2,'0');
  const aa  = String(now.getFullYear()).slice(-2);
  const ced = (config.empresa_cedula||'000000000').padStart(12,'0');
  const seg = Math.floor(Math.random()*99999999).toString().padStart(8,'0');
  const clave = `506${dd}${mm}${aa}${ced}00001000010${consec.slice(-10)}1${seg}`;

  const r = prepare(
    `INSERT INTO facturas_electronicas (venta_id,clave,numero_consecutivo,estado) VALUES (?,?,?,'pendiente')`
  ).run([ventaId, clave, consec]);

  return prepare('SELECT * FROM facturas_electronicas WHERE id = ?').get([r.lastInsertRowid]);
});

ipcMain.handle('facturas:obtener', (_, id) => {
  const f = prepare('SELECT * FROM facturas_electronicas WHERE id = ?').get([id]);
  if (!f) return null;
  f.venta = prepare('SELECT * FROM ventas WHERE id = ?').get([f.venta_id]);
  if (f.venta) {
    f.venta.items = prepare('SELECT * FROM venta_items WHERE venta_id = ?').all([f.venta_id]);
  }
  return f;
});

ipcMain.handle('facturas:actualizar_estado', (_, id, estado, mensaje) => {
  prepare(`
    UPDATE facturas_electronicas SET estado=?, mensaje_hacienda=?, fecha_respuesta=datetime('now','localtime')
    WHERE id=?
  `).run([estado, mensaje||'', id]);
  return { ok: true };
});

ipcMain.handle('app:abrir_datos', () => {
  shell.openPath(app.getPath('userData'));
});

// ──────────────────────────────────────────────
// IPC — BACKUPS
// ──────────────────────────────────────────────

ipcMain.handle('backup:ejecutar', () => backupDB());

ipcMain.handle('backup:listar', () => {
  const dir = backupDir();
  if (!fs.existsSync(dir)) return [];
  try {
    return fs.readdirSync(dir)
      .filter(f => f.startsWith('backup_pos_aramo_') && f.endsWith('.db'))
      .sort().reverse()
      .map(nombre => {
        const stat = fs.statSync(path.join(dir, nombre));
        return { nombre, tamano: stat.size };
      });
  } catch(e) { return []; }
});

ipcMain.handle('backup:seleccionar_carpeta', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: 'Seleccionar carpeta para respaldo en la nube',
    buttonLabel: 'Usar esta carpeta',
  });
  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('backup:restaurar', (_, nombre, pin) => {
  const admins = prepare(
    `SELECT pin_hash, pin_salt FROM cajeros WHERE rol = 'administrador' AND estado = 'activo'`
  ).all();
  let autorizado = false;
  for (const a of admins) {
    if (pinHash(pin, a.pin_salt) === a.pin_hash) { autorizado = true; break; }
  }
  if (!autorizado) return { ok: false, error: 'PIN de administrador incorrecto.' };

  const origen = path.join(backupDir(), nombre);
  if (!fs.existsSync(origen)) return { ok: false, error: 'El archivo de respaldo no existe.' };

  try {
    saveDB();
    fs.copyFileSync(origen, dbFilePath);
    app.relaunch();
    app.exit(0);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ──────────────────────────────────────────────
// IPC — INVENTARIO (KARDEX)
// ──────────────────────────────────────────────
ipcMain.handle('inventario:movimientos', (_, filtros = {}) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (filtros.producto_id) { where += ' AND m.producto_id = ?'; params.push(filtros.producto_id); }
  if (filtros.tipo)        { where += ' AND m.tipo = ?';        params.push(filtros.tipo); }
  if (filtros.desde)       { where += ' AND DATE(m.fecha) >= ?'; params.push(filtros.desde); }
  if (filtros.hasta)       { where += ' AND DATE(m.fecha) <= ?'; params.push(filtros.hasta); }
  return prepare(`
    SELECT m.*, p.nombre AS producto_nombre, p.unidad AS producto_unidad
    FROM movimientos_inventario m
    LEFT JOIN productos p ON m.producto_id = p.id
    ${where}
    ORDER BY m.fecha DESC, m.id DESC
    LIMIT 500
  `).all(params);
});

ipcMain.handle('inventario:ajustar', (_, data) => {
  const admins = prepare(
    `SELECT pin_hash, pin_salt, nombre FROM cajeros WHERE rol = 'administrador' AND estado = 'activo'`
  ).all();
  let adminNombre = null;
  for (const a of admins) {
    const hash = crypto.createHash('sha256').update(String(data.pin) + a.pin_salt).digest('hex');
    if (hash === a.pin_hash) { adminNombre = a.nombre; break; }
  }
  if (!adminNombre) return { ok: false, error: 'PIN de administrador incorrecto.' };

  const prod = prepare('SELECT stock FROM productos WHERE id = ?').get([data.producto_id]);
  if (!prod) return { ok: false, error: 'Producto no encontrado.' };

  const stockAnterior = prod.stock;
  const stockNuevo    = parseFloat(data.stock_nuevo);
  const diferencia    = stockNuevo - stockAnterior;

  return transaction(() => {
    prepare(`UPDATE productos SET stock = ?, fecha_modificacion = datetime('now','localtime') WHERE id = ?`)
      .run([stockNuevo, data.producto_id]);
    registrarMovimiento({
      producto_id:    data.producto_id,
      tipo:           'ajuste',
      cantidad:       diferencia,
      stock_anterior: stockAnterior,
      stock_nuevo:    stockNuevo,
      motivo:         data.motivo || '',
      usuario:        adminNombre,
    });
    return { ok: true, stock_anterior: stockAnterior, stock_nuevo: stockNuevo, diferencia };
  })();
});

ipcMain.handle('inventario:entrada', (_, data) => {
  return transaction(() => {
    const resultados = [];
    for (const item of (data.items || [])) {
      const prod = prepare('SELECT stock FROM productos WHERE id = ?').get([item.producto_id]);
      if (!prod) continue;
      const stockAnterior = prod.stock;
      const stockNuevo    = stockAnterior + item.cantidad;
      prepare(`UPDATE productos SET stock = stock + ?, fecha_modificacion = datetime('now','localtime') WHERE id = ?`)
        .run([item.cantidad, item.producto_id]);
      if (item.costo_unitario > 0) {
        prepare('UPDATE productos SET costo = ? WHERE id = ?').run([item.costo_unitario, item.producto_id]);
      }
      const motivo = data.proveedor ? `Compra - ${data.proveedor}` : 'Entrada de mercadería';
      registrarMovimiento({
        producto_id:    item.producto_id,
        tipo:           'entrada',
        cantidad:       item.cantidad,
        stock_anterior: stockAnterior,
        stock_nuevo:    stockNuevo,
        motivo,
        costo_unitario: item.costo_unitario || 0,
        usuario:        data.usuario || '',
      });
      resultados.push({ producto_id: item.producto_id, stock_anterior: stockAnterior, stock_nuevo: stockNuevo });
    }
    return { ok: true, resultados };
  })();
});

// ──────────────────────────────────────────────
// IPC — CAJEROS
// ──────────────────────────────────────────────
function pinHash(pin, salt) {
  return crypto.createHash('sha256').update(String(pin) + salt).digest('hex');
}

function defaultPermisos(rol) {
  const a = rol === 'administrador';
  return {
    ver_inventario:          a,
    ver_cajeros:             a,
    ver_promociones:         a,
    ver_reportes:            a,
    ver_facturacion:         a,
    ver_configuracion:       a,
    ver_costos_ganancias:    a,
    editar_precios_carrito:  a,
    ver_ventas_todos_turnos: a,
    anular_ventas:           a,
    ajustar_inventario:      a,
  };
}

function parsePermisos(str, rol) {
  const defaults = defaultPermisos(rol);
  let stored;
  try { stored = JSON.parse(str || '{}'); } catch(e) { stored = {}; }
  return { ...defaults, ...stored };
}

// Cajeros activos — para AperturaModal (sin hash)
ipcMain.handle('cajeros:listar', () =>
  prepare(`SELECT id, nombre, cedula, rol, estado, color, desc_max_pct, permisos
           FROM cajeros WHERE estado = 'activo' ORDER BY rol DESC, nombre`).all()
    .map(r => ({ ...r, permisos: parsePermisos(r.permisos, r.rol) }))
);

// Todos los cajeros — para gestión (sin hash)
ipcMain.handle('cajeros:todos', () =>
  prepare(`SELECT id, nombre, cedula, rol, estado, color, desc_max_pct, created_at, permisos
           FROM cajeros ORDER BY rol DESC, nombre`).all()
    .map(r => ({ ...r, permisos: parsePermisos(r.permisos, r.rol) }))
);

ipcMain.handle('cajeros:crear', (_, d) => {
  const salt     = crypto.randomBytes(16).toString('hex');
  const hash     = pinHash(d.pin, salt);
  const maxPct   = d.rol === 'administrador' ? 100 : (d.desc_max_pct ?? 10);
  const permisos = JSON.stringify(defaultPermisos(d.rol || 'cajero'));
  const r = prepare(`INSERT INTO cajeros (nombre, cedula, pin_hash, pin_salt, rol, estado, color, desc_max_pct, permisos)
                     VALUES (?,?,?,?,?,?,?,?,?)`)
    .run([d.nombre, d.cedula||'', hash, salt, d.rol||'cajero', d.estado||'activo', d.color||'#1565C0', maxPct, permisos]);
  return { id: r.lastInsertRowid, nombre: d.nombre, rol: d.rol||'cajero' };
});

ipcMain.handle('cajeros:actualizar', (_, id, d) => {
  const maxPct = d.rol === 'administrador' ? 100 : (d.desc_max_pct ?? 10);
  if (d.pin) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = pinHash(d.pin, salt);
    prepare(`UPDATE cajeros SET nombre=?, cedula=?, pin_hash=?, pin_salt=?, rol=?, estado=?, color=?, desc_max_pct=? WHERE id=?`)
      .run([d.nombre, d.cedula||'', hash, salt, d.rol||'cajero', d.estado||'activo', d.color||'#1565C0', maxPct, id]);
  } else {
    prepare(`UPDATE cajeros SET nombre=?, cedula=?, rol=?, estado=?, color=?, desc_max_pct=? WHERE id=?`)
      .run([d.nombre, d.cedula||'', d.rol||'cajero', d.estado||'activo', d.color||'#1565C0', maxPct, id]);
  }
  return { ok: true };
});

ipcMain.handle('cajeros:eliminar', (_, id) => {
  // Desactiva si tiene historial de turnos, elimina si no
  const enUso = prepare(`SELECT COUNT(*) AS n FROM cajas
                          WHERE usuario IN (SELECT nombre FROM cajeros WHERE id = ?)`).get([id]);
  if (enUso && enUso.n > 0) {
    prepare(`UPDATE cajeros SET estado = 'inactivo' WHERE id = ?`).run([id]);
    return { ok: true, accion: 'desactivado' };
  }
  prepare('DELETE FROM cajeros WHERE id = ?').run([id]);
  return { ok: true, accion: 'eliminado' };
});

// Verificar PIN de un cajero específico
ipcMain.handle('cajeros:verificarPin', (_, id, pin) => {
  const c = prepare('SELECT pin_hash, pin_salt FROM cajeros WHERE id = ? AND estado = ?').get([id, 'activo']);
  if (!c) return false;
  return pinHash(pin, c.pin_salt) === c.pin_hash;
});

// Qué puede hacer quien tiene este nombre (web, 2026-12-24: a vender se entra con el nombre con que se entró a ARAMO).
//  · hay un cajero activo con ese nombre (sin fijarse en tildes ni mayúsculas): el suyo;
//  · no lo hay y la tienda tiene UN solo cajero: los permisos de ese, a nombre de la persona;
//  · no lo hay y hay varios: permisos de cajero corriente. Nunca de administrador: antes un nombre desconocido quedaba con TODO.
const nombreIgual = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
function cajeroDe(nombre) {
  const activos = prepare(`SELECT id, nombre, rol, desc_max_pct, permisos, color FROM cajeros WHERE estado = 'activo' ORDER BY rol DESC, nombre`).all();
  const con = r => ({ ...r, permisos: parsePermisos(r.permisos, r.rol) });
  const suyo = activos.find(r => r.nombre === nombre) || activos.find(r => nombreIgual(r.nombre) === nombreIgual(nombre));
  if (suyo) return con(suyo);
  if (!activos.length) return null;   // tienda sin ningún cajero: como siempre (si no, nadie podría crear uno)
  if (activos.length === 1) return { ...con(activos[0]), id: null, nombre: String(nombre || ''), prestado: activos[0].nombre };
  return { id: null, nombre: String(nombre || ''), rol: 'cajero', desc_max_pct: 10, permisos: defaultPermisos('cajero'), color: '', prestado: '' };
}

// Buscar cajero activo por nombre
ipcMain.handle('cajeros:porNombre', (_, nombre) => {
  return String(nombre || '').trim() ? cajeroDe(nombre) : null;
});

// Verificar PIN de cualquier administrador activo
ipcMain.handle('cajeros:verificarAdmin', (_, pin) => {
  const admins = prepare(`SELECT id, nombre, pin_hash, pin_salt FROM cajeros
                           WHERE rol = 'administrador' AND estado = 'activo'`).all();
  for (const a of admins) {
    if (pinHash(pin, a.pin_salt) === a.pin_hash) {
      return { ok: true, id: a.id, nombre: a.nombre };
    }
  }
  return { ok: false };
});

// Guardar permisos individuales — requiere PIN de administrador
ipcMain.handle('cajeros:guardarPermisos', (_, id, permisos, pin) => {
  const admins = prepare(`SELECT id, pin_hash, pin_salt FROM cajeros
                           WHERE rol = 'administrador' AND estado = 'activo'`).all();
  let authOk = false;
  for (const a of admins) {
    if (pinHash(pin, a.pin_salt) === a.pin_hash) { authOk = true; break; }
  }
  if (!authOk) return { ok: false, error: 'PIN de administrador incorrecto' };

  // Proteger acceso administrativo si este cajero es el único administrador activo
  const cajero = prepare(`SELECT rol FROM cajeros WHERE id = ?`).get([id]);
  if (cajero?.rol === 'administrador') {
    const totalAdmins = prepare(`SELECT COUNT(*) AS n FROM cajeros
                                 WHERE rol='administrador' AND estado='activo'`).get();
    if (totalAdmins.n <= 1) {
      permisos = { ...permisos, ver_cajeros: true, ver_configuracion: true };
    }
  }

  prepare(`UPDATE cajeros SET permisos = ? WHERE id = ?`).run([JSON.stringify(permisos), id]);
  return { ok: true, permisos };
});

// ──────────────────────────────────────────────
// ──────────────────────────────────────────────
// IPC — CABYS (API Hacienda CR, llamada desde main para evitar CORS)
// ──────────────────────────────────────────────
function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'ARAMO-POS/1.0' } }, (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch { reject(new Error('Respuesta inválida de la API CABYS')); }
      });
    }).on('error', reject);
  });
}

ipcMain.handle('cabys:buscar', async (_, termino) => {
  if (!termino || String(termino).trim().length < 2) return [];
  const q   = encodeURIComponent(String(termino).trim());
  const url = `https://api.hacienda.go.cr/fe/cabys?q=${q}&top=10`;
  const data = await httpsGet(url);
  const items = Array.isArray(data) ? data : (data.cabys || data.data || []);
  return items.map(item => ({
    codigo:      item.codigo      || '',
    descripcion: item.descripcion || '',
    impuesto:    typeof item.impuesto === 'object' && item.impuesto !== null
                   ? (item.impuesto.tarifa ?? item.impuesto.tasa ?? 0)
                   : (item.impuesto ?? 0),
  }));
});

// IPC — TIQUETE TÉRMICO
// ──────────────────────────────────────────────
ipcMain.handle('tiquete:imprimir', async (_, html) => {
  const win = new BrowserWindow({
    show: false,
    width: 320,
    height: 600,
    webPreferences: { contextIsolation: true },
  });

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

  return new Promise((resolve) => {
    win.webContents.print(
      { silent: false, printBackground: true },
      (success, reason) => {
        win.destroy();
        resolve({ ok: success, reason: reason || '' });
      }
    );
  });
});

ipcMain.handle('tiquete:guardar', (_, texto, numero) => {
  const dir = path.join(app.getPath('userData'), 'tiquetes');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const nombre  = (numero || 'tiquete').replace(/[:/\\?*|"<>]/g, '-') + '.txt';
  const archivo = path.join(dir, nombre);
  fs.writeFileSync(archivo, texto, 'utf-8');
  return { ok: true, archivo };
});

  return {
    initDB,
    exportar: () => db.export(),
    claveCliente,
    prepare,
    pinHash,
    transaction,
    cajeroDe,
    get CONFIG_FABRICA() { return CONFIG_FABRICA; },
  };
};
