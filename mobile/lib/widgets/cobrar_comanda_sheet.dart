import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/modelos.dart';

class CobroParams {
  final String metodoPago;
  final double descuento;
  final double propina;
  final String? referenciaPago;

  const CobroParams({
    required this.metodoPago,
    required this.descuento,
    required this.propina,
    this.referenciaPago,
  });
}

class CobrarComandaSheet extends StatefulWidget {
  final Comanda comanda;

  const CobrarComandaSheet({super.key, required this.comanda});

  @override
  State<CobrarComandaSheet> createState() => _CobrarComandaSheetState();
}

class _CobrarComandaSheetState extends State<CobrarComandaSheet> {
  String _metodo = 'efectivo';
  final _descuentoCtrl = TextEditingController();
  final _propinaCtrl = TextEditingController();
  final _recibidoCtrl = TextEditingController();
  final _referenciaCtrl = TextEditingController();

  @override
  void dispose() {
    _descuentoCtrl.dispose();
    _propinaCtrl.dispose();
    _recibidoCtrl.dispose();
    _referenciaCtrl.dispose();
    super.dispose();
  }

  double _parseNumero(TextEditingController ctrl) {
    final limpio = ctrl.text.trim().replaceAll(',', '.');
    return double.tryParse(limpio) ?? 0;
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.of(context).viewInsets.bottom;
    final resumen = CobroLogica.calcular(
      subtotal: widget.comanda.subtotal,
      descuento: _parseNumero(_descuentoCtrl),
      propina: _parseNumero(_propinaCtrl),
      recibido: _parseNumero(_recibidoCtrl),
    );
    final esEfectivo = _metodo == 'efectivo';

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 16, 20, 20 + bottom),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Cobrar comanda #${widget.comanda.numero}',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                      ),
                      Text(
                        '${widget.comanda.mesaNombre} · ${widget.comanda.clienteNombre}',
                        style: const TextStyle(fontSize: 13, color: AppColors.ink600),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            const SizedBox(height: 12),
            const Text(
              'Método de pago',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: CobroLogica.metodosPago.map((entry) {
                final (id, etiqueta) = entry;
                final selected = _metodo == id;
                return ChoiceChip(
                  label: Text(etiqueta),
                  selected: selected,
                  selectedColor: AppColors.forest950,
                  labelStyle: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: selected ? Colors.white : AppColors.ink900,
                  ),
                  onSelected: (_) => setState(() => _metodo = id),
                );
              }).toList(),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _descuentoCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Descuento COP',
                      hintText: '0',
                      isDense: true,
                    ),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _propinaCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Propina COP',
                      hintText: '0',
                      isDense: true,
                    ),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (esEfectivo) ...[
              TextField(
                controller: _recibidoCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Efectivo recibido (opcional)',
                  hintText: 'Ej. 50000',
                  isDense: true,
                ),
                onChanged: (_) => setState(() {}),
              ),
              if (_recibidoCtrl.text.trim().isNotEmpty) ...[
                const SizedBox(height: 8),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: resumen.faltante > 0
                        ? const Color(0xFFFEE2E2)
                        : AppColors.sage50,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    resumen.faltante > 0
                        ? 'Faltan ${Formatters.cop(resumen.faltante)}'
                        : 'Cambio a devolver: ${Formatters.cop(resumen.cambio)}',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      color: resumen.faltante > 0
                          ? AppColors.danger
                          : AppColors.forest900,
                    ),
                  ),
                ),
              ],
            ] else
              TextField(
                controller: _referenciaCtrl,
                decoration: InputDecoration(
                  labelText: 'Referencia ${CobroLogica.etiquetaMetodo(_metodo)}',
                  hintText: 'Código o comprobante (opcional)',
                  isDense: true,
                ),
              ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.canvas,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.line),
              ),
              child: Column(
                children: [
                  _FilaResumen('Subtotal', Formatters.cop(resumen.subtotal)),
                  if (resumen.descuento > 0)
                    _FilaResumen(
                      'Descuento',
                      '-${Formatters.cop(resumen.descuento)}',
                      color: AppColors.danger,
                    ),
                  _FilaResumen('IVA (8 %)', Formatters.cop(resumen.impuesto)),
                  if (resumen.propina > 0)
                    _FilaResumen(
                      'Propina',
                      '+${Formatters.cop(resumen.propina)}',
                      color: AppColors.success,
                    ),
                  const Divider(height: 16, color: AppColors.line),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Total a cobrar',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                      ),
                      Text(
                        Formatters.cop(resumen.total),
                        style: const TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w900,
                          color: AppColors.forest950,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () {
                  Navigator.pop(
                    context,
                    CobroParams(
                      metodoPago: _metodo,
                      descuento: resumen.descuento,
                      propina: resumen.propina,
                      referenciaPago: esEfectivo ? null : _referenciaCtrl.text.trim(),
                    ),
                  );
                },
                icon: const Icon(Icons.check),
                label: Text('Facturar ${Formatters.cop(resumen.total)}'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _FilaResumen extends StatelessWidget {
  final String label;
  final String valor;
  final Color? color;

  const _FilaResumen(this.label, this.valor, {this.color});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: AppColors.ink600)),
          Text(
            valor,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: color ?? AppColors.ink900,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
