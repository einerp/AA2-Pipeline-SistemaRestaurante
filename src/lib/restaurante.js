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
  const cabecera = {
    mesa_id: datos.mesa_id || null,
    mesa_nombre: mesaNombre,
    cliente_nombre: clienteNombre,
    cliente_documento: clienteDocumento,
    notas: datos.notas?.trim() || null,
    estado: 'pendiente',
  };
  if (datos.mesero_id) {
    cabecera.mesero_id = datos.mesero_id;
    cabecera.mesero_nombre = datos.mesero_nombre?.trim() || null;
  }
  return {
    cabecera,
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
  const encabezado = ['Numero', 'Fecha', 'Cliente', 'Documento', 'MetodoPago', 'Referencia', 'Subtotal', 'IVA', 'Total'].join(',');
  const filas = facturas.map((f) => [
    f.numero,
    f.creado_en,
    f.cliente_nombre,
    f.cliente_documento,
    etiquetaMetodoPago(f.metodo_pago || 'efectivo'),
    f.referencia_pago || '',
    redondear(f.subtotal),
    redondear(f.impuesto),
    redondear(f.total),
  ].map(escaparCeldaCSV).join(','));
  return [encabezado, ...filas].join('\n');
}

export function reportePagosFacturas(facturas = [], filtroMetodo = 'todos', busqueda = '') {
  if (!Array.isArray(facturas)) throw new TypeError('Las facturas deben ser una lista.');
  const mapaMetodos = new Map(
    METODOS_PAGO.map((m) => [m.id, { id: m.id, etiqueta: m.etiqueta, cantidad: 0, total: 0 }]),
  );

  for (const f of facturas) {
    const clave = mapaMetodos.has(f.metodo_pago) ? f.metodo_pago : (f.metodo_pago ? 'otro' : 'efectivo');
    const fila = mapaMetodos.get(clave);
    fila.cantidad += 1;
    fila.total = redondear(fila.total + (Number(f.total) || 0));
  }

  const query = String(busqueda || '').trim().toLowerCase();
  const registros = facturas
    .filter((f) => {
      const metodo = mapaMetodos.has(f.metodo_pago) ? f.metodo_pago : (f.metodo_pago ? 'otro' : 'efectivo');
      const coincideMetodo = !filtroMetodo || filtroMetodo === 'todos' || metodo === filtroMetodo;
      if (!coincideMetodo) return false;
      if (!query) return true;
      const texto = `${f.numero ?? ''} ${f.cliente_nombre || ''} ${f.cliente_documento || ''} ${f.referencia_pago || ''}`.toLowerCase();
      return texto.includes(query);
    })
    .map((f) => {
      const metodoId = mapaMetodos.has(f.metodo_pago) ? f.metodo_pago : (f.metodo_pago ? 'otro' : 'efectivo');
      return {
        id: f.id,
        numero: f.numero,
        creado_en: f.creado_en,
        cliente_nombre: f.cliente_nombre || 'Consumidor final',
        cliente_documento: f.cliente_documento || '222222222222',
        metodo_pago: metodoId,
        metodo_etiqueta: etiquetaMetodoPago(metodoId),
        referencia_pago: f.referencia_pago || '',
        impuesto: redondear(f.impuesto || 0),
        total: redondear(f.total || 0),
      };
    });

  return {
    resumenPorMetodo: [...mapaMetodos.values()],
    registros,
  };
}

export const CATEGORIAS_CONTABLES = {
  ingreso: ['Ventas POS', 'Propinas', 'Domicilios', 'Eventos / Reservas', 'Aportes', 'Otros ingresos'],
  egreso: ['Insumos y cocina', 'Nómina', 'Pago de impuestos', 'Arriendo', 'Servicios públicos', 'Mantenimiento', 'Otros gastos'],
};

export function calcularImpuestosPorPagar(facturas = [], movimientos = []) {
  if (!Array.isArray(facturas)) throw new TypeError('Las facturas deben ser una lista.');
  if (!Array.isArray(movimientos)) throw new TypeError('Los movimientos deben ser una lista.');

  const impuestoRecaudado = redondear(
    facturas.reduce((suma, f) => suma + (Number(f.impuesto) || 0), 0),
  );
  const facturasConImpuesto = facturas.filter((f) => Number(f.impuesto) > 0).length;
  const impuestoPagado = redondear(
    movimientos
      .filter((m) => m.tipo === 'egreso' && /impuesto/i.test(String(m.categoria || '')))
      .reduce((suma, m) => suma + (Number(m.monto) || 0), 0),
  );
  const impuestoPorPagar = redondear(Math.max(0, impuestoRecaudado - impuestoPagado));

  return {
    impuestoRecaudado,
    impuestoPagado,
    impuestoPorPagar,
    facturasConImpuesto,
  };
}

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

export const TIPOS_REGLA_COMISION = [
  { id: 'porcentaje', etiqueta: 'Porcentaje de venta (%)' },
  { id: 'categoria_producto', etiqueta: 'Por categoría del menú' },
  { id: 'categoria_precio', etiqueta: 'Por categoría de precio (rango)' },
];

export const MODOS_VALOR_COMISION = [
  { id: 'porcentaje', etiqueta: 'Porcentaje (%)' },
  { id: 'fijo', etiqueta: 'Valor fijo ($ COP)' },
];

export function etiquetaTipoReglaComision(id) {
  if (id === 'manual') return 'Asignación manual';
  return TIPOS_REGLA_COMISION.find((t) => t.id === id)?.etiqueta || 'Porcentaje de venta (%)';
}

export function prepararReglaComision(datos = {}) {
  const tipoValido = TIPOS_REGLA_COMISION.some((t) => t.id === datos.tipo);
  const tipo = tipoValido ? datos.tipo : 'porcentaje';
  const modoValor = tipo === 'porcentaje'
    ? 'porcentaje'
    : (datos.modo_valor === 'fijo' ? 'fijo' : 'porcentaje');
  const valor = redondear(datos.valor);
  if (!Number.isFinite(valor) || valor <= 0) {
    throw new RangeError('El valor de la comisión debe ser mayor que cero.');
  }
  if (modoValor === 'porcentaje' && valor > 100) {
    throw new RangeError('El porcentaje de comisión no puede superar el 100%.');
  }

  let categoriaId = null;
  let precioMin = 0;
  let precioMax = null;

  if (tipo === 'categoria_producto') {
    categoriaId = datos.categoria_id?.trim() || null;
    if (!categoriaId) throw new RangeError('Seleccione una categoría del menú para la regla.');
  }
  if (tipo === 'categoria_precio') {
    precioMin = datos.precio_min === '' || datos.precio_min === undefined || datos.precio_min === null
      ? 0
      : redondear(datos.precio_min);
    if (!Number.isFinite(precioMin) || precioMin < 0) {
      throw new RangeError('El precio mínimo debe ser cero o mayor.');
    }
    const maxVacio = datos.precio_max === '' || datos.precio_max === undefined || datos.precio_max === null;
    precioMax = maxVacio ? null : redondear(datos.precio_max);
    if (precioMax !== null && (!Number.isFinite(precioMax) || precioMax < precioMin)) {
      throw new RangeError('El precio máximo debe ser mayor o igual al precio mínimo.');
    }
  }

  const nombreBruto = datos.nombre?.trim();
  if (nombreBruto !== undefined && nombreBruto.length > 0 && nombreBruto.length < 2) {
    throw new RangeError('El nombre de la regla debe tener al menos 2 caracteres.');
  }
  const nombreDefault = tipo === 'categoria_producto'
    ? 'Comisión por categoría'
    : tipo === 'categoria_precio'
      ? 'Comisión por categoría de precio'
      : `Comisión ${valor}%`;

  return {
    nombre: nombreBruto || nombreDefault,
    mesero_id: datos.mesero_id?.trim() || null,
    tipo,
    modo_valor: modoValor,
    valor,
    categoria_id: categoriaId,
    precio_min: precioMin,
    precio_max: precioMax,
    activa: datos.activa === undefined ? true : Boolean(datos.activa === true || datos.activa === 'on'),
  };
}

export function calcularComisionVenta({ mesero, factura = {}, itemsFactura = [], productos = [], reglas = [] } = {}) {
  const baseItems = redondear(itemsFactura.reduce((suma, item) => {
    const sub = item.subtotal !== undefined
      ? Number(item.subtotal)
      : (Number(item.precio_unitario ?? item.precio) || 0) * (Number(item.cantidad) || 0);
    return suma + (Number.isFinite(sub) ? sub : 0);
  }, 0));
  const subtotalBruto = factura?.subtotal !== undefined ? Number(factura.subtotal) : baseItems;
  const descuento = Number(factura?.descuento) || 0;
  const baseCalculo = redondear(Math.max(0, (Number.isFinite(subtotalBruto) ? subtotalBruto : 0) - descuento));

  const vacio = {
    monto: 0,
    base_calculo: baseCalculo,
    porcentaje: 0,
    tipo: 'porcentaje',
    regla_id: null,
    regla_nombre: null,
  };

  if (!mesero?.id || baseCalculo <= 0 || !Array.isArray(reglas) || !reglas.length) {
    return vacio;
  }

  const activas = reglas.filter((r) => r.activa !== false);
  const especificas = activas.filter((r) => r.mesero_id === mesero.id);
  const generales = activas.filter((r) => !r.mesero_id);
  const pool = especificas.length ? especificas : generales;
  if (!pool.length) return vacio;

  const productosMap = new Map((productos || []).map((p) => [p.id, p]));
  const reglasCategoria = pool.filter((r) => r.tipo === 'categoria_producto' && r.categoria_id);
  const reglasPrecio = pool
    .filter((r) => r.tipo === 'categoria_precio')
    .sort((a, b) => (Number(b.precio_min) || 0) - (Number(a.precio_min) || 0));
  const reglasPorcentaje = pool.filter((r) => r.tipo === 'porcentaje');

  let montoTotal = 0;
  let baseCubierta = 0;
  let reglaPrincipal = null;
  const reglasUsadas = new Set();

  if (reglasCategoria.length && itemsFactura.length) {
    for (const item of itemsFactura) {
      const producto = productosMap.get(item.producto_id);
      const categoriaId = item.categoria_id || producto?.categoria_id || null;
      const reglaCat = reglasCategoria.find((r) => r.categoria_id === categoriaId);
      if (!reglaCat) continue;
      const cantidad = Number(item.cantidad) || 1;
      const itemSub = redondear(
        item.subtotal !== undefined
          ? Number(item.subtotal)
          : (Number(item.precio_unitario ?? item.precio ?? producto?.precio) || 0) * cantidad,
      );
      const comisionItem = reglaCat.modo_valor === 'fijo'
        ? redondear(cantidad * Number(reglaCat.valor))
        : redondear(itemSub * (Number(reglaCat.valor) / 100));
      montoTotal = redondear(montoTotal + comisionItem);
      baseCubierta = redondear(baseCubierta + itemSub);
      reglaPrincipal = reglaPrincipal || reglaCat;
      reglasUsadas.add(reglaCat.nombre);
    }
  }

  const baseRestante = redondear(Math.max(0, baseCalculo - baseCubierta));
  if (baseRestante > 0) {
    const reglaPrecio = reglasPrecio.find((r) => {
      const min = Number(r.precio_min) || 0;
      const max = r.precio_max === null || r.precio_max === undefined ? Infinity : Number(r.precio_max);
      return baseCalculo >= min && baseCalculo <= max;
    });

    const reglaFallback = reglaPrecio || reglasPorcentaje[0] || null;
    if (reglaFallback) {
      const comisionResto = reglaFallback.modo_valor === 'fijo'
        ? redondear(Number(reglaFallback.valor))
        : redondear(baseRestante * (Number(reglaFallback.valor) / 100));
      montoTotal = redondear(montoTotal + comisionResto);
      if (!reglaPrincipal) reglaPrincipal = reglaFallback;
      reglasUsadas.add(reglaFallback.nombre);
    }
  }

  if (montoTotal <= 0 && !reglaPrincipal) return vacio;

  const porcentajeEfectivo = baseCalculo > 0 ? redondear((montoTotal / baseCalculo) * 100) : 0;
  return {
    monto: redondear(montoTotal),
    base_calculo: baseCalculo,
    porcentaje: porcentajeEfectivo,
    tipo: reglaPrincipal?.tipo || 'porcentaje',
    regla_id: reglaPrincipal?.id || null,
    regla_nombre: reglasUsadas.size > 1 ? [...reglasUsadas].join(' + ') : (reglaPrincipal?.nombre || null),
  };
}

export function prepararComisionManual(datos = {}) {
  const meseroId = datos.mesero_id?.trim();
  const meseroNombre = datos.mesero_nombre?.trim();
  if (!meseroId || !meseroNombre || meseroNombre.length < 2) {
    throw new RangeError('Seleccione el mesero para asignar la comisión.');
  }
  const baseCalculo = datos.base_calculo === '' || datos.base_calculo === undefined || datos.base_calculo === null
    ? 0
    : redondear(datos.base_calculo);
  const porcentaje = datos.porcentaje === '' || datos.porcentaje === undefined || datos.porcentaje === null
    ? 0
    : redondear(datos.porcentaje);
  const monto = redondear(datos.monto);
  if (!Number.isFinite(baseCalculo) || baseCalculo < 0) throw new RangeError('La base de venta no es válida.');
  if (!Number.isFinite(porcentaje) || porcentaje < 0) throw new RangeError('El porcentaje no es válido.');
  if (!Number.isFinite(monto) || monto <= 0) throw new RangeError('El monto de comisión debe ser mayor que cero.');

  const tiposValidos = ['porcentaje', 'categoria_producto', 'categoria_precio', 'manual'];
  const tipo = tiposValidos.includes(datos.tipo) ? datos.tipo : 'manual';
  const estado = datos.estado === 'pagada' ? 'pagada' : 'pendiente';
  return {
    mesero_id: meseroId,
    mesero_nombre: meseroNombre,
    factura_id: datos.factura_id?.trim() || null,
    factura_numero: datos.factura_numero ? Number(datos.factura_numero) : null,
    regla_id: datos.regla_id?.trim() || null,
    regla_nombre: datos.regla_nombre?.trim() || null,
    tipo,
    base_calculo: baseCalculo,
    porcentaje,
    monto,
    estado,
    notas: datos.notas?.trim() || null,
    pagado_en: estado === 'pagada' ? (datos.pagado_en || new Date().toISOString()) : null,
  };
}

export function resumenComisiones(comisiones = [], meseros = []) {
  if (!Array.isArray(comisiones)) throw new TypeError('Las comisiones deben ser una lista.');
  const mapa = new Map();
  for (const m of meseros || []) {
    mapa.set(m.id, {
      mesero_id: m.id,
      mesero_nombre: m.nombre,
      pendiente: 0,
      pagada: 0,
      total: 0,
      ventasBase: 0,
      cantidad: 0,
    });
  }

  let totalPendiente = 0;
  let totalPagada = 0;
  let cantidadPendientes = 0;
  let cantidadPagadas = 0;

  for (const c of comisiones) {
    const monto = Number(c.monto) || 0;
    const base = Number(c.base_calculo) || 0;
    const clave = c.mesero_id || c.mesero_nombre || 'sin-mesero';
    if (!mapa.has(clave)) {
      mapa.set(clave, {
        mesero_id: c.mesero_id || null,
        mesero_nombre: c.mesero_nombre || 'Mesero',
        pendiente: 0,
        pagada: 0,
        total: 0,
        ventasBase: 0,
        cantidad: 0,
      });
    }
    const fila = mapa.get(clave);
    fila.total = redondear(fila.total + monto);
    fila.ventasBase = redondear(fila.ventasBase + base);
    fila.cantidad += 1;

    if (c.estado === 'pagada') {
      totalPagada = redondear(totalPagada + monto);
      fila.pagada = redondear(fila.pagada + monto);
      cantidadPagadas += 1;
    } else {
      totalPendiente = redondear(totalPendiente + monto);
      fila.pendiente = redondear(fila.pendiente + monto);
      cantidadPendientes += 1;
    }
  }

  const porMesero = [...mapa.values()].sort((a, b) => b.total - a.total || a.mesero_nombre.localeCompare(b.mesero_nombre));
  return {
    totalPendiente,
    totalPagada,
    totalGeneral: redondear(totalPendiente + totalPagada),
    cantidadPendientes,
    cantidadPagadas,
    totalRegistros: comisiones.length,
    porMesero,
  };
}

export function generarCSVComisiones(comisiones) {
  if (!Array.isArray(comisiones)) throw new TypeError('Las comisiones deben ser una lista.');
  const encabezado = ['Fecha', 'Mesero', 'Factura', 'Tipo', 'Regla', 'BaseVenta', 'Porcentaje', 'Comision', 'Estado'].join(',');
  const filas = comisiones.map((c) => [
    c.creado_en || '',
    c.mesero_nombre || '',
    c.factura_numero ? `#${c.factura_numero}` : 'Manual',
    etiquetaTipoReglaComision(c.tipo),
    c.regla_nombre || '',
    redondear(c.base_calculo || 0),
    redondear(c.porcentaje || 0),
    redondear(c.monto || 0),
    c.estado || 'pendiente',
  ].map(escaparCeldaCSV).join(','));
  return [encabezado, ...filas].join('\n');
}
