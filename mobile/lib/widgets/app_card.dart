import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';

class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor ?? AppColors.line),
      ),
      child: child,
    );
  }
}

class EstadoBadge extends StatelessWidget {
  final String texto;
  final Color fondo;
  final Color textoColor;

  const EstadoBadge({
    super.key,
    required this.texto,
    required this.fondo,
    required this.textoColor,
  });

  factory EstadoBadge.comanda(String estado, String etiqueta) {
    switch (estado) {
      case 'pendiente':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFFEF3C7),
          textoColor: const Color(0xFF92400E),
        );
      case 'en_preparacion':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFFEECE6),
          textoColor: AppColors.coral700,
        );
      case 'listo':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFD1FAE5),
          textoColor: AppColors.forest950,
        );
      case 'entregado':
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFDBEAFE),
          textoColor: const Color(0xFF1E40AF),
        );
      default:
        return EstadoBadge(
          texto: etiqueta,
          fondo: const Color(0xFFE5E7EB),
          textoColor: AppColors.ink600,
        );
    }
  }

  factory EstadoBadge.mesa(String estado) {
    switch (estado) {
      case 'ocupada':
        return const EstadoBadge(
          texto: 'Ocupada',
          fondo: Color(0xFFFEECE6),
          textoColor: AppColors.coral700,
        );
      case 'reservada':
        return const EstadoBadge(
          texto: 'Reservada',
          fondo: Color(0xFFDBEAFE),
          textoColor: Color(0xFF1E40AF),
        );
      default:
        return const EstadoBadge(
          texto: 'Disponible',
          fondo: AppColors.sage100,
          textoColor: AppColors.forest950,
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
      child: Text(
        texto,
        style: TextStyle(
          color: textoColor,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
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
    return AppCard(
      color: destacado ? AppColors.forest900 : AppColors.surface,
      borderColor: destacado ? AppColors.forest900 : AppColors.line,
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
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: destacado ? Colors.white70 : AppColors.ink600,
                  ),
                ),
              ),
              Icon(
                icono,
                size: 20,
                color: destacado ? AppColors.coral600 : AppColors.forest700,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            valor,
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: destacado ? Colors.white : (valorColor ?? AppColors.ink900),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitulo,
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
