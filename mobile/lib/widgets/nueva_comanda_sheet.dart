import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/modelos.dart';

class NuevaComandaSheet extends StatefulWidget {
  final List<Mesa> mesas;
  final List<Cliente> clientes;
  final List<Producto> productos;
  final String? mesaPreseleccionadaId;
  final Future<void> Function({
    String? mesaId,
    required String mesaNombre,
    required String clienteNombre,
    required String clienteDocumento,
    String? notas,
    required Map<Producto, int> items,
  }) onGuardar;

  const NuevaComandaSheet({
    super.key,
    required this.mesas,
    required this.clientes,
    required this.productos,
    this.mesaPreseleccionadaId,
    required this.onGuardar,
  });

  @override
  State<NuevaComandaSheet> createState() => _NuevaComandaSheetState();
}

class _NuevaComandaSheetState extends State<NuevaComandaSheet> {
  String? _mesaId;
  String? _clienteId;
  String _busqueda = '';
  final _notasCtrl = TextEditingController();
  final Map<String, int> _cantidades = {};
  bool _guardando = false;

  @override
  void initState() {
    super.initState();
    _mesaId = widget.mesaPreseleccionadaId;
  }

  @override
  void dispose() {
    _notasCtrl.dispose();
    super.dispose();
  }

  Map<Producto, int> get _itemsSeleccionados {
    final map = <Producto, int>{};
    for (final p in widget.productos) {
      final qty = _cantidades[p.id] ?? 0;
      if (qty > 0) map[p] = qty;
    }
    return map;
  }

  double get _totalEstimado {
    double sum = 0;
    _itemsSeleccionados.forEach((p, qty) => sum += p.precio * qty);
    return (sum * 1.08 * 100).round() / 100;
  }

  Future<void> _enviar() async {
    final items = _itemsSeleccionados;
    if (items.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Agregue al menos un producto.')),
      );
      return;
    }
    setState(() => _guardando = true);
    try {
      final mesa = widget.mesas.where((m) => m.id == _mesaId).firstOrNull;
      final cliente = widget.clientes.where((c) => c.id == _clienteId).firstOrNull;
      await widget.onGuardar(
        mesaId: mesa?.id,
        mesaNombre: mesa?.nombre ?? 'Para llevar',
        clienteNombre: cliente?.nombre ?? 'Consumidor final',
        clienteDocumento: cliente?.documento ?? '222222222222',
        notas: _notasCtrl.text,
        items: items,
      );
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al guardar comanda: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final disponibles = widget.productos
        .where((p) =>
            p.activo &&
            p.stock > 0 &&
            p.nombre.toLowerCase().contains(_busqueda.toLowerCase()))
        .toList();

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.88,
      minChildSize: 0.6,
      maxChildSize: 0.95,
      builder: (context, scrollController) {
        return Padding(
          padding: EdgeInsets.only(
            left: 16,
            right: 16,
            top: 16,
            bottom: MediaQuery.of(context).viewInsets.bottom + 16,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Nueva comanda a cocina',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String?>(
                      initialValue: _mesaId,
                      decoration: const InputDecoration(labelText: 'Mesa'),
                      items: [
                        const DropdownMenuItem<String?>(
                          value: null,
                          child: Text('Para llevar'),
                        ),
                        ...widget.mesas.map(
                          (m) => DropdownMenuItem<String?>(
                            value: m.id,
                            child: Text(m.nombre),
                          ),
                        ),
                      ],
                      onChanged: (v) => setState(() => _mesaId = v),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String?>(
                      initialValue: _clienteId,
                      decoration: const InputDecoration(labelText: 'Cliente'),
                      items: [
                        const DropdownMenuItem<String?>(
                          value: null,
                          child: Text('Consumidor final'),
                        ),
                        ...widget.clientes.map(
                          (c) => DropdownMenuItem<String?>(
                            value: c.id,
                            child: Text(c.nombre, overflow: TextOverflow.ellipsis),
                          ),
                        ),
                      ],
                      onChanged: (v) => setState(() => _clienteId = v),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _notasCtrl,
                decoration: const InputDecoration(
                  labelText: 'Notas para cocina (opcional)',
                  hintText: 'Ej. Sin cebolla, término medio',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search),
                  hintText: 'Buscar plato o bebida...',
                ),
                onChanged: (v) => setState(() => _busqueda = v),
              ),
              const SizedBox(height: 10),
              Expanded(
                child: disponibles.isEmpty
                    ? const Center(
                        child: Text(
                          'No hay productos activos con inventario.',
                          style: TextStyle(color: AppColors.ink600),
                        ),
                      )
                    : ListView.separated(
                        controller: scrollController,
                        itemCount: disponibles.length,
                        separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.line),
                        itemBuilder: (context, index) {
                          final p = disponibles[index];
                          final qty = _cantidades[p.id] ?? 0;
                          return ListTile(
                            contentPadding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
                            title: Text(p.nombre, style: const TextStyle(fontWeight: FontWeight.w700)),
                            subtitle: Text('${Formatters.cop(p.precio)} · ${p.stock} disp.'),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                IconButton(
                                  onPressed: qty > 0
                                      ? () => setState(() => _cantidades[p.id] = qty - 1)
                                      : null,
                                  icon: const Icon(Icons.remove_circle_outline),
                                ),
                                Text(
                                  '$qty',
                                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                                ),
                                IconButton(
                                  onPressed: qty < p.stock
                                      ? () => setState(() => _cantidades[p.id] = qty + 1)
                                      : null,
                                  icon: const Icon(Icons.add_circle_outline, color: AppColors.forest700),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ),
              const SizedBox(height: 10),
              FilledButton.icon(
                onPressed: _guardando ? null : _enviar,
                icon: _guardando
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.local_fire_department),
                label: Text('Enviar a cocina · ${Formatters.cop(_totalEstimado)}'),
              ),
            ],
          ),
        );
      },
    );
  }
}
