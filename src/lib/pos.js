export const TASA_IMPUESTO = 0.08;
export const METODOS_PAGO_POS = ['efectivo', 'transferencia', 'tarjeta', 'wompi', 'epayco', 'otro'];

export function redondear(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

export function calcularTotales(carrito, tasa = TASA_IMPUESTO) {
  if (!Array.isArray(carrito)) throw new TypeError('El carrito debe ser una lista.');
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1) throw new RangeError('La tasa de impuesto no es válida.');
  const subtotal = redondear(carrito.reduce((suma, item) => {
    const cantidad = Number(item.cantidad);
    const precio = Number(item.precio);
    if (!Number.isInteger(cantidad) || cantidad < 1) throw new RangeError('La cantidad debe ser un entero positivo.');
    if (!Number.isFinite(precio) || precio < 0) throw new RangeError('El precio no es válido.');
    return suma + cantidad * precio;
  }, 0));
  const impuesto = redondear(subtotal * tasa);
  return { subtotal, impuesto, total: redondear(subtotal + impuesto) };
}

export function agregarAlCarrito(carrito, producto) {
  if (!producto?.id || !Number.isFinite(Number(producto.precio))) throw new TypeError('Producto no válido.');
  if (!Number.isInteger(producto.stock) || producto.stock < 1) throw new RangeError('No hay unidades disponibles.');
  const existente = carrito.find((item) => item.producto_id === producto.id);
  if (existente) {
    if (existente.cantidad >= producto.stock) throw new RangeError('La cantidad supera el inventario disponible.');
    return carrito.map((item) => item.producto_id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item);
  }
  return [...carrito, { producto_id: producto.id, nombre: producto.nombre, precio: Number(producto.precio), cantidad: 1, stock: producto.stock }];
}

export function cambiarCantidad(carrito, productoId, delta) {
  return carrito.flatMap((item) => {
    if (item.producto_id !== productoId) return [item];
    const cantidad = item.cantidad + delta;
    if (cantidad > item.stock) throw new RangeError('La cantidad supera el inventario disponible.');
    return cantidad > 0 ? [{ ...item, cantidad }] : [];
  });
}

export function calcularResumenCobro(carrito, opciones = {}, tasa = TASA_IMPUESTO) {
  const { subtotal } = calcularTotales(carrito, tasa);
  const descuentoRaw = Number(opciones.descuento ?? 0);
  const propinaRaw = Number(opciones.propina ?? 0);
  if (!Number.isFinite(descuentoRaw) || descuentoRaw < 0) throw new RangeError('El descuento no es válido.');
  if (!Number.isFinite(propinaRaw) || propinaRaw < 0) throw new RangeError('La propina no es válida.');
  const descuento = Math.min(redondear(descuentoRaw), subtotal);
  const base = redondear(subtotal - descuento);
  const impuesto = redondear(base * tasa);
  const propina = redondear(propinaRaw);
  const total = redondear(base + impuesto + propina);
  return { subtotal, descuento, base, impuesto, propina, total };
}

export function calcularCambio(total, montoRecibido) {
  const totalNum = redondear(total);
  if (!Number.isFinite(totalNum) || totalNum < 0) throw new RangeError('El total no es válido.');
  if (montoRecibido === '' || montoRecibido === null || montoRecibido === undefined) {
    return { recibido: 0, cambio: 0, faltante: totalNum };
  }
  const recibido = redondear(montoRecibido);
  if (!Number.isFinite(recibido) || recibido < 0) throw new RangeError('El monto recibido no es válido.');
  const diferencia = redondear(recibido - totalNum);
  return {
    recibido,
    cambio: diferencia > 0 ? diferencia : 0,
    faltante: diferencia < 0 ? Math.abs(diferencia) : 0,
  };
}

export function formatoCOP(valor) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(valor) || 0);
}

export function prepararFactura(carrito, cliente, tasa = TASA_IMPUESTO) {
  if (!carrito.length) throw new RangeError('Agregue al menos un producto.');
  const nombre = cliente?.nombre?.trim();
  if (!nombre || nombre.length < 2) throw new RangeError('Ingrese el nombre del cliente.');
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1) throw new RangeError('La tasa de impuesto no es válida.');
  const resumen = calcularResumenCobro(carrito, {
    descuento: cliente?.descuento ?? 0,
    propina: cliente?.propina ?? 0,
  }, tasa);
  const metodoRaw = String(cliente?.metodo_pago || 'efectivo').trim().toLowerCase();
  const metodoPago = METODOS_PAGO_POS.includes(metodoRaw) ? metodoRaw : 'efectivo';
  const referencia = cliente?.referencia_pago?.trim() || null;
  const payload = {
    p_cliente_nombre: nombre,
    p_cliente_documento: cliente?.documento?.trim() || '222222222222',
    p_items: carrito.map(({ producto_id, cantidad }) => ({ producto_id, cantidad })),
    p_metodo_pago: metodoPago,
    p_descuento: resumen.descuento,
    p_propina: resumen.propina,
    p_referencia_pago: referencia,
  };
  if (tasa !== TASA_IMPUESTO) {
    payload.p_tasa_impuesto = tasa;
  }
  return payload;
}

export function generarTextoWhatsAppFactura(factura, opciones = {}) {
  if (!factura || typeof factura !== 'object') {
    throw new TypeError('La factura no es válida.');
  }
  const negocio = opciones.negocio?.trim() || 'Mesa Lista';
  const nit = opciones.nit?.trim() || '';
  const direccion = opciones.direccion?.trim() || '';
  const telefonoEmpresa = opciones.telefonoEmpresa?.trim() || '';
  const prefijo = opciones.prefijo?.trim() ?? '#';
  const impuestoEtiqueta = opciones.impuestoEtiqueta?.trim() || 'IVA (8 %)';
  const metodo = opciones.metodoEtiqueta?.trim() || factura.metodo_pago || 'Efectivo';
  const detalles = Array.isArray(factura.detalle_factura) ? factura.detalle_factura : [];
  const descuento = Number(factura.descuento || 0);
  const impuesto = Number(factura.impuesto || 0);
  const propina = Number(factura.propina || 0);

  const lineas = [
    `*${negocio} · Factura ${prefijo}${factura.numero ?? ''}*`,
  ];
  if (nit) lineas.push(`NIT: ${nit}`);
  if (direccion) lineas.push(`Dir: ${direccion}`);
  if (telefonoEmpresa) lineas.push(`Tel: ${telefonoEmpresa}`);
  lineas.push(
    `Cliente: ${factura.cliente_nombre || 'Consumidor final'}`,
    `Cédula/NIT: ${factura.cliente_documento || '222222222222'}`,
    `Forma de pago: ${metodo}${factura.referencia_pago ? ` (Ref. ${factura.referencia_pago})` : ''}`,
    '',
    '*Detalle:*',
    ...detalles.map((d) => `• ${d.cantidad}x ${d.producto_nombre}: ${formatoCOP(d.subtotal)}`),
    '',
    `Subtotal: ${formatoCOP(factura.subtotal)}`,
  );
  if (descuento > 0) lineas.push(`Descuento: -${formatoCOP(descuento)}`);
  if (impuesto > 0) lineas.push(`${impuestoEtiqueta}: ${formatoCOP(impuesto)}`);
  if (propina > 0) lineas.push(`Propina: +${formatoCOP(propina)}`);
  lineas.push(`*Total: ${formatoCOP(factura.total)}*`);
  lineas.push('', opciones.mensajePie?.trim() || '¡Gracias por su preferencia!');
  return lineas.join('\n');
}

export function urlWhatsAppFactura(factura, opciones = {}) {
  const texto = generarTextoWhatsAppFactura(factura, opciones);
  let digitos = String(opciones.telefono || '').replace(/\D+/g, '');
  if (digitos.length === 10 && digitos.startsWith('3')) {
    digitos = `57${digitos}`;
  }
  const base = digitos ? `https://wa.me/${digitos}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(texto)}`;
}
