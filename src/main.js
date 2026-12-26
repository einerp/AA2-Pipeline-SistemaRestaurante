import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles.css';
import { Collapse, Modal, Toast } from 'bootstrap';
import {
  agregarAlCarrito,
  calcularCambio,
  calcularResumenCobro,
  cambiarCantidad,
  formatoCOP,
  prepararFactura,
  urlWhatsAppFactura,
} from './lib/pos.js';
import { cargarDatos, supabase, supabaseConfigurado, suscribirTiempoReal } from './lib/supabase.js';
import { escapar, fecha } from './lib/format.js';
import {
  METODOS_PAGO,
  calcularComisionVenta,
  comandaACarrito,
  etiquetaMetodoPago,
  generarCSVComisiones,
  generarCSVContabilidad,
  generarCSVFacturas,
  prepararComanda,
  prepararComisionManual,
  prepararMesero,
  prepararMovimientoContable,
  prepararReglaComision,
  resumenMesas,
  siguienteEstadoComanda,
} from './lib/restaurante.js';
import {
  avisoSqlPendiente,
  formularioCliente,
  formularioComanda,
  formularioComisionManual,
  formularioMesa,
  formularioMesero,
  formularioMovimiento,
  formularioReglaComision,
  vistaClientes,
  vistaCocina,
  vistaComandas,
  vistaComisiones,
  vistaContabilidad,
  vistaMesas,
  vistaMeseros,
  vistaReportes,
} from './views/modulos.js';

const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');
const estado = {
  usuario: null,
  vista: 'resumen',
  categorias: [],
  productos: [],
  facturas: [],
  mesas: [],
  clientes: [],
  meseros: [],
  comisionesReglas: [],
  comisiones: [],
  comandas: [],
  movimientos: [],
  sqlPendiente: false,
  carrito: [],
  categoriaPos: 'todas',
  busqueda: '',
  categoriaCatalogo: 'todas',
  busquedaCatalogo: '',
  filtroComanda: 'activas',
  filtroCocina: 'todas',
  filtroMesero: 'todos',
  filtroComision: 'todas',
  filtroContabilidad: 'todos',
  filtroReporteMetodo: 'todos',
  busquedaReporteFactura: '',
  comandaActivaId: null,
  mesaPosId: '',
  meseroPosId: '',
  clientePos: { nombre: 'Consumidor final', documento: '222222222222' },
  pagoPos: { metodo_pago: 'efectivo', descuento: 0, propina: 0, monto_recibido: '', referencia_pago: '' },
  modoAuth: 'login',
  emailRecuperacion: '',
};

let desuscribirRealtime = null;
let timerRealtime = null;
let timerPolling = null;
let audioCtx = null;
let comandasSincronizadas = false;
const comandasConocidas = new Set();
const reintentosDetalle = new Map();
const colaPedidosAlerta = [];
let comandaEnAlerta = null;
let timerTimbreRepeticion = null;
const enlaceRecuperacionDetectado =
  window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery');

if (enlaceRecuperacionDetectado) {
  estado.modoAuth = 'nueva_clave';
}

function obtenerAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function desbloquearAudio() {
  obtenerAudioContext();
}

document.addEventListener('pointerdown', desbloquearAudio, { passive: true });
document.addEventListener('keydown', desbloquearAudio, { passive: true });

function reproducirTimbrePedido() {
  const ctx = obtenerAudioContext();
  if (!ctx) return;
  const ahora = ctx.currentTime;
  const notas = [880, 1174.66, 1318.51];
  notas.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const inicio = ahora + idx * 0.14;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, inicio);
    gain.gain.setValueAtTime(0.001, inicio);
    gain.gain.exponentialRampToValueAtTime(0.24, inicio + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(inicio);
    osc.stop(inicio + 0.45);
  });
}

function detenerRepeticionTimbre() {
  if (timerTimbreRepeticion) {
    clearInterval(timerTimbreRepeticion);
    timerTimbreRepeticion = null;
  }
}

function cerrarAlertaPedido(mostrarSiguiente = false) {
  detenerRepeticionTimbre();
  comandaEnAlerta = null;
  const root = document.querySelector('#alerta-pedido-root');
  if (root) root.innerHTML = '';
  if (mostrarSiguiente) mostrarSiguienteAlertaPedido();
}

function mostrarSiguienteAlertaPedido() {
  if (comandaEnAlerta || !colaPedidosAlerta.length) return;
  comandaEnAlerta = colaPedidosAlerta.shift();
  let root = document.querySelector('#alerta-pedido-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'alerta-pedido-root';
    document.body.append(root);
  }
  const c = comandaEnAlerta;
  const detalles = c.detalle_comanda || [];
  const subtotal = detalles.reduce((s, d) => s + Number(d.subtotal || 0), 0);
  const totalEst = Math.round(subtotal * 1.08);
  const restantes = colaPedidosAlerta.length;

  root.innerHTML = `<div class="swal-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="swal-pedido-title">
    <div class="swal-card">
      <div class="swal-icon-ring"><i class="bi bi-bell-fill"></i></div>
      <p class="swal-kicker">Nuevo pedido desde la app</p>
      <h2 class="swal-title" id="swal-pedido-title">Comanda #${c.numero} · ${escapar(c.mesa_nombre)}</h2>
      <p class="swal-sub">${escapar(c.cliente_nombre)} · ${fecha(c.creado_en)}</p>
      ${restantes > 0 ? `<span class="swal-queue-badge">${restantes} pedido(s) más en espera</span>` : ''}
      <ul class="swal-items">
        ${detalles.length ? detalles.map((d) => `<li><span><strong>${d.cantidad}×</strong> ${escapar(d.producto_nombre)}</span><span>${formatoCOP(d.subtotal)}</span></li>`).join('') : '<li class="text-secondary">Pedido recién registrado</li>'}
        <li class="swal-total-row"><span>Total estimado (IVA 8 %)</span><span>${formatoCOP(totalEst)}</span></li>
      </ul>
      ${c.notas ? `<p class="comanda-notes text-start mb-3"><i class="bi bi-chat-left-text me-1"></i>${escapar(c.notas)}</p>` : ''}
      <div class="d-grid gap-2">
        <button type="button" class="btn btn-primary-brand" data-action="aceptar-alerta-pedido" data-id="${c.id}"><i class="bi bi-check2-circle"></i>Aceptar pedido</button>
        <button type="button" class="btn btn-light" data-action="cerrar-alerta-pedido">Dejar pendiente</button>
      </div>
    </div>
  </div>`;

  reproducirTimbrePedido();
  let repeticiones = 0;
  detenerRepeticionTimbre();
  timerTimbreRepeticion = setInterval(() => {
    repeticiones += 1;
    if (!comandaEnAlerta || repeticiones >= 3) {
      detenerRepeticionTimbre();
      return;
    }
    reproducirTimbrePedido();
  }, 4500);
}

function resetPagoPos() {
  estado.pagoPos = { metodo_pago: 'efectivo', descuento: 0, propina: 0, monto_recibido: '', referencia_pago: '' };
}

const vistas = [
  ['resumen', 'grid-1x2', 'Resumen'],
  ['mesas', 'grid-3x3-gap', 'Mesas'],
  ['comandas', 'fire', 'Comandas'],
  ['cocina', 'display', 'Cocina (KDS)'],
  ['pos', 'cart3', 'Punto de venta'],
  ['categorias', 'tags', 'Categorías'],
  ['productos', 'box-seam', 'Productos'],
  ['clientes', 'people', 'Clientes'],
  ['meseros', 'person-badge', 'Meseros'],
  ['comisiones', 'percent', 'Comisiones'],
  ['facturas', 'receipt', 'Facturas'],
  ['contabilidad', 'journal-check', 'Contabilidad'],
  ['reportes', 'bar-chart-line', 'Reportes'],
  ['configuracion', 'gear', 'Configuración'],
];

function notificar(mensaje, tipo = 'success') {
  const nodo = document.createElement('div');
  nodo.className = `toast align-items-center border-0 text-bg-${tipo}`;
  nodo.setAttribute('role', 'status');
  nodo.innerHTML = `<div class="d-flex"><div class="toast-body">${escapar(mensaje)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>`;
  document.querySelector('#toast-root').append(nodo);
  const toast = new Toast(nodo, { delay: 4200 });
  nodo.addEventListener('hidden.bs.toast', () => nodo.remove());
  toast.show();
}

function errorLegible(error) {
  const mensaje = error?.message || 'No fue posible completar la operación.';
  if (mensaje.includes('row-level security')) return 'Supabase bloqueó la operación. Verifique las políticas RLS.';
  if (mensaje.includes('Invalid login')) return 'El correo o la contraseña no son correctos.';
  if (mensaje.includes('already registered')) return 'Este correo ya está registrado. Inicie sesión.';
  if (mensaje.includes('expired') || mensaje.includes('Token') || mensaje.includes('otp')) {
    return 'El código es incorrecto o ya expiró. Solicite uno nuevo.';
  }
  if (mensaje.includes('security purposes') || mensaje.includes('rate limit')) {
    return 'Espere un momento antes de volver a solicitar otro código.';
  }
  if (error?.code === '23503' || mensaje.includes('foreign key') || mensaje.includes('ml_productos_categoria_id_fkey')) {
    return 'No se puede eliminar la categoría porque tiene productos asociados. Elimine o cambie de categoría esos productos primero.';
  }
  if (error?.code === '23505' || mensaje.includes('duplicate key') || mensaje.includes('already exists')) {
    return 'Ya existe un registro con ese nombre o código SKU.';
  }
  if (error?.code === 'PGRST202' || mensaje.includes('p_tasa_impuesto')) {
    return 'Ejecute la actualización SQL en Supabase (ml_crear_factura) para aplicar impuestos personalizados.';
  }
  return mensaje;
}

function renderConfiguracion() {
  app.innerHTML = `<main class="config-page container py-5">
    <div class="config-card mx-auto p-4 p-lg-5">
      <div class="brand-mark mb-4"><i class="bi bi-egg-fried"></i></div>
      <p class="section-label">Configuración pendiente</p>
      <h1>Conecte Mesa Lista con Supabase</h1>
      <p class="lead">Copie <code>.env.example</code> como <code>.env</code>, agregue la URL y la clave anónima del proyecto, ejecute <code>supabase/schema.sql</code> y reinicie el servidor.</p>
      <div class="alert alert-warning mb-0"><i class="bi bi-shield-lock me-2"></i>No use la clave <strong>service_role</strong> en el navegador.</div>
    </div>
  </main>`;
}

function contenidoAuthForm() {
  const modo = estado.modoAuth;
  if (modo === 'recuperar') {
    return `<p class="section-label">Recuperación de acceso</p>
      <h2>¿Olvidaste tu clave?</h2>
      <p class="text-secondary mb-4">Ingresa tu correo y te enviaremos un código de verificación para crear una nueva contraseña.</p>
      <form data-form="recuperar" novalidate>
        <div class="mb-3"><label for="email" class="form-label">Correo electrónico</label><div class="input-with-icon"><i class="bi bi-envelope"></i><input class="form-control" id="email" name="email" type="email" autocomplete="email" value="${escapar(estado.emailRecuperacion)}" required placeholder="nombre@correo.com"></div></div>
        <button class="btn btn-primary-brand w-100" type="submit">Enviar código al correo<i class="bi bi-arrow-right ms-2"></i></button>
      </form>
      <p class="auth-switch"><button type="button" data-action="volver-login">Volver a iniciar sesión</button></p>`;
  }
  if (modo === 'codigo') {
    return `<p class="section-label">Paso 2 de 2</p>
      <h2>Ingresa tu código</h2>
      <p class="text-secondary mb-4">Enviamos un código de 6 dígitos a <strong>${escapar(estado.emailRecuperacion)}</strong>. Escríbelo junto con tu nueva contraseña.</p>
      <form data-form="verificar-codigo" novalidate>
        <div class="mb-3"><label for="codigo-otp" class="form-label">Código de verificación</label><div class="input-with-icon"><i class="bi bi-shield-check"></i><input class="form-control" id="codigo-otp" name="token" type="text" inputmode="numeric" autocomplete="one-time-code" minlength="6" maxlength="8" required placeholder="123456"></div></div>
        <div class="mb-3"><label for="password" class="form-label">Nueva contraseña</label><div class="input-with-icon"><i class="bi bi-lock"></i><input class="form-control" id="password" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="Mínimo 8 caracteres"><button class="password-toggle" type="button" data-action="ver-clave" aria-label="Mostrar contraseña"><i class="bi bi-eye"></i></button></div></div>
        <button class="btn btn-primary-brand w-100" type="submit">Cambiar contraseña e ingresar<i class="bi bi-check2 ms-2"></i></button>
      </form>
      <p class="auth-switch"><button type="button" data-action="reenviar-codigo">Reenviar código</button> · <button type="button" data-action="volver-login">Volver</button></p>`;
  }
  if (modo === 'nueva_clave') {
    return `<p class="section-label">Enlace verificado</p>
      <h2>Nueva contraseña</h2>
      <p class="text-secondary mb-4">Define tu nueva contraseña para ingresar a Mesa Lista.</p>
      <form data-form="nueva-clave" novalidate>
        <div class="mb-3"><label for="password" class="form-label">Nueva contraseña</label><div class="input-with-icon"><i class="bi bi-lock"></i><input class="form-control" id="password" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="Mínimo 8 caracteres"><button class="password-toggle" type="button" data-action="ver-clave" aria-label="Mostrar contraseña"><i class="bi bi-eye"></i></button></div></div>
        <button class="btn btn-primary-brand w-100" type="submit">Guardar contraseña<i class="bi bi-check2 ms-2"></i></button>
      </form>`;
  }
  const registro = modo === 'registro';
  return `<p class="section-label">${registro ? 'Cree su espacio de trabajo' : 'Bienvenido de nuevo'}</p>
    <h2>${registro ? 'Registrar usuario' : 'Iniciar sesión'}</h2>
    <p class="text-secondary mb-4">${registro ? 'Use un correo válido y una contraseña segura.' : 'Ingrese sus credenciales para administrar el restaurante.'}</p>
    <form data-form="auth" novalidate>
      <div class="mb-3"><label for="email" class="form-label">Correo electrónico</label><div class="input-with-icon"><i class="bi bi-envelope"></i><input class="form-control" id="email" name="email" type="email" autocomplete="email" required placeholder="nombre@correo.com"></div></div>
      <div class="mb-2"><label for="password" class="form-label">Contraseña</label><div class="input-with-icon"><i class="bi bi-lock"></i><input class="form-control" id="password" name="password" type="password" autocomplete="${registro ? 'new-password' : 'current-password'}" minlength="8" required placeholder="Mínimo 8 caracteres"><button class="password-toggle" type="button" data-action="ver-clave" aria-label="Mostrar contraseña"><i class="bi bi-eye"></i></button></div></div>
      ${registro ? '' : '<div class="text-end mb-2"><button type="button" class="auth-forgot-btn" data-action="ir-recuperar">¿Olvidaste tu contraseña?</button></div>'}
      <button class="btn btn-primary-brand w-100" type="submit">${registro ? 'Crear cuenta' : 'Ingresar'}<i class="bi bi-arrow-right ms-2"></i></button>
    </form>
    <p class="auth-switch">${registro ? '¿Ya tiene una cuenta?' : '¿Aún no tiene cuenta?'} <button type="button" data-action="cambiar-auth">${registro ? 'Iniciar sesión' : 'Crear cuenta'}</button></p>`;
}

function renderAuth() {
  app.innerHTML = `<main class="auth-layout">
    <section class="auth-brand d-none d-lg-flex">
      <div class="auth-brand-content">
        <div class="brand-logo brand-logo-light mb-4"><i class="bi bi-egg-fried"></i><span>Mesa Lista</span></div>
        <p class="auth-overline">Su restaurante, bajo control</p>
        <h1>Del primer pedido<br>a la última cuenta.</h1>
        <p>Catálogo, inventario, ventas y facturación en un espacio de trabajo simple y seguro.</p>
        <div class="auth-feature"><i class="bi bi-check2-circle"></i><span>Datos protegidos por usuario con Supabase</span></div>
        <div class="auth-feature"><i class="bi bi-check2-circle"></i><span>Facturación POS con actualización de inventario</span></div>
      </div>
      <small>Proyecto académico · Gestión del Software</small>
    </section>
    <section class="auth-form-wrap">
      <div class="auth-form-card">
        <div class="brand-logo d-lg-none mb-4"><i class="bi bi-egg-fried"></i><span>Mesa Lista</span></div>
        ${contenidoAuthForm()}
        <div class="auth-security"><i class="bi bi-shield-check"></i><span>Autenticación administrada por Supabase Auth</span></div>
      </div>
    </section>
  </main>`;
}

function renderCarga() {
  app.innerHTML = `<main class="min-vh-100 d-flex flex-column align-items-center justify-content-center gap-3"><div class="brand-mark"><i class="bi bi-egg-fried"></i></div><div class="spinner-border text-success" role="status"><span class="visually-hidden">Cargando datos</span></div><p class="text-secondary">Preparando su restaurante…</p></main>`;
}

function navegacion() {
  const comandasActivas = estado.comandas.filter((c) => !['facturada', 'cancelada'].includes(c.estado)).length;
  return vistas.map(([id, icono, nombre]) => {
    const badge = id === 'pos' && estado.carrito.length
      ? `<b class="cart-badge">${estado.carrito.length}</b>`
      : id === 'comandas' && comandasActivas
        ? `<b class="cart-badge">${comandasActivas}</b>`
        : '';
    return `<button type="button" class="nav-link-app ${estado.vista === id ? 'active' : ''}" data-view="${id}"><i class="bi bi-${icono}"></i><span>${nombre}</span>${badge}</button>`;
  }).join('');
}

function nombreUsuarioActual() {
  return estado.usuario?.user_metadata?.nombre?.trim()
    || estado.usuario?.email?.split('@')[0]
    || 'Usuario';
}

function renderShell() {
  const nombre = nombreUsuarioActual();
  app.innerHTML = `<div class="app-shell">
    <aside class="sidebar d-none d-lg-flex">
      <div class="brand-logo brand-logo-light"><i class="bi bi-egg-fried"></i><span>Mesa Lista</span></div>
      <p class="sidebar-label">GESTIÓN DEL RESTAURANTE</p>
      <nav class="sidebar-nav" aria-label="Navegación principal">${navegacion()}</nav>
      <div class="sidebar-footer"><button type="button" class="user-profile-btn" data-action="ver-perfil" title="Ver mi perfil"><div class="avatar">${escapar(nombre.charAt(0).toUpperCase())}</div><div class="user-data"><strong>${escapar(nombre)}</strong><small>${escapar(estado.usuario.email)}</small></div></button><button type="button" class="btn-icon-dark" data-action="logout" aria-label="Cerrar sesión" title="Cerrar sesión"><i class="bi bi-box-arrow-right"></i></button></div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <div class="d-flex align-items-center gap-3">
          <button class="btn btn-outline-secondary d-lg-none" type="button" data-bs-toggle="collapse" data-bs-target="#menu-movil" aria-controls="menu-movil" aria-expanded="false" aria-label="Abrir menú"><i class="bi bi-list"></i></button>
          <div><p class="topbar-kicker">MESA LISTA</p><h1>${vistas.find(([id]) => id === estado.vista)?.[2]}</h1></div>
        </div>
        <div class="topbar-actions"><span class="status-pill"><i></i>En vivo · Realtime</span><button type="button" class="btn-bell" data-action="probar-timbre" title="Activar y probar sonido de pedidos"><i class="bi bi-bell-fill"></i><span class="d-none d-md-inline">Timbre</span></button><button type="button" class="btn btn-primary-brand d-none d-sm-inline-flex" data-view="pos"><i class="bi bi-plus-lg"></i>Nueva venta</button><button type="button" class="btn btn-outline-secondary d-lg-none" data-action="ver-perfil" aria-label="Mi perfil" title="Mi perfil"><i class="bi bi-person-circle"></i></button><button type="button" class="btn btn-outline-secondary d-lg-none" data-action="logout" aria-label="Cerrar sesión" title="Cerrar sesión"><i class="bi bi-box-arrow-right"></i></button></div>
      </header>
      <nav id="menu-movil" class="collapse mobile-nav d-lg-none" aria-label="Navegación móvil">${navegacion()}</nav>
      <main id="contenido" class="content-area"></main>
    </div>
  </div>`;
  renderVista();
}

function encabezadoVista(descripcion, accion = '') {
  return `<div class="page-heading"><div><h2>${descripcion.titulo}</h2><p>${descripcion.texto}</p></div>${accion}</div>`;
}

function renderVista() {
  const contenedor = document.querySelector('#contenido');
  if (!contenedor) return;
  if (estado.vista === 'resumen') contenedor.innerHTML = vistaResumen();
  if (estado.vista === 'mesas') contenedor.innerHTML = vistaMesas(estado);
  if (estado.vista === 'comandas') contenedor.innerHTML = vistaComandas(estado);
  if (estado.vista === 'cocina') contenedor.innerHTML = vistaCocina(estado);
  if (estado.vista === 'categorias') contenedor.innerHTML = vistaCategorias();
  if (estado.vista === 'productos') contenedor.innerHTML = vistaProductos();
  if (estado.vista === 'clientes') contenedor.innerHTML = vistaClientes(estado);
  if (estado.vista === 'meseros') contenedor.innerHTML = vistaMeseros(estado);
  if (estado.vista === 'comisiones') contenedor.innerHTML = vistaComisiones(estado);
  if (estado.vista === 'pos') contenedor.innerHTML = vistaPOS();
  if (estado.vista === 'facturas') contenedor.innerHTML = vistaFacturas();
  if (estado.vista === 'contabilidad') contenedor.innerHTML = vistaContabilidad(estado);
  if (estado.vista === 'reportes') contenedor.innerHTML = vistaReportes(estado);
  if (estado.vista === 'configuracion') contenedor.innerHTML = vistaConfiguracion();
}

function vistaResumen() {
  const ventas = estado.facturas.reduce((suma, f) => suma + Number(f.total), 0);
  const unidades = estado.productos.reduce((suma, p) => suma + p.stock, 0);
  const recientes = estado.facturas.slice(0, 5);
  const mesasInfo = resumenMesas(estado.mesas);
  const comandasActivas = estado.comandas.filter((c) => !['facturada', 'cancelada'].includes(c.estado)).length;
  return `${encabezadoVista({ titulo: `Hola, ${escapar(nombreUsuarioActual())}`, texto: 'Este es el pulso de su restaurante hoy.' }, '<button class="btn btn-primary-brand" data-view="pos"><i class="bi bi-cart-plus"></i>Registrar venta</button>')}
    ${avisoSqlPendiente(estado.sqlPendiente)}
    <section class="metrics-grid" aria-label="Indicadores principales">
      <article class="metric-card metric-featured"><div class="metric-icon"><i class="bi bi-cash-stack"></i></div><span>Ventas registradas</span><strong>${formatoCOP(ventas)}</strong><small>${estado.facturas.length} facturas emitidas</small></article>
      <article class="metric-card"><div class="metric-icon soft-green"><i class="bi bi-grid-3x3-gap"></i></div><span>Mesas y cocina</span><strong>${mesasInfo.ocupadas} / ${mesasInfo.total}</strong><small>${comandasActivas} comandas activas · ${mesasInfo.disponibles} mesas libres</small></article>
      <article class="metric-card"><div class="metric-icon soft-blue"><i class="bi bi-box-seam"></i></div><span>Productos activos</span><strong>${estado.productos.filter((p) => p.activo).length}</strong><small>${unidades} und. en ${estado.categorias.length} categorías</small></article>
    </section>
    <section class="dashboard-grid">
      <div class="panel"><div class="panel-heading"><div><h3>Actividad reciente</h3><p>Últimas ventas facturadas</p></div><button class="btn btn-text" data-view="facturas">Ver todas<i class="bi bi-arrow-right"></i></button></div>
      ${recientes.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Factura</th><th>Cliente</th><th>Fecha</th><th class="text-end">Total</th></tr></thead><tbody>${recientes.map((f) => `<tr><td><strong>#${f.numero}</strong></td><td>${escapar(f.cliente_nombre)}</td><td>${fecha(f.creado_en)}</td><td class="text-end amount">${formatoCOP(f.total)}</td></tr>`).join('')}</tbody></table></div>` : estadoVacio('receipt', 'Aún no hay ventas', 'Registre la primera venta desde el punto de venta.', 'pos', 'Abrir POS')}
      </div>
      <div class="panel quick-panel"><div class="panel-heading"><div><h3>Accesos rápidos</h3><p>Opere todos los módulos</p></div></div><button class="quick-action" data-view="mesas"><span class="quick-icon"><i class="bi bi-grid-3x3-gap"></i></span><span><strong>Gestionar mesas</strong><small>Controle salón, terraza y ocupación</small></span><i class="bi bi-chevron-right"></i></button><button class="quick-action" data-view="comandas"><span class="quick-icon"><i class="bi bi-fire"></i></span><span><strong>Tablero de comandas</strong><small>Envíe pedidos a cocina y cobre en caja</small></span><i class="bi bi-chevron-right"></i></button><button class="quick-action" data-action="nuevo-producto"><span class="quick-icon"><i class="bi bi-box-seam"></i></span><span><strong>Agregar producto</strong><small>Cree un plato y defina su precio</small></span><i class="bi bi-chevron-right"></i></button><button class="quick-action" data-view="reportes"><span class="quick-icon"><i class="bi bi-bar-chart-line"></i></span><span><strong>Ver cierre y reportes</strong><small>Top platos, stock bajo y exportación CSV</small></span><i class="bi bi-chevron-right"></i></button></div>
    </section>`;
}

function estadoVacio(icono, titulo, texto, vista, boton) {
  return `<div class="empty-state"><i class="bi bi-${icono}"></i><h4>${titulo}</h4><p>${texto}</p>${vista ? `<button class="btn btn-outline-brand" data-view="${vista}">${boton}</button>` : ''}</div>`;
}

function vistaCategorias() {
  return `${encabezadoVista(
    { titulo: 'Categorías del menú', texto: 'Agrupe los productos para encontrarlos más rápido en el POS.' },
    '<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-brand" data-action="cargar-demo"><i class="bi bi-stars"></i>Cargar menú demo</button><button class="btn btn-primary-brand" data-action="nueva-categoria"><i class="bi bi-plus-lg"></i>Nueva categoría</button></div>',
  )}
    <section class="panel">${estado.categorias.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Categoría</th><th>Descripción</th><th>Productos</th><th class="text-end">Acciones</th></tr></thead><tbody>${estado.categorias.map((c) => `<tr><td><div class="category-name"><span><i class="bi bi-tag"></i></span><strong>${escapar(c.nombre)}</strong></div></td><td>${escapar(c.descripcion || 'Sin descripción')}</td><td><span class="count-pill">${estado.productos.filter((p) => p.categoria_id === c.id).length}</span></td><td><div class="table-actions"><button class="btn btn-sm btn-light" data-action="editar-categoria" data-id="${c.id}" aria-label="Editar ${escapar(c.nombre)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-light text-danger" data-action="eliminar-categoria" data-id="${c.id}" aria-label="Eliminar ${escapar(c.nombre)}"><i class="bi bi-trash3"></i></button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state"><i class="bi bi-tags"></i><h4>Cree su primera categoría</h4><p>Por ejemplo: entradas, platos fuertes o bebidas, o cargue un menú completo de ejemplo.</p><div class="d-flex flex-wrap justify-content-center gap-2"><button class="btn btn-outline-brand" data-action="cargar-demo"><i class="bi bi-stars"></i>Cargar menú demo</button><button class="btn btn-primary-brand" data-action="nueva-categoria">Nueva categoría</button></div></div>`}</section>`;
}

function vistaProductos() {
  const q = estado.busquedaCatalogo.trim().toLowerCase();
  const filtrados = estado.productos.filter((p) => {
    const matchCat = estado.categoriaCatalogo === 'todas' || p.categoria_id === estado.categoriaCatalogo;
    const matchQ = !q || p.nombre.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  return `${encabezadoVista(
    { titulo: 'Productos e inventario', texto: 'Administre precios, disponibilidad y existencias.' },
    '<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-brand" data-action="cargar-demo"><i class="bi bi-stars"></i>Cargar menú demo</button><button class="btn btn-primary-brand" data-action="nuevo-producto"><i class="bi bi-plus-lg"></i>Nuevo producto</button></div>',
  )}
    ${estado.productos.length ? `<div class="pos-tools mb-2"><div class="search-box"><i class="bi bi-search"></i><input type="search" class="form-control" id="buscar-catalogo" value="${escapar(estado.busquedaCatalogo)}" placeholder="Buscar por nombre o SKU…" aria-label="Buscar en inventario"></div></div>
    <div class="category-filters" aria-label="Filtrar inventario por categoría"><button class="filter-chip ${estado.categoriaCatalogo === 'todas' ? 'active' : ''}" data-action="filtrar-cat-catalogo" data-id="todas">Todos (${estado.productos.length})</button>${estado.categorias.map((c) => `<button class="filter-chip ${estado.categoriaCatalogo === c.id ? 'active' : ''}" data-action="filtrar-cat-catalogo" data-id="${c.id}">${escapar(c.nombre)} (${estado.productos.filter((p) => p.categoria_id === c.id).length})</button>`).join('')}</div>` : ''}
    <section class="panel">${filtrados.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Inventario</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead><tbody>${filtrados.map((p) => `<tr><td><strong>${escapar(p.nombre)}</strong><small class="d-block text-secondary">SKU ${escapar(p.sku)}</small></td><td>${escapar(p.categorias?.nombre || 'Sin categoría')}</td><td class="amount">${formatoCOP(p.precio)}</td><td><span class="stock-pill ${p.stock < 5 ? 'low' : ''}">${p.stock} und.</span></td><td><button type="button" class="btn btn-sm p-0 border-0 bg-transparent" data-action="alternar-producto" data-id="${p.id}" title="Cambiar disponibilidad"><span class="state-pill ${p.activo ? '' : 'inactive'}">${p.activo ? 'Activo' : 'Inactivo'}</span></button></td><td><div class="table-actions"><button class="btn btn-sm btn-light" data-action="editar-producto" data-id="${p.id}" aria-label="Editar ${escapar(p.nombre)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-light text-danger" data-action="eliminar-producto" data-id="${p.id}" aria-label="Eliminar ${escapar(p.nombre)}"><i class="bi bi-trash3"></i></button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state"><i class="bi bi-box-seam"></i><h4>${estado.productos.length ? 'Sin coincidencias' : 'El catálogo está vacío'}</h4><p>${estado.productos.length ? 'Cambie el filtro de categoría o el texto de búsqueda.' : 'Agregue platos manualmente o cargue el menú demo con categorías y productos.'}</p>${estado.productos.length ? '' : '<div class="d-flex flex-wrap justify-content-center gap-2"><button class="btn btn-outline-brand" data-action="cargar-demo"><i class="bi bi-stars"></i>Cargar menú demo</button><button class="btn btn-primary-brand" data-action="nuevo-producto">Nuevo producto</button></div>'}</div>`}</section>`;
}

function resumenTotalesHTML(resumen) {
  const cfg = configuracionActual();
  const etiquetaImp = `${cfg.impuestoNombre} (${cfg.impuestoPorcentaje}%)`;
  return `<div><span>Subtotal</span><strong>${formatoCOP(resumen.subtotal)}</strong></div>
    ${resumen.descuento > 0 ? `<div><span>Descuento</span><strong class="text-danger">-${formatoCOP(resumen.descuento)}</strong></div>` : ''}
    ${cfg.impuestoHabilitado ? `<div><span>${escapar(etiquetaImp)}</span><strong>${formatoCOP(resumen.impuesto)}</strong></div>` : '<div><span>Impuesto (Deshabilitado)</span><strong>$ 0</strong></div>'}
    ${resumen.propina > 0 ? `<div><span>Propina</span><strong class="text-success">+${formatoCOP(resumen.propina)}</strong></div>` : ''}
    <div class="total-row"><span>Total</span><strong>${formatoCOP(resumen.total)}</strong></div>`;
}

function resumenCambioHTML(resumen) {
  if (estado.pagoPos.metodo_pago !== 'efectivo') return '';
  const calc = calcularCambio(resumen.total, estado.pagoPos.monto_recibido);
  if (!estado.pagoPos.monto_recibido) return '<small class="text-secondary d-block mt-1">Ingrese el efectivo recibido para calcular el cambio.</small>';
  return calc.faltante > 0
    ? `<small class="text-danger fw-bold d-block mt-1">Faltan ${formatoCOP(calc.faltante)}</small>`
    : `<small class="text-success fw-bold d-block mt-1">Cambio a devolver: ${formatoCOP(calc.cambio)}</small>`;
}

function actualizarResumenPosDOM() {
  const resumen = calcularResumenCobro(estado.carrito, estado.pagoPos, tasaImpuestoActual());
  const totalesEl = document.querySelector('#pos-totales-live');
  const cambioEl = document.querySelector('#pos-cambio-live');
  const btnEl = document.querySelector('#btn-facturar-pos');
  if (totalesEl) totalesEl.innerHTML = resumenTotalesHTML(resumen);
  if (cambioEl) cambioEl.innerHTML = resumenCambioHTML(resumen);
  if (btnEl) btnEl.innerHTML = `<i class="bi bi-check2-circle"></i>Facturar ${formatoCOP(resumen.total)}`;
}

function vistaPOS() {
  const productos = estado.productos.filter((p) => p.activo && (estado.categoriaPos === 'todas' || p.categoria_id === estado.categoriaPos) && p.nombre.toLowerCase().includes(estado.busqueda.toLowerCase()));
  const totales = calcularResumenCobro(estado.carrito, estado.pagoPos, tasaImpuestoActual());
  const esEfectivo = estado.pagoPos.metodo_pago === 'efectivo';
  return `${encabezadoVista({ titulo: 'Nueva venta', texto: 'Seleccione productos, asigne mesa o cliente, método de pago y emita la factura.' })}
    ${estado.comandaActivaId ? `<div class="alert alert-info d-flex align-items-center justify-content-between gap-2 mb-3"><span><i class="bi bi-fire me-2"></i>Cobrando comanda cargada en el carrito.</span><button type="button" class="btn btn-sm btn-outline-secondary" data-action="limpiar-pos">Desvincular</button></div>` : ''}
    <div class="pos-layout"><section class="pos-catalog"><div class="pos-tools"><div class="search-box"><i class="bi bi-search"></i><input type="search" class="form-control" id="buscar-producto" value="${escapar(estado.busqueda)}" placeholder="Buscar producto…" aria-label="Buscar producto"></div></div>
      <div class="category-filters" aria-label="Filtrar por categoría"><button class="filter-chip ${estado.categoriaPos === 'todas' ? 'active' : ''}" data-action="filtrar-categoria" data-id="todas">Todos</button>${estado.categorias.map((c) => `<button class="filter-chip ${estado.categoriaPos === c.id ? 'active' : ''}" data-action="filtrar-categoria" data-id="${c.id}">${escapar(c.nombre)}</button>`).join('')}</div>
      ${productos.length ? `<div class="product-grid">${productos.map((p) => `<button class="product-card" data-action="agregar-producto" data-id="${p.id}" ${p.stock < 1 ? 'disabled' : ''}><span class="product-letter">${escapar(p.nombre.charAt(0).toUpperCase())}</span><span class="product-info"><small>${escapar(p.categorias?.nombre || 'General')}</small><strong>${escapar(p.nombre)}</strong><b>${formatoCOP(p.precio)}</b><em class="${p.stock < 5 ? 'text-danger' : ''}">${p.stock ? `${p.stock} disponibles` : 'Agotado'}</em></span><span class="add-circle"><i class="bi bi-plus-lg"></i></span></button>`).join('')}</div>` : estadoVacio('search', 'No encontramos productos', 'Cambie el filtro o agregue productos activos al catálogo.', 'productos', 'Ir a productos')}
    </section><aside class="cart-panel"><div class="cart-heading"><div><h3>Pedido actual</h3><p>${estado.carrito.reduce((n, i) => n + i.cantidad, 0)} artículos</p></div><i class="bi bi-receipt"></i></div>
      <div class="cart-items">${estado.carrito.length ? estado.carrito.map((item) => `<div class="cart-item"><div class="cart-item-top"><strong>${escapar(item.nombre)}</strong><button data-action="quitar-item" data-id="${item.producto_id}" aria-label="Quitar ${escapar(item.nombre)}"><i class="bi bi-x-lg"></i></button></div><small>${formatoCOP(item.precio)} c/u</small><div class="cart-item-bottom"><div class="quantity-control"><button data-action="cantidad" data-id="${item.producto_id}" data-delta="-1" aria-label="Disminuir cantidad"><i class="bi bi-dash"></i></button><span>${item.cantidad}</span><button data-action="cantidad" data-id="${item.producto_id}" data-delta="1" aria-label="Aumentar cantidad"><i class="bi bi-plus"></i></button></div><strong>${formatoCOP(item.precio * item.cantidad)}</strong></div></div>`).join('') : '<div class="cart-empty"><i class="bi bi-basket2"></i><p>Su pedido está vacío</p><small>Toque un producto para agregarlo.</small></div>'}</div>
      <div class="cart-totals" id="pos-totales-live">${resumenTotalesHTML(totales)}</div>
      <form data-form="factura" class="checkout-form" novalidate>
        ${estado.mesas.length ? `<div class="mb-2"><label for="select-mesa-pos" class="form-label">Mesa (opcional)</label><select class="form-select" id="select-mesa-pos" name="mesa_id"><option value="">Para llevar / Sin mesa</option>${estado.mesas.map((m) => `<option value="${m.id}" ${estado.mesaPosId === m.id ? 'selected' : ''}>${escapar(m.nombre)} · ${escapar(m.estado)}</option>`).join('')}</select></div>` : ''}
        ${(estado.meseros || []).some((m) => m.activo !== false) ? `<div class="mb-2"><label for="select-mesero-pos" class="form-label">Mesero (para comisión)</label><select class="form-select" id="select-mesero-pos" name="mesero_id"><option value="">Sin mesero asignado</option>${(estado.meseros || []).filter((m) => m.activo !== false).map((m) => `<option value="${m.id}" ${estado.meseroPosId === m.id ? 'selected' : ''}>${escapar(m.nombre)}</option>`).join('')}</select></div>` : ''}
        ${estado.clientes.length ? `<div class="mb-2"><label for="select-cliente-pos" class="form-label">Cliente guardado</label><select class="form-select" id="select-cliente-pos"><option value="">Ingresar manualmente</option>${estado.clientes.map((c) => `<option value="${c.id}">${escapar(c.nombre)} (${escapar(c.documento)})</option>`).join('')}</select></div>` : ''}
        <div class="mb-2"><label for="cliente-nombre" class="form-label">Cliente</label><input class="form-control" id="cliente-nombre" name="nombre" value="${escapar(estado.clientePos.nombre)}" minlength="2" required></div>
        <div class="mb-2"><label for="cliente-documento" class="form-label">Documento</label><input class="form-control" id="cliente-documento" name="documento" value="${escapar(estado.clientePos.documento)}" required></div>
        <div class="mb-2"><label for="pago-metodo" class="form-label">Método de pago</label><select class="form-select" id="pago-metodo" name="metodo_pago">${METODOS_PAGO.map((m) => `<option value="${m.id}" ${estado.pagoPos.metodo_pago === m.id ? 'selected' : ''}>${escapar(m.etiqueta)}</option>`).join('')}</select></div>
        <div class="row g-2 mb-2">
          <div class="col-6"><label for="pago-descuento" class="form-label">Descuento</label><input class="form-control" id="pago-descuento" name="descuento" type="number" min="0" step="100" value="${estado.pagoPos.descuento || ''}" placeholder="0"></div>
          <div class="col-6"><label for="pago-propina" class="form-label">Propina</label><input class="form-control" id="pago-propina" name="propina" type="number" min="0" step="100" value="${estado.pagoPos.propina || ''}" placeholder="0"></div>
        </div>
        ${esEfectivo
          ? `<div class="mb-3"><label for="pago-recibido" class="form-label">Efectivo recibido</label><input class="form-control" id="pago-recibido" name="monto_recibido" type="number" min="0" step="100" value="${escapar(estado.pagoPos.monto_recibido)}" placeholder="Ej. 50000"><div id="pos-cambio-live">${resumenCambioHTML(totales)}</div></div>`
          : `<div class="mb-3"><label for="pago-referencia" class="form-label">Referencia ${escapar(etiquetaMetodoPago(estado.pagoPos.metodo_pago))}</label><input class="form-control" id="pago-referencia" name="referencia_pago" maxlength="80" value="${escapar(estado.pagoPos.referencia_pago)}" placeholder="Código o comprobante"></div>`}
        <div class="d-grid gap-2">
          <button class="btn btn-primary-brand w-100" id="btn-facturar-pos" type="submit" ${estado.carrito.length ? '' : 'disabled'}><i class="bi bi-check2-circle"></i>Facturar ${formatoCOP(totales.total)}</button>
          ${!estado.sqlPendiente && !estado.comandaActivaId ? `<button class="btn btn-outline-brand w-100" type="button" data-action="enviar-pos-comanda" ${estado.carrito.length ? '' : 'disabled'}><i class="bi bi-fire"></i>Enviar a comanda</button>` : ''}
        </div>
      </form>
    </aside></div>`;
}

function vistaFacturas() {
  const cfg = configuracionActual();
  return `${encabezadoVista({ titulo: 'Historial de facturas', texto: 'Consulte el detalle y vuelva a imprimir los comprobantes.' }, '<button class="btn btn-primary-brand" data-view="pos"><i class="bi bi-plus-lg"></i>Nueva factura</button>')}
    <section class="panel">${estado.facturas.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Número</th><th>Cliente</th><th>Método</th><th>Fecha</th><th>Artículos</th><th>Total</th><th class="text-end">Detalle</th></tr></thead><tbody>${estado.facturas.map((f) => `<tr><td><strong class="invoice-number">${escapar(cfg.facturaPrefijo)}${f.numero}</strong></td><td>${escapar(f.cliente_nombre)}<small class="d-block text-secondary">${escapar(f.cliente_documento)}</small></td><td><span class="count-pill">${escapar(etiquetaMetodoPago(f.metodo_pago || 'efectivo'))}</span></td><td>${fecha(f.creado_en)}</td><td>${f.detalle_factura.reduce((n, i) => n + i.cantidad, 0)}</td><td class="amount">${formatoCOP(f.total)}</td><td class="text-end"><button class="btn btn-sm btn-outline-brand" data-action="ver-factura" data-id="${f.id}"><i class="bi bi-eye"></i>Ver factura</button></td></tr>`).join('')}</tbody></table></div>` : estadoVacio('receipt', 'Todavía no hay facturas', 'Las ventas finalizadas aparecerán aquí.', 'pos', 'Crear primera factura')}</section>`;
}

function configuracionActual() {
  const meta = estado.usuario?.user_metadata || {};
  const porcentajeRaw = Number(meta.impuesto_porcentaje);
  const porcentaje = Number.isFinite(porcentajeRaw) && porcentajeRaw >= 0 && porcentajeRaw <= 50 ? porcentajeRaw : 8;
  return {
    nombre: meta.nombre?.trim() || '',
    nit: meta.nit?.trim() || '',
    direccion: meta.direccion?.trim() || '',
    telefono: meta.telefono?.trim() || '',
    resolucion: meta.resolucion?.trim() || '',
    vigencia: meta.vigencia?.trim() || '',
    facturaTitulo: meta.factura_titulo?.trim() || 'FACTURA DE VENTA',
    facturaPrefijo: meta.factura_prefijo !== undefined ? String(meta.factura_prefijo).trim() : 'FV',
    facturaMensaje: meta.factura_mensaje?.trim() || 'GRACIAS POR SU PREFERENCIA',
    impuestoHabilitado: meta.impuesto_habilitado !== false,
    impuestoNombre: meta.impuesto_nombre?.trim() || 'IMP CONSUMO',
    impuestoPorcentaje: porcentaje,
  };
}

function tasaImpuestoActual() {
  const cfg = configuracionActual();
  if (!cfg.impuestoHabilitado) return 0;
  return Math.round((cfg.impuestoPorcentaje / 100) * 10000) / 10000;
}

function vistaConfiguracion() {
  const cfg = configuracionActual();
  return `${encabezadoVista({ titulo: 'Configuración de facturación', texto: 'Habilite o deshabilite impuestos y personalice los datos que salen en sus tirillas POS.' })}
    <form data-form="configuracion" novalidate>
      <div class="dashboard-grid">
        <section class="panel p-4">
          <div class="panel-heading px-0 pt-0 mb-3"><div><h3>Impuestos en el POS</h3><p>Decida si desea cobrar impuesto en las ventas y su porcentaje</p></div></div>
          <div class="form-check form-switch mb-3">
            <input class="form-check-input" id="cfg-impuesto-habilitado" name="impuesto_habilitado" type="checkbox" ${cfg.impuestoHabilitado ? 'checked' : ''}>
            <label class="form-check-label fw-bold" for="cfg-impuesto-habilitado">Habilitar cobro de impuesto al facturar</label>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-md-7">
              <label for="cfg-impuesto-nombre" class="form-label">Nombre del impuesto en factura</label>
              <input class="form-control" id="cfg-impuesto-nombre" name="impuesto_nombre" value="${escapar(cfg.impuestoNombre)}" maxlength="30" placeholder="IMP CONSUMO o IVA">
            </div>
            <div class="col-md-5">
              <label for="cfg-impuesto-porcentaje" class="form-label">Porcentaje (%)</label>
              <input class="form-control" id="cfg-impuesto-porcentaje" name="impuesto_porcentaje" type="number" min="0" max="50" step="0.5" value="${cfg.impuestoPorcentaje}">
            </div>
          </div>
          <div class="alert alert-light border mb-0 small text-secondary">
            <i class="bi bi-info-circle me-1"></i>Si desactiva el interruptor, el POS cobrará <strong>$ 0</strong> de impuesto y ocultará la línea de impuesto en la factura.
          </div>
        </section>

        <section class="panel p-4">
          <div class="panel-heading px-0 pt-0 mb-3"><div><h3>Datos fiscales y tirilla</h3><p>Encabezado que aparecerá impreso en sus facturas</p></div></div>
          <div class="row g-3">
            <div class="col-md-8"><label for="cfg-nombre" class="form-label">Nombre / Razón social</label><input class="form-control" id="cfg-nombre" name="nombre" value="${escapar(cfg.nombre)}" maxlength="80" placeholder="Ej. INVERSIONES EL RANCHO S.A.S."></div>
            <div class="col-md-4"><label for="cfg-nit" class="form-label">NIT / Documento</label><input class="form-control" id="cfg-nit" name="nit" value="${escapar(cfg.nit)}" maxlength="30" placeholder="901846396"></div>
            <div class="col-md-7"><label for="cfg-direccion" class="form-label">Dirección</label><input class="form-control" id="cfg-direccion" name="direccion" value="${escapar(cfg.direccion)}" maxlength="120" placeholder="CR 46 #93 180"></div>
            <div class="col-md-5"><label for="cfg-telefono" class="form-label">Teléfono</label><input class="form-control" id="cfg-telefono" name="telefono" value="${escapar(cfg.telefono)}" maxlength="30" placeholder="3233232493"></div>
            <div class="col-md-8"><label for="cfg-titulo" class="form-label">Título del documento</label><input class="form-control" id="cfg-titulo" name="factura_titulo" value="${escapar(cfg.facturaTitulo)}" maxlength="60" placeholder="FACTURA DE VENTA"></div>
            <div class="col-md-4"><label for="cfg-prefijo" class="form-label">Prefijo</label><input class="form-control" id="cfg-prefijo" name="factura_prefijo" value="${escapar(cfg.facturaPrefijo)}" maxlength="10" placeholder="FV"></div>
            <div class="col-md-8"><label for="cfg-resolucion" class="form-label">Resolución DIAN (opcional)</label><input class="form-control" id="cfg-resolucion" name="resolucion" value="${escapar(cfg.resolucion)}" maxlength="100" placeholder="18764078758749 DEL 1 al 10.000"></div>
            <div class="col-md-4"><label for="cfg-vigencia" class="form-label">Vigencia (opcional)</label><input class="form-control" id="cfg-vigencia" name="vigencia" value="${escapar(cfg.vigencia)}" maxlength="30" placeholder="01/11/2023"></div>
            <div class="col-12"><label for="cfg-mensaje" class="form-label">Mensaje pie de factura</label><input class="form-control" id="cfg-mensaje" name="factura_mensaje" value="${escapar(cfg.facturaMensaje)}" maxlength="120" placeholder="GRACIAS POR SU PREFERENCIA"></div>
          </div>
          <div class="d-flex justify-content-end mt-4">
            <button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2-circle"></i>Guardar configuración</button>
          </div>
        </section>
      </div>
    </form>`;
}

function cerrarModalActual() {
  const previo = document.querySelector('#modal-app');
  if (previo) Modal.getInstance(previo)?.dispose();
  modalRoot.innerHTML = '';
  document.querySelectorAll('.modal-backdrop').forEach((b) => b.remove());
  document.body.classList.remove('modal-open');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
}

function abrirModal(titulo, contenido, grande = false) {
  cerrarModalActual();
  modalRoot.innerHTML = `<div class="modal fade" id="modal-app" tabindex="-1" aria-labelledby="modal-title" aria-hidden="true"><div class="modal-dialog modal-dialog-centered ${grande ? 'modal-lg' : ''}"><div class="modal-content"><div class="modal-header"><h2 class="modal-title fs-4" id="modal-title">${titulo}</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button></div><div class="modal-body">${contenido}</div></div></div></div>`;
  const elemento = document.querySelector('#modal-app');
  const modal = new Modal(elemento);
  elemento.addEventListener('hidden.bs.modal', () => { modal.dispose(); modalRoot.innerHTML = ''; });
  modal.show();
}

function modalCategoria(categoria = {}) {
  abrirModal(categoria.id ? 'Editar categoría' : 'Nueva categoría', `<form data-form="categoria" data-id="${categoria.id || ''}" novalidate><div class="mb-3"><label for="categoria-nombre" class="form-label">Nombre</label><input class="form-control" id="categoria-nombre" name="nombre" value="${escapar(categoria.nombre)}" maxlength="60" required autofocus placeholder="Ej. Platos fuertes"></div><div class="mb-4"><label for="categoria-descripcion" class="form-label">Descripción</label><textarea class="form-control" id="categoria-descripcion" name="descripcion" rows="3" maxlength="180" placeholder="Descripción breve">${escapar(categoria.descripcion)}</textarea></div><div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar categoría</button></div></form>`);
}

function modalProducto(producto = {}) {
  if (!estado.categorias.length) { notificar('Cree una categoría antes de agregar productos.', 'warning'); return; }
  abrirModal(producto.id ? 'Editar producto' : 'Nuevo producto', `<form data-form="producto" data-id="${producto.id || ''}" novalidate><div class="row g-3"><div class="col-12"><label for="producto-nombre" class="form-label">Nombre del producto</label><input class="form-control" id="producto-nombre" name="nombre" value="${escapar(producto.nombre)}" maxlength="90" required placeholder="Ej. Bandeja paisa"></div><div class="col-md-6"><label for="producto-sku" class="form-label">SKU</label><input class="form-control" id="producto-sku" name="sku" value="${escapar(producto.sku)}" maxlength="30" required placeholder="PF-001"></div><div class="col-md-6"><label for="producto-categoria" class="form-label">Categoría</label><select class="form-select" id="producto-categoria" name="categoria_id" required>${estado.categorias.map((c) => `<option value="${c.id}" ${producto.categoria_id === c.id ? 'selected' : ''}>${escapar(c.nombre)}</option>`).join('')}</select></div><div class="col-md-6"><label for="producto-precio" class="form-label">Precio COP</label><input class="form-control" id="producto-precio" name="precio" type="number" min="0" step="0.01" value="${producto.precio ?? ''}" required></div><div class="col-md-6"><label for="producto-stock" class="form-label">Inventario</label><input class="form-control" id="producto-stock" name="stock" type="number" min="0" step="1" value="${producto.stock ?? 0}" required></div><div class="col-12"><div class="form-check form-switch"><input class="form-check-input" id="producto-activo" name="activo" type="checkbox" ${producto.activo === false ? '' : 'checked'}><label class="form-check-label" for="producto-activo">Disponible para la venta</label></div></div></div><div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar producto</button></div></form>`);
}

function datosEmpresaActual() {
  const cfg = configuracionActual();
  return {
    nombre: cfg.nombre,
    direccion: cfg.direccion,
    telefono: cfg.telefono,
  };
}

function modalFactura(factura) {
  const descuento = Number(factura.descuento || 0);
  const impuesto = Number(factura.impuesto || 0);
  const propina = Number(factura.propina || 0);
  const clienteGuardado = estado.clientes.find((c) => c.documento === factura.cliente_documento);
  const metodoEtiqueta = etiquetaMetodoPago(factura.metodo_pago || 'efectivo');
  const cfg = configuracionActual();
  const nombreEmpresa = cfg.nombre || 'Mesa Lista';
  const tasaAplicada = Number(factura.subtotal) > 0 && impuesto > 0
    ? Math.round((impuesto / Math.max(Number(factura.subtotal) - descuento, 1)) * 1000) / 10
    : cfg.impuestoPorcentaje;
  const etiquetaImpuesto = `${cfg.impuestoNombre} ${tasaAplicada}%`;

  const whatsappHref = urlWhatsAppFactura(factura, {
    negocio: nombreEmpresa,
    nit: cfg.nit,
    direccion: cfg.direccion,
    telefonoEmpresa: cfg.telefono,
    prefijo: cfg.facturaPrefijo,
    impuestoEtiqueta: etiquetaImpuesto,
    mensajePie: cfg.facturaMensaje,
    metodoEtiqueta,
    telefono: clienteGuardado?.telefono || '',
  });

  const direccionCliente = clienteGuardado?.notas?.trim() || '';
  const telefonoCliente = clienteGuardado?.telefono?.trim() || '';

  abrirModal(`Factura ${cfg.facturaPrefijo}${factura.numero}`, `<div class="d-flex flex-wrap justify-content-center gap-2 mb-3 no-print" role="group" aria-label="Formato de impresión">
      <button type="button" class="filter-chip active" data-action="formato-factura" data-id="estandar">Estándar</button>
      <button type="button" class="filter-chip" data-action="formato-factura" data-id="80mm">Tirilla 80 mm</button>
      <button type="button" class="filter-chip" data-action="formato-factura" data-id="58mm">Tirilla 58 mm</button>
    </div>
    <div id="factura-imprimible" class="receipt">
      <div class="receipt-brand">
        <h3>${escapar(nombreEmpresa)}</h3>
        ${cfg.nit ? `<p>NIT: ${escapar(cfg.nit)}</p>` : ''}
        ${cfg.direccion ? `<p>${escapar(cfg.direccion)}</p>` : ''}
        ${cfg.telefono ? `<p>TEL: ${escapar(cfg.telefono)}</p>` : ''}
        ${cfg.resolucion ? `<p>Resolución: ${escapar(cfg.resolucion)}</p>` : ''}
        ${cfg.vigencia ? `<p>VIGENCIA ${escapar(cfg.vigencia)}</p>` : ''}
        <div class="receipt-doc-title">${escapar(cfg.facturaTitulo)}</div>
        <div class="receipt-doc-num">${escapar(cfg.facturaPrefijo)}${factura.numero}</div>
        <p>FECHA DE EMISIÓN: ${fecha(factura.creado_en)}</p>
      </div>
      <div class="receipt-client">
        <div><strong>Cliente:</strong> ${escapar(factura.cliente_nombre)}</div>
        ${direccionCliente ? `<div><strong>Dirección:</strong> ${escapar(direccionCliente)}</div>` : ''}
        ${telefonoCliente ? `<div><strong>Teléfono:</strong> ${escapar(telefonoCliente)}</div>` : ''}
        <div><strong>Cédula/NIT:</strong> ${escapar(factura.cliente_documento)}</div>
      </div>
      <p class="receipt-section-label">Detalle de Productos</p>
      <table class="receipt-table">
        <thead><tr><th>Cant.</th><th>Producto</th><th>PU</th><th>Total</th></tr></thead>
        <tbody>${factura.detalle_factura.map((i) => `<tr><td>${i.cantidad}</td><td>${escapar(i.producto_nombre)}</td><td>${formatoCOP(i.precio_unitario)}</td><td>${formatoCOP(i.subtotal)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="receipt-totals">
        <div class="receipt-totals-row"><span>SUBTOTAL</span><strong>${formatoCOP(factura.subtotal)}</strong></div>
        ${descuento > 0 ? `<div class="receipt-totals-row"><span>DESCUENTO</span><strong>-${formatoCOP(descuento)}</strong></div>` : ''}
        ${impuesto > 0 ? `<div class="receipt-totals-row"><span>${escapar(etiquetaImpuesto)}</span><strong>${formatoCOP(impuesto)}</strong></div>` : ''}
        ${propina > 0 ? `<div class="receipt-totals-row"><span>PROPINA</span><strong>+${formatoCOP(propina)}</strong></div>` : ''}
        <div class="receipt-totals-row total-final"><span>TOTAL:</span><strong>${formatoCOP(factura.total)}</strong></div>
      </div>
      <p class="receipt-pay"><strong>Forma de Pago:</strong> ${escapar(metodoEtiqueta)}${factura.referencia_pago ? ` · Ref. ${escapar(factura.referencia_pago)}` : ''}</p>
      <p class="receipt-thanks">${escapar(cfg.facturaMensaje)}</p>
    </div>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-4 no-print">
      <button type="button" class="btn btn-text" data-action="ir-configuracion"><i class="bi bi-gear"></i>Configurar factura</button>
      <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-light" data-bs-dismiss="modal">Cerrar</button>
        <a class="btn btn-outline-brand" href="${whatsappHref}" target="_blank" rel="noopener noreferrer"><i class="bi bi-whatsapp"></i>Enviar por WhatsApp</a>
        <button type="button" class="btn btn-primary-brand" data-action="imprimir"><i class="bi bi-printer"></i>Imprimir</button>
      </div>
    </div>`, true);
}

function modalPerfil() {
  const nombre = nombreUsuarioActual();
  const empresa = datosEmpresaActual();
  const creado = estado.usuario?.created_at ? fecha(estado.usuario.created_at) : 'Cuenta activa';
  abrirModal('Mi perfil y datos de empresa', `<div class="profile-summary">
      <div class="profile-avatar-lg">${escapar(nombre.charAt(0).toUpperCase())}</div>
      <div>
        <h3 class="fs-5 fw-bold mb-1">${escapar(nombre)}</h3>
        <p class="text-secondary mb-1">${escapar(estado.usuario.email)}</p>
        <small class="text-secondary">Cuenta verificada · ${escapar(creado)}</small>
      </div>
    </div>
    <div class="mini-stats my-3">
      <div class="mini-stat"><span>Mesas</span><strong>${estado.mesas.length}</strong></div>
      <div class="mini-stat"><span>Productos</span><strong>${estado.productos.length}</strong></div>
      <div class="mini-stat"><span>Facturas</span><strong>${estado.facturas.length}</strong></div>
    </div>
    <form data-form="actualizar-perfil" novalidate class="mb-3">
      <div class="row g-2">
        <div class="col-12">
          <label for="perfil-nombre" class="form-label">Nombre de la empresa / restaurante</label>
          <input class="form-control" id="perfil-nombre" name="nombre" value="${escapar(empresa.nombre)}" minlength="2" maxlength="60" required placeholder="Ej. Restaurante El Rancho">
        </div>
        <div class="col-md-7">
          <label for="perfil-direccion" class="form-label">Dirección (para facturación)</label>
          <input class="form-control" id="perfil-direccion" name="direccion" value="${escapar(empresa.direccion)}" maxlength="120" placeholder="Ej. Cra 15 # 24-10">
        </div>
        <div class="col-md-5">
          <label for="perfil-telefono" class="form-label">Teléfono</label>
          <input class="form-control" id="perfil-telefono" name="telefono" value="${escapar(empresa.telefono)}" maxlength="30" placeholder="Ej. 300 000 0000">
        </div>
      </div>
      <div class="d-flex justify-content-end mt-3">
        <button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar datos</button>
      </div>
    </form>
    <div class="d-flex flex-wrap justify-content-between gap-2 pt-3 border-top">
      <button type="button" class="btn btn-outline-brand" data-action="cambiar-clave-modal"><i class="bi bi-key"></i>Cambiar contraseña</button>
      <button type="button" class="btn btn-light text-danger" data-action="logout"><i class="bi bi-box-arrow-right"></i>Cerrar sesión</button>
    </div>`);
}

function abrirModalConfirmacion({ titulo, mensaje, textoBoton, accion, id }) {
  abrirModal(titulo, `<div class="text-center px-2 py-1">
    <div class="swal-icon-ring mx-auto mb-3"><i class="bi bi-exclamation-triangle"></i></div>
    <p class="text-secondary mb-4">${mensaje}</p>
    <div class="d-flex justify-content-center gap-2">
      <button type="button" class="btn btn-outline-brand" data-bs-dismiss="modal">No, mantener</button>
      <button type="button" class="btn btn-danger" data-action="${accion}" data-id="${id}"><i class="bi bi-trash3"></i>${textoBoton}</button>
    </div>
  </div>`);
}
function modalConfirmarLogout() {
  abrirModal('¿Cerrar sesión?', `<p class="text-secondary mb-4">Se cerrará tu sesión de <strong>${escapar(estado.usuario?.email || 'Mesa Lista')}</strong> en este navegador. Si deseas continuar trabajando, pulsa <strong>Seguir en sesión</strong>.</p>
    <div class="d-flex flex-wrap justify-content-end gap-2">
      <button type="button" class="btn btn-outline-brand" data-bs-dismiss="modal">Seguir en sesión</button>
      <button type="button" class="btn btn-danger" data-action="confirmar-logout"><i class="bi bi-box-arrow-right"></i>Sí, cerrar sesión</button>
    </div>`);
}

async function cargarMenuDemoEnSupabase() {
  const usuarioId = estado.usuario?.id;
  if (!usuarioId) throw new Error('Debe iniciar sesión.');
  const categoriasDemo = [
    { usuario_id: usuarioId, nombre: 'Entradas', descripcion: 'Para abrir el apetito y compartir.' },
    { usuario_id: usuarioId, nombre: 'Platos fuertes', descripcion: 'Preparaciones principales del menú.' },
    { usuario_id: usuarioId, nombre: 'Bebidas', descripcion: 'Bebidas frías y calientes.' },
    { usuario_id: usuarioId, nombre: 'Postres', descripcion: 'Opciones dulces para finalizar.' },
  ];
  const { error: errorCat } = await supabase
    .from('ml_categorias')
    .upsert(categoriasDemo, { onConflict: 'usuario_id,nombre' });
  if (errorCat) throw errorCat;

  const { data: guardadas, error: errorLista } = await supabase
    .from('ml_categorias')
    .select('id,nombre');
  if (errorLista) throw errorLista;
  const catId = (nombre) => guardadas.find((c) => c.nombre === nombre)?.id;

  const productosDemo = [
    { nombre: 'Empanadas x4', sku: 'ENT-001', categoria_id: catId('Entradas'), precio: 12000, stock: 25 },
    { nombre: 'Patacones con hogao', sku: 'ENT-002', categoria_id: catId('Entradas'), precio: 14000, stock: 18 },
    { nombre: 'Bandeja paisa', sku: 'PF-001', categoria_id: catId('Platos fuertes'), precio: 28000, stock: 15 },
    { nombre: 'Arroz con pollo', sku: 'PF-002', categoria_id: catId('Platos fuertes'), precio: 22000, stock: 20 },
    { nombre: 'Churrasco a la plancha', sku: 'PF-003', categoria_id: catId('Platos fuertes'), precio: 34000, stock: 12 },
    { nombre: 'Limonada natural', sku: 'BEB-001', categoria_id: catId('Bebidas'), precio: 8000, stock: 30 },
    { nombre: 'Jugo en leche', sku: 'BEB-002', categoria_id: catId('Bebidas'), precio: 9500, stock: 24 },
    { nombre: 'Café americano', sku: 'BEB-003', categoria_id: catId('Bebidas'), precio: 5000, stock: 25 },
    { nombre: 'Tres leches', sku: 'POS-001', categoria_id: catId('Postres'), precio: 10000, stock: 12 },
    { nombre: 'Flan de caramelo', sku: 'POS-002', categoria_id: catId('Postres'), precio: 9000, stock: 10 },
  ].filter((p) => p.categoria_id);

  const { error: errorProd } = await supabase
    .from('ml_productos')
    .upsert(productosDemo.map((p) => ({ ...p, usuario_id: usuarioId, activo: true })), { onConflict: 'usuario_id,sku' });
  if (errorProd) throw errorProd;
}

async function crearComandaEnSupabase(items, datos) {
  const { cabecera, detalles } = prepararComanda(items, datos);
  const { data: comanda, error: errorComanda } = await supabase.from('ml_comandas').insert(cabecera).select().single();
  if (errorComanda) throw errorComanda;
  comandasConocidas.add(comanda.id);
  const { error: errorDetalle } = await supabase.from('ml_detalle_comanda').insert(detalles.map((d) => ({ ...d, comanda_id: comanda.id })));
  if (errorDetalle) throw errorDetalle;
  if (cabecera.mesa_id) {
    const { error: errorMesa } = await supabase.from('ml_mesas').update({ estado: 'ocupada' }).eq('id', cabecera.mesa_id);
    if (errorMesa) throw errorMesa;
  }
  return comanda;
}

function descargarCSV(nombreArchivo, contenido) {
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  URL.revokeObjectURL(url);
}

async function refrescar(vista = estado.vista) {
  const datos = await cargarDatos();
  Object.assign(estado, datos, { vista });
  if (!comandasSincronizadas) {
    for (const c of datos.comandas || []) comandasConocidas.add(c.id);
    comandasSincronizadas = true;
  }
  renderShell();
}

async function ejecutar(operacion, mensaje, vista) {
  try {
    const { error } = await operacion();
    if (error) throw error;
    Modal.getInstance(document.querySelector('#modal-app'))?.hide();
    await refrescar(vista);
    notificar(mensaje);
  } catch (error) { notificar(errorLegible(error), 'danger'); }
}

document.addEventListener('click', async (event) => {
  const botonVista = event.target.closest('[data-view]');
  if (botonVista) {
    estado.vista = botonVista.dataset.view;
    renderShell();
    Collapse.getInstance(document.querySelector('#menu-movil'))?.hide();
    return;
  }
  const boton = event.target.closest('[data-action]');
  if (!boton) return;
  const { action, id } = boton.dataset;
  try {
    if (action === 'cambiar-auth') { estado.modoAuth = estado.modoAuth === 'login' ? 'registro' : 'login'; renderAuth(); }
    if (action === 'ir-recuperar') {
      estado.emailRecuperacion = document.querySelector('#email')?.value?.trim() || estado.emailRecuperacion || '';
      estado.modoAuth = 'recuperar';
      renderAuth();
    }
    if (action === 'volver-login') { estado.modoAuth = 'login'; renderAuth(); }
    if (action === 'reenviar-codigo') {
      if (!estado.emailRecuperacion) { estado.modoAuth = 'recuperar'; renderAuth(); return; }
      const { error } = await supabase.auth.resetPasswordForEmail(estado.emailRecuperacion, { redirectTo: window.location.origin });
      if (error) throw error;
      notificar(`Reenviamos el código a ${estado.emailRecuperacion}.`, 'info');
    }
    if (action === 'ver-perfil') modalPerfil();
    if (action === 'ir-configuracion') {
      cerrarModalActual();
      estado.vista = 'configuracion';
      renderShell();
    }
    if (action === 'probar-timbre') {
      reproducirTimbrePedido();
      notificar('Timbre de pedidos activado.');
    }
    if (action === 'aceptar-alerta-pedido') {
      boton.disabled = true;
      const { error } = await supabase.from('ml_comandas').update({ estado: 'en_preparacion' }).eq('id', id);
      if (error) { boton.disabled = false; throw error; }
      cerrarAlertaPedido(true);
      await refrescar(estado.vista);
      notificar('Pedido aceptado y enviado a cocina.');
    }
    if (action === 'cerrar-alerta-pedido') {
      cerrarAlertaPedido(true);
    }
    if (action === 'cambiar-clave-modal') {
      abrirModal('Cambiar contraseña', `<form data-form="cambiar-clave-sesion" novalidate><div class="mb-3"><label for="password" class="form-label">Nueva contraseña</label><div class="input-with-icon"><i class="bi bi-lock"></i><input class="form-control" id="password" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="Mínimo 8 caracteres"><button class="password-toggle" type="button" data-action="ver-clave" aria-label="Mostrar contraseña"><i class="bi bi-eye"></i></button></div></div><div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar clave</button></div></form>`);
    }
    if (action === 'ver-clave') { const input = document.querySelector('#password'); input.type = input.type === 'password' ? 'text' : 'password'; boton.innerHTML = `<i class="bi bi-${input.type === 'password' ? 'eye' : 'eye-slash'}"></i>`; }
    if (action === 'logout') modalConfirmarLogout();
    if (action === 'confirmar-logout') {
      Modal.getInstance(document.querySelector('#modal-app'))?.hide();
      if (desuscribirRealtime) { desuscribirRealtime(); desuscribirRealtime = null; }
      if (timerPolling) { clearInterval(timerPolling); timerPolling = null; }
      comandasConocidas.clear();
      comandasSincronizadas = false;
      colaPedidosAlerta.length = 0;
      cerrarAlertaPedido(false);
      await supabase.auth.signOut();
      Object.assign(estado, { usuario: null, carrito: [], comandaActivaId: null, mesaPosId: '' });
      resetPagoPos();
      renderAuth();
      notificar('Sesión cerrada.', 'info');
    }
    if (action === 'cargar-demo') {
      boton.disabled = true;
      await cargarMenuDemoEnSupabase();
      await refrescar(estado.vista);
      notificar('Menú demo cargado (4 categorías y 10 productos).');
    }
    if (action === 'filtrar-cat-catalogo') { estado.categoriaCatalogo = id; renderVista(); }
    if (action === 'alternar-producto') {
      const producto = estado.productos.find((p) => p.id === id);
      if (producto) {
        await ejecutar(() => supabase.from('ml_productos').update({ activo: !producto.activo }).eq('id', id), `Producto "${producto.nombre}" ${producto.activo ? 'desactivado' : 'activado'}.`, 'productos');
      }
    }
    if (action === 'nueva-categoria') modalCategoria();
    if (action === 'editar-categoria') modalCategoria(estado.categorias.find((c) => c.id === id));
    if (action === 'nuevo-producto') modalProducto();
    if (action === 'editar-producto') modalProducto(estado.productos.find((p) => p.id === id));
    if (action === 'nueva-mesa') abrirModal('Nueva mesa', formularioMesa());
    if (action === 'editar-mesa') abrirModal('Editar mesa', formularioMesa(estado.mesas.find((m) => m.id === id)));
    if (action === 'rotar-estado-mesa') {
      const mesa = estado.mesas.find((m) => m.id === id);
      const orden = ['disponible', 'ocupada', 'reservada'];
      const siguiente = orden[(orden.indexOf(mesa.estado) + 1) % orden.length];
      await ejecutar(() => supabase.from('ml_mesas').update({ estado: siguiente }).eq('id', id), `Mesa "${mesa.nombre}" marcada como ${siguiente}.`, 'mesas');
    }
    if (action === 'comanda-mesa') {
      const activa = estado.comandas.find((c) => c.mesa_id === id && !['facturada', 'cancelada'].includes(c.estado));
      if (activa) { estado.filtroComanda = 'activas'; estado.vista = 'comandas'; renderShell(); return; }
      abrirModal('Nueva comanda en mesa', formularioComanda(estado, id), true);
    }
    if (action === 'nueva-comanda') abrirModal('Nueva comanda', formularioComanda(estado), true);
    if (action === 'filtrar-comanda') { estado.filtroComanda = id; renderVista(); }
    if (action === 'filtrar-cocina') { estado.filtroCocina = id; renderVista(); }
    if (action === 'avanzar-comanda') {
      const comanda = estado.comandas.find((c) => c.id === id);
      const siguiente = siguienteEstadoComanda(comanda?.estado);
      if (siguiente) await ejecutar(() => supabase.from('ml_comandas').update({ estado: siguiente }).eq('id', id), `Comanda #${comanda.numero} actualizada.`, 'comandas');
    }
    if (action === 'avanzar-comanda-kds') {
      const comanda = estado.comandas.find((c) => c.id === id);
      const siguiente = siguienteEstadoComanda(comanda?.estado);
      if (siguiente) await ejecutar(() => supabase.from('ml_comandas').update({ estado: siguiente }).eq('id', id), `Comanda #${comanda.numero} actualizada en cocina.`, 'cocina');
    }
    if (action === 'cancelar-comanda') {
      const comanda = estado.comandas.find((c) => c.id === id);
      abrirModalConfirmacion({
        titulo: `¿Cancelar la comanda #${comanda.numero}?`,
        mensaje: `Se cancelará el pedido de <strong>${escapar(comanda.mesa_nombre)}</strong> (${escapar(comanda.cliente_nombre)}).`,
        textoBoton: 'Sí, cancelar comanda',
        accion: 'confirmar-cancelar-comanda',
        id,
      });
    }
    if (action === 'confirmar-cancelar-comanda') {
      const comanda = estado.comandas.find((c) => c.id === id);
      await ejecutar(async () => {
        const res = await supabase.from('ml_comandas').update({ estado: 'cancelada' }).eq('id', id);
        if (!res.error && comanda?.mesa_id) await supabase.from('ml_mesas').update({ estado: 'disponible' }).eq('id', comanda.mesa_id);
        return res;
      }, `Comanda #${comanda?.numero || ''} cancelada.`, 'comandas');
    }
    if (action === 'facturar-comanda') {
      const comanda = estado.comandas.find((c) => c.id === id);
      estado.carrito = comandaACarrito(comanda, estado.productos);
      estado.comandaActivaId = comanda.id;
      estado.mesaPosId = comanda.mesa_id || '';
      estado.meseroPosId = comanda.mesero_id || '';
      estado.clientePos = { nombre: comanda.cliente_nombre || 'Consumidor final', documento: comanda.cliente_documento || '222222222222' };
      estado.vista = 'pos';
      renderShell();
      notificar(`Comanda #${comanda.numero} cargada en el punto de venta.`, 'info');
    }
    if (action === 'limpiar-pos') { estado.comandaActivaId = null; renderVista(); }
    if (action === 'nuevo-cliente') abrirModal('Nuevo cliente', formularioCliente());
    if (action === 'editar-cliente') abrirModal('Editar cliente', formularioCliente(estado.clientes.find((c) => c.id === id)));
    if (action === 'cliente-a-pos') {
      const cliente = estado.clientes.find((c) => c.id === id);
      estado.clientePos = { nombre: cliente.nombre, documento: cliente.documento };
      estado.vista = 'pos';
      renderShell();
      notificar(`Cliente "${cliente.nombre}" seleccionado para el POS.`, 'info');
    }
    if (action === 'filtrar-categoria') { estado.categoriaPos = id; renderVista(); }
    if (action === 'agregar-producto') { estado.carrito = agregarAlCarrito(estado.carrito, estado.productos.find((p) => p.id === id)); renderShell(); }
    if (action === 'cantidad') { estado.carrito = cambiarCantidad(estado.carrito, id, Number(boton.dataset.delta)); renderShell(); }
    if (action === 'quitar-item') { estado.carrito = estado.carrito.filter((i) => i.producto_id !== id); renderShell(); }
    if (action === 'enviar-pos-comanda') {
      const mesa = estado.mesas.find((m) => m.id === estado.mesaPosId);
      const mesero = (estado.meseros || []).find((m) => m.id === estado.meseroPosId);
      const comanda = await crearComandaEnSupabase(estado.carrito, {
        mesa_id: estado.mesaPosId || null,
        mesa_nombre: mesa?.nombre || 'Para llevar',
        mesero_id: mesero?.id || null,
        mesero_nombre: mesero?.nombre || null,
        cliente_nombre: estado.clientePos.nombre,
        cliente_documento: estado.clientePos.documento,
      });
      estado.carrito = [];
      estado.mesaPosId = '';
      estado.meseroPosId = '';
      await refrescar('comandas');
      notificar(`Comanda #${comanda.numero} enviada a cocina.`);
    }
    if (action === 'ver-factura') modalFactura(estado.facturas.find((f) => f.id === id));
    if (action === 'formato-factura') {
      const hoja = document.querySelector('#factura-imprimible');
      if (hoja) {
        hoja.className = id === '80mm'
          ? 'receipt receipt-thermal receipt-80'
          : id === '58mm'
            ? 'receipt receipt-thermal receipt-58'
            : 'receipt';
        document.querySelectorAll('[data-action="formato-factura"]').forEach((el) => {
          el.classList.toggle('active', el.dataset.id === id);
        });
      }
    }
    if (action === 'imprimir') {
      document.body.classList.add('printing-receipt');
      window.addEventListener('afterprint', () => document.body.classList.remove('printing-receipt'), { once: true });
      window.print();
    }
    if (action === 'imprimir-reporte') {
      document.body.classList.add('printing-report');
      window.addEventListener('afterprint', () => document.body.classList.remove('printing-report'), { once: true });
      window.print();
    }
    if (action === 'exportar-csv') {
      descargarCSV(`mesa-lista-ventas-${new Date().toISOString().slice(0, 10)}.csv`, generarCSVFacturas(estado.facturas));
      notificar('Reporte CSV descargado.');
    }
    if (action === 'exportar-contabilidad-csv') {
      descargarCSV(`mesa-lista-contabilidad-${new Date().toISOString().slice(0, 10)}.csv`, generarCSVContabilidad(estado.movimientos));
      notificar('Libro contable CSV descargado.');
    }
    if (action === 'nuevo-movimiento') abrirModal('Registrar movimiento contable', formularioMovimiento());
    if (action === 'nuevo-pago-impuesto') {
      abrirModal('Registrar pago de impuestos', formularioMovimiento({
        tipo: 'egreso',
        categoria: 'Pago de impuestos',
        concepto: 'Liquidación de impuestos recaudados',
        monto: Number(boton.dataset.monto) || '',
      }));
    }
    if (action === 'filtrar-movimiento') { estado.filtroContabilidad = id; renderVista(); }
    if (action === 'filtrar-reporte-metodo') { estado.filtroReporteMetodo = id; renderVista(); }
    if (action === 'eliminar-movimiento') {
      const mov = estado.movimientos.find((m) => m.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar movimiento?',
        mensaje: `Se eliminará el registro contable <strong>${escapar(mov.concepto)}</strong>.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-movimiento',
        id,
      });
    }
    if (action === 'confirmar-eliminar-movimiento') {
      await ejecutar(() => supabase.from('ml_movimientos_contables').delete().eq('id', id), 'Movimiento eliminado.', 'contabilidad');
    }
    if (action === 'eliminar-categoria') {
      const categoria = estado.categorias.find((c) => c.id === id);
      const asociados = estado.productos.filter((p) => p.categoria_id === id).length;
      if (asociados > 0) {
        notificar(`No puedes eliminar "${categoria.nombre}" porque tiene ${asociados} producto(s) asociado(s). Elimina o cambia esos productos primero.`, 'warning');
        return;
      }
      abrirModal('¿Eliminar categoría?', `<p class="text-secondary mb-4">Se eliminará la categoría <strong>${escapar(categoria.nombre)}</strong> de forma permanente.</p><div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-danger" data-action="confirmar-eliminar-categoria" data-id="${id}"><i class="bi bi-trash3"></i>Eliminar</button></div>`);
    }
    if (action === 'confirmar-eliminar-categoria') {
      await ejecutar(() => supabase.from('ml_categorias').delete().eq('id', id), 'Categoría eliminada.', 'categorias');
    }
    if (action === 'eliminar-producto') {
      const producto = estado.productos.find((p) => p.id === id);
      abrirModal('¿Eliminar producto?', `<p class="text-secondary mb-4">Se eliminará <strong>${escapar(producto.nombre)}</strong> (SKU ${escapar(producto.sku)}) del catálogo. Si solo quieres ocultarlo temporalmente, puedes desactivarlo.</p><div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-danger" data-action="confirmar-eliminar-producto" data-id="${id}"><i class="bi bi-trash3"></i>Sí, eliminar</button></div>`);
    }
    if (action === 'confirmar-eliminar-producto') {
      await ejecutar(() => supabase.from('ml_productos').delete().eq('id', id), 'Producto eliminado.', 'productos');
    }
    if (action === 'eliminar-mesa') {
      const mesa = estado.mesas.find((m) => m.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar mesa?',
        mensaje: `Se eliminará la mesa <strong>${escapar(mesa.nombre)}</strong> de forma permanente.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-mesa',
        id,
      });
    }
    if (action === 'confirmar-eliminar-mesa') {
      await ejecutar(() => supabase.from('ml_mesas').delete().eq('id', id), 'Mesa eliminada.', 'mesas');
    }
    if (action === 'eliminar-cliente') {
      const cliente = estado.clientes.find((c) => c.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar cliente?',
        mensaje: `Se eliminará a <strong>${escapar(cliente.nombre)}</strong> del directorio de clientes.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-cliente',
        id,
      });
    }
    if (action === 'confirmar-eliminar-cliente') {
      await ejecutar(() => supabase.from('ml_clientes').delete().eq('id', id), 'Cliente eliminado.', 'clientes');
    }
    if (action === 'nuevo-mesero') abrirModal('Nuevo mesero', formularioMesero());
    if (action === 'editar-mesero') abrirModal('Editar mesero', formularioMesero((estado.meseros || []).find((m) => m.id === id)));
    if (action === 'filtrar-mesero') { estado.filtroMesero = id; renderVista(); }
    if (action === 'alternar-mesero') {
      const mesero = (estado.meseros || []).find((m) => m.id === id);
      if (mesero) {
        await ejecutar(() => supabase.from('ml_meseros').update({ activo: !(mesero.activo !== false) }).eq('id', id), `Mesero "${mesero.nombre}" ${mesero.activo === false ? 'activado' : 'desactivado'}.`, 'meseros');
      }
    }
    if (action === 'eliminar-mesero') {
      const mesero = (estado.meseros || []).find((m) => m.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar mesero?',
        mensaje: `Se eliminará a <strong>${escapar(mesero.nombre)}</strong> del módulo de meseros.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-mesero',
        id,
      });
    }
    if (action === 'confirmar-eliminar-mesero') {
      await ejecutar(() => supabase.from('ml_meseros').delete().eq('id', id), 'Mesero eliminado.', 'meseros');
    }
    if (action === 'nueva-regla-comision') abrirModal('Nueva regla de comisión', formularioReglaComision(estado));
    if (action === 'editar-regla-comision') abrirModal('Editar regla de comisión', formularioReglaComision(estado, (estado.comisionesReglas || []).find((r) => r.id === id)));
    if (action === 'alternar-regla-comision') {
      const regla = (estado.comisionesReglas || []).find((r) => r.id === id);
      if (regla) {
        await ejecutar(() => supabase.from('ml_comisiones_reglas').update({ activa: !(regla.activa !== false) }).eq('id', id), `Regla "${regla.nombre}" ${regla.activa === false ? 'activada' : 'desactivada'}.`, 'comisiones');
      }
    }
    if (action === 'eliminar-regla-comision') {
      const regla = (estado.comisionesReglas || []).find((r) => r.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar regla de comisión?',
        mensaje: `Se eliminará la regla <strong>${escapar(regla.nombre)}</strong>.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-regla-comision',
        id,
      });
    }
    if (action === 'confirmar-eliminar-regla-comision') {
      await ejecutar(() => supabase.from('ml_comisiones_reglas').delete().eq('id', id), 'Regla eliminada.', 'comisiones');
    }
    if (action === 'nueva-comision') {
      if (!(estado.meseros || []).length) {
        notificar('Registre primero al menos un mesero en el módulo de Meseros.', 'warning');
        return;
      }
      abrirModal('Asignar o calcular comisión', formularioComisionManual(estado));
    }
    if (action === 'filtrar-comision') { estado.filtroComision = id; renderVista(); }
    if (action === 'pagar-comision') {
      const comision = (estado.comisiones || []).find((c) => c.id === id);
      if (comision) {
        const nuevoEstado = comision.estado === 'pagada' ? 'pendiente' : 'pagada';
        const pagadoEn = nuevoEstado === 'pagada' ? new Date().toISOString() : null;
        await ejecutar(() => supabase.from('ml_comisiones').update({ estado: nuevoEstado, pagado_en: pagadoEn }).eq('id', id), `Comisión marcada como ${nuevoEstado}.`, 'comisiones');
      }
    }
    if (action === 'liquidar-mesero-comisiones') {
      const mesero = (estado.meseros || []).find((m) => m.id === id);
      if (mesero) {
        await ejecutar(
          () => supabase.from('ml_comisiones').update({ estado: 'pagada', pagado_en: new Date().toISOString() }).eq('mesero_id', id).eq('estado', 'pendiente'),
          `Comisiones pendientes de ${mesero.nombre} liquidadas.`,
          'comisiones',
        );
      }
    }
    if (action === 'eliminar-comision') {
      const comision = (estado.comisiones || []).find((c) => c.id === id);
      abrirModalConfirmacion({
        titulo: '¿Eliminar comisión?',
        mensaje: `Se eliminará la comisión de <strong>${escapar(comision.mesero_nombre)}</strong> por ${formatoCOP(comision.monto)}.`,
        textoBoton: 'Sí, eliminar',
        accion: 'confirmar-eliminar-comision',
        id,
      });
    }
    if (action === 'confirmar-eliminar-comision') {
      await ejecutar(() => supabase.from('ml_comisiones').delete().eq('id', id), 'Comisión eliminada.', 'comisiones');
    }
    if (action === 'exportar-comisiones-csv') {
      descargarCSV(`mesa-lista-comisiones-${new Date().toISOString().slice(0, 10)}.csv`, generarCSVComisiones(estado.comisiones || []));
      notificar('Reporte de comisiones CSV descargado.');
    }
  } catch (error) { notificar(errorLegible(error), 'danger'); }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'buscar-producto') {
    estado.busqueda = event.target.value;
    const posicion = event.target.selectionStart;
    renderVista();
    const input = document.querySelector('#buscar-producto');
    input.focus();
    input.setSelectionRange(posicion, posicion);
  }
  if (event.target.id === 'buscar-catalogo') {
    estado.busquedaCatalogo = event.target.value;
    const posicion = event.target.selectionStart;
    renderVista();
    const input = document.querySelector('#buscar-catalogo');
    input.focus();
    input.setSelectionRange(posicion, posicion);
  }
  if (event.target.id === 'buscar-reporte-factura') {
    estado.busquedaReporteFactura = event.target.value;
    const posicion = event.target.selectionStart;
    renderVista();
    const input = document.querySelector('#buscar-reporte-factura');
    input.focus();
    input.setSelectionRange(posicion, posicion);
  }
  if (event.target.id === 'cliente-nombre') estado.clientePos.nombre = event.target.value;
  if (event.target.id === 'cliente-documento') estado.clientePos.documento = event.target.value;
  if (event.target.id === 'pago-descuento') { estado.pagoPos.descuento = Number(event.target.value) || 0; actualizarResumenPosDOM(); }
  if (event.target.id === 'pago-propina') { estado.pagoPos.propina = Number(event.target.value) || 0; actualizarResumenPosDOM(); }
  if (event.target.id === 'pago-recibido') { estado.pagoPos.monto_recibido = event.target.value; actualizarResumenPosDOM(); }
  if (event.target.id === 'pago-referencia') { estado.pagoPos.referencia_pago = event.target.value; }
  if (event.target.id === 'comision-base' || event.target.id === 'comision-porcentaje') {
    const base = Number(document.querySelector('#comision-base')?.value) || 0;
    const pct = Number(document.querySelector('#comision-porcentaje')?.value) || 0;
    const montoInput = document.querySelector('#comision-monto');
    if (montoInput && base > 0 && pct > 0) {
      montoInput.value = Math.round((base * pct) / 100);
    }
  }
});

function actualizarCamposReglaComisionDOM() {
  const tipo = document.querySelector('#regla-tipo')?.value || 'porcentaje';
  const modoSelect = document.querySelector('#regla-modo');
  if (tipo === 'porcentaje' && modoSelect) modoSelect.value = 'porcentaje';
  const modo = tipo === 'porcentaje' ? 'porcentaje' : (modoSelect?.value || 'porcentaje');
  document.querySelector('#regla-bloque-categoria')?.classList.toggle('d-none', tipo !== 'categoria_producto');
  document.querySelector('#regla-bloque-precio-min')?.classList.toggle('d-none', tipo !== 'categoria_precio');
  document.querySelector('#regla-bloque-precio-max')?.classList.toggle('d-none', tipo !== 'categoria_precio');
  document.querySelector('#regla-bloque-modo')?.classList.toggle('d-none', tipo === 'porcentaje');
  const bloqueValor = document.querySelector('#regla-bloque-valor');
  if (bloqueValor) {
    bloqueValor.className = tipo === 'porcentaje' ? 'col-12' : 'col-md-6';
  }
  const label = document.querySelector('#regla-valor-label');
  const input = document.querySelector('#regla-valor');
  if (label) label.textContent = modo === 'fijo' ? 'Comisión fija (COP)' : 'Porcentaje (%)';
  if (input) input.placeholder = modo === 'fijo' ? '2000' : '5';
}

function actualizarPreviewComisionManualDOM() {
  const meseroId = document.querySelector('#comision-mesero')?.value;
  const facturaId = document.querySelector('#comision-factura')?.value;
  const baseInput = document.querySelector('#comision-base');
  const pctInput = document.querySelector('#comision-porcentaje');
  const montoInput = document.querySelector('#comision-monto');
  const tipoHidden = document.querySelector('#comision-tipo-hidden');
  const reglaIdHidden = document.querySelector('#comision-regla-id-hidden');
  const reglaNombreHidden = document.querySelector('#comision-regla-nombre-hidden');
  const previewBox = document.querySelector('#comision-preview-box');
  const previewText = document.querySelector('#comision-calculo-preview');

  const mesero = (estado.meseros || []).find((m) => m.id === meseroId);
  const factura = estado.facturas.find((f) => f.id === facturaId);
  if (factura && baseInput) {
    baseInput.value = Math.max(0, Number(factura.subtotal || 0) - Number(factura.descuento || 0));
  }
  if (!mesero) {
    previewBox?.classList.add('d-none');
    return;
  }

  const baseActual = Number(baseInput?.value) || 0;
  const calc = calcularComisionVenta({
    mesero,
    factura: factura || { subtotal: baseActual, descuento: 0 },
    itemsFactura: factura?.detalle_factura || [],
    productos: estado.productos,
    reglas: estado.comisionesReglas || [],
  });

  if (calc.monto > 0) {
    if (pctInput) pctInput.value = calc.porcentaje;
    if (montoInput) montoInput.value = calc.monto;
    if (tipoHidden) tipoHidden.value = calc.tipo;
    if (reglaIdHidden) reglaIdHidden.value = calc.regla_id || '';
    if (reglaNombreHidden) reglaNombreHidden.value = calc.regla_nombre || '';
    if (previewBox && previewText) {
      previewBox.classList.remove('d-none');
      previewText.innerHTML = `<i class="bi bi-calculator me-1"></i>Regla aplicada: <strong>${escapar(calc.regla_nombre || 'Regla automática')}</strong> · Comisión sugerida: <strong>${formatoCOP(calc.monto)}</strong> (${calc.porcentaje}%).`;
    }
  } else if (previewBox && previewText) {
    if (tipoHidden) tipoHidden.value = 'manual';
    if (reglaIdHidden) reglaIdHidden.value = '';
    if (reglaNombreHidden) reglaNombreHidden.value = '';
    previewBox.classList.remove('d-none');
    previewText.innerHTML = '<i class="bi bi-info-circle me-1"></i>No hay regla automática coincidente para este mesero o monto; puede ingresar el porcentaje o el valor manualmente.';
  }
}

document.addEventListener('change', (event) => {
  if (event.target.id === 'select-mesa-pos') estado.mesaPosId = event.target.value;
  if (event.target.id === 'select-mesero-pos') estado.meseroPosId = event.target.value;
  if (event.target.id === 'regla-tipo' || event.target.id === 'regla-modo') actualizarCamposReglaComisionDOM();
  if (event.target.id === 'comision-mesero' || event.target.id === 'comision-factura') actualizarPreviewComisionManualDOM();
  if (event.target.id === 'pago-metodo') {
    estado.pagoPos.metodo_pago = event.target.value;
    estado.pagoPos.monto_recibido = '';
    estado.pagoPos.referencia_pago = '';
    renderVista();
  }
  if (event.target.id === 'select-cliente-pos') {
    const cliente = estado.clientes.find((c) => c.id === event.target.value);
    if (cliente) {
      estado.clientePos = { nombre: cliente.nombre, documento: cliente.documento };
      const nombreInput = document.querySelector('#cliente-nombre');
      const docInput = document.querySelector('#cliente-documento');
      if (nombreInput) nombreInput.value = cliente.nombre;
      if (docInput) docInput.value = cliente.documento;
    }
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
  const datos = Object.fromEntries(new FormData(form));
  const boton = form.querySelector('[type="submit"]');
  boton.disabled = true;
  boton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Procesando…';
  try {
    if (form.dataset.form === 'auth') {
      const operacion = estado.modoAuth === 'registro' ? supabase.auth.signUp({ email: datos.email, password: datos.password }) : supabase.auth.signInWithPassword({ email: datos.email, password: datos.password });
      const { data, error } = await operacion;
      if (error) throw error;
      if (!data.session) { estado.modoAuth = 'login'; renderAuth(); notificar('Cuenta creada. Confirme el correo antes de ingresar.', 'info'); return; }
      estado.usuario = data.user;
      renderCarga();
      await refrescar('resumen');
      activarRealtime();
      notificar(estado.modoAuth === 'registro' ? 'Cuenta creada correctamente.' : 'Sesión iniciada correctamente.');
    }
    if (form.dataset.form === 'recuperar') {
      const email = datos.email.trim();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) throw error;
      estado.emailRecuperacion = email;
      estado.modoAuth = 'codigo';
      renderAuth();
      notificar('Código enviado. Revisa tu correo e ingrésalo junto con la nueva contraseña.', 'info');
    }
    if (form.dataset.form === 'verificar-codigo') {
      const token = datos.token.trim();
      const { data: otpData, error: otpError } = await supabase.auth.verifyOtp({
        email: estado.emailRecuperacion,
        token,
        type: 'recovery',
      });
      if (otpError) throw otpError;
      const { data: userData, error: passError } = await supabase.auth.updateUser({ password: datos.password });
      if (passError) throw passError;
      estado.usuario = userData.user || otpData.user;
      estado.modoAuth = 'login';
      renderCarga();
      await refrescar('resumen');
      activarRealtime();
      notificar('Contraseña actualizada correctamente.');
    }
    if (form.dataset.form === 'nueva-clave') {
      const { data, error } = await supabase.auth.updateUser({ password: datos.password });
      if (error) throw error;
      estado.usuario = data.user;
      estado.modoAuth = 'login';
      renderCarga();
      await refrescar('resumen');
      activarRealtime();
      notificar('Contraseña actualizada correctamente.');
    }
    if (form.dataset.form === 'cambiar-clave-sesion') {
      const { error } = await supabase.auth.updateUser({ password: datos.password });
      if (error) throw error;
      Modal.getInstance(document.querySelector('#modal-app'))?.hide();
      notificar('Contraseña actualizada correctamente.');
    }
    if (form.dataset.form === 'actualizar-perfil') {
      const nombre = datos.nombre.trim();
      const direccion = (datos.direccion || '').trim();
      const telefono = (datos.telefono || '').trim();
      const { data, error } = await supabase.auth.updateUser({
        data: { nombre, direccion, telefono },
      });
      if (error) throw error;
      estado.usuario = data.user;
      Modal.getInstance(document.querySelector('#modal-app'))?.hide();
      renderShell();
      notificar('Datos de empresa y perfil actualizados.');
    }
    if (form.dataset.form === 'configuracion') {
      const porcentajeNum = Number(datos.impuesto_porcentaje);
      const porcentaje = Number.isFinite(porcentajeNum) && porcentajeNum >= 0 && porcentajeNum <= 50 ? porcentajeNum : 8;
      const { data, error } = await supabase.auth.updateUser({
        data: {
          nombre: (datos.nombre || '').trim(),
          nit: (datos.nit || '').trim(),
          direccion: (datos.direccion || '').trim(),
          telefono: (datos.telefono || '').trim(),
          resolucion: (datos.resolucion || '').trim(),
          vigencia: (datos.vigencia || '').trim(),
          factura_titulo: (datos.factura_titulo || '').trim() || 'FACTURA DE VENTA',
          factura_prefijo: (datos.factura_prefijo ?? '').trim(),
          factura_mensaje: (datos.factura_mensaje || '').trim() || 'GRACIAS POR SU PREFERENCIA',
          impuesto_habilitado: datos.impuesto_habilitado === 'on',
          impuesto_nombre: (datos.impuesto_nombre || '').trim() || 'IMP CONSUMO',
          impuesto_porcentaje: porcentaje,
        },
      });
      if (error) throw error;
      estado.usuario = data.user;
      renderShell();
      notificar('Configuración de empresa e impuestos guardada.');
    }
    if (form.dataset.form === 'categoria') {
      const valores = { nombre: datos.nombre.trim(), descripcion: datos.descripcion.trim() || null };
      await ejecutar(() => form.dataset.id ? supabase.from('ml_categorias').update(valores).eq('id', form.dataset.id) : supabase.from('ml_categorias').insert(valores), 'Categoría guardada.', 'categorias');
    }
    if (form.dataset.form === 'producto') {
      const valores = { nombre: datos.nombre.trim(), sku: datos.sku.trim().toUpperCase(), categoria_id: datos.categoria_id, precio: Number(datos.precio), stock: Number(datos.stock), activo: datos.activo === 'on' };
      await ejecutar(() => form.dataset.id ? supabase.from('ml_productos').update(valores).eq('id', form.dataset.id) : supabase.from('ml_productos').insert(valores), 'Producto guardado.', 'productos');
    }
    if (form.dataset.form === 'mesa') {
      const valores = { nombre: datos.nombre.trim(), zona: datos.zona.trim(), capacidad: Number(datos.capacidad), estado: datos.estado, nota: datos.nota.trim() || null };
      await ejecutar(() => form.dataset.id ? supabase.from('ml_mesas').update(valores).eq('id', form.dataset.id) : supabase.from('ml_mesas').insert(valores), 'Mesa guardada.', 'mesas');
    }
    if (form.dataset.form === 'cliente') {
      const valores = { nombre: datos.nombre.trim(), documento: datos.documento.trim(), telefono: datos.telefono.trim() || null, correo: datos.correo.trim() || null, notas: datos.notas.trim() || null };
      await ejecutar(() => form.dataset.id ? supabase.from('ml_clientes').update(valores).eq('id', form.dataset.id) : supabase.from('ml_clientes').insert(valores), 'Cliente guardado.', 'clientes');
    }
    if (form.dataset.form === 'mesero') {
      const valores = prepararMesero({ ...datos, activo: datos.activo === 'on' });
      await ejecutar(() => form.dataset.id ? supabase.from('ml_meseros').update(valores).eq('id', form.dataset.id) : supabase.from('ml_meseros').insert(valores), 'Mesero guardado.', 'meseros');
    }
    if (form.dataset.form === 'regla-comision') {
      const valores = prepararReglaComision({ ...datos, activa: datos.activa === 'on' });
      await ejecutar(() => form.dataset.id ? supabase.from('ml_comisiones_reglas').update(valores).eq('id', form.dataset.id) : supabase.from('ml_comisiones_reglas').insert(valores), 'Regla de comisión guardada.', 'comisiones');
    }
    if (form.dataset.form === 'comision-manual') {
      const mesero = (estado.meseros || []).find((m) => m.id === datos.mesero_id);
      const factura = estado.facturas.find((f) => f.id === datos.factura_id);
      const valores = prepararComisionManual({
        ...datos,
        mesero_nombre: mesero?.nombre || '',
        factura_numero: factura?.numero || null,
      });
      await ejecutar(() => supabase.from('ml_comisiones').insert(valores), 'Comisión registrada.', 'comisiones');
    }
    if (form.dataset.form === 'movimiento') {
      const valores = prepararMovimientoContable(datos);
      await ejecutar(() => supabase.from('ml_movimientos_contables').insert(valores), 'Movimiento contable registrado.', 'contabilidad');
    }
    if (form.dataset.form === 'comanda') {
      const items = estado.productos
        .filter((p) => Number(datos[`qty_${p.id}`]) > 0)
        .map((p) => ({ producto_id: p.id, nombre: p.nombre, precio: p.precio, cantidad: Number(datos[`qty_${p.id}`]), stock: p.stock }));
      const mesa = estado.mesas.find((m) => m.id === datos.mesa_id);
      const cliente = estado.clientes.find((c) => c.id === datos.cliente_id);
      const mesero = (estado.meseros || []).find((m) => m.id === datos.mesero_id);
      const comanda = await crearComandaEnSupabase(items, {
        mesa_id: mesa?.id || null,
        mesa_nombre: mesa?.nombre || 'Para llevar',
        mesero_id: mesero?.id || null,
        mesero_nombre: mesero?.nombre || null,
        cliente_nombre: cliente?.nombre || 'Consumidor final',
        cliente_documento: cliente?.documento || '222222222222',
        notas: datos.notas,
      });
      Modal.getInstance(document.querySelector('#modal-app'))?.hide();
      await refrescar('comandas');
      notificar(`Comanda #${comanda.numero} creada y enviada a cocina.`);
    }
    if (form.dataset.form === 'factura') {
      const meseroSeleccionadoId = datos.mesero_id || estado.meseroPosId || '';
      const meseroAsignado = (estado.meseros || []).find((m) => m.id === meseroSeleccionadoId) || null;
      const itemsVendidos = estado.carrito.map((item) => ({ ...item }));
      const payload = prepararFactura(estado.carrito, datos, tasaImpuestoActual());
      const { data, error } = await supabase.rpc('ml_crear_factura', payload);
      if (error) throw error;
      if (estado.comandaActivaId) {
        await supabase.from('ml_comandas').update({ estado: 'facturada', factura_id: data.id }).eq('id', estado.comandaActivaId);
      }
      if (estado.mesaPosId) {
        await supabase.from('ml_mesas').update({ estado: 'disponible' }).eq('id', estado.mesaPosId);
      }
      let mensajeComision = '';
      if (meseroAsignado) {
        try {
          await supabase.from('ml_facturas').update({ mesero_id: meseroAsignado.id, mesero_nombre: meseroAsignado.nombre }).eq('id', data.id);
          const calculo = calcularComisionVenta({
            mesero: meseroAsignado,
            factura: data,
            itemsFactura: itemsVendidos,
            productos: estado.productos,
            reglas: estado.comisionesReglas || [],
          });
          if (calculo.monto > 0) {
            const comisionPayload = prepararComisionManual({
              mesero_id: meseroAsignado.id,
              mesero_nombre: meseroAsignado.nombre,
              factura_id: data.id,
              factura_numero: data.numero,
              regla_id: calculo.regla_id,
              regla_nombre: calculo.regla_nombre,
              tipo: calculo.tipo,
              base_calculo: calculo.base_calculo,
              porcentaje: calculo.porcentaje,
              monto: calculo.monto,
              estado: 'pendiente',
            });
            const { error: errorComision } = await supabase.from('ml_comisiones').insert(comisionPayload);
            if (!errorComision) {
              mensajeComision = ` · Comisión para ${meseroAsignado.nombre}: ${formatoCOP(calculo.monto)}`;
            }
          }
        } catch {
          // Si las columnas o tablas de comisiones aún no han sido migradas en Supabase, no bloquea la facturación
        }
      }
      estado.carrito = [];
      estado.comandaActivaId = null;
      estado.mesaPosId = '';
      estado.meseroPosId = '';
      estado.clientePos = { nombre: 'Consumidor final', documento: '222222222222' };
      resetPagoPos();
      await refrescar('facturas');
      notificar(`Factura #${data.numero} creada e inventario actualizado${mensajeComision}.`);
      const factura = estado.facturas.find((f) => f.id === data.id);
      if (factura) modalFactura(factura);
    }
  } catch (error) {
    notificar(errorLegible(error), 'danger');
    boton.disabled = false;
    boton.textContent = 'Reintentar';
  }
});

async function sincronizarEnSegundoPlano() {
  if (!estado.usuario) return;
  try {
    const datos = await cargarDatos();
    Object.assign(estado, datos);

    let esperarDetalle = false;
    if (comandasSincronizadas) {
      const nuevas = (datos.comandas || [])
        .filter((c) => !comandasConocidas.has(c.id))
        .sort((a, b) => Date.parse(a.creado_en) - Date.parse(b.creado_en));

      for (const c of nuevas) {
        const tieneItems = Array.isArray(c.detalle_comanda) && c.detalle_comanda.length > 0;
        const intentos = reintentosDetalle.get(c.id) || 0;
        if (c.estado === 'pendiente' && !tieneItems && intentos < 2) {
          reintentosDetalle.set(c.id, intentos + 1);
          esperarDetalle = true;
          continue;
        }
        reintentosDetalle.delete(c.id);
        comandasConocidas.add(c.id);
        if (c.estado === 'pendiente') {
          colaPedidosAlerta.push(c);
        }
      }
      mostrarSiguienteAlertaPedido();
    } else {
      for (const c of datos.comandas || []) comandasConocidas.add(c.id);
      comandasSincronizadas = true;
    }

    if (['resumen', 'mesas', 'comandas', 'cocina', 'categorias', 'productos'].includes(estado.vista)) {
      renderShell();
    }
    if (esperarDetalle) {
      clearTimeout(timerRealtime);
      timerRealtime = setTimeout(sincronizarEnSegundoPlano, 600);
    }
  } catch {
    // Silencioso para no interrumpir la operación en curso
  }
}

function activarRealtime() {
  if (desuscribirRealtime) return;
  desuscribirRealtime = suscribirTiempoReal(() => {
    clearTimeout(timerRealtime);
    timerRealtime = setTimeout(sincronizarEnSegundoPlano, 500);
  });
  if (!timerPolling) {
    timerPolling = setInterval(sincronizarEnSegundoPlano, 10000);
  }
}

async function iniciar() {
  if (!supabaseConfigurado) { renderConfiguracion(); return; }
  renderCarga();
  supabase.auth.onAuthStateChange((evento) => {
    if (evento === 'PASSWORD_RECOVERY') {
      estado.modoAuth = 'nueva_clave';
      renderAuth();
    }
  });
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (estado.modoAuth === 'nueva_clave' || enlaceRecuperacionDetectado) {
      estado.modoAuth = 'nueva_clave';
      renderAuth();
      return;
    }
    estado.usuario = data.session?.user || null;
    if (!estado.usuario) { renderAuth(); return; }
    await refrescar();
    activarRealtime();
    setInterval(() => {
      if (estado.usuario && ['comandas', 'cocina'].includes(estado.vista)) renderVista();
    }, 30000);
  } catch (error) {
    renderAuth();
    notificar(errorLegible(error), 'danger');
  }
}

iniciar();
