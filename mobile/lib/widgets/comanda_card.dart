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

  Color _accentPorEstado(String estado) {
    switch (estado) {
      case 'pendiente':
        return const Color(0xFFD97706);
      case 'en_preparacion':
        return AppColors.coral600;
      case 'listo':
        return AppColors.success;
      case 'entregado':
        return const Color(0xFF2563EB);
      default:
        return AppColors.line;
    }
  }

  int _pasoActual(String estado) {
    switch (estado) {
      case 'pendiente':
        return 0;
      case 'en_preparacion':
        return 1;
      case 'listo':
        return 2;
      case 'entregado':
      case 'facturada':
        return 3;
      default:
        return -1;
    }
  }

  @override
  Widget build(BuildContext context) {
    final etiquetaEstado = ComandaLogica.etiquetas[comanda.estado] ?? comanda.estado;
    final textoAvanzar = ComandaLogica.textoAccion[comanda.estado];
    final paso = _pasoActual(comanda.estado);

    return AppCard(
      accentColor: _accentPorEstado(comanda.estado),
      padding: const EdgeInsets.fromLTRB(14, 14, 16, 14),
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
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: AppColors.sage50,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            '#${comanda.numero}',
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w900,
                              color: AppColors.forest950,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            comanda.mesaNombre,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: AppColors.ink900,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 5),
                    Text(
                      '${comanda.clienteNombre} · ${Formatters.tiempoTranscurrido(comanda.creadoEn)}',
                      style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  EstadoBadge.comanda(comanda.estado, etiquetaEstado),
                  if (comanda.esActiva) ...[
                    const SizedBox(height: 5),
                    _SemaforoEspera(creadoEn: comanda.creadoEn),
                  ],
                ],
              ),
            ],
          ),
          if (paso >= 0) ...[
            const SizedBox(height: 12),
            _ProgresoComanda(pasoActual: paso),
          ],
          const Divider(height: 22, color: AppColors.line),
          ...comanda.detalles.map(
            (d) => Padding(
              padding: const EdgeInsets.only(bottom: 7),
              child: Row(
                children: [
                  Container(
                    width: 28,
                    height: 24,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.canvas,
                      borderRadius: BorderRadius.circular(7),
                      border: Border.all(color: AppColors.line),
                    ),
                    child: Text(
                      '${d.cantidad}×',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                        color: AppColors.forest950,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      d.productoNombre,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: AppColors.ink900,
                      ),
                    ),
                  ),
                  Text(
                    Formatters.cop(d.subtotal),
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      fontFeatures: [FontFeature.tabularFigures()],
                      color: AppColors.ink600,
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (comanda.notas != null && comanda.notas!.isNotEmpty) ...[
            const SizedBox(height: 6),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.notes, size: 16, color: Color(0xFF92400E)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      comanda.notas!,
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF78350F),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const Divider(height: 22, color: AppColors.line),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.center,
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
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      fontFeatures: [FontFeature.tabularFigures()],
                      color: AppColors.forest950,
                    ),
                  ),
                ],
              ),
              if (comanda.esActiva)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (onCancelar != null)
                      IconButton(
                        tooltip: 'Cancelar comanda',
                        onPressed: ocupado ? null : onCancelar,
                        icon: const Icon(Icons.close, color: AppColors.danger, size: 20),
                      ),
                    if (textoAvanzar != null && onAvanzar != null) ...[
                      OutlinedButton(
                        onPressed: ocupado ? null : onAvanzar,
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          minimumSize: const Size(0, 40),
                        ),
                        child: Text(textoAvanzar),
                      ),
                      const SizedBox(width: 8),
                    ],
                    if (onCobrar != null)
                      FilledButton.icon(
                        onPressed: ocupado ? null : onCobrar,
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          minimumSize: const Size(0, 40),
                        ),
                        icon: const Icon(Icons.receipt_long, size: 17),
                        label: const Text('Cobrar'),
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

class _ProgresoComanda extends StatelessWidget {
  final int pasoActual;

  const _ProgresoComanda({required this.pasoActual});

  @override
  Widget build(BuildContext context) {
    const pasos = ['Pendiente', 'Cocina', 'Lista', 'Entregada'];
    return Row(
      children: List.generate(pasos.length * 2 - 1, (i) {
        if (i.isOdd) {
          final conectado = (i ~/ 2) < pasoActual;
          return Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 240),
              height: 2.5,
              margin: const EdgeInsets.symmetric(horizontal: 4),
              decoration: BoxDecoration(
                color: conectado ? AppColors.forest700 : AppColors.line,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          );
        }
        final idx = i ~/ 2;
        final activo = idx <= pasoActual;
        final actual = idx == pasoActual;
        return Column(
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 240),
              width: actual ? 12 : 9,
              height: actual ? 12 : 9,
              decoration: BoxDecoration(
                color: actual
                    ? AppColors.coral600
                    : (activo ? AppColors.forest700 : AppColors.line),
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(height: 3),
            Text(
              pasos[idx],
              style: TextStyle(
                fontSize: 10,
                fontWeight: actual ? FontWeight.w800 : FontWeight.w600,
                color: actual
                    ? AppColors.forest950
                    : (activo ? AppColors.forest700 : AppColors.ink600),
              ),
            ),
          ],
        );
      }),
    );
  }
}

class _SemaforoEspera extends StatelessWidget {
  final DateTime creadoEn;

  const _SemaforoEspera({required this.creadoEn});

  @override
  Widget build(BuildContext context) {
    final nivel = ComandaLogica.nivelEspera(creadoEn);
    final texto = ComandaLogica.textoEspera(creadoEn);
    final (bg, fg, dot) = switch (nivel) {
      NivelEspera.verde => (AppColors.sage50, AppColors.forest900, AppColors.success),
      NivelEspera.ambar => (const Color(0xFFFEF3C7), const Color(0xFF92400E), const Color(0xFFD97706)),
      NivelEspera.rojo => (const Color(0xFFFEE2E2), AppColors.danger, AppColors.danger),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            texto,
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              color: fg,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
