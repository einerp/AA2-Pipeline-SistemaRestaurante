import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularComisionVenta,
  etiquetaTipoReglaComision,
  generarCSVComisiones,
  prepararComisionManual,
  prepararReglaComision,
  resumenComisiones,
} from '../../src/lib/restaurante.js';

test('prepara reglas de comisión por porcentaje, categoría de menú y categoría de precio', () => {
  const rPorcentaje = prepararReglaComision({ tipo: 'porcentaje', valor: '5', modo_valor: 'fijo' });
  assert.equal(rPorcentaje.tipo, 'porcentaje');
  assert.equal(rPorcentaje.modo_valor, 'porcentaje');
  assert.equal(rPorcentaje.valor, 5);
  assert.equal(rPorcentaje.nombre, 'Comisión 5%');

  const rCat = prepararReglaComision({
    nombre: 'Bebidas premium',
    mesero_id: 'w1',
    tipo: 'categoria_producto',
    categoria_id: 'c1',
    modo_valor: 'fijo',
    valor: 2000,
  });
  assert.equal(rCat.categoria_id, 'c1');
  assert.equal(rCat.modo_valor, 'fijo');
  assert.equal(rCat.valor, 2000);

  const rPrecio = prepararReglaComision({
    tipo: 'categoria_precio',
    precio_min: 50000,
    precio_max: 120000,
    modo_valor: 'porcentaje',
    valor: 8,
  });
  assert.equal(rPrecio.precio_min, 50000);
  assert.equal(rPrecio.precio_max, 120000);

  assert.throws(() => prepararReglaComision({ tipo: 'porcentaje', valor: 120 }), /100%/);
  assert.throws(() => prepararReglaComision({ tipo: 'porcentaje', valor: 0 }), /mayor que cero/);
  assert.throws(() => prepararReglaComision({ tipo: 'categoria_producto', valor: 10 }), /categoría/);
  assert.throws(() => prepararReglaComision({ tipo: 'categoria_precio', precio_min: 50000, precio_max: 20000, valor: 5 }), /precio máximo/);
});

test('calcula comisiones dando prioridad a reglas del mesero, categoría y rango de precio', () => {
  const mesero = { id: 'w1', nombre: 'Carlos Pérez' };
  const productos = [
    { id: 'p1', categoria_id: 'cat-platos', precio: 30000 },
    { id: 'p2', categoria_id: 'cat-bebidas', precio: 10000 },
  ];
  const reglas = [
    { id: 'rg1', nombre: 'General 4%', mesero_id: null, tipo: 'porcentaje', modo_valor: 'porcentaje', valor: 4, activa: true },
    { id: 'rw1', nombre: 'Bebidas fija', mesero_id: 'w1', tipo: 'categoria_producto', categoria_id: 'cat-bebidas', modo_valor: 'fijo', valor: 1500, activa: true },
    { id: 'rw2', nombre: 'Venta alta 8%', mesero_id: 'w1', tipo: 'categoria_precio', precio_min: 50000, precio_max: null, modo_valor: 'porcentaje', valor: 8, activa: true },
    { id: 'rw-off', nombre: 'Inactiva', mesero_id: 'w1', tipo: 'porcentaje', modo_valor: 'porcentaje', valor: 50, activa: false },
  ];

  // 2x Bebidas ($20.000 -> 2 * 1500 = $3.000) + 2x Platos ($60.000 -> rango >= 50.000 al 8% = $4.800) => $7.800
  const calcMixto = calcularComisionVenta({
    mesero,
    factura: { subtotal: 80000, descuento: 0 },
    itemsFactura: [
      { producto_id: 'p2', cantidad: 2, subtotal: 20000 },
      { producto_id: 'p1', cantidad: 2, subtotal: 60000 },
    ],
    productos,
    reglas,
  });
  assert.equal(calcMixto.monto, 7800);
  assert.equal(calcMixto.base_calculo, 80000);
  assert.match(calcMixto.regla_nombre, /Bebidas fija/);

  // Mesero sin regla específica usa la regla general (4% sobre 50000 - 10000 = 40000 => 1600)
  const calcGeneral = calcularComisionVenta({
    mesero: { id: 'w2', nombre: 'Lucía' },
    factura: { subtotal: 50000, descuento: 10000 },
    productos,
    reglas,
  });
  assert.equal(calcGeneral.monto, 1600);
  assert.equal(calcGeneral.porcentaje, 4);
  assert.equal(calcGeneral.regla_id, 'rg1');
});

test('prepara comisión manual, resume por mesero y genera CSV seguro', () => {
  const comision = prepararComisionManual({
    mesero_id: 'w1',
    mesero_nombre: 'Carlos Pérez',
    factura_id: 'f1',
    factura_numero: 12,
    tipo: 'manual',
    base_calculo: 40000,
    porcentaje: 10,
    monto: 4000,
    estado: 'pagada',
  });
  assert.equal(comision.monto, 4000);
  assert.equal(comision.estado, 'pagada');
  assert.ok(comision.pagado_en);
  assert.throws(() => prepararComisionManual({ mesero_id: 'w1', mesero_nombre: 'Carlos', monto: 0 }), /mayor que cero/);

  const resumen = resumenComisiones(
    [
      { mesero_id: 'w1', mesero_nombre: 'Carlos', base_calculo: 40000, monto: 4000, estado: 'pagada' },
      { mesero_id: 'w1', mesero_nombre: 'Carlos', base_calculo: 30000, monto: 3000, estado: 'pendiente' },
    ],
    [{ id: 'w1', nombre: 'Carlos' }],
  );
  assert.equal(resumen.totalPendiente, 3000);
  assert.equal(resumen.totalPagada, 4000);
  assert.equal(resumen.totalGeneral, 7000);
  assert.equal(resumen.porMesero[0].pendiente, 3000);

  assert.equal(etiquetaTipoReglaComision('categoria_precio'), 'Por categoría de precio (rango)');
  const csv = generarCSVComisiones([
    { creado_en: '2026-12-23', mesero_nombre: '=CMD()', factura_numero: 15, tipo: 'porcentaje', regla_nombre: '5%', base_calculo: 20000, porcentaje: 5, monto: 1000, estado: 'pendiente' },
  ]);
  assert.match(csv.split('\n')[1], /"'=CMD\(\)"/);
});
