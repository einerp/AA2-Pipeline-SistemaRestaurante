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
  String _categoriaFiltro = 'Todas';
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

  int get _totalArticulos => _cantidades.values.fold(0, (s, q) => s + q);

  double get _subtotal {
    double sum = 0;
    _itemsSeleccionados.forEach((p, qty) => sum += p.precio * qty);
    return (sum * 100).round() / 100;
  }

  double get _totalEstimado => (_subtotal * 1.08 * 100).round() / 100;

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
    final categorias = [
      'Todas',
      ...widget.productos.where((p) => p.activo && p.stock > 0).map((p) => p.categoriaNombre).toSet(),
    ];

    final disponibles = widget.productos
        .where((p) =>
            p.activo &&
            p.stock > 0 &&
            (_categoriaFiltro == 'Todas' || p.categoriaNombre == _categoriaFiltro) &&
            p.nombre.toLowerCase().contains(_busqueda.toLowerCase()))
        .toList();

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.90,
      minChildSize: 0.65,
      maxChildSize: 0.96,
      builder: (context, scrollController) {
        return Column(
          children: [
            const SizedBox(height: 10),
            Container(
              width: 42,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.line,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 8, 6),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Nueva comanda a cocina',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                      ),
                      Text(
                        '$_totalArticulos artículos seleccionados',
                        style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                      ),
                    ],
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                children: [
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
                      prefixIcon: Icon(Icons.notes, size: 19),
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
                ],
              ),
            ),
            if (categorias.length > 2)
              SizedBox(
                height: 48,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                  scrollDirection: Axis.horizontal,
                  itemCount: categorias.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final cat = categorias[index];
                    final selected = cat == _categoriaFiltro;
                    return ChoiceChip(
                      label: Text(cat),
                      selected: selected,
                      selectedColor: AppColors.forest900,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: selected ? Colors.white : AppColors.ink900,
                      ),
                      onSelected: (_) => setState(() => _categoriaFiltro = cat),
                    );
                  },
                ),
              ),
            const Divider(height: 1, color: AppColors.line),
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
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      itemCount: disponibles.length,
                      separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.line),
                      itemBuilder: (context, index) {
                        final p = disponibles[index];
                        final qty = _cantidades[p.id] ?? 0;
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Row(
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: qty > 0 ? AppColors.forest900 : AppColors.sage50,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  p.nombre.isNotEmpty ? p.nombre[0].toUpperCase() : 'M',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w900,
                                    color: qty > 0 ? Colors.white : AppColors.forest900,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      p.nombre,
                                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                                    ),
                                    Text(
                                      '${Formatters.cop(p.precio)} · ${p.stock} disp.',
                                      style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                                    ),
                                  ],
                                ),
                              ),
                              Container(
                                decoration: BoxDecoration(
                                  color: AppColors.canvas,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: AppColors.line),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    IconButton(
                                      visualDensity: VisualDensity.compact,
                                      onPressed: qty > 0
                                          ? () => setState(() => _cantidades[p.id] = qty - 1)
                                          : null,
                                      icon: const Icon(Icons.remove_circle_outline, size: 20),
                                    ),
                                    SizedBox(
                                      width: 24,
                                      child: Text(
                                        '$qty',
                                        textAlign: TextAlign.center,
                                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900),
                                      ),
                                    ),
                                    IconButton(
                                      visualDensity: VisualDensity.compact,
                                      onPressed: qty < p.stock
                                          ? () => setState(() => _cantidades[p.id] = qty + 1)
                                          : null,
                                      icon: const Icon(
                                        Icons.add_circle_outline,
                                        size: 20,
                                        color: AppColors.forest700,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(
                16,
                12,
                16,
                MediaQuery.of(context).viewInsets.bottom + 16,
              ),
              decoration: const BoxDecoration(
                color: AppColors.forest950,
                borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
              ),
              child: SafeArea(
                top: false,
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Subtotal ${Formatters.cop(_subtotal)} + IVA',
                            style: const TextStyle(color: Colors.white70, fontSize: 11),
                          ),
                          Text(
                            Formatters.cop(_totalEstimado),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ],
                      ),
                    ),
                    FilledButton.icon(
                      onPressed: _guardando ? null : _enviar,
                      icon: _guardando
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.local_fire_department, size: 18),
                      label: const Text('Enviar a cocina'),
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}
