import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarAlCarrito,
  calcularCambio,
  calcularResumenCobro,
  calcularTotales,
  cambiarCantidad,
  formatoCOP,
  generarTextoWhatsAppFactura,
  prepararFactura,
  urlWhatsAppFactura,
} from '../../src/lib/pos.js';

const producto = { id: 'p1', nombre: 'Sopa del día', precio: 12000, stock: 3 };

test('agrega un producto nuevo al carrito', () => {
  const carrito = agregarAlCarrito([], producto);
  assert.equal(carrito.length, 1);
  assert.equal(carrito[0].cantidad, 1);
});

test('acumula cantidades sin mutar el carrito original', () => {
  const inicial = agregarAlCarrito([], producto);
  const resultado = agregarAlCarrito(inicial, producto);
  assert.equal(resultado[0].cantidad, 2);
  assert.equal(inicial[0].cantidad, 1);
});

test('impide vender más unidades que el inventario', () => {
  let carrito = agregarAlCarrito([], producto);
  carrito = agregarAlCarrito(carrito, producto);
  carrito = agregarAlCarrito(carrito, producto);
  assert.throws(() => agregarAlCarrito(carrito, producto), /inventario/);
});

test('elimina el artículo cuando la cantidad llega a cero', () => {
  const carrito = agregarAlCarrito([], producto);
  assert.deepEqual(cambiarCantidad(carrito, 'p1', -1), []);
});

test('calcula subtotal, impuesto y total con redondeo monetario', () => {
  const totales = calcularTotales([{ cantidad: 2, precio: 12500.25 }]);
  assert.deepEqual(totales, { subtotal: 25000.5, impuesto: 2000.04, total: 27000.54 });
});

test('el carrito vacío tiene totales en cero', () => {
  assert.deepEqual(calcularTotales([]), { subtotal: 0, impuesto: 0, total: 0 });
});

test('rechaza cantidades y precios inválidos', () => {
  assert.throws(() => calcularTotales([{ cantidad: 0, precio: 1000 }]), /cantidad/);
  assert.throws(() => calcularTotales([{ cantidad: 1, precio: -5 }]), /precio/);
});

test('prepara el payload de factura para la función transaccional', () => {
  const carrito = agregarAlCarrito([], producto);
  const payload = prepararFactura(carrito, { nombre: 'Cliente de prueba', documento: '123' });
  assert.equal(payload.p_cliente_nombre, 'Cliente de prueba');
  assert.equal(payload.p_items[0].producto_id, 'p1');
});

test('exige productos y nombre del cliente para facturar', () => {
  assert.throws(() => prepararFactura([], { nombre: 'Cliente' }), /producto/);
  assert.throws(() => prepararFactura([{}], { nombre: '' }), /nombre/);
});

test('presenta valores en pesos colombianos', () => {
  assert.match(formatoCOP(12000), /12\.000/);
});

test('calcula resumen de cobro con descuento, IVA y propina', () => {
  const resumen = calcularResumenCobro(
    [{ cantidad: 2, precio: 25000 }],
    { descuento: 10000, propina: 5000 },
  );
  assert.deepEqual(resumen, {
    subtotal: 50000,
    descuento: 10000,
    base: 40000,
    impuesto: 3200,
    propina: 5000,
    total: 48200,
  });
  assert.throws(() => calcularResumenCobro([{ cantidad: 1, precio: 1000 }], { descuento: -1 }), /descuento/);
  assert.throws(() => calcularResumenCobro([{ cantidad: 1, precio: 1000 }], { propina: -5 }), /propina/);
});

test('calcula cambio y faltante en pagos en efectivo', () => {
  assert.deepEqual(calcularCambio(48200, 50000), { recibido: 50000, cambio: 1800, faltante: 0 });
  assert.deepEqual(calcularCambio(48200, 40000), { recibido: 40000, cambio: 0, faltante: 8200 });
  assert.deepEqual(calcularCambio(48200, ''), { recibido: 0, cambio: 0, faltante: 48200 });
});

test('prepara factura con método de pago digital, descuento, propina y referencia', () => {
  const carrito = agregarAlCarrito([], producto);
  const payload = prepararFactura(carrito, {
    nombre: 'Laura',
    documento: '999',
    metodo_pago: 'wompi',
    descuento: 2000,
    propina: 1500,
    referencia_pago: 'WMP-8891',
  });
  assert.equal(payload.p_metodo_pago, 'wompi');
  assert.equal(payload.p_descuento, 2000);
  assert.equal(payload.p_propina, 1500);
  assert.equal(payload.p_referencia_pago, 'WMP-8891');
  assert.equal(payload.p_tasa_impuesto, undefined);

  const sinImpuesto = prepararFactura(carrito, { nombre: 'Laura' }, 0);
  assert.equal(sinImpuesto.p_tasa_impuesto, 0);
});

test('genera texto y enlace de WhatsApp para factura POS', () => {
  const factura = {
    numero: 15,
    cliente_nombre: 'Carlos Pérez',
    cliente_documento: '1030555666',
    metodo_pago: 'wompi',
    referencia_pago: 'WMP-44',
    subtotal: 28000,
    descuento: 2000,
    impuesto: 2080,
    propina: 3000,
    total: 31080,
    detalle_factura: [{ cantidad: 1, producto_nombre: 'Bandeja paisa', subtotal: 28000 }],
  };
  const texto = generarTextoWhatsAppFactura(factura, {
    negocio: 'El Rancho',
    nit: '901846396',
    direccion: 'Cra 15 # 24-10',
    telefonoEmpresa: '3001112233',
    prefijo: 'FV',
    impuestoEtiqueta: 'IMP CONSUMO 8%',
    metodoEtiqueta: 'Wompi',
  });
  assert.match(texto, /\*El Rancho · Factura FV15\*/);
  assert.match(texto, /NIT: 901846396/);
  assert.match(texto, /Dir: Cra 15 # 24-10/);
  assert.match(texto, /Tel: 3001112233/);
  assert.match(texto, /IMP CONSUMO 8%/);
  assert.match(texto, /Bandeja paisa/);
  assert.match(texto, /Descuento: -/);
  assert.match(texto, /Propina: \+/);

  const sinImp = generarTextoWhatsAppFactura({ ...factura, impuesto: 0, total: 29000 }, { negocio: 'El Rancho' });
  assert.doesNotMatch(sinImp, /IVA|IMP/);

  const urlConTel = urlWhatsAppFactura(factura, { telefono: '300 123 4567' });
  assert.match(urlConTel, /^https:\/\/wa\.me\/573001234567\?text=/);

  const urlSinTel = urlWhatsAppFactura(factura);
  assert.match(urlSinTel, /^https:\/\/wa\.me\/\?text=/);
});
