import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/modelos.dart';
import 'app_card.dart';

class ComandaCard extends StatelessWidget {
  final Comanda comanda;
  final bool ocupado;
  final VoidCallback? onAvanzar;
  final VoidCallback? onCobrar;
  final VoidCallback? onCancelar;

  const ComandaCard({
    super.key,
    required this.comanda,
    this.ocupado = false,
    this.onAvanzar,
    this.onCobrar,
    this.onCancelar,
  });

  @override
  Widget build(BuildContext context) {
    final etiquetaEstado = ComandaLogica.etiquetas[comanda.estado] ?? comanda.estado;
    final textoAvanzar = ComandaLogica.textoAccion[comanda.estado];

    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '#${comanda.numero} · ${comanda.mesaNombre}',
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppColors.forest950,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${comanda.clienteNombre} · ${Formatters.fechaCorta(comanda.creadoEn)}',
                      style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                    ),
                  ],
                ),
              ),
              EstadoBadge.comanda(comanda.estado, etiquetaEstado),
            ],
          ),
          const Divider(height: 20, color: AppColors.line),
          ...comanda.detalles.map(
            (d) => Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      '${d.cantidad}x  ${d.productoNombre}',
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                    ),
                  ),
                  Text(
                    Formatters.cop(d.subtotal),
                    style: const TextStyle(fontSize: 14, color: AppColors.ink600),
                  ),
                ],
              ),
            ),
          ),
          if (comanda.notas != null && comanda.notas!.isNotEmpty) ...[
            const SizedBox(height: 6),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.canvas,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                children: [
                  const Icon(Icons.notes, size: 16, color: AppColors.ink600),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      comanda.notas!,
                      style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const Divider(height: 20, color: AppColors.line),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Total est. (IVA 8%)',
                    style: TextStyle(fontSize: 11, color: AppColors.ink600),
                  ),
                  Text(
                    Formatters.cop(comanda.totalConIva),
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              if (comanda.esActiva)
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (textoAvanzar != null && onAvanzar != null)
                      OutlinedButton(
                        onPressed: ocupado ? null : onAvanzar,
                        child: Text(textoAvanzar),
                      ),
                    if (onCobrar != null)
                      FilledButton.icon(
                        onPressed: ocupado ? null : onCobrar,
                        icon: const Icon(Icons.receipt_long, size: 18),
                        label: const Text('Cobrar'),
                      ),
                    if (onCancelar != null)
                      IconButton(
                        tooltip: 'Cancelar comanda',
                        onPressed: ocupado ? null : onCancelar,
                        icon: const Icon(Icons.close, color: AppColors.danger),
                      ),
                  ],
                ),
            ],
          ),
        ],
      ),
    );
  }
}
