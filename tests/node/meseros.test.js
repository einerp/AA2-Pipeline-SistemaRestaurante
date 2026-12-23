import test from 'node:test';
import assert from 'node:assert/strict';
import { etiquetaTurnoMesero, prepararMesero, resumenMeseros } from '../../src/lib/restaurante.js';

test('prepara y valida datos de mesero', () => {
  const mesero = prepararMesero({
    nombre: '  Andrés Morales  ',
    documento: ' 1030555888 ',
    telefono: '310 555 0000',
    turno: 'noche',
    zona: 'Terraza',
    activo: 'on',
    notas: 'Descansa los martes',
  });
  assert.deepEqual(mesero, {
    nombre: 'Andrés Morales',
    documento: '1030555888',
    telefono: '310 555 0000',
    turno: 'noche',
    zona: 'Terraza',
    activo: true,
    notas: 'Descansa los martes',
  });

  const porDefecto = prepararMesero({ nombre: 'Luisa', documento: '999888', turno: 'invalido', activo: false });
  assert.equal(porDefecto.turno, 'completo');
  assert.equal(porDefecto.activo, false);

  assert.throws(() => prepararMesero({ nombre: 'A', documento: '123' }), /nombre/);
  assert.throws(() => prepararMesero({ nombre: 'Carlos', documento: '12' }), /documento/);
});

test('resume meseros activos e inactivos y etiqueta de turno', () => {
  assert.deepEqual(
    resumenMeseros([
      { nombre: 'A', activo: true },
      { nombre: 'B', activo: true },
      { nombre: 'C', activo: false },
    ]),
    { total: 3, activos: 2, inactivos: 1 },
  );
  assert.equal(etiquetaTurnoMesero('mañana'), 'Mañana');
  assert.equal(etiquetaTurnoMesero('completo'), 'Turno completo');
});
