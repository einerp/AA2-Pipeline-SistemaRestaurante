import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularImpuestosPorPagar,
  calcularMetricasVentas,
  calcularResumenContable,
  comandaACarrito,
  generarCSVContabilidad,
  generarCSVFacturas,
  prepararComanda,
  prepararMovimientoContable,
  productosBajoStock,
  productosMasVendidos,
  reportePagosFacturas,
  resumenMesas,
  siguienteEstadoComanda,
} from '../../src/lib/restaurante.js';

test('resume estados y capacidad de las mesas', () => {
  const resumen = resumenMesas([
    { nombre: 'Mesa 1', capacidad: 4, estado: 'disponible' },
    { nombre: 'Mesa 2', capacidad: 6, estado: 'ocupada' },
    { nombre: 'Mesa 3', capacidad: 2, estado: 'reservada' },
  ]);
  assert.deepEqual(resumen, {
    total: 3,
    disponibles: 1,
    ocupadas: 1,
    reservadas: 1,
    capacidadTotal: 12,
  });
});

test('avanza estados válidos de comanda y detiene en terminales', () => {
  assert.equal(siguienteEstadoComanda('pendiente'), 'en_preparacion');
  assert.equal(siguienteEstadoComanda('en_preparacion'), 'listo');
  assert.equal(siguienteEstadoComanda('listo'), 'entregado');
  assert.equal(siguienteEstadoComanda('entregado'), null);
  assert.equal(siguienteEstadoComanda('facturada'), null);
});

test('prepara comanda con cabecera, detalles y totales', () => {
  const comanda = prepararComanda(
    [{ producto_id: 'p1', nombre: 'Bandeja paisa', precio: 28000, cantidad: 2 }],
    { mesa_id: 'm1', mesa_nombre: 'Mesa 1', cliente_nombre: 'Ana', notas: 'Sin huevo' },
  );
  assert.equal(comanda.cabecera.mesa_nombre, 'Mesa 1');
  assert.equal(comanda.cabecera.estado, 'pendiente');
  assert.equal(comanda.detalles[0].subtotal, 56000);
  assert.equal(comanda.totales.subtotal, 56000);
});

test('rechaza comandas vacías', () => {
  assert.throws(() => prepararComanda([]), /producto/);
});

test('convierte comanda al carrito validando stock y disponibilidad', () => {
  const productos = [{ id: 'p1', nombre: 'Limonada', precio: 8000, stock: 5, activo: true }];
  const carrito = comandaACarrito({ detalle_comanda: [{ producto_id: 'p1', producto_nombre: 'Limonada', cantidad: 2 }] }, productos);
  assert.equal(carrito.length, 1);
  assert.equal(carrito[0].cantidad, 2);
  assert.throws(() => comandaACarrito({ detalle_comanda: [{ producto_id: 'p1', producto_nombre: 'Limonada', cantidad: 10 }] }, productos), /Inventario/);
});

test('calcula métricas de ventas, top productos y bajo stock', () => {
  const facturas = [
    { numero: 1, creado_en: '2026-12-01T12:00:00Z', cliente_nombre: 'A', cliente_documento: '1', subtotal: 10000, impuesto: 800, total: 10800, detalle_factura: [{ producto_id: 'p1', producto_nombre: 'Sopa', cantidad: 2, subtotal: 10000 }] },
    { numero: 2, creado_en: '2026-12-01T13:00:00Z', cliente_nombre: 'B', cliente_documento: '2', subtotal: 20000, impuesto: 1600, total: 21600, detalle_factura: [{ producto_id: 'p2', producto_nombre: 'Café', cantidad: 4, subtotal: 20000 }] },
  ];
  assert.deepEqual(calcularMetricasVentas(facturas), {
    cantidad: 2,
    subtotal: 30000,
    impuesto: 2400,
    total: 32400,
    ticketPromedio: 16200,
  });
  const top = productosMasVendidos(facturas, 1);
  assert.equal(top[0].nombre, 'Café');
  assert.equal(top[0].cantidad, 4);

  const bajos = productosBajoStock([
    { nombre: 'Sopa', stock: 3, activo: true },
    { nombre: 'Jugo', stock: 12, activo: true },
    { nombre: 'Postre', stock: 1, activo: false },
  ], 5);
  assert.equal(bajos.length, 1);
  assert.equal(bajos[0].nombre, 'Sopa');
});

test('genera CSV de facturas protegiendo fórmulas', () => {
  const csv = generarCSVFacturas([
    { numero: 1, creado_en: '2026-12-01', cliente_nombre: '=CMD()', cliente_documento: '123', subtotal: 1000, impuesto: 80, total: 1080 },
  ]);
  const lineas = csv.split('\n');
  assert.equal(lineas.length, 2);
  assert.match(lineas[1], /"'=CMD\(\)"/);
});

test('calcula resumen contable y valida movimientos', () => {
  const resumen = calcularResumenContable([
    { tipo: 'ingreso', monto: 120000 },
    { tipo: 'egreso', monto: 45000 },
    { tipo: 'ingreso', monto: 10000 },
  ]);
  assert.deepEqual(resumen, {
    ingresos: 130000,
    egresos: 45000,
    cantidadIngresos: 2,
    cantidadEgresos: 1,
    balance: 85000,
    totalMovimientos: 3,
  });

  const mov = prepararMovimientoContable({
    tipo: 'egreso',
    categoria: 'Insumos y cocina',
    concepto: 'Compra de arroz y aceite',
    monto: '35000',
    metodo_pago: 'transferencia',
  });
  assert.equal(mov.monto, 35000);
  assert.equal(mov.metodo_pago, 'transferencia');
  assert.throws(() => prepararMovimientoContable({ tipo: 'otro', categoria: 'X', concepto: 'Y', monto: 100 }), /ingreso o egreso/);
  assert.throws(() => prepararMovimientoContable({ tipo: 'egreso', categoria: 'Insumos', concepto: 'Compra', monto: 0 }), /mayor que cero/);

  const csv = generarCSVContabilidad([{ fecha: '2026-12-01', ...mov }]);
  assert.equal(csv.split('\n').length, 2);
});

test('calcula impuestos por pagar frente a egresos registrados', () => {
  const impuestos = calcularImpuestosPorPagar(
    [
      { numero: 1, impuesto: 8000 },
      { numero: 2, impuesto: 4000 },
      { numero: 3, impuesto: 0 },
    ],
    [
      { tipo: 'egreso', categoria: 'Insumos y cocina', monto: 20000 },
      { tipo: 'egreso', categoria: 'Pago de impuestos', monto: 5000 },
    ],
  );
  assert.deepEqual(impuestos, {
    impuestoRecaudado: 12000,
    impuestoPagado: 5000,
    impuestoPorPagar: 7000,
    facturasConImpuesto: 2,
  });
});

test('genera reporte de formas de pago y pagadores por número de factura', () => {
  const facturas = [
    { id: 'f1', numero: 101, creado_en: '2026-12-25', cliente_nombre: 'Laura Gómez', cliente_documento: '1030', metodo_pago: 'wompi', referencia_pago: 'WP-99', impuesto: 1600, total: 21600 },
    { id: 'f2', numero: 102, creado_en: '2026-12-25', cliente_nombre: 'Pedro Ruiz', cliente_documento: '9988', metodo_pago: 'efectivo', referencia_pago: null, impuesto: 800, total: 10800 },
  ];

  const todos = reportePagosFacturas(facturas, 'todos', '');
  assert.equal(todos.registros.length, 2);
  const wompi = todos.resumenPorMetodo.find((m) => m.id === 'wompi');
  assert.equal(wompi.cantidad, 1);
  assert.equal(wompi.total, 21600);

  const filtradoPorNumero = reportePagosFacturas(facturas, 'wompi', '101');
  assert.equal(filtradoPorNumero.registros.length, 1);
  assert.equal(filtradoPorNumero.registros[0].cliente_nombre, 'Laura Gómez');
  assert.equal(filtradoPorNumero.registros[0].referencia_pago, 'WP-99');

  const csv = generarCSVFacturas(facturas);
  assert.match(csv.split('\n')[0], /MetodoPago,Referencia/);
  assert.match(csv.split('\n')[1], /"Wompi","WP-99"/);
});
