import 'package:flutter/foundation.dart';
import '../models/modelos.dart';
import '../services/restaurante_service.dart';

class RestauranteController extends ChangeNotifier {
  final RestauranteService _service;

  RestauranteController(this._service);

  bool cargando = false;
  bool procesando = false;
  String? error;

  List<Categoria> categorias = const [];
  List<Producto> productos = const [];
  List<Mesa> mesas = const [];
  List<Cliente> clientes = const [];
  List<Comanda> comandas = const [];
  List<Factura> facturas = const [];

  String filtroComanda = 'activas';

  int get comandasActivasCount => comandas.where((c) => c.esActiva).length;

  List<Comanda> get comandasFiltradas {
    return comandas.where((c) {
      if (filtroComanda == 'activas') return c.esActiva;
      if (filtroComanda == 'historial') return !c.esActiva;
      return c.estado == filtroComanda;
    }).toList();
  }

  void cambiarFiltroComanda(String filtro) {
    filtroComanda = filtro;
    notifyListeners();
  }

  Future<void> cargar() async {
    cargando = true;
    error = null;
    notifyListeners();
    try {
      final datos = await _service.cargarTodo();
      categorias = datos.categorias;
      productos = datos.productos;
      mesas = datos.mesas;
      clientes = datos.clientes;
      comandas = datos.comandas;
      facturas = datos.facturas;
    } catch (e) {
      error = e.toString();
    } finally {
      cargando = false;
      notifyListeners();
    }
  }

  Future<void> recargarSilencioso() async {
    try {
      final datos = await _service.cargarTodo();
      categorias = datos.categorias;
      productos = datos.productos;
      mesas = datos.mesas;
      clientes = datos.clientes;
      comandas = datos.comandas;
      facturas = datos.facturas;
      error = null;
      notifyListeners();
    } catch (_) {
      // Mantiene los datos actuales si ocurre un microcorte de red en segundo plano.
    }
  }

  Future<void> ejecutarAccion(Future<void> Function() accion) async {
    procesando = true;
    notifyListeners();
    try {
      await accion();
      await cargar();
    } finally {
      procesando = false;
      notifyListeners();
    }
  }
}
