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

    return RefreshIndicator(
      onRefresh: controller.cargar,
      child: mesas.isEmpty
          ? ListView(
              padding: const EdgeInsets.all(32),
              children: [
                const SizedBox(height: 60),
                const Icon(Icons.table_restaurant_outlined, size: 54, color: AppColors.ink600),
                const SizedBox(height: 12),
                const Text(
                  'Sin mesas registradas',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 16),
                Center(
                  child: FilledButton.icon(
                    onPressed: onNuevaMesa,
                    icon: const Icon(Icons.add),
                    label: const Text('Crear primera mesa'),
                  ),
                ),
              ],
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: MetricTile(
                        titulo: 'Disponibles',
                        valor: '$disponibles',
                        subtitulo: 'De ${mesas.length} mesas',
                        icono: Icons.check_circle_outline,
                        valorColor: AppColors.success,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: MetricTile(
                        titulo: 'Ocupadas',
                        valor: '$ocupadas',
                        subtitulo: 'En servicio actual',
                        icono: Icons.table_bar,
                        valorColor: AppColors.coral700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                ...mesas.map((m) {
                  final comandaActiva = controller.comandas
                      .where((c) => c.mesaId == m.id && c.esActiva)
                      .firstOrNull;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    m.zona.toUpperCase(),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.ink600,
                                    ),
                                  ),
                                  Text(
                                    m.nombre,
                                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                                  ),
                                ],
                              ),
                              EstadoBadge.mesa(m.estado),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              const Icon(Icons.people_outline, size: 16, color: AppColors.ink600),
                              const SizedBox(width: 4),
                              Text(
                                '${m.capacidad} personas',
                                style: const TextStyle(fontSize: 13, color: AppColors.ink600),
                              ),
                              if (comandaActiva != null) ...[
                                const SizedBox(width: 14),
                                const Icon(Icons.local_fire_department, size: 16, color: AppColors.coral600),
                                const SizedBox(width: 4),
                                Text(
                                  'Comanda #${comandaActiva.numero}',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.coral700,
                                  ),
                                ),
                              ],
                            ],
                          ),
                          if (m.nota != null && m.nota!.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(m.nota!, style: const TextStyle(fontSize: 12, color: AppColors.ink600)),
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
