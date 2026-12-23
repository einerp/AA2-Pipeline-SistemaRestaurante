import { calcularTotales, redondear } from './pos.js';

export const ESTADOS_MESA = {
  disponible: { etiqueta: 'Disponible', clase: '' },
  ocupada: { etiqueta: 'Ocupada', clase: 'occupied' },
  reservada: { etiqueta: 'Reservada', clase: 'reserved' },
};

export const ESTADOS_COMANDA = {
  pendiente: { etiqueta: 'Pendiente', siguiente: 'en_preparacion', accion: 'Iniciar cocina' },
  en_preparacion: { etiqueta: 'En cocina', siguiente: 'listo', accion: 'Marcar lista' },
  listo: { etiqueta: 'Lista', siguiente: 'entregado', accion: 'Entregar' },
  entregado: { etiqueta: 'Entregada', siguiente: null, accion: null },
  facturada: { etiqueta: 'Facturada', siguiente: null, accion: null },
  cancelada: { etiqueta: 'Cancelada', siguiente: null, accion: null },
};

export const METODOS_PAGO = [
  { id: 'efectivo', etiqueta: 'Efectivo' },
  { id: 'transferencia', etiqueta: 'Transferencia / Nequi / Daviplata' },
  { id: 'tarjeta', etiqueta: 'Tarjeta' },
  { id: 'wompi', etiqueta: 'Wompi' },
  { id: 'epayco', etiqueta: 'ePayco' },
  { id: 'otro', etiqueta: 'Otro' },
];

export function etiquetaMetodoPago(id) {
  return METODOS_PAGO.find((m) => m.id === id)?.etiqueta || id || 'Efectivo';
}

export function nivelEsperaComanda(creadoEn, ahora = Date.now()) {
  const inicio = creadoEn instanceof Date ? creadoEn.getTime() : Date.parse(creadoEn);
  const referencia = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (!Number.isFinite(inicio) || !Number.isFinite(referencia)) {
    return { minutos: 0, nivel: 'verde', texto: 'Ahora' };
  }
  const minutos = Math.max(0, Math.floor((referencia - inicio) / 60000));
  const nivel = minutos >= 20 ? 'rojo' : minutos >= 10 ? 'ambar' : 'verde';
  const texto = minutos < 1 ? 'Ahora' : minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h ${minutos % 60} m`;
  return { minutos, nivel, texto };
}

export function resumenMesas(mesas) {
  if (!Array.isArray(mesas)) throw new TypeError('Las mesas deben ser una lista.');
  return mesas.reduce(
    (acc, mesa) => {
      acc.total += 1;
      acc.capacidadTotal += Number(mesa.capacidad) || 0;
      if (mesa.estado === 'disponible') acc.disponibles += 1;
      else if (mesa.estado === 'ocupada') acc.ocupadas += 1;
      else if (mesa.estado === 'reservada') acc.reservadas += 1;
      return acc;
    },
    { total: 0, disponibles: 0, ocupadas: 0, reservadas: 0, capacidadTotal: 0 },
  );
}

export function siguienteEstadoComanda(estadoActual) {
  const info = ESTADOS_COMANDA[estadoActual];
  if (!info || !info.siguiente) return null;
  return info.siguiente;
}

export function prepararComanda(items, datos = {}) {
  if (!Array.isArray(items) || !items.length) {
    throw new RangeError('Agregue al menos un producto a la comanda.');
  }
  const mesaNombre = datos.mesa_nombre?.trim() || 'Para llevar';
  const clienteNombre = datos.cliente_nombre?.trim() || 'Consumidor final';
  const clienteDocumento = datos.cliente_documento?.trim() || '222222222222';
  const detalles = items.map((item) => {
    const cantidad = Number(item.cantidad);
    const precio = Number(item.precio);
    if (!item.producto_id) throw new TypeError('Producto no válido en la comanda.');
    if (!Number.isInteger(cantidad) || cantidad < 1) throw new RangeError('La cantidad debe ser un entero positivo.');
    if (!Number.isFinite(precio) || precio < 0) throw new RangeError('El precio del producto no es válido.');
    return {
      producto_id: item.producto_id,
      producto_nombre: item.nombre,
      cantidad,
      precio_unitario: precio,
      subtotal: redondear(cantidad * precio),
    };
  });
  return {
    cabecera: {
      mesa_id: datos.mesa_id || null,
      mesa_nombre: mesaNombre,
      cliente_nombre: clienteNombre,
      cliente_documento: clienteDocumento,
      notas: datos.notas?.trim() || null,
      estado: 'pendiente',
    },
    detalles,
    totales: calcularTotales(items),
  };
}

export function comandaACarrito(comanda, productos) {
  if (!comanda || !Array.isArray(comanda.detalle_comanda) || !comanda.detalle_comanda.length) {
    throw new RangeError('La comanda no tiene productos para facturar.');
  }
  if (!Array.isArray(productos)) throw new TypeError('El catálogo de productos debe ser una lista.');
  return comanda.detalle_comanda.map((detalle) => {
    const producto = productos.find((p) => p.id === detalle.producto_id);
    if (!producto || !producto.activo) {
      throw new RangeError(`El producto "${detalle.producto_nombre}" ya no está disponible.`);
    }
    if (producto.stock < detalle.cantidad) {
      throw new RangeError(`Inventario insuficiente para "${producto.nombre}" (${producto.stock} und.).`);
    }
    return {
      producto_id: producto.id,
      nombre: producto.nombre,
      precio: Number(producto.precio),
      cantidad: Number(detalle.cantidad),
      stock: producto.stock,
    };
  });
}

export function calcularMetricasVentas(facturas) {
  if (!Array.isArray(facturas)) throw new TypeError('Las facturas deben ser una lista.');
  if (!facturas.length) {
    return { cantidad: 0, subtotal: 0, impuesto: 0, total: 0, ticketPromedio: 0 };
  }
  const acumulado = facturas.reduce(
    (acc, f) => ({
      subtotal: acc.subtotal + (Number(f.subtotal) || 0),
      impuesto: acc.impuesto + (Number(f.impuesto) || 0),
      total: acc.total + (Number(f.total) || 0),
    }),
    { subtotal: 0, impuesto: 0, total: 0 },
  );
  return {
    cantidad: facturas.length,
    subtotal: redondear(acumulado.subtotal),
    impuesto: redondear(acumulado.impuesto),
    total: redondear(acumulado.total),
    ticketPromedio: redondear(acumulado.total / facturas.length),
  };
}

export function productosMasVendidos(facturas, limite = 5) {
  if (!Array.isArray(facturas)) throw new TypeError('Las facturas deben ser una lista.');
  const mapa = new Map();
  for (const factura of facturas) {
    for (const item of factura.detalle_factura || []) {
      const clave = item.producto_id || item.producto_nombre;
      const actual = mapa.get(clave) || { nombre: item.producto_nombre, cantidad: 0, ingresos: 0 };
      actual.cantidad += Number(item.cantidad) || 0;
      actual.ingresos = redondear(actual.ingresos + (Number(item.subtotal) || 0));
      mapa.set(clave, actual);
    }
  }
  return [...mapa.values()]
    .sort((a, b) => b.cantidad - a.cantidad || b.ingresos - a.ingresos)
    .slice(0, limite);
}

export function productosBajoStock(productos, umbral = 5) {
  if (!Array.isArray(productos)) throw new TypeError('Los productos deben ser una lista.');
  return productos
    .filter((p) => p.activo !== false && Number(p.stock) <= umbral)
    .sort((a, b) => a.stock - b.stock);
}

function escaparCeldaCSV(valor) {
  const texto = String(valor ?? '');
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}

export function generarCSVFacturas(facturas) {
  if (!Array.isArray(facturas)) throw new TypeError('Las facturas deben ser una lista.');
  const encabezado = ['Numero', 'Fecha', 'Cliente', 'Documento', 'Subtotal', 'IVA', 'Total'].join(',');
  const filas = facturas.map((f) => [
    f.numero,
    f.creado_en,
    f.cliente_nombre,
    f.cliente_documento,
    redondear(f.subtotal),
    redondear(f.impuesto),
    redondear(f.total),
  ].map(escaparCeldaCSV).join(','));
  return [encabezado, ...filas].join('\n');
}

export const CATEGORIAS_CONTABLES = {
  ingreso: ['Ventas POS', 'Propinas', 'Domicilios', 'Eventos / Reservas', 'Aportes', 'Otros ingresos'],
  egreso: ['Insumos y cocina', 'Nómina', 'Arriendo', 'Servicios públicos', 'Mantenimiento', 'Otros gastos'],
};

export function calcularResumenContable(movimientos) {
  if (!Array.isArray(movimientos)) throw new TypeError('Los movimientos deben ser una lista.');
  const resumen = movimientos.reduce(
    (acc, mov) => {
      const monto = Number(mov.monto) || 0;
      if (mov.tipo === 'ingreso') {
        acc.ingresos = redondear(acc.ingresos + monto);
        acc.cantidadIngresos += 1;
      } else if (mov.tipo === 'egreso') {
        acc.egresos = redondear(acc.egresos + monto);
        acc.cantidadEgresos += 1;
      }
      return acc;
    },
    { ingresos: 0, egresos: 0, cantidadIngresos: 0, cantidadEgresos: 0 },
  );
  return {
    ...resumen,
    balance: redondear(resumen.ingresos - resumen.egresos),
    totalMovimientos: movimientos.length,
  };
}

export function calcularCuadrePorMetodo(movimientos) {
  if (!Array.isArray(movimientos)) throw new TypeError('Los movimientos deben ser una lista.');
  const mapa = new Map(
    METODOS_PAGO.map((m) => [m.id, { id: m.id, etiqueta: m.etiqueta, ingresos: 0, egresos: 0, neto: 0, cantidad: 0 }]),
  );
  for (const mov of movimientos) {
    const clave = mapa.has(mov.metodo_pago) ? mov.metodo_pago : 'otro';
    const fila = mapa.get(clave);
    const monto = Number(mov.monto) || 0;
    if (mov.tipo === 'ingreso') fila.ingresos = redondear(fila.ingresos + monto);
    else if (mov.tipo === 'egreso') fila.egresos = redondear(fila.egresos + monto);
    fila.neto = redondear(fila.ingresos - fila.egresos);
    fila.cantidad += 1;
  }
  return [...mapa.values()];
}

export function prepararMovimientoContable(datos = {}) {
  const tipo = datos.tipo;
  if (tipo !== 'ingreso' && tipo !== 'egreso') {
    throw new RangeError('El tipo de movimiento debe ser ingreso o egreso.');
  }
  const categoria = datos.categoria?.trim();
  const concepto = datos.concepto?.trim();
  const monto = redondear(datos.monto);
  if (!categoria || categoria.length < 2) throw new RangeError('La categoría contable es obligatoria.');
  if (!concepto || concepto.length < 2) throw new RangeError('El concepto es obligatorio.');
  if (!Number.isFinite(monto) || monto <= 0) throw new RangeError('El monto debe ser mayor que cero.');
  const metodos = METODOS_PAGO.map((m) => m.id);
  const metodoPago = metodos.includes(datos.metodo_pago) ? datos.metodo_pago : 'efectivo';
  return {
    tipo,
    categoria,
    concepto,
    monto,
    metodo_pago: metodoPago,
    referencia: datos.referencia?.trim() || null,
    notas: datos.notas?.trim() || null,
  };
}

export function generarCSVContabilidad(movimientos) {
  if (!Array.isArray(movimientos)) throw new TypeError('Los movimientos deben ser una lista.');
  const encabezado = ['Fecha', 'Tipo', 'Categoria', 'Concepto', 'Metodo', 'Referencia', 'Monto'].join(',');
  const filas = movimientos.map((m) => [
    m.fecha || m.creado_en,
    m.tipo,
    m.categoria,
    m.concepto,
    m.metodo_pago,
    m.referencia || '',
    redondear(m.monto),
  ].map(escaparCeldaCSV).join(','));
  return [encabezado, ...filas].join('\n');
}

export const TURNOS_MESERO = [
  { id: 'completo', etiqueta: 'Turno completo' },
  { id: 'mañana', etiqueta: 'Mañana' },
  { id: 'tarde', etiqueta: 'Tarde' },
  { id: 'noche', etiqueta: 'Noche' },
];

export function etiquetaTurnoMesero(id) {
  return TURNOS_MESERO.find((t) => t.id === id)?.etiqueta || 'Turno completo';
}

export function resumenMeseros(meseros) {
  if (!Array.isArray(meseros)) throw new TypeError('Los meseros deben ser una lista.');
  return meseros.reduce(
    (acc, m) => {
      acc.total += 1;
      if (m.activo === false) acc.inactivos += 1;
      else acc.activos += 1;
      return acc;
    },
    { total: 0, activos: 0, inactivos: 0 },
  );
}

export function prepararMesero(datos = {}) {
  const nombre = datos.nombre?.trim();
  const documento = datos.documento?.trim();
  if (!nombre || nombre.length < 2) throw new RangeError('El nombre del mesero es obligatorio.');
  if (!documento || documento.length < 3) throw new RangeError('El documento del mesero es obligatorio.');
  const turnosValidos = TURNOS_MESERO.map((t) => t.id);
  const turno = turnosValidos.includes(datos.turno) ? datos.turno : 'completo';
  return {
    nombre,
    documento,
    telefono: datos.telefono?.trim() || null,
    turno,
    zona: datos.zona?.trim() || null,
    activo: datos.activo === undefined ? true : Boolean(datos.activo === true || datos.activo === 'on'),
    notas: datos.notas?.trim() || null,
  };
}
