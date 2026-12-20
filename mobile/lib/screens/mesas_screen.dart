import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../models/modelos.dart';
import '../services/restaurante_service.dart';
import '../state/restaurante_controller.dart';
import '../widgets/app_card.dart';

class MesasScreen extends StatelessWidget {
  final RestauranteController controller;
  final RestauranteService service;
  final void Function(String mesaId) onTomarPedido;
  final VoidCallback onNuevaMesa;

  const MesasScreen({
    super.key,
    required this.controller,
    required this.service,
    required this.onTomarPedido,
    required this.onNuevaMesa,
  });

  Color _colorMesa(String estado) {
    switch (estado) {
      case 'ocupada':
        return AppColors.coral600;
      case 'reservada':
        return const Color(0xFF2563EB);
      default:
        return AppColors.success;
    }
  }

  Future<void> _rotarEstado(BuildContext context, Mesa mesa) async {
    try {
      await controller.ejecutarAccion(() => service.rotarEstadoMesa(mesa));
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al actualizar mesa: $e'), backgroundColor: AppColors.danger),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final mesas = controller.mesas;
    final disponibles = mesas.where((m) => m.estado == 'disponible').length;
    final ocupadas = mesas.where((m) => m.estado == 'ocupada').length;
    final capacidadTotal = mesas.fold<int>(0, (s, m) => s + m.capacidad);

    return RefreshIndicator(
      onRefresh: controller.cargar,
      child: mesas.isEmpty
          ? ListView(
              padding: const EdgeInsets.all(28),
              children: [
                const SizedBox(height: 44),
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
                          Icons.table_restaurant_outlined,
                          size: 38,
                          color: AppColors.forest700,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Sin mesas registradas',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Organice las mesas de su salón o terraza para asignar pedidos.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.ink600, fontSize: 13),
                      ),
                      const SizedBox(height: 16),
                      FilledButton.icon(
                        onPressed: onNuevaMesa,
                        icon: const Icon(Icons.add),
                        label: const Text('Crear primera mesa'),
                      ),
                    ],
                  ),
                ),
              ],
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 96),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: MetricTile(
                        titulo: 'Libres',
                        valor: '$disponibles',
                        subtitulo: 'De ${mesas.length} mesas',
                        icono: Icons.check_circle_outline,
                        destacado: true,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: MetricTile(
                        titulo: 'Ocupadas',
                        valor: '$ocupadas',
                        subtitulo: '$capacidadTotal sillas tot.',
                        icono: Icons.table_bar,
                        valorColor: AppColors.coral700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                ...mesas.map((m) {
                  final comandaActiva = controller.comandas
                      .where((c) => c.mesaId == m.id && c.esActiva)
                      .firstOrNull;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: AppCard(
                      accentColor: _colorMesa(m.estado),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      m.zona.toUpperCase(),
                                      style: const TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.7,
                                        color: AppColors.ink600,
                                      ),
                                    ),
                                    Text(
                                      m.nombre,
                                      style: const TextStyle(
                                        fontSize: 18,
                                        fontWeight: FontWeight.w900,
                                        color: AppColors.ink900,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              EstadoBadge.mesa(m.estado),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 12,
                            runSpacing: 6,
                            children: [
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.people_outline, size: 16, color: AppColors.ink600),
                                  const SizedBox(width: 5),
                                  Text(
                                    '${m.capacidad} comensales',
                                    style: const TextStyle(fontSize: 13, color: AppColors.ink600),
                                  ),
                                ],
                              ),
                              if (comandaActiva != null)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: AppColors.coral50,
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.local_fire_department,
                                        size: 14,
                                        color: AppColors.coral600,
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        'Comanda #${comandaActiva.numero}',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.coral700,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                          if (m.nota != null && m.nota!.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                              decoration: BoxDecoration(
                                color: AppColors.canvas,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                m.nota!,
                                style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                              ),
                            ),
                          ],
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: FilledButton.icon(
                                  onPressed: () => onTomarPedido(m.id),
                                  icon: const Icon(Icons.add_shopping_cart, size: 18),
                                  label: const Text('Tomar comanda'),
                                ),
                              ),
                              const SizedBox(width: 8),
                              OutlinedButton.icon(
                                onPressed: controller.procesando ? null : () => _rotarEstado(context, m),
                                icon: const Icon(Icons.sync, size: 18),
                                label: const Text('Estado'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              ],
            ),
    );
  }
}
