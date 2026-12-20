import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mesa_lista_mobile/core/theme/app_theme.dart';
import 'package:mesa_lista_mobile/core/utils/formatters.dart';
import 'package:mesa_lista_mobile/models/modelos.dart';
import 'package:mesa_lista_mobile/widgets/comanda_card.dart';

void main() {
  test('Formatters formatea pesos colombianos correctamente', () {
    expect(Formatters.cop(28000), r'$ 28.000');
    expect(Formatters.cop(-5000), r'-$ 5.000');
  });

  test('ComandaLogica avanza estados correctamente', () {
    expect(ComandaLogica.siguiente('pendiente'), 'en_preparacion');
    expect(ComandaLogica.siguiente('en_preparacion'), 'listo');
    expect(ComandaLogica.siguiente('listo'), 'entregado');
    expect(ComandaLogica.siguiente('entregado'), isNull);
  });

  test('Comanda calcula subtotal y total con IVA del 8%', () {
    final comanda = Comanda(
      id: 'c1',
      numero: 1,
      mesaId: 'm1',
      mesaNombre: 'Mesa 1',
      clienteNombre: 'Ana',
      clienteDocumento: '123',
      estado: 'pendiente',
      creadoEn: DateTime(2026, 12, 18),
      detalles: const [
        DetalleComanda(
          id: 'd1',
          productoId: 'p1',
          productoNombre: 'Sopa',
          cantidad: 2,
          precioUnitario: 10000,
          subtotal: 20000,
        ),
      ],
    );
    expect(comanda.subtotal, 20000);
    expect(comanda.totalConIva, 21600);
  });

  testWidgets('ComandaCard renderiza detalles, notas y acciones', (tester) async {
    final comanda = Comanda(
      id: 'c1',
      numero: 12,
      mesaId: 'm1',
      mesaNombre: 'Mesa 3',
      clienteNombre: 'Carlos',
      clienteDocumento: '103000',
      estado: 'pendiente',
      notas: 'Sin cebolla',
      creadoEn: DateTime(2026, 12, 17, 12, 30),
      detalles: const [
        DetalleComanda(
          id: 'd1',
          productoId: 'p1',
          productoNombre: 'Bandeja paisa',
          cantidad: 2,
          precioUnitario: 28000,
          subtotal: 56000,
        ),
      ],
    );

    var avanzo = false;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: ComandaCard(
            comanda: comanda,
            onAvanzar: () => avanzo = true,
            onCobrar: () {},
          ),
        ),
      ),
    );

    expect(find.text('#12'), findsOneWidget);
    expect(find.text('Mesa 3'), findsOneWidget);
    expect(find.text('2×'), findsOneWidget);
    expect(find.text('Bandeja paisa'), findsOneWidget);
    expect(find.text('Sin cebolla'), findsOneWidget);
    expect(find.text('Cocina'), findsOneWidget);
    await tester.tap(find.text('Iniciar cocina'));
    expect(avanzo, isTrue);
  });
}
