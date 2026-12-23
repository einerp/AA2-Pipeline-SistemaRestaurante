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
                tooltip: 'Cerrar sesión',
                onPressed: () => Supabase.instance.client.auth.signOut(),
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
