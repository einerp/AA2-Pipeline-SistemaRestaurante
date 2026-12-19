import 'package:flutter/material.dart';

class NuevaMesaSheet extends StatefulWidget {
  final Future<void> Function({
    required String nombre,
    required String zona,
    required int capacidad,
    String? nota,
  }) onGuardar;

  const NuevaMesaSheet({super.key, required this.onGuardar});

  @override
  State<NuevaMesaSheet> createState() => _NuevaMesaSheetState();
}

class _NuevaMesaSheetState extends State<NuevaMesaSheet> {
  final _formKey = GlobalKey<FormState>();
  final _nombreCtrl = TextEditingController();
  final _zonaCtrl = TextEditingController(text: 'Salón');
  final _capCtrl = TextEditingController(text: '4');
  final _notaCtrl = TextEditingController();
  bool _guardando = false;

  @override
  void dispose() {
    _nombreCtrl.dispose();
    _zonaCtrl.dispose();
    _capCtrl.dispose();
    _notaCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _guardando = true);
    try {
      await widget.onGuardar(
        nombre: _nombreCtrl.text,
        zona: _zonaCtrl.text,
        capacidad: int.tryParse(_capCtrl.text) ?? 4,
        nota: _notaCtrl.text,
      );
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al crear mesa: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 16,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Nueva mesa',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _nombreCtrl,
                decoration: const InputDecoration(labelText: 'Nombre o número', hintText: 'Ej. Mesa 1'),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Obligatorio' : null,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _zonaCtrl,
                      decoration: const InputDecoration(labelText: 'Zona'),
                      validator: (v) => (v == null || v.trim().length < 2) ? 'Obligatorio' : null,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _capCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Capacidad'),
                      validator: (v) {
                        final n = int.tryParse(v ?? '');
                        return (n == null || n < 1 || n > 30) ? 'Entre 1 y 30' : null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _notaCtrl,
                decoration: const InputDecoration(labelText: 'Nota / Reserva (opcional)'),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: _guardando ? null : _submit,
                icon: const Icon(Icons.check),
                label: const Text('Guardar mesa'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
