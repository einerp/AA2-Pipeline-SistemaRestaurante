class Categoria {
  final String id;
  final String nombre;
  final String? descripcion;

  const Categoria({
    required this.id,
    required this.nombre,
    this.descripcion,
  });

  factory Categoria.fromJson(Map<String, dynamic> json) => Categoria(
        id: json['id'] as String,
        nombre: json['nombre'] as String? ?? '',
        descripcion: json['descripcion'] as String?,
      );
}

class Producto {
  final String id;
  final String categoriaId;
  final String categoriaNombre;
  final String nombre;
  final String sku;
  final double precio;
  final int stock;
  final bool activo;

  const Producto({
    required this.id,
    required this.categoriaId,
    required this.categoriaNombre,
    required this.nombre,
    required this.sku,
    required this.precio,
    required this.stock,
    required this.activo,
  });

  factory Producto.fromJson(Map<String, dynamic> json) {
    final cat = json['categorias'];
    final catNombre = cat is Map<String, dynamic> ? (cat['nombre'] as String? ?? 'General') : 'General';
    return Producto(
      id: json['id'] as String,
      categoriaId: json['categoria_id'] as String? ?? '',
      categoriaNombre: catNombre,
      nombre: json['nombre'] as String? ?? '',
      sku: json['sku'] as String? ?? '',
      precio: (json['precio'] as num?)?.toDouble() ?? 0,
      stock: (json['stock'] as num?)?.toInt() ?? 0,
      activo: json['activo'] as bool? ?? true,
    );
  }
}

class Mesa {
  final String id;
  final String nombre;
  final String zona;
  final int capacidad;
  final String estado;
  final String? nota;

  const Mesa({
    required this.id,
    required this.nombre,
    required this.zona,
    required this.capacidad,
    required this.estado,
    this.nota,
  });

  factory Mesa.fromJson(Map<String, dynamic> json) => Mesa(
        id: json['id'] as String,
        nombre: json['nombre'] as String? ?? '',
        zona: json['zona'] as String? ?? 'Salón',
        capacidad: (json['capacidad'] as num?)?.toInt() ?? 4,
        estado: json['estado'] as String? ?? 'disponible',
        nota: json['nota'] as String?,
      );
}

class Cliente {
  final String id;
  final String nombre;
  final String documento;
  final String? telefono;
  final String? correo;

  const Cliente({
    required this.id,
    required this.nombre,
    required this.documento,
    this.telefono,
    this.correo,
  });

  factory Cliente.fromJson(Map<String, dynamic> json) => Cliente(
        id: json['id'] as String,
        nombre: json['nombre'] as String? ?? '',
        documento: json['documento'] as String? ?? '',
        telefono: json['telefono'] as String?,
        correo: json['correo'] as String?,
      );
}

class DetalleComanda {
  final String id;
  final String? productoId;
  final String productoNombre;
  final int cantidad;
  final double precioUnitario;
  final double subtotal;

  const DetalleComanda({
    required this.id,
    required this.productoId,
    required this.productoNombre,
    required this.cantidad,
    required this.precioUnitario,
    required this.subtotal,
  });

  factory DetalleComanda.fromJson(Map<String, dynamic> json) => DetalleComanda(
        id: json['id'] as String,
        productoId: json['producto_id'] as String?,
        productoNombre: json['producto_nombre'] as String? ?? '',
        cantidad: (json['cantidad'] as num?)?.toInt() ?? 1,
        precioUnitario: (json['precio_unitario'] as num?)?.toDouble() ?? 0,
        subtotal: (json['subtotal'] as num?)?.toDouble() ?? 0,
      );
}

class Comanda {
  final String id;
  final int numero;
  final String? mesaId;
  final String mesaNombre;
  final String clienteNombre;
  final String clienteDocumento;
  final String estado;
  final String? notas;
  final DateTime creadoEn;
  final List<DetalleComanda> detalles;

  const Comanda({
    required this.id,
    required this.numero,
    required this.mesaId,
    required this.mesaNombre,
    required this.clienteNombre,
    required this.clienteDocumento,
    required this.estado,
    this.notas,
    required this.creadoEn,
    required this.detalles,
  });

  double get subtotal => detalles.fold(0, (s, d) => s + d.subtotal);
  double get totalConIva => (subtotal * 1.08 * 100).round() / 100;
  bool get esActiva => estado != 'facturada' && estado != 'cancelada';

  factory Comanda.fromJson(Map<String, dynamic> json) {
    final raw = json['detalle_comanda'] as List<dynamic>? ?? const [];
    return Comanda(
      id: json['id'] as String,
      numero: (json['numero'] as num?)?.toInt() ?? 0,
      mesaId: json['mesa_id'] as String?,
      mesaNombre: json['mesa_nombre'] as String? ?? 'Para llevar',
      clienteNombre: json['cliente_nombre'] as String? ?? 'Consumidor final',
      clienteDocumento: json['cliente_documento'] as String? ?? '222222222222',
      estado: json['estado'] as String? ?? 'pendiente',
      notas: json['notas'] as String?,
      creadoEn: DateTime.tryParse(json['creado_en'] as String? ?? '') ?? DateTime.now(),
      detalles: raw.whereType<Map<String, dynamic>>().map(DetalleComanda.fromJson).toList(),
    );
  }
}

class Factura {
  final String id;
  final int numero;
  final String clienteNombre;
  final String clienteDocumento;
  final double subtotal;
  final double descuento;
  final double impuesto;
  final double propina;
  final double total;
  final String metodoPago;
  final String? referenciaPago;
  final DateTime creadoEn;

  const Factura({
    required this.id,
    required this.numero,
    required this.clienteNombre,
    required this.clienteDocumento,
    required this.subtotal,
    this.descuento = 0,
    required this.impuesto,
    this.propina = 0,
    required this.total,
    this.metodoPago = 'efectivo',
    this.referenciaPago,
    required this.creadoEn,
  });

  factory Factura.fromJson(Map<String, dynamic> json) => Factura(
        id: json['id'] as String,
        numero: (json['numero'] as num?)?.toInt() ?? 0,
        clienteNombre: json['cliente_nombre'] as String? ?? '',
        clienteDocumento: json['cliente_documento'] as String? ?? '',
        subtotal: (json['subtotal'] as num?)?.toDouble() ?? 0,
        descuento: (json['descuento'] as num?)?.toDouble() ?? 0,
        impuesto: (json['impuesto'] as num?)?.toDouble() ?? 0,
        propina: (json['propina'] as num?)?.toDouble() ?? 0,
        total: (json['total'] as num?)?.toDouble() ?? 0,
        metodoPago: json['metodo_pago'] as String? ?? 'efectivo',
        referenciaPago: json['referencia_pago'] as String?,
        creadoEn: DateTime.tryParse(json['creado_en'] as String? ?? '') ?? DateTime.now(),
      );
}

enum NivelEspera { verde, ambar, rojo }

class ResumenCobro {
  final double subtotal;
  final double descuento;
  final double base;
  final double impuesto;
  final double propina;
  final double total;
  final double cambio;
  final double faltante;

  const ResumenCobro({
    required this.subtotal,
    required this.descuento,
    required this.base,
    required this.impuesto,
    required this.propina,
    required this.total,
    required this.cambio,
    required this.faltante,
  });
}

class CobroLogica {
  static const List<(String, String)> metodosPago = [
    ('efectivo', 'Efectivo'),
    ('transferencia', 'Transferencia'),
    ('tarjeta', 'Tarjeta'),
    ('wompi', 'Wompi'),
    ('epayco', 'ePayco'),
    ('otro', 'Otro'),
  ];

  static String etiquetaMetodo(String id) {
    for (final (clave, etiqueta) in metodosPago) {
      if (clave == id) return etiqueta;
    }
    return 'Efectivo';
  }

  static double _redondear(double v) => (v * 100).round() / 100;

  static ResumenCobro calcular({
    required double subtotal,
    double descuento = 0,
    double propina = 0,
    double recibido = 0,
  }) {
    final descSeguro = descuento < 0 ? 0.0 : (descuento > subtotal ? subtotal : _redondear(descuento));
    final base = _redondear(subtotal - descSeguro);
    final impuesto = _redondear(base * 0.08);
    final propinaSegura = propina < 0 ? 0.0 : _redondear(propina);
    final total = _redondear(base + impuesto + propinaSegura);
    final diff = _redondear(recibido - total);
    return ResumenCobro(
      subtotal: _redondear(subtotal),
      descuento: descSeguro,
      base: base,
      impuesto: impuesto,
      propina: propinaSegura,
      total: total,
      cambio: diff > 0 ? diff : 0,
      faltante: diff < 0 ? diff.abs() : 0,
    );
  }
}

class ComandaLogica {
  static NivelEspera nivelEspera(DateTime creadoEn, {DateTime? ahora}) {
    final minutos = (ahora ?? DateTime.now()).difference(creadoEn.toLocal()).inMinutes;
    if (minutos >= 20) return NivelEspera.rojo;
    if (minutos >= 10) return NivelEspera.ambar;
    return NivelEspera.verde;
  }

  static String textoEspera(DateTime creadoEn, {DateTime? ahora}) {
    final minutos = (ahora ?? DateTime.now()).difference(creadoEn.toLocal()).inMinutes;
    if (minutos < 1) return 'Ahora';
    if (minutos < 60) return '$minutos min';
    return '${minutos ~/ 60} h ${minutos % 60} m';
  }
  static const Map<String, String> etiquetas = {
    'pendiente': 'Pendiente',
    'en_preparacion': 'En cocina',
    'listo': 'Lista',
    'entregado': 'Entregada',
    'facturada': 'Facturada',
    'cancelada': 'Cancelada',
  };

  static const Map<String, String> siguienteEstado = {
    'pendiente': 'en_preparacion',
    'en_preparacion': 'listo',
    'listo': 'entregado',
  };

  static const Map<String, String> textoAccion = {
    'pendiente': 'Iniciar cocina',
    'en_preparacion': 'Marcar lista',
    'listo': 'Entregar',
  };

  static String? siguiente(String estadoActual) => siguienteEstado[estadoActual];
}
