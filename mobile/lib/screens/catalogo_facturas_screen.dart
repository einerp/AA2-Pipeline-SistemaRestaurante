import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../state/restaurante_controller.dart';
import '../widgets/app_card.dart';

class CatalogoFacturasScreen extends StatelessWidget {
  final RestauranteController controller;

  const CatalogoFacturasScreen({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    final productos = controller.productos;
    final facturas = controller.facturas;
    final bajoStock = productos.where((p) => p.activo && p.stock <= 5).toList();

    return RefreshIndicator(
      onRefresh: controller.cargar,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          if (bajoStock.isNotEmpty) ...[
            AppCard(
              color: const Color(0xFFFEF3C7),
              borderColor: const Color(0xFFF59E0B),
              child: Row(
                children: [
                  const Icon(Icons.warning_amber_rounded, color: Color(0xFFB45309)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      '${bajoStock.length} producto(s) con bajo inventario (≤ 5 und.).',
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],
          const Text(
            'Menú e inventario',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 10),
          if (productos.isEmpty)
            const AppCard(
              child: Text(
                'Aún no hay productos registrados. Agréguelos desde la web o cargue datos demo.',
                style: TextStyle(color: AppColors.ink600),
              ),
            )
          else
            ...productos.map(
              (p) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AppCard(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(p.nombre, style: const TextStyle(fontWeight: FontWeight.w700)),
                            Text(
                              '${p.categoriaNombre} · SKU ${p.sku}',
                              style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                            ),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            Formatters.cop(p.precio),
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          Text(
                            '${p.stock} und.',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: p.stock <= 5 ? AppColors.danger : AppColors.success,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          const SizedBox(height: 18),
          const Text(
            'Últimas facturas',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 10),
          if (facturas.isEmpty)
            const AppCard(
              child: Text('Todavía no se han emitido facturas.', style: TextStyle(color: AppColors.ink600)),
            )
          else
            ...facturas.take(15).map(
                  (f) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: AppCard(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Factura #${f.numero} · ${f.clienteNombre}',
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  Formatters.fechaCorta(f.creadoEn),
                                  style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            Formatters.cop(f.total),
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppColors.forest950,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
        ],
      ),
    );
  }
}
