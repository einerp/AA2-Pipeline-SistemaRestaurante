import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mesa_lista_mobile/core/theme/app_theme.dart';
import 'package:mesa_lista_mobile/screens/auth_screen.dart';

void main() {
  testWidgets('AuthScreen alterna entre inicio de sesión y registro', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: const AuthScreen(),
      ),
    );

    expect(find.text('Mesa Lista'), findsOneWidget);
    expect(find.text('Iniciar sesión'), findsOneWidget);
    expect(find.text('Ingresar'), findsOneWidget);

    await tester.tap(find.text('¿No tiene cuenta? Crear una'));
    await tester.pumpAndSettle();

    expect(find.text('Crear cuenta'), findsOneWidget);
    expect(find.text('Registrar cuenta'), findsOneWidget);
  });
}
