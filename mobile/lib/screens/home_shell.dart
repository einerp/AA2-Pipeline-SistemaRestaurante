import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/theme/app_theme.dart';
import '../services/restaurante_service.dart';
import '../state/restaurante_controller.dart';
import '../widgets/nueva_comanda_sheet.dart';
import '../widgets/nueva_mesa_sheet.dart';
import 'catalogo_facturas_screen.dart';
import 'comandas_screen.dart';
import 'mesas_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  late final RestauranteService _service;
  late final RestauranteController _controller;
  RealtimeChannel? _canalRealtime;
  Timer? _debounceRealtime;
  Timer? _relojEspera;
  int _tabIndex = 0;

  @override
  void initState() {
    super.initState();
    _service = RestauranteService(Supabase.instance.client);
    _controller = RestauranteController(_service)..cargar();
    _canalRealtime = _service.suscribirTiempoReal(() {
      _debounceRealtime?.cancel();
      _debounceRealtime = Timer(const Duration(milliseconds: 350), () {
        if (mounted) _controller.recargarSilencioso();
      });
    });
    _relojEspera = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted && _tabIndex == 0) setState(() {});
    });
  }

  @override
  void dispose() {
    _debounceRealtime?.cancel();
    _relojEspera?.cancel();
    final canal = _canalRealtime;
    if (canal != null) {
      _service.cancelarSuscripcion(canal);
    }
    _controller.dispose();
    super.dispose();
  }

  void _abrirNuevaComanda([String? mesaId]) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => NuevaComandaSheet(
        mesas: _controller.mesas,
        clientes: _controller.clientes,
        productos: _controller.productos,
        mesaPreseleccionadaId: mesaId,
        onGuardar: ({
          String? mesaId,
          required String mesaNombre,
          required String clienteNombre,
          required String clienteDocumento,
          String? notas,
          required items,
        }) async {
          await _controller.ejecutarAccion(
            () => _service.crearComanda(
              mesaId: mesaId,
              mesaNombre: mesaNombre,
              clienteNombre: clienteNombre,
              clienteDocumento: clienteDocumento,
              notas: notas,
              items: items,
            ),
          );
          if (mounted) {
            setState(() => _tabIndex = 0);
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Comanda enviada a cocina.')),
            );
          }
        },
      ),
    );
  }

  void _abrirNuevaMesa() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => NuevaMesaSheet(
        onGuardar: ({
          required String nombre,
          required String zona,
          required int capacidad,
          String? nota,
        }) async {
          await _controller.ejecutarAccion(
            () => _service.crearMesa(
              nombre: nombre,
              zona: zona,
              capacidad: capacidad,
              nota: nota,
            ),
          );
        },
      ),
    );
  }

  Future<void> _confirmarCerrarSesion() async {
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('¿Cerrar sesión?'),
        content: const Text(
          'Se cerrará tu sesión actual en este teléfono. Si deseas seguir operando, pulsa "Seguir en sesión".',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Seguir en sesión'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cerrar sesión'),
          ),
        ],
      ),
    );
    if (confirmar == true) {
      await Supabase.instance.client.auth.signOut();
    }
  }

  Future<void> _abrirCambiarClave() async {
    final passCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    var verClave = false;
    var guardando = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setStateDialog) => AlertDialog(
          title: const Text('Cambiar contraseña'),
          content: Form(
            key: formKey,
            child: TextFormField(
              controller: passCtrl,
              obscureText: !verClave,
              decoration: InputDecoration(
                labelText: 'Nueva contraseña',
                prefixIcon: const Icon(Icons.lock_outline),
                suffixIcon: IconButton(
                  onPressed: () => setStateDialog(() => verClave = !verClave),
                  icon: Icon(verClave ? Icons.visibility_off : Icons.visibility),
                ),
              ),
              validator: (v) =>
                  (v == null || v.length < 8) ? 'Mínimo 8 caracteres' : null,
            ),
          ),
          actions: [
            TextButton(
              onPressed: guardando ? null : () => Navigator.pop(ctx),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              onPressed: guardando
                  ? null
                  : () async {
                      if (!(formKey.currentState?.validate() ?? false)) return;
                      setStateDialog(() => guardando = true);
                      try {
                        await Supabase.instance.client.auth.updateUser(
                          UserAttributes(password: passCtrl.text),
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Contraseña actualizada correctamente.')),
                          );
                        }
                      } catch (e) {
                        setStateDialog(() => guardando = false);
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('No se pudo actualizar: $e'),
                              backgroundColor: AppColors.danger,
                            ),
                          );
                        }
                      }
                    },
              child: const Text('Guardar'),
            ),
          ],
        ),
      ),
    );
    passCtrl.dispose();
  }

  void _abrirPerfil() {
    final user = Supabase.instance.client.auth.currentUser;
    final email = user?.email ?? 'usuario@mesalista.app';
    final nombreActual = (user?.userMetadata?['nombre'] as String?)?.trim();
    final nombreVisible = (nombreActual != null && nombreActual.isNotEmpty)
        ? nombreActual
        : email.split('@').first;
    final nombreCtrl = TextEditingController(text: nombreActual ?? '');
    var guardando = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final bottom = MediaQuery.of(sheetCtx).viewInsets.bottom;
          return Padding(
            padding: EdgeInsets.fromLTRB(20, 16, 20, 24 + bottom),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 26,
                        backgroundColor: AppColors.forest950,
                        foregroundColor: Colors.white,
                        child: Text(
                          nombreVisible.isNotEmpty
                              ? nombreVisible[0].toUpperCase()
                              : 'M',
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              nombreVisible,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              email,
                              style: const TextStyle(
                                fontSize: 13,
                                color: AppColors.ink600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => Navigator.pop(sheetCtx),
                        icon: const Icon(Icons.close),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.canvas,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.line),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _StatPerfil('Activas', '${_controller.comandasActivasCount}'),
                        _StatPerfil('Mesas', '${_controller.mesas.length}'),
                        _StatPerfil('Productos', '${_controller.productos.length}'),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: nombreCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Nombre visible / Restaurante',
                            hintText: 'Ej. Restaurante La Palma',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: guardando
                            ? null
                            : () async {
                                final nuevo = nombreCtrl.text.trim();
                                if (nuevo.length < 2) return;
                                setSheetState(() => guardando = true);
                                try {
                                  await Supabase.instance.client.auth.updateUser(
                                    UserAttributes(data: {'nombre': nuevo}),
                                  );
                                  if (sheetCtx.mounted) Navigator.pop(sheetCtx);
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('Perfil actualizado.')),
                                    );
                                  }
                                } catch (e) {
                                  setSheetState(() => guardando = false);
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text('Error: $e'),
                                        backgroundColor: AppColors.danger,
                                      ),
                                    );
                                  }
                                }
                              },
                        child: const Icon(Icons.check),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  OutlinedButton.icon(
                    onPressed: () {
                      Navigator.pop(sheetCtx);
                      _abrirCambiarClave();
                    },
                    icon: const Icon(Icons.lock_outline),
                    label: const Text('Cambiar contraseña'),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    style: TextButton.styleFrom(foregroundColor: AppColors.danger),
                    onPressed: () {
                      Navigator.pop(sheetCtx);
                      _confirmarCerrarSesion();
                    },
                    icon: const Icon(Icons.logout),
                    label: const Text('Cerrar sesión'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    ).whenComplete(nombreCtrl.dispose);
  }

  @override
  Widget build(BuildContext context) {
    const titulos = ['Comandas', 'Mesas', 'Menú y Caja'];

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        Widget? fab;
        if (_tabIndex == 0) {
          fab = FloatingActionButton.extended(
            backgroundColor: AppColors.coral600,
            foregroundColor: Colors.white,
            onPressed: () => _abrirNuevaComanda(),
            icon: const Icon(Icons.add),
            label: const Text('Comanda'),
          );
        } else if (_tabIndex == 1) {
          fab = FloatingActionButton.extended(
            backgroundColor: AppColors.coral600,
            foregroundColor: Colors.white,
            onPressed: _abrirNuevaMesa,
            icon: const Icon(Icons.add),
            label: const Text('Mesa'),
          );
        }

        final body = _controller.cargando && _controller.productos.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : _controller.error != null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.cloud_off, size: 48, color: AppColors.danger),
                          const SizedBox(height: 12),
                          Text(
                            _controller.error!,
                            textAlign: TextAlign.center,
                            style: const TextStyle(color: AppColors.ink600),
                          ),
                          const SizedBox(height: 14),
                          FilledButton(
                            onPressed: _controller.cargar,
                            child: const Text('Reintentar'),
                          ),
                        ],
                      ),
                    ),
                  )
                : IndexedStack(
                    index: _tabIndex,
                    children: [
                      ComandasScreen(
                        controller: _controller,
                        service: _service,
                        onNuevaComanda: () => _abrirNuevaComanda(),
                      ),
                      MesasScreen(
                        controller: _controller,
                        service: _service,
                        onTomarPedido: _abrirNuevaComanda,
                        onNuevaMesa: _abrirNuevaMesa,
                      ),
                      CatalogoFacturasScreen(controller: _controller),
                    ],
                  );

        return Scaffold(
          appBar: AppBar(
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(titulos[_tabIndex]),
                const Text(
                  'Mesa Lista · En vivo Realtime',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: Colors.white70),
                ),
              ],
            ),
            actions: [
              IconButton(
                tooltip: 'Sincronizar',
                onPressed: _controller.cargando ? null : _controller.cargar,
                icon: const Icon(Icons.refresh),
              ),
              IconButton(
                tooltip: 'Mi perfil',
                onPressed: _abrirPerfil,
                icon: const Icon(Icons.people_outline),
              ),
              IconButton(
                tooltip: 'Cerrar sesión',
                onPressed: _confirmarCerrarSesion,
                icon: const Icon(Icons.logout),
              ),
            ],
          ),
          body: body,
          floatingActionButton: fab,
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tabIndex,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: [
              NavigationDestination(
                icon: Badge(
                  isLabelVisible: _controller.comandasActivasCount > 0,
                  label: Text('${_controller.comandasActivasCount}'),
                  child: const Icon(Icons.local_fire_department_outlined),
                ),
                selectedIcon: Badge(
                  isLabelVisible: _controller.comandasActivasCount > 0,
                  label: Text('${_controller.comandasActivasCount}'),
                  child: const Icon(Icons.local_fire_department),
                ),
                label: 'Comandas',
              ),
              const NavigationDestination(
                icon: Icon(Icons.table_restaurant_outlined),
                selectedIcon: Icon(Icons.table_restaurant),
                label: 'Mesas',
              ),
              const NavigationDestination(
                icon: Icon(Icons.inventory_2_outlined),
                selectedIcon: Icon(Icons.inventory_2),
                label: 'Menú',
              ),
            ],
          ),
        );
      },
    );
  }
}

class _StatPerfil extends StatelessWidget {
  final String label;
  final String valor;

  const _StatPerfil(this.label, this.valor);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          valor,
          style: const TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w900,
            color: AppColors.forest950,
          ),
        ),
        Text(
          label,
          style: const TextStyle(fontSize: 11.5, color: AppColors.ink600),
        ),
      ],
    );
  }
}
