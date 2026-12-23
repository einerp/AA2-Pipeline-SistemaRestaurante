import { escapar, fecha } from '../lib/format.js';
import { formatoCOP } from '../lib/pos.js';
import {
  CATEGORIAS_CONTABLES,
  ESTADOS_COMANDA,
  ESTADOS_MESA,
  METODOS_PAGO,
  TURNOS_MESERO,
  calcularCuadrePorMetodo,
  calcularMetricasVentas,
  calcularResumenContable,
  etiquetaMetodoPago,
  etiquetaTurnoMesero,
  nivelEsperaComanda,
  productosBajoStock,
  productosMasVendidos,
  resumenMesas,
  resumenMeseros,
} from '../lib/restaurante.js';

function badgeEspera(comanda) {
  if (['facturada', 'cancelada', 'entregado'].includes(comanda.estado)) return '';
  const espera = nivelEsperaComanda(comanda.creado_en);
  return `<span class="wait-pill wait-${espera.nivel}" title="Tiempo desde recepción"><i class="bi bi-clock"></i>${espera.texto}</span>`;
}

function encabezadoVista(descripcion, accion = '') {
  return `<div class="page-heading"><div><h2>${descripcion.titulo}</h2><p>${descripcion.texto}</p></div>${accion}</div>`;
}

function estadoVacio(icono, titulo, texto, accionAttr = '', boton = '') {
  return `<div class="empty-state"><i class="bi bi-${icono}"></i><h4>${titulo}</h4><p>${texto}</p>${accionAttr ? `<button class="btn btn-outline-brand" ${accionAttr}>${boton}</button>` : ''}</div>`;
}

export function avisoSqlPendiente(sqlPendiente) {
  if (!sqlPendiente) return '';
  return `<div class="alert alert-warning d-flex align-items-start gap-2 mb-4" role="alert"><i class="bi bi-database-exclamation fs-5"></i><div><strong>Migración SQL pendiente en Supabase:</strong> Ejecute el archivo actualizado <code>supabase/schema.sql</code> en el SQL Editor de su proyecto para activar la persistencia de Mesas, Comandas, Clientes y Contabilidad.</div></div>`;
}

export function vistaMesas(estado) {
  const resumen = resumenMesas(estado.mesas);
  const disabled = estado.sqlPendiente ? 'disabled' : '';
  return `${encabezadoVista(
    { titulo: 'Gestión de mesas', texto: 'Controle ocupación, reservas y pedidos por mesa.' },
    `<button class="btn btn-primary-brand" data-action="nueva-mesa" ${disabled}><i class="bi bi-plus-lg"></i>Nueva mesa</button>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <section class="mini-stats mb-4">
    <div class="mini-stat"><span>Total mesas</span><strong>${resumen.total}</strong></div>
    <div class="mini-stat"><span>Disponibles</span><strong class="text-success">${resumen.disponibles}</strong></div>
    <div class="mini-stat"><span>Ocupadas</span><strong class="text-danger">${resumen.ocupadas}</strong></div>
    <div class="mini-stat"><span>Reservadas</span><strong>${resumen.reservadas}</strong></div>
    <div class="mini-stat"><span>Capacidad</span><strong>${resumen.capacidadTotal} pers.</strong></div>
  </section>
  ${estado.mesas.length ? `<section class="tables-grid">${estado.mesas.map((m) => {
    const info = ESTADOS_MESA[m.estado] || ESTADOS_MESA.disponible;
    const comandaActiva = estado.comandas.find((c) => c.mesa_id === m.id && !['facturada', 'cancelada'].includes(c.estado));
    return `<article class="table-card ${info.clase}">
      <div class="table-card-head">
        <div><small>${escapar(m.zona)}</small><h3>${escapar(m.nombre)}</h3></div>
        <span class="table-badge ${info.clase}">${info.etiqueta}</span>
      </div>
      <div class="table-card-meta">
        <span><i class="bi bi-people"></i>${m.capacidad} comensales</span>
        ${comandaActiva ? `<span><i class="bi bi-fire"></i>Comanda #${comandaActiva.numero}</span>` : ''}
      </div>
      ${m.nota ? `<p class="table-note">${escapar(m.nota)}</p>` : ''}
      <div class="table-card-actions">
        <button class="btn btn-sm btn-primary-brand flex-fill" data-action="comanda-mesa" data-id="${m.id}" ${disabled}><i class="bi bi-journal-plus"></i>${comandaActiva ? 'Ver pedido' : 'Tomar pedido'}</button>
        <button class="btn btn-sm btn-outline-brand" data-action="rotar-estado-mesa" data-id="${m.id}" title="Cambiar estado" ${disabled}><i class="bi bi-arrow-repeat"></i></button>
        <button class="btn btn-sm btn-light" data-action="editar-mesa" data-id="${m.id}" aria-label="Editar ${escapar(m.nombre)}"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-light text-danger" data-action="eliminar-mesa" data-id="${m.id}" aria-label="Eliminar ${escapar(m.nombre)}"><i class="bi bi-trash3"></i></button>
      </div>
    </article>`;
  }).join('')}</section>` : `<section class="panel">${estadoVacio('grid-3x3-gap', 'Sin mesas configuradas', 'Cree las mesas del salón o terraza para asignar comandas.', estado.sqlPendiente ? '' : 'data-action="nueva-mesa"', 'Crear primera mesa')}</section>`}`;
}

export function vistaComandas(estado) {
  const filtro = estado.filtroComanda || 'activas';
  const filtros = [
    ['activas', 'Activas'],
    ['pendiente', 'Pendientes'],
    ['en_preparacion', 'En cocina'],
    ['listo', 'Listas'],
    ['entregado', 'Entregadas'],
    ['historial', 'Facturadas / Canceladas'],
  ];
  const filtradas = estado.comandas.filter((c) => {
    if (filtro === 'activas') return !['facturada', 'cancelada'].includes(c.estado);
    if (filtro === 'historial') return ['facturada', 'cancelada'].includes(c.estado);
    return c.estado === filtro;
  });
  const disabled = estado.sqlPendiente ? 'disabled' : '';

  return `${encabezadoVista(
    { titulo: 'Comandas y cocina', texto: 'Gestione pedidos en preparación y envíelos al punto de venta para facturar.' },
    `<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-brand" data-view="cocina"><i class="bi bi-display"></i>Modo cocina (KDS)</button><button class="btn btn-primary-brand" data-action="nueva-comanda" ${disabled}><i class="bi bi-plus-lg"></i>Nueva comanda</button></div>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <div class="category-filters" aria-label="Filtrar comandas">
    ${filtros.map(([id, etiqueta]) => `<button class="filter-chip ${filtro === id ? 'active' : ''}" data-action="filtrar-comanda" data-id="${id}">${etiqueta}</button>`).join('')}
  </div>
  ${filtradas.length ? `<section class="comandas-grid">${filtradas.map((c) => {
    const info = ESTADOS_COMANDA[c.estado] || ESTADOS_COMANDA.pendiente;
    const total = (c.detalle_comanda || []).reduce((s, d) => s + Number(d.subtotal || 0), 0);
    const puedeFacturar = !['facturada', 'cancelada'].includes(c.estado);
    const pasos = ['pendiente', 'en_preparacion', 'listo', 'entregado'];
    const pasoActual = c.estado === 'facturada' ? 3 : pasos.indexOf(c.estado);
    const etiquetasPaso = ['Pendiente', 'Cocina', 'Lista', 'Entregada'];
    return `<article class="comanda-card card-estado-${c.estado}">
      <div class="comanda-head">
        <div>
          <span class="invoice-number fw-bold">#${c.numero} · ${escapar(c.mesa_nombre)}</span>
          <small class="d-block text-secondary">${escapar(c.cliente_nombre)} · ${fecha(c.creado_en)}</small>
        </div>
        <div class="d-flex flex-column align-items-end gap-1">
          <span class="comanda-badge estado-${c.estado}">${info.etiqueta}</span>
          ${badgeEspera(c)}
        </div>
      </div>
      ${pasoActual >= 0 ? `<div class="comanda-stepper" aria-label="Progreso de comanda">${etiquetasPaso.map((nombrePaso, idx) => `<div class="step-node ${idx <= pasoActual ? 'done' : ''} ${idx === pasoActual ? 'current' : ''}"><i></i><span>${nombrePaso}</span></div>`).join('')}</div>` : ''}
      <ul class="comanda-items">
        ${(c.detalle_comanda || []).map((d) => `<li><span><strong>${d.cantidad}x</strong> ${escapar(d.producto_nombre)}</span><span>${formatoCOP(d.subtotal)}</span></li>`).join('')}
      </ul>
      ${c.notas ? `<p class="comanda-notes"><i class="bi bi-chat-left-text me-1"></i>${escapar(c.notas)}</p>` : ''}
      <div class="comanda-foot">
        <div><small class="text-secondary d-block">Subtotal estimado</small><strong>${formatoCOP(total)}</strong></div>
        <div class="d-flex flex-wrap gap-2">
          ${info.siguiente ? `<button class="btn btn-sm btn-outline-brand" data-action="avanzar-comanda" data-id="${c.id}">${info.accion}</button>` : ''}
          ${puedeFacturar ? `<button class="btn btn-sm btn-primary-brand" data-action="facturar-comanda" data-id="${c.id}"><i class="bi bi-receipt"></i>Cobrar</button>` : ''}
          ${puedeFacturar ? `<button class="btn btn-sm btn-light text-danger" data-action="cancelar-comanda" data-id="${c.id}" aria-label="Cancelar comanda #${c.numero}"><i class="bi bi-x-lg"></i></button>` : ''}
        </div>
      </div>
    </article>`;
  }).join('')}</section>` : `<section class="panel">${estadoVacio('fire', 'No hay comandas en esta vista', 'Cree una nueva comanda o envíe un pedido desde Mesas o POS.', estado.sqlPendiente ? '' : 'data-action="nueva-comanda"', 'Crear comanda')}</section>`}`;
}

export function vistaCocina(estado) {
  const filtro = estado.filtroCocina || 'todas';
  const enCocina = estado.comandas
    .filter((c) => ['pendiente', 'en_preparacion', 'listo'].includes(c.estado))
    .slice()
    .sort((a, b) => Date.parse(a.creado_en) - Date.parse(b.creado_en));

  const pendientes = enCocina.filter((c) => c.estado === 'pendiente').length;
  const preparando = enCocina.filter((c) => c.estado === 'en_preparacion').length;
  const listas = enCocina.filter((c) => c.estado === 'listo').length;
  const criticas = enCocina.filter((c) => nivelEsperaComanda(c.creado_en).nivel === 'rojo').length;

  const visibles = filtro === 'todas' ? enCocina : enCocina.filter((c) => c.estado === filtro);

  return `${encabezadoVista(
    { titulo: 'Monitor de cocina (KDS)', texto: 'Ordenado del pedido más antiguo al más reciente con semáforo de espera.' },
    `<button class="btn btn-outline-brand" data-view="comandas"><i class="bi bi-fire"></i>Ver todas las comandas</button>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <section class="mini-stats mb-4">
    <div class="mini-stat"><span>Pendientes</span><strong>${pendientes}</strong></div>
    <div class="mini-stat"><span>En preparación</span><strong class="text-danger">${preparando}</strong></div>
    <div class="mini-stat"><span>Listas para servir</span><strong class="text-success">${listas}</strong></div>
    <div class="mini-stat"><span>Demora (+20 min)</span><strong class="${criticas ? 'text-danger' : ''}">${criticas}</strong></div>
  </section>
  <div class="category-filters" aria-label="Filtrar cola de cocina">
    <button class="filter-chip ${filtro === 'todas' ? 'active' : ''}" data-action="filtrar-cocina" data-id="todas">Todas (${enCocina.length})</button>
    <button class="filter-chip ${filtro === 'pendiente' ? 'active' : ''}" data-action="filtrar-cocina" data-id="pendiente">Pendientes (${pendientes})</button>
    <button class="filter-chip ${filtro === 'en_preparacion' ? 'active' : ''}" data-action="filtrar-cocina" data-id="en_preparacion">En cocina (${preparando})</button>
    <button class="filter-chip ${filtro === 'listo' ? 'active' : ''}" data-action="filtrar-cocina" data-id="listo">Listas (${listas})</button>
  </div>
  ${visibles.length ? `<section class="kds-grid">${visibles.map((c) => {
    const info = ESTADOS_COMANDA[c.estado] || ESTADOS_COMANDA.pendiente;
    const espera = nivelEsperaComanda(c.creado_en);
    return `<article class="kds-card card-estado-${c.estado} wait-border-${espera.nivel}">
      <div class="comanda-head">
        <div>
          <span class="invoice-number fw-bold">#${c.numero} · ${escapar(c.mesa_nombre)}</span>
          <small class="d-block text-secondary">${escapar(c.cliente_nombre)}</small>
        </div>
        <div class="d-flex flex-column align-items-end gap-1">
          <span class="wait-pill wait-${espera.nivel}"><i class="bi bi-clock"></i>${espera.texto}</span>
          <span class="comanda-badge estado-${c.estado}">${info.etiqueta}</span>
        </div>
      </div>
      <ul class="comanda-items">
        ${(c.detalle_comanda || []).map((d) => `<li><span class="fw-bold"><strong class="text-danger">${d.cantidad}×</strong> ${escapar(d.producto_nombre)}</span></li>`).join('')}
      </ul>
      ${c.notas ? `<p class="comanda-notes"><i class="bi bi-exclamation-circle me-1"></i>${escapar(c.notas)}</p>` : ''}
      <div class="mt-auto pt-2">
        <button class="btn btn-primary-brand w-100" data-action="avanzar-comanda-kds" data-id="${c.id}"><i class="bi bi-check2-circle"></i>${info.accion}</button>
      </div>
    </article>`;
  }).join('')}</section>` : `<section class="panel">${estadoVacio('check2-circle', 'Cocina al día', 'No hay pedidos pendientes en preparación en este momento.', 'comandas', 'Ir a comandas')}</section>`}`;
}

export function vistaClientes(estado) {
  const disabled = estado.sqlPendiente ? 'disabled' : '';
  return `${encabezadoVista(
    { titulo: 'Directorio de clientes', texto: 'Registre clientes frecuentes para agilizar la facturación en el POS.' },
    `<button class="btn btn-primary-brand" data-action="nuevo-cliente" ${disabled}><i class="bi bi-person-plus"></i>Nuevo cliente</button>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <section class="panel">${estado.clientes.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Cliente</th><th>Documento</th><th>Contacto</th><th>Notas</th><th class="text-end">Acciones</th></tr></thead><tbody>${estado.clientes.map((cl) => `<tr><td><strong>${escapar(cl.nombre)}</strong></td><td>${escapar(cl.documento)}</td><td>${escapar(cl.telefono || 'Sin teléfono')}<small class="d-block text-secondary">${escapar(cl.correo || 'Sin correo')}</small></td><td>${escapar(cl.notas || '—')}</td><td><div class="table-actions"><button class="btn btn-sm btn-outline-brand" data-action="cliente-a-pos" data-id="${cl.id}" title="Seleccionar en POS"><i class="bi bi-cart-check"></i></button><button class="btn btn-sm btn-light" data-action="editar-cliente" data-id="${cl.id}" aria-label="Editar ${escapar(cl.nombre)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-light text-danger" data-action="eliminar-cliente" data-id="${cl.id}" aria-label="Eliminar ${escapar(cl.nombre)}"><i class="bi bi-trash3"></i></button></div></td></tr>`).join('')}</tbody></table></div>` : estadoVacio('people', 'Aún no hay clientes guardados', 'Agregue clientes frecuentes para seleccionarlos con un clic al facturar.', estado.sqlPendiente ? '' : 'data-action="nuevo-cliente"', 'Agregar cliente')}</section>`;
}

export function vistaMeseros(estado) {
  const meseros = estado.meseros || [];
  const filtro = estado.filtroMesero || 'todos';
  const resumen = resumenMeseros(meseros);
  const filtrados = meseros.filter((m) => {
    if (filtro === 'activos') return m.activo !== false;
    if (filtro === 'inactivos') return m.activo === false;
    return true;
  });
  const disabled = estado.sqlPendiente ? 'disabled' : '';

  return `${encabezadoVista(
    { titulo: 'Personal de meseros', texto: 'Registre los datos, turno y zona de atención de cada mesero del restaurante.' },
    `<button class="btn btn-primary-brand" data-action="nuevo-mesero" ${disabled}><i class="bi bi-person-plus"></i>Nuevo mesero</button>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <section class="mini-stats mb-4">
    <div class="mini-stat"><span>Total meseros</span><strong>${resumen.total}</strong></div>
    <div class="mini-stat"><span>Activos</span><strong class="text-success">${resumen.activos}</strong></div>
    <div class="mini-stat"><span>Inactivos</span><strong>${resumen.inactivos}</strong></div>
  </section>
  <div class="category-filters" aria-label="Filtrar meseros">
    <button class="filter-chip ${filtro === 'todos' ? 'active' : ''}" data-action="filtrar-mesero" data-id="todos">Todos (${resumen.total})</button>
    <button class="filter-chip ${filtro === 'activos' ? 'active' : ''}" data-action="filtrar-mesero" data-id="activos">Activos (${resumen.activos})</button>
    <button class="filter-chip ${filtro === 'inactivos' ? 'active' : ''}" data-action="filtrar-mesero" data-id="inactivos">Inactivos (${resumen.inactivos})</button>
  </div>
  <section class="panel">${filtrados.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Mesero</th><th>Documento</th><th>Teléfono</th><th>Turno y zona</th><th>Estado</th><th class="text-end">Acciones</th></tr></thead><tbody>${filtrados.map((m) => `<tr><td><strong>${escapar(m.nombre)}</strong>${m.notas ? `<small class="d-block text-secondary">${escapar(m.notas)}</small>` : ''}</td><td>${escapar(m.documento)}</td><td>${escapar(m.telefono || 'Sin teléfono')}</td><td><strong>${escapar(etiquetaTurnoMesero(m.turno))}</strong><small class="d-block text-secondary">${escapar(m.zona || 'Sin zona asignada')}</small></td><td><button type="button" class="btn btn-sm p-0 border-0 bg-transparent" data-action="alternar-mesero" data-id="${m.id}" title="Cambiar estado" ${disabled}><span class="state-pill ${m.activo === false ? 'inactive' : ''}">${m.activo === false ? 'Inactivo' : 'Activo'}</span></button></td><td><div class="table-actions"><button class="btn btn-sm btn-light" data-action="editar-mesero" data-id="${m.id}" aria-label="Editar ${escapar(m.nombre)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-light text-danger" data-action="eliminar-mesero" data-id="${m.id}" aria-label="Eliminar ${escapar(m.nombre)}"><i class="bi bi-trash3"></i></button></div></td></tr>`).join('')}</tbody></table></div>` : estadoVacio('person-badge', 'Aún no hay meseros en esta vista', 'Registre los datos de sus meseros para llevar el control de turnos y zonas.', estado.sqlPendiente ? '' : 'data-action="nuevo-mesero"', 'Registrar mesero')}</section>`;
}

export function formularioMesero(mesero = {}) {
  const turnoActual = mesero.turno || 'completo';
  return `<form data-form="mesero" data-id="${mesero.id || ''}" novalidate>
    <div class="row g-3">
      <div class="col-12"><label for="mesero-nombre" class="form-label">Nombre completo</label><input class="form-control" id="mesero-nombre" name="nombre" value="${escapar(mesero.nombre)}" minlength="2" maxlength="100" required placeholder="Ej. Andrés Morales"></div>
      <div class="col-md-6"><label for="mesero-doc" class="form-label">Documento / Cédula</label><input class="form-control" id="mesero-doc" name="documento" value="${escapar(mesero.documento)}" minlength="3" maxlength="30" required placeholder="1030000000"></div>
      <div class="col-md-6"><label for="mesero-tel" class="form-label">Teléfono</label><input class="form-control" id="mesero-tel" name="telefono" value="${escapar(mesero.telefono)}" maxlength="30" placeholder="300 000 0000"></div>
      <div class="col-md-6"><label for="mesero-turno" class="form-label">Turno</label><select class="form-select" id="mesero-turno" name="turno">${TURNOS_MESERO.map((t) => `<option value="${t.id}" ${turnoActual === t.id ? 'selected' : ''}>${escapar(t.etiqueta)}</option>`).join('')}</select></div>
      <div class="col-md-6"><label for="mesero-zona" class="form-label">Zona asignada</label><input class="form-control" id="mesero-zona" name="zona" value="${escapar(mesero.zona)}" maxlength="40" placeholder="Ej. Salón / Terraza"></div>
      <div class="col-12"><label for="mesero-notas" class="form-label">Notas / Horario</label><textarea class="form-control" id="mesero-notas" name="notas" rows="2" maxlength="200" placeholder="Observaciones o días de descanso">${escapar(mesero.notas)}</textarea></div>
      <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" id="mesero-activo" name="activo" type="checkbox" ${mesero.activo === false ? '' : 'checked'}><label class="form-check-label" for="mesero-activo">Activo en servicio</label></div></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar mesero</button></div>
  </form>`;
}

export function vistaReportes(estado) {
  const metricas = calcularMetricasVentas(estado.facturas);
  const topProductos = productosMasVendidos(estado.facturas, 6);
  const bajoStock = productosBajoStock(estado.productos, 5);
  return `${encabezadoVista(
    { titulo: 'Reportes y cierre operativo', texto: 'Indicadores de ventas, productos destacados y alertas de inventario.' },
    `<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-brand" data-action="exportar-csv" ${estado.facturas.length ? '' : 'disabled'}><i class="bi bi-download"></i>Exportar CSV</button><button class="btn btn-primary-brand" data-action="imprimir-reporte"><i class="bi bi-printer"></i>Imprimir cierre</button></div>`,
  )}
  <div id="reporte-imprimible">
    <section class="metrics-grid" aria-label="Resumen de cierre">
      <article class="metric-card metric-featured"><div class="metric-icon"><i class="bi bi-cash-coin"></i></div><span>Total facturado</span><strong>${formatoCOP(metricas.total)}</strong><small>${metricas.cantidad} facturas · Subtotal ${formatoCOP(metricas.subtotal)}</small></article>
      <article class="metric-card"><div class="metric-icon soft-green"><i class="bi bi-graph-up-arrow"></i></div><span>Ticket promedio</span><strong>${formatoCOP(metricas.ticketPromedio)}</strong><small>IVA recaudado: ${formatoCOP(metricas.impuesto)}</small></article>
      <article class="metric-card"><div class="metric-icon soft-blue"><i class="bi bi-exclamation-triangle"></i></div><span>Alertas de stock</span><strong>${bajoStock.length}</strong><small>Productos con 5 o menos unidades</small></article>
    </section>
    <section class="dashboard-grid">
      <div class="panel">
        <div class="panel-heading"><div><h3>Productos más vendidos</h3><p>Ranking por unidades facturadas</p></div></div>
        ${topProductos.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Producto</th><th class="text-end">Unidades</th><th class="text-end">Ingresos</th></tr></thead><tbody>${topProductos.map((p) => `<tr><td><strong>${escapar(p.nombre)}</strong></td><td class="text-end"><span class="count-pill">${p.cantidad}</span></td><td class="text-end amount">${formatoCOP(p.ingresos)}</td></tr>`).join('')}</tbody></table></div>` : estadoVacio('bar-chart', 'Sin datos de ventas', 'Cuando emita facturas verá aquí los platos más populares.')}
      </div>
      <div class="panel">
        <div class="panel-heading"><div><h3>Reposición de inventario</h3><p>Productos activos con bajo stock</p></div></div>
        ${bajoStock.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Producto</th><th class="text-end">Existencias</th></tr></thead><tbody>${bajoStock.map((p) => `<tr><td><strong>${escapar(p.nombre)}</strong><small class="d-block text-secondary">SKU ${escapar(p.sku)}</small></td><td class="text-end"><span class="stock-pill low">${p.stock} und.</span></td></tr>`).join('')}</tbody></table></div>` : estadoVacio('check2-circle', 'Inventario saludable', 'Todos los productos activos tienen más de 5 unidades disponibles.')}
      </div>
    </section>
  </div>`;
}

export function formularioMesa(mesa = {}) {
  const actual = mesa.estado || 'disponible';
  return `<form data-form="mesa" data-id="${mesa.id || ''}" novalidate>
    <div class="row g-3">
      <div class="col-md-6"><label for="mesa-nombre" class="form-label">Nombre o número</label><input class="form-control" id="mesa-nombre" name="nombre" value="${escapar(mesa.nombre)}" maxlength="40" required placeholder="Ej. Mesa 1"></div>
      <div class="col-md-6"><label for="mesa-zona" class="form-label">Zona</label><input class="form-control" id="mesa-zona" name="zona" value="${escapar(mesa.zona || 'Salón')}" maxlength="40" required placeholder="Salón / Terraza"></div>
      <div class="col-md-6"><label for="mesa-capacidad" class="form-label">Capacidad</label><input class="form-control" id="mesa-capacidad" name="capacidad" type="number" min="1" max="30" value="${mesa.capacidad ?? 4}" required></div>
      <div class="col-md-6"><label for="mesa-estado" class="form-label">Estado</label><select class="form-select" id="mesa-estado" name="estado"><option value="disponible" ${actual === 'disponible' ? 'selected' : ''}>Disponible</option><option value="ocupada" ${actual === 'ocupada' ? 'selected' : ''}>Ocupada</option><option value="reservada" ${actual === 'reservada' ? 'selected' : ''}>Reservada</option></select></div>
      <div class="col-12"><label for="mesa-nota" class="form-label">Nota / Reserva</label><input class="form-control" id="mesa-nota" name="nota" value="${escapar(mesa.nota)}" maxlength="180" placeholder="Opcional: reserva 7:00 p. m."></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar mesa</button></div>
  </form>`;
}

export function formularioCliente(cliente = {}) {
  return `<form data-form="cliente" data-id="${cliente.id || ''}" novalidate>
    <div class="row g-3">
      <div class="col-12"><label for="cliente-form-nombre" class="form-label">Nombre completo / Razón social</label><input class="form-control" id="cliente-form-nombre" name="nombre" value="${escapar(cliente.nombre)}" minlength="2" maxlength="100" required placeholder="Ej. Laura Gómez"></div>
      <div class="col-md-6"><label for="cliente-form-doc" class="form-label">Documento / NIT</label><input class="form-control" id="cliente-form-doc" name="documento" value="${escapar(cliente.documento)}" minlength="3" maxlength="30" required placeholder="1030000000"></div>
      <div class="col-md-6"><label for="cliente-form-tel" class="form-label">Teléfono</label><input class="form-control" id="cliente-form-tel" name="telefono" value="${escapar(cliente.telefono)}" maxlength="30" placeholder="300 000 0000"></div>
      <div class="col-12"><label for="cliente-form-correo" class="form-label">Correo electrónico</label><input class="form-control" id="cliente-form-correo" name="correo" type="email" value="${escapar(cliente.correo)}" maxlength="120" placeholder="correo@ejemplo.com"></div>
      <div class="col-12"><label for="cliente-form-notas" class="form-label">Notas</label><textarea class="form-control" id="cliente-form-notas" name="notas" rows="2" maxlength="200" placeholder="Preferencias o dirección">${escapar(cliente.notas)}</textarea></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar cliente</button></div>
  </form>`;
}

export function formularioComanda(estado, mesaPreseleccionada = '') {
  const activos = estado.productos.filter((p) => p.activo && p.stock > 0);
  return `<form data-form="comanda" novalidate>
    <div class="row g-3 mb-3">
      <div class="col-md-6"><label for="comanda-mesa" class="form-label">Mesa</label><select class="form-select" id="comanda-mesa" name="mesa_id"><option value="">Para llevar / Sin mesa</option>${estado.mesas.map((m) => `<option value="${m.id}" ${mesaPreseleccionada === m.id ? 'selected' : ''}>${escapar(m.nombre)} (${escapar(m.zona)})</option>`).join('')}</select></div>
      <div class="col-md-6"><label for="comanda-cliente" class="form-label">Cliente</label><select class="form-select" id="comanda-cliente" name="cliente_id"><option value="">Consumidor final</option>${estado.clientes.map((c) => `<option value="${c.id}">${escapar(c.nombre)} (${escapar(c.documento)})</option>`).join('')}</select></div>
      <div class="col-12"><label for="comanda-notas" class="form-label">Instrucciones para cocina</label><input class="form-control" id="comanda-notas" name="notas" maxlength="240" placeholder="Ej. Sin cebolla, término medio"></div>
    </div>
    <p class="form-label mb-2">Seleccione cantidades del menú</p>
    ${activos.length ? `<div class="comanda-selector">${activos.map((p) => `<div class="comanda-selector-row"><div><strong>${escapar(p.nombre)}</strong><small class="d-block text-secondary">${formatoCOP(p.precio)} · ${p.stock} disp.</small></div><input class="form-control form-control-sm text-center" style="width:84px" type="number" min="0" max="${p.stock}" step="1" value="0" name="qty_${p.id}" aria-label="Cantidad de ${escapar(p.nombre)}"></div>`).join('')}</div>` : '<div class="alert alert-warning mb-0">No hay productos activos con inventario disponible.</div>'}
    <div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit" ${activos.length ? '' : 'disabled'}><i class="bi bi-fire"></i>Enviar a cocina</button></div>
  </form>`;
}

export function vistaContabilidad(estado) {
  const filtro = estado.filtroContabilidad || 'todos';
  const movimientos = estado.movimientos || [];
  const resumen = calcularResumenContable(movimientos);
  const cuadreMetodos = calcularCuadrePorMetodo(movimientos).filter((item) => item.cantidad > 0 || item.id === 'efectivo');
  const filtrados = filtro === 'todos' ? movimientos : movimientos.filter((m) => m.tipo === filtro);
  const disabled = estado.sqlPendiente ? 'disabled' : '';

  return `${encabezadoVista(
    { titulo: 'Contabilidad y caja', texto: 'Controle ingresos de ventas, arqueo por método de pago, gastos y balance neto.' },
    `<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-brand" data-action="exportar-contabilidad-csv" ${movimientos.length ? '' : 'disabled'}><i class="bi bi-download"></i>Exportar CSV</button><button class="btn btn-primary-brand" data-action="nuevo-movimiento" ${disabled}><i class="bi bi-plus-lg"></i>Registrar movimiento</button></div>`,
  )}
  ${avisoSqlPendiente(estado.sqlPendiente)}
  <section class="metrics-grid" aria-label="Balance contable">
    <article class="metric-card metric-featured"><div class="metric-icon"><i class="bi bi-wallet2"></i></div><span>Balance neto</span><strong>${formatoCOP(resumen.balance)}</strong><small>${resumen.totalMovimientos} movimientos registrados</small></article>
    <article class="metric-card"><div class="metric-icon soft-green"><i class="bi bi-arrow-down-left-circle"></i></div><span>Total ingresos</span><strong class="text-success">${formatoCOP(resumen.ingresos)}</strong><small>${resumen.cantidadIngresos} registros (incluye POS)</small></article>
    <article class="metric-card"><div class="metric-icon"><i class="bi bi-arrow-up-right-circle"></i></div><span>Total egresos</span><strong class="text-danger">${formatoCOP(resumen.egresos)}</strong><small>${resumen.cantidadEgresos} gastos operativos</small></article>
  </section>
  <section class="panel mb-4">
    <div class="panel-heading"><div><h3>Cuadre por método de pago</h3><p>Desglose de ingresos, egresos y saldo neto en caja</p></div></div>
    <div class="cuadre-grid">
      ${cuadreMetodos.map((c) => `<article class="cuadre-card">
        <span>${escapar(c.etiqueta)}</span>
        <strong class="${c.neto >= 0 ? 'text-success' : 'text-danger'}">${formatoCOP(c.neto)}</strong>
        <small>Ingresos ${formatoCOP(c.ingresos)} · Egresos ${formatoCOP(c.egresos)}</small>
      </article>`).join('')}
    </div>
  </section>
  <div class="category-filters" aria-label="Filtrar movimientos">
    <button class="filter-chip ${filtro === 'todos' ? 'active' : ''}" data-action="filtrar-movimiento" data-id="todos">Todos</button>
    <button class="filter-chip ${filtro === 'ingreso' ? 'active' : ''}" data-action="filtrar-movimiento" data-id="ingreso">Ingresos</button>
    <button class="filter-chip ${filtro === 'egreso' ? 'active' : ''}" data-action="filtrar-movimiento" data-id="egreso">Egresos</button>
  </div>
  <section class="panel">${filtrados.length ? `<div class="table-responsive"><table class="table table-app align-middle"><thead><tr><th>Fecha</th><th>Tipo</th><th>Categoría y concepto</th><th>Método</th><th class="text-end">Monto</th><th class="text-end">Acciones</th></tr></thead><tbody>${filtrados.map((m) => `<tr><td>${fecha(m.fecha || m.creado_en)}</td><td><span class="state-pill ${m.tipo === 'egreso' ? 'inactive' : ''}">${m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span></td><td><strong>${escapar(m.concepto)}</strong><small class="d-block text-secondary">${escapar(m.categoria)}${m.referencia ? ` · Ref. ${escapar(m.referencia)}` : ''}</small></td><td>${escapar(etiquetaMetodoPago(m.metodo_pago))}</td><td class="text-end amount ${m.tipo === 'ingreso' ? 'text-success' : 'text-danger'}">${m.tipo === 'ingreso' ? '+' : '-'}${formatoCOP(m.monto)}</td><td class="text-end"><button class="btn btn-sm btn-light text-danger" data-action="eliminar-movimiento" data-id="${m.id}" aria-label="Eliminar ${escapar(m.concepto)}"><i class="bi bi-trash3"></i></button></td></tr>`).join('')}</tbody></table></div>` : estadoVacio('journal-check', 'Sin movimientos contables', 'Al facturar en el POS se registran ingresos automáticamente, o agregue ingresos/gastos manuales.', estado.sqlPendiente ? '' : 'data-action="nuevo-movimiento"', 'Registrar movimiento')}</section>`;
}

export function formularioMovimiento() {
  const categorias = [...new Set([...CATEGORIAS_CONTABLES.ingreso, ...CATEGORIAS_CONTABLES.egreso])];
  return `<form data-form="movimiento" novalidate>
    <div class="row g-3">
      <div class="col-md-6"><label for="mov-tipo" class="form-label">Tipo</label><select class="form-select" id="mov-tipo" name="tipo" required><option value="egreso">Egreso (gasto / compra)</option><option value="ingreso">Ingreso adicional</option></select></div>
      <div class="col-md-6"><label for="mov-metodo" class="form-label">Método de pago</label><select class="form-select" id="mov-metodo" name="metodo_pago" required>${METODOS_PAGO.map((m) => `<option value="${m.id}">${escapar(m.etiqueta)}</option>`).join('')}</select></div>
      <div class="col-md-6"><label for="mov-categoria" class="form-label">Categoría contable</label><input class="form-control" id="mov-categoria" name="categoria" list="lista-cat-contable" minlength="2" maxlength="60" required placeholder="Ej. Insumos y cocina"><datalist id="lista-cat-contable">${categorias.map((c) => `<option value="${escapar(c)}">`).join('')}</datalist></div>
      <div class="col-md-6"><label for="mov-monto" class="form-label">Monto COP</label><input class="form-control" id="mov-monto" name="monto" type="number" min="1" step="0.01" required placeholder="50000"></div>
      <div class="col-12"><label for="mov-concepto" class="form-label">Concepto</label><input class="form-control" id="mov-concepto" name="concepto" minlength="2" maxlength="120" required placeholder="Ej. Compra de verduras y proteínas"></div>
      <div class="col-md-6"><label for="mov-referencia" class="form-label">Referencia / Soporte</label><input class="form-control" id="mov-referencia" name="referencia" maxlength="60" placeholder="Opcional: Recibo #12"></div>
      <div class="col-md-6"><label for="mov-notas" class="form-label">Notas</label><input class="form-control" id="mov-notas" name="notas" maxlength="240" placeholder="Detalle adicional"></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button class="btn btn-primary-brand" type="submit"><i class="bi bi-check2"></i>Guardar movimiento</button></div>
  </form>`;
}
