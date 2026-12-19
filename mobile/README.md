# Mesa Lista Móvil (Flutter + Supabase + Shorebird)

Aplicación móvil en Flutter conectada al mismo backend de **Mesa Lista** en Supabase (`ml_categorias`, `ml_productos`, `ml_mesas`, `ml_clientes`, `ml_comandas`, `ml_detalle_comanda`, `ml_facturas` y RPC `ml_crear_factura`). La contabilidad permanece centralizada en la aplicación web.

## Módulos incluidos

- **Comandas (Cocina / Meseros):** tablero con filtros (`Activas`, `Pendientes`, `En cocina`, `Listas`, `Entregadas`, `Historial`), creación de pedidos con notas de cocina, avance de estados, cancelación y cobro directo con descuento automático de inventario (el ingreso contable se registra automáticamente para la web).
- **Mesas:** resumen de ocupación, rotación de estado (`Disponible`, `Ocupada`, `Reservada`), creación de mesas y apertura rápida de comanda por mesa.
- **Menú y Caja:** consulta rápida de catálogo, alertas de bajo inventario y últimas facturas.

## 1. Inicializar la carpeta `android/` y probar en local

Como el proyecto se creó sin binarios generados, genere la plataforma Android conservando `lib/`, `pubspec.yaml` y `test/` (sin `--overwrite`):

```powershell
cd "c:\AA1  Taller individual Diseño de scripts de prueba automatizados para servicios REST y formularios web\AA2_Pipeline_SistemaRestaurante\mobile"
flutter create . --project-name mesa_lista_mobile --platforms=android
flutter pub get
flutter analyze
flutter test
flutter run
```

> **Permiso de internet en Android:** asegúrese de que `android/app/src/main/AndroidManifest.xml` tenga `<uses-permission android:name="android.permission.INTERNET" />` dentro de `<manifest>` antes de compilar en modo release.

## 2. Configurar Shorebird (actualizaciones sin generar nueva APK)

1. Instale la CLI de Shorebird en Windows PowerShell:
   ```powershell
   Set-ExecutionPolicy RemoteSigned -scope CurrentUser
   iwr -UseBasicParsing 'https://raw.githubusercontent.com/shorebirdtech/install/main/install.ps1' | iex
   ```
2. Inicie sesión y registre la app (esto genera `shorebird.yaml` con su `app_id`):
   ```powershell
   shorebird login
   shorebird init
   ```
3. Genere **una sola vez** la APK base con el motor de Shorebird incluido (**no** use `--split-per-abi`):
   ```powershell
   shorebird release android --artifact apk
   ```
   Instale o comparta esa APK generada (`build/app/outputs/flutter-apk/app-release.apk`).
4. Cuando modifique pantallas, textos, colores o lógica en **Dart** (`lib/`), publique el parche sin generar ni reinstalar una APK nueva:
   ```powershell
   shorebird patch android
   ```
   Los dispositivos instalados descargan el parche en segundo plano y lo aplican en el siguiente reinicio de la app.

### Qué puede actualizar Shorebird sin nueva APK y qué no
- **Sí actualiza por aire (`shorebird patch --platforms=android --release-version=1.0.0+1`):** cualquier cambio en código Dart (widgets, validaciones, textos, pantallas, cálculos contables o reglas de negocio).
- **Requiere nueva APK (`shorebird release android`):** agregar paquetes con código nativo nuevo (Android/Kotlin), cambiar permisos en `AndroidManifest.xml`, cambiar ícono/nombre de la app o cambiar assets empaquetados / versión del motor de Flutter.

> **Nota para Windows con rutas largas o con `ñ`/espacios:** si Gradle o `impellerc` fallan por caracteres no ASCII en la ruta padre, copie `mobile/` a una ruta corta sin espacios (ej. `C:\mesa_lista_app`), compile ahí el `.aab` con `shorebird release android --flutter-version=3.35.7` y extraiga `universal.apk` con `bundletool`.
