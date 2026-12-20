class Formatters {
  static String cop(num value) {
    final negative = value < 0;
    final rounded = value.abs().round().toString();
    final buffer = StringBuffer();
    for (var i = 0; i < rounded.length; i++) {
      final posFromEnd = rounded.length - i;
      buffer.write(rounded[i]);
      if (posFromEnd > 1 && posFromEnd % 3 == 1) {
        buffer.write('.');
      }
    }
    return '${negative ? '-' : ''}\$ ${buffer.toString()}';
  }

  static String fechaCorta(DateTime dt) {
    final local = dt.toLocal();
    const meses = [
      'ene', 'feb', 'mar', 'abr', 'may', 'jun',
      'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
    ];
    final hora = local.hour.toString().padLeft(2, '0');
    final min = local.minute.toString().padLeft(2, '0');
    return '${local.day} ${meses[local.month - 1]} · $hora:$min';
  }

  static String tiempoTranscurrido(DateTime dt, {DateTime? ahora}) {
    final diff = (ahora ?? DateTime.now()).difference(dt.toLocal());
    if (diff.inMinutes < 1) return 'Ahora';
    if (diff.inMinutes < 60) return 'Hace ${diff.inMinutes} min';
    if (diff.inHours < 24) return 'Hace ${diff.inHours} h';
    return fechaCorta(dt);
  }
}
