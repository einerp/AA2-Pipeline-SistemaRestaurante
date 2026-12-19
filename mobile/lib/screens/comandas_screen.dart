import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../models/modelos.dart';
import '../services/restaurante_service.dart';
import '../state/restaurante_controller.dart';
import '../widgets/comanda_card.dart';

class ComandasScreen extends StatelessWidget {
  final RestauranteController controller;
  final RestauranteService service;
  final VoidCallback onNuevaComanda;

  const ComandasScreen({
    super.key,
    required this.controller,
    required this.service,
    required this.onNuevaComanda,
  });

  static const _filtros = [
    ('activas', 'Activas'),
    ('pendiente', 'Pendientes'),
    ('en_preparacion', 'En cocina'),
    ('listo', 'Listas'),
    ('entregado', 'Entregadas'),
    ('historial', 'Historial'),
  ];

  Future<void> _avanzar(BuildContext context, Comanda c) async {
    final siguiente = ComandaLogica.siguiente(c.estado);
    if (siguiente == null) return;
    try {
      await controller.ejecutarAccion(() => service.actualizarEstadoComanda(c.id, siguiente));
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
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Cobrar comanda #${c.numero}'),
        content: Text(
          'Se emitirá la factura para ${c.clienteNombre} y se descontará el inventario.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Facturar')),
        ],
      ),
    );
    if (confirmar != true) return;
    try {
      int numeroFactura = 0;
      await controller.ejecutarAccion(() async {
        numeroFactura = await service.facturarComanda(c);
      });
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Factura #$numeroFactura emitida.')),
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
      await controller.ejecutarAccion(() => service.cancelarComanda(c));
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
    final lista = controller.comandasFiltradas;

    return Column(
      children: [
        SizedBox(
          height: 54,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            scrollDirection: Axis.horizontal,
            itemCount: _filtros.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (context, index) {
              final (id, label) = _filtros[index];
              final selected = controller.filtroComanda == id;
              return ChoiceChip(
                label: Text(label),
                selected: selected,
                selectedColor: AppColors.forest950,
                labelStyle: TextStyle(
                  color: selected ? Colors.white : AppColors.ink900,
                  fontWeight: FontWeight.w700,
                ),
                onSelected: (_) => controller.cambiarFiltroComanda(id),
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: controller.cargar,
            child: lista.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(32),
                    children: [
                      const SizedBox(height: 60),
                      const Icon(Icons.local_fire_department_outlined, size: 54, color: AppColors.ink600),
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
                        style: TextStyle(color: AppColors.ink600),
                      ),
                      const SizedBox(height: 18),
                      Center(
                        child: OutlinedButton.icon(
                          onPressed: onNuevaComanda,
                          icon: const Icon(Icons.add),
                          label: const Text('Crear comanda'),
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
                        ocupado: controller.procesando,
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
