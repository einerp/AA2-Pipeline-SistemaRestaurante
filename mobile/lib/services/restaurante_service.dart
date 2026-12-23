import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/modelos.dart';

class DatosRestaurante {
  final List<Categoria> categorias;
  final List<Producto> productos;
  final List<Mesa> mesas;
  final List<Cliente> clientes;
  final List<Comanda> comandas;
  final List<Factura> facturas;

  const DatosRestaurante({
    required this.categorias,
    required this.productos,
    required this.mesas,
    required this.clientes,
    required this.comandas,
    required this.facturas,
  });
}

class RestauranteService {
  final SupabaseClient _client;

  RestauranteService(this._client);

  Future<DatosRestaurante> cargarTodo() async {
    final results = await Future.wait([
      _client.from('ml_categorias').select('*').order('nombre'),
      _client.from('ml_productos').select('*, categorias:ml_categorias(nombre)').order('nombre'),
      _client.from('ml_mesas').select('*').order('nombre'),
      _client.from('ml_clientes').select('*').order('nombre'),
      _client.from('ml_comandas').select('*, detalle_comanda:ml_detalle_comanda(*)').order('creado_en', ascending: false).limit(100),
      _client.from('ml_facturas').select('*').order('creado_en', ascending: false).limit(50),
    ]);

    List<T> parsear<T>(dynamic data, T Function(Map<String, dynamic>) mapper) {
      final list = data as List<dynamic>? ?? const [];
      return list.whereType<Map<String, dynamic>>().map(mapper).toList();
    }

    return DatosRestaurante(
      categorias: parsear(results[0], Categoria.fromJson),
      productos: parsear(results[1], Producto.fromJson),
      mesas: parsear(results[2], Mesa.fromJson),
      clientes: parsear(results[3], Cliente.fromJson),
      comandas: parsear(results[4], Comanda.fromJson),
      facturas: parsear(results[5], Factura.fromJson),
    );
  }

  Future<void> crearComanda({
    String? mesaId,
    required String mesaNombre,
    required String clienteNombre,
    required String clienteDocumento,
    String? notas,
    required Map<Producto, int> items,
  }) async {
    if (items.isEmpty) {
      throw ArgumentError('Seleccione al menos un producto.');
    }
    final comanda = await _client
        .from('ml_comandas')
        .insert({
          'mesa_id': mesaId,
          'mesa_nombre': mesaNombre,
          'cliente_nombre': clienteNombre,
          'cliente_documento': clienteDocumento,
          'estado': 'pendiente',
          'notas': (notas?.trim().isEmpty ?? true) ? null : notas!.trim(),
        })
        .select()
        .single();

    final detalles = items.entries.map((entry) {
      final p = entry.key;
      final qty = entry.value;
      return {
        'comanda_id': comanda['id'],
        'producto_id': p.id,
        'producto_nombre': p.nombre,
        'cantidad': qty,
        'precio_unitario': p.precio,
        'subtotal': (p.precio * qty * 100).round() / 100,
      };
    }).toList();

    await _client.from('ml_detalle_comanda').insert(detalles);

    if (mesaId != null && mesaId.isNotEmpty) {
      await _client.from('ml_mesas').update({'estado': 'ocupada'}).eq('id', mesaId);
    }
  }

  Future<void> actualizarEstadoComanda(String comandaId, String nuevoEstado) async {
    await _client.from('ml_comandas').update({'estado': nuevoEstado}).eq('id', comandaId);
  }

  Future<void> cancelarComanda(Comanda comanda) async {
    await _client.from('ml_comandas').update({'estado': 'cancelada'}).eq('id', comanda.id);
    if (comanda.mesaId != null) {
      await _client.from('ml_mesas').update({'estado': 'disponible'}).eq('id', comanda.mesaId!);
    }
  }

  Future<int> facturarComanda(
    Comanda comanda, {
    String metodoPago = 'efectivo',
    double descuento = 0,
    double propina = 0,
    String? referenciaPago,
  }) async {
    final items = comanda.detalles
        .where((d) => d.productoId != null)
        .map((d) => {'producto_id': d.productoId, 'cantidad': d.cantidad})
        .toList();

    if (items.isEmpty) {
      throw StateError('La comanda no contiene productos válidos para facturar.');
    }

    final refLimpia = referenciaPago?.trim();
    final factura = await _client.rpc(
      'ml_crear_factura',
      params: {
        'p_cliente_nombre': comanda.clienteNombre,
        'p_cliente_documento': comanda.clienteDocumento,
        'p_items': items,
        'p_metodo_pago': metodoPago,
        'p_descuento': descuento,
        'p_propina': propina,
        'p_referencia_pago': (refLimpia == null || refLimpia.isEmpty) ? null : refLimpia,
      },
    ) as Map<String, dynamic>;

    await _client
        .from('ml_comandas')
        .update({'estado': 'facturada', 'factura_id': factura['id']})
        .eq('id', comanda.id);

    if (comanda.mesaId != null) {
      await _client.from('ml_mesas').update({'estado': 'disponible'}).eq('id', comanda.mesaId!);
    }

    return (factura['numero'] as num).toInt();
  }

  Future<void> crearMesa({
    required String nombre,
    required String zona,
    required int capacidad,
    String estado = 'disponible',
    String? nota,
  }) async {
    await _client.from('ml_mesas').insert({
      'nombre': nombre.trim(),
      'zona': zona.trim(),
      'capacidad': capacidad,
      'estado': estado,
      'nota': (nota?.trim().isEmpty ?? true) ? null : nota!.trim(),
    });
  }

  Future<void> rotarEstadoMesa(Mesa mesa) async {
    const orden = ['disponible', 'ocupada', 'reservada'];
    final idx = orden.indexOf(mesa.estado);
    final siguiente = orden[(idx + 1) % orden.length];
    await _client.from('ml_mesas').update({'estado': siguiente}).eq('id', mesa.id);
  }

  RealtimeChannel suscribirTiempoReal(VoidCallback onCambio) {
    final canal = _client.channel('mesa-lista-live');
    canal
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'ml_categorias',
          callback: (_) => onCambio(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'ml_productos',
          callback: (_) => onCambio(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'ml_comandas',
          callback: (_) => onCambio(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'ml_detalle_comanda',
          callback: (_) => onCambio(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'ml_mesas',
          callback: (_) => onCambio(),
        )
        .subscribe();
    return canal;
  }

  Future<void> cancelarSuscripcion(RealtimeChannel canal) => _client.removeChannel(canal);
}
