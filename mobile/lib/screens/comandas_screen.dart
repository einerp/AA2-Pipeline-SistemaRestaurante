import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../models/modelos.dart';
import '../services/restaurante_service.dart';
import '../state/restaurante_controller.dart';
import '../widgets/app_card.dart';
import '../widgets/cobrar_comanda_sheet.dart';
import '../widgets/comanda_card.dart';

class ComandasScreen extends StatefulWidget {
  final RestauranteController controller;
  final RestauranteService service;
  final VoidCallback onNuevaComanda;

  const ComandasScreen({
    super.key,
    required this.controller,
    required this.service,
    required this.onNuevaComanda,
  });

  @override
  State<ComandasScreen> createState() => _ComandasScreenState();
}

class _ComandasScreenState extends State<ComandasScreen> {
  String _busqueda = '';

  static const _filtros = [
    ('activas', 'Activas'),
    ('pendiente', 'Pendientes'),
    ('en_preparacion', 'En cocina'),
    ('listo', 'Listas'),
    ('entregado', 'Entregadas'),
    ('historial', 'Historial'),
  ];

  int _contarPorFiltro(String id) {
    final todas = widget.controller.comandas;
    if (id == 'activas') return todas.where((c) => c.esActiva).length;
    if (id == 'historial') return todas.where((c) => !c.esActiva).length;
    return todas.where((c) => c.estado == id).length;
  }

  Future<void> _avanzar(BuildContext context, Comanda c) async {
    final siguiente = ComandaLogica.siguiente(c.estado);
    if (siguiente == null) return;
    try {
      await widget.controller.ejecutarAccion(
        () => widget.service.actualizarEstadoComanda(c.id, siguiente),
      );
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Comanda #${c.numero} actualizada.')),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e'), backgroundColor: AppColors.danger),
        );
      }
    }
  }

  Future<void> _cobrar(BuildContext context, Comanda c) async {
    final params = await showModalBottomSheet<CobroParams>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => CobrarComandaSheet(comanda: c),
    );
    if (params == null) return;
    try {
      int numeroFactura = 0;
      await widget.controller.ejecutarAccion(() async {
        numeroFactura = await widget.service.facturarComanda(
          c,
          metodoPago: params.metodoPago,
          descuento: params.descuento,
          propina: params.propina,
          referenciaPago: params.referenciaPago,
        );
      });
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Factura #$numeroFactura emitida (${CobroLogica.etiquetaMetodo(params.metodoPago)}).')),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('No se pudo facturar: $e'), backgroundColor: AppColors.danger),
        );
      }
    }
  }

  Future<void> _cancelar(BuildContext context, Comanda c) async {
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Cancelar comanda #${c.numero}'),
        content: const Text('¿Seguro que desea cancelar este pedido?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('No')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Sí, cancelar')),
        ],
      ),
    );
    if (confirmar != true) return;
    try {
      await widget.controller.ejecutarAccion(() => widget.service.cancelarComanda(c));
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cancelar: $e'), backgroundColor: AppColors.danger),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = _busqueda.trim().toLowerCase();
    final lista = widget.controller.comandasFiltradas.where((c) {
      if (q.isEmpty) return true;
      return '${c.numero}'.contains(q) ||
          c.mesaNombre.toLowerCase().contains(q) ||
          c.clienteNombre.toLowerCase().contains(q);
    }).toList();

    final activas = _contarPorFiltro('activas');
    final enCocina = _contarPorFiltro('en_preparacion');
    final listas = _contarPorFiltro('listo');

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
          child: Row(
            children: [
              Expanded(
                child: MetricTile(
                  titulo: 'Activas',
                  valor: '$activas',
                  subtitulo: 'En curso',
                  icono: Icons.local_fire_department,
                  destacado: true,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: MetricTile(
                  titulo: 'Cocina',
                  valor: '$enCocina',
                  subtitulo: 'Preparando',
                  icono: Icons.restaurant_menu,
                  valorColor: AppColors.coral700,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: MetricTile(
                  titulo: 'Listas',
                  valor: '$listas',
                  subtitulo: 'Por servir',
                  icono: Icons.check_circle_outline,
                  valorColor: AppColors.success,
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 2),
          child: TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search),
              hintText: 'Buscar por mesa, cliente o #comanda...',
              isDense: true,
            ),
            onChanged: (v) => setState(() => _busqueda = v),
          ),
        ),
        SizedBox(
          height: 52,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            scrollDirection: Axis.horizontal,
            itemCount: _filtros.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (context, index) {
              final (id, label) = _filtros[index];
              final selected = widget.controller.filtroComanda == id;
              final count = _contarPorFiltro(id);
              return ChoiceChip(
                label: Text('$label ($count)'),
                selected: selected,
                selectedColor: AppColors.forest950,
                labelStyle: TextStyle(
                  fontSize: 12.5,
                  color: selected ? Colors.white : AppColors.ink900,
                  fontWeight: FontWeight.w700,
                ),
                onSelected: (_) => widget.controller.cambiarFiltroComanda(id),
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: widget.controller.cargar,
            child: lista.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(28),
                    children: [
                      const SizedBox(height: 36),
                      AppCard(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: AppColors.sage50,
                                borderRadius: BorderRadius.circular(16),
                              ),
                              child: const Icon(
                                Icons.local_fire_department_outlined,
                                size: 38,
                                color: AppColors.forest700,
                              ),
                            ),
                            const SizedBox(height: 12),
                            const Text(
                              'Sin comandas en esta vista',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Cree un pedido para enviarlo directo a cocina.',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: AppColors.ink600, fontSize: 13),
                            ),
                            const SizedBox(height: 16),
                            OutlinedButton.icon(
                              onPressed: widget.onNuevaComanda,
                              icon: const Icon(Icons.add),
                              label: const Text('Crear comanda'),
                            ),
                          ],
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
                    itemCount: lista.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final comanda = lista[index];
                      return ComandaCard(
                        comanda: comanda,
                        ocupado: widget.controller.procesando,
                        onAvanzar: () => _avanzar(context, comanda),
                        onCobrar: () => _cobrar(context, comanda),
                        onCancelar: () => _cancelar(context, comanda),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}
