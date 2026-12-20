import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';

class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;
  final Color? accentColor;
  final List<BoxShadow>? shadows;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color,
    this.borderColor,
    this.accentColor,
    this.shadows = AppShadows.card,
  });

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(18);
    return Container(
      decoration: BoxDecoration(
        color: color ?? AppColors.surface,
        borderRadius: radius,
        border: Border.all(color: borderColor ?? AppColors.line),
        boxShadow: shadows,
      ),
      clipBehavior: Clip.antiAlias,
      child: accentColor == null
          ? Padding(padding: padding, child: child)
          : IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(width: 5, color: accentColor),
                  Expanded(child: Padding(padding: padding, child: child)),
                ],
              ),
            ),
    );
  }
}

class EstadoBadge extends StatelessWidget {
  final String texto;
  final Color fondo;
  final Color textoColor;
  final Color? puntoColor;

  const EstadoBadge({
    super.key,
    required this.texto,
    required this.fondo,
    required this.textoColor,
    this.puntoColor,
  });

  factory EstadoBadge.comanda(String estado, String etiqueta) {
    switch (estado) {
      case 'pendiente':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFFEF3C7),
          textoColor: const Color(0xFF92400E),
          puntoColor: const Color(0xFFD97706),
        );
      case 'en_preparacion':
        return EstadoBadge(
          texto: etiqueta,
          fondo: AppColors.coral50,
          textoColor: AppColors.coral700,
          puntoColor: AppColors.coral600,
        );
      case 'listo':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFD1FAE5),
          textoColor: AppColors.forest950,
          puntoColor: AppColors.success,
        );
      case 'entregado':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFDBEAFE),
          textoColor: const Color(0xFF1E40AF),
          puntoColor: const Color(0xFF2563EB),
        );
      default:
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFE5E7EB),
          textoColor: AppColors.ink600,
          puntoColor: AppColors.ink600,
        );
    }
  }

  factory EstadoBadge.mesa(String estado) {
    switch (estado) {
      case 'ocupada':
        return const EstadoBadge(
          texto: 'Ocupada',
          fondo: AppColors.coral50,
          textoColor: AppColors.coral700,
          puntoColor: AppColors.coral600,
        );
      case 'reservada':
        return const EstadoBadge(
          texto: 'Reservada',
          fondo: Color(0xFFDBEAFE),
          textoColor: Color(0xFF1E40AF),
          puntoColor: Color(0xFF2563EB),
        );
      default:
        return const EstadoBadge(
          texto: 'Disponible',
          fondo: AppColors.sage100,
          textoColor: AppColors.forest950,
          puntoColor: AppColors.success,
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: fondo,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (puntoColor != null) ...[
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(color: puntoColor, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            texto,
            style: TextStyle(
              color: textoColor,
              fontSize: 12,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

class MetricTile extends StatelessWidget {
  final String titulo;
  final String valor;
  final String subtitulo;
  final IconData icono;
  final bool destacado;
  final Color? valorColor;

  const MetricTile({
    super.key,
    required this.titulo,
    required this.valor,
    required this.subtitulo,
    required this.icono,
    this.destacado = false,
    this.valorColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        gradient: destacado
            ? const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [AppColors.forest950, AppColors.forest900],
              )
            : null,
        color: destacado ? null : AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: destacado ? AppColors.forest900 : AppColors.line),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  titulo,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: destacado ? Colors.white70 : AppColors.ink600,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: destacado ? Colors.white12 : AppColors.sage50,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  icono,
                  size: 16,
                  color: destacado ? AppColors.coral600 : AppColors.forest700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            valor,
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.5,
              fontFeatures: const [FontFeature.tabularFigures()],
              color: destacado ? Colors.white : (valorColor ?? AppColors.ink900),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitulo,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11,
              color: destacado ? Colors.white70 : AppColors.ink600,
            ),
          ),
        ],
      ),
    );
  }
}
