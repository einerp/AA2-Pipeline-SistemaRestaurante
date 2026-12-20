import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../state/restaurante_controller.dart';
import '../widgets/app_card.dart';

class CatalogoFacturasScreen extends StatefulWidget {
  final RestauranteController controller;

  const CatalogoFacturasScreen({super.key, required this.controller});

  @override
  State<CatalogoFacturasScreen> createState() => _CatalogoFacturasScreenState();
}

class _CatalogoFacturasScreenState extends State<CatalogoFacturasScreen> {
  String _vista = 'menu';
  String _busqueda = '';
  String _categoria = 'Todas';

  @override
  Widget build(BuildContext context) {
    final productos = widget.controller.productos;
    final facturas = widget.controller.facturas;
    final bajoStock = productos.where((p) => p.activo && p.stock <= 5).toList();

    final categorias = [
      'Todas',
      ...productos.map((p) => p.categoriaNombre).toSet(),
    ];

    final filtrados = productos.where((p) {
      final matchCat = _categoria == 'Todas' || p.categoriaNombre == _categoria;
      final q = _busqueda.trim().toLowerCase();
      final matchQ = q.isEmpty || p.nombre.toLowerCase().contains(q) || p.sku.toLowerCase().contains(q);
      return matchCat && matchQ;
    }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: SegmentedButton<String>(
            segments: [
              ButtonSegment(
                value: 'menu',
                label: Text('Menú (${productos.length})'),
                icon: const Icon(Icons.inventory_2_outlined),
              ),
              ButtonSegment(
                value: 'facturas',
                label: Text('Facturas (${facturas.length})'),
                icon: const Icon(Icons.receipt_long),
              ),
            ],
            selected: {_vista},
            onSelectionChanged: (s) => setState(() => _vista = s.first),
          ),
        ),
        if (_vista == 'menu') ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: TextField(
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Buscar por nombre o SKU...',
                isDense: true,
              ),
              onChanged: (v) => setState(() => _busqueda = v),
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
                  final selected = cat == _categoria;
                  return ChoiceChip(
                    label: Text(cat),
                    selected: selected,
                    selectedColor: AppColors.forest950,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: selected ? Colors.white : AppColors.ink900,
                    ),
                    onSelected: (_) => setState(() => _categoria = cat),
                  );
                },
              ),
            ),
        ],
        Expanded(
          child: RefreshIndicator(
            onRefresh: widget.controller.cargar,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
              children: _vista == 'menu'
                  ? [
                      if (bajoStock.isNotEmpty) ...[
                        AppCard(
                          color: const Color(0xFFFFFBEB),
                          borderColor: const Color(0xFFF59E0B),
                          padding: const EdgeInsets.all(12),
                          child: Row(
                            children: [
                              const Icon(Icons.warning_amber_rounded, color: Color(0xFFB45309)),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  '${bajoStock.length} producto(s) con bajo inventario (≤ 5 und.).',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                    color: Color(0xFF78350F),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if (filtrados.isEmpty)
                        const AppCard(
                          child: Text(
                            'No hay productos para mostrar. Agréguelos desde la web o cambie el filtro.',
                            style: TextStyle(color: AppColors.ink600),
                          ),
                        )
                      else
                        ...filtrados.map(
                          (p) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: AppCard(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              child: Row(
                                children: [
                                  Container(
                                    width: 44,
                                    height: 44,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color: p.activo ? AppColors.sage50 : AppColors.canvas,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Text(
                                      p.nombre.isNotEmpty ? p.nombre[0].toUpperCase() : 'P',
                                      style: const TextStyle(
                                        fontSize: 17,
                                        fontWeight: FontWeight.w900,
                                        color: AppColors.forest900,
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
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                                        ),
                                        Text(
                                          '${p.categoriaNombre} · SKU ${p.sku}',
                                          style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text(
                                        Formatters.cop(p.precio),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w900,
                                          fontSize: 14.5,
                                          fontFeatures: [FontFeature.tabularFigures()],
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: p.stock <= 5 ? AppColors.coral50 : AppColors.sage100,
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          '${p.stock} und.',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: p.stock <= 5 ? AppColors.coral700 : AppColors.forest900,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ]
                  : [
                      if (facturas.isEmpty)
                        const AppCard(
                          child: Text(
                            'Todavía no se han emitido facturas.',
                            style: TextStyle(color: AppColors.ink600),
                          ),
                        )
                      else
                        ...facturas.map(
                          (f) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: AppCard(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              child: Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(10),
                                    decoration: BoxDecoration(
                                      color: AppColors.sage50,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: const Icon(
                                      Icons.receipt_long,
                                      color: AppColors.forest900,
                                      size: 20,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'Factura #${f.numero} · ${f.clienteNombre}',
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                                        ),
                                        Text(
                                          Formatters.fechaCorta(f.creadoEn),
                                          style: const TextStyle(fontSize: 12, color: AppColors.ink600),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Text(
                                    Formatters.cop(f.total),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w900,
                                      fontSize: 15,
                                      fontFeatures: [FontFeature.tabularFigures()],
                                      color: AppColors.forest950,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ],
            ),
          ),
        ),
      ],
    );
  }
}
