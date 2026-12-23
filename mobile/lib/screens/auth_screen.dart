import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/theme/app_theme.dart';
import '../widgets/app_card.dart';

enum _ModoAuth { login, registro, recuperar, codigo }

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _codigoCtrl = TextEditingController();
  _ModoAuth _modo = _ModoAuth.login;
  bool _verClave = false;
  bool _cargando = false;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    _codigoCtrl.dispose();
    super.dispose();
  }

  void _mostrarSnack(String texto, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(texto),
        backgroundColor: error ? AppColors.danger : null,
      ),
    );
  }

  String _mensajeError(Object error) {
    final msg = error is AuthException ? error.message : error.toString();
    final lower = msg.toLowerCase();
    if (lower.contains('invalid login')) return 'Correo o contraseña incorrectos.';
    if (lower.contains('expired') || lower.contains('token') || lower.contains('otp')) {
      return 'El código es incorrecto o ya expiró. Solicita uno nuevo.';
    }
    if (lower.contains('rate limit') || lower.contains('security purposes')) {
      return 'Espera unos segundos antes de solicitar otro código.';
    }
    return msg;
  }

  Future<void> _enviar() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _cargando = true);
    try {
      final auth = Supabase.instance.client.auth;
      final email = _emailCtrl.text.trim();
      final password = _passCtrl.text;

      switch (_modo) {
        case _ModoAuth.login:
          await auth.signInWithPassword(email: email, password: password);
          break;
        case _ModoAuth.registro:
          final res = await auth.signUp(email: email, password: password);
          if (mounted && res.session == null) {
            setState(() => _modo = _ModoAuth.login);
            _mostrarSnack('Cuenta creada. Confirme su correo antes de ingresar.');
          }
          break;
        case _ModoAuth.recuperar:
          await auth.resetPasswordForEmail(email);
          if (mounted) {
            _codigoCtrl.clear();
            _passCtrl.clear();
            setState(() => _modo = _ModoAuth.codigo);
            _mostrarSnack('Código enviado. Revisa tu correo $email.');
          }
          break;
        case _ModoAuth.codigo:
          await auth.verifyOTP(
            email: email,
            token: _codigoCtrl.text.trim(),
            type: OtpType.recovery,
          );
          await auth.updateUser(UserAttributes(password: password));
          _mostrarSnack('Contraseña actualizada correctamente.');
          break;
      }
    } catch (e) {
      _mostrarSnack(_mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _reenviarCodigo() async {
    final email = _emailCtrl.text.trim();
    if (!email.contains('@')) return;
    setState(() => _cargando = true);
    try {
      await Supabase.instance.client.auth.resetPasswordForEmail(email);
      _mostrarSnack('Código reenviado a $email.');
    } catch (e) {
      _mostrarSnack(_mensajeError(e), error: true);
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final titulo = switch (_modo) {
      _ModoAuth.login => 'Iniciar sesión',
      _ModoAuth.registro => 'Crear cuenta',
      _ModoAuth.recuperar => 'Recuperar cuenta',
      _ModoAuth.codigo => 'Ingresar código',
    };
    final subtitulo = switch (_modo) {
      _ModoAuth.login => 'Use la misma cuenta de su panel web.',
      _ModoAuth.registro => 'Regístrese con su correo para operar el restaurante.',
      _ModoAuth.recuperar => 'Te enviaremos un código al correo para restablecer tu clave.',
      _ModoAuth.codigo => 'Escribe el código de 6 dígitos enviado a ${_emailCtrl.text.trim()} y tu nueva contraseña.',
    };
    final textoBoton = switch (_modo) {
      _ModoAuth.login => 'Ingresar',
      _ModoAuth.registro => 'Registrar cuenta',
      _ModoAuth.recuperar => 'Enviar código al correo',
      _ModoAuth.codigo => 'Actualizar contraseña',
    };

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.forest950, AppColors.forest900, Color(0xFF0E2620)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(22),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 68,
                        height: 68,
                        decoration: BoxDecoration(
                          color: AppColors.coral600,
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: AppShadows.elevated,
                        ),
                        child: const Icon(Icons.restaurant_menu, color: Colors.white, size: 34),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Mesa Lista',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 30,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.6,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Comandas en vivo, mesas y control de menú',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.white70, fontSize: 13.5),
                    ),
                    const SizedBox(height: 26),
                    AppCard(
                      padding: const EdgeInsets.all(24),
                      shadows: AppShadows.elevated,
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              titulo,
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w900,
                                color: AppColors.ink900,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              subtitulo,
                              style: const TextStyle(fontSize: 13, color: AppColors.ink600),
                            ),
                            const SizedBox(height: 20),
                            if (_modo != _ModoAuth.codigo) ...[
                              TextFormField(
                                controller: _emailCtrl,
                                keyboardType: TextInputType.emailAddress,
                                decoration: const InputDecoration(
                                  labelText: 'Correo electrónico',
                                  prefixIcon: Icon(Icons.email_outlined),
                                ),
                                validator: (v) => (v == null || !v.contains('@'))
                                    ? 'Ingrese un correo válido'
                                    : null,
                              ),
                              const SizedBox(height: 14),
                            ],
                            if (_modo == _ModoAuth.codigo) ...[
                              TextFormField(
                                controller: _codigoCtrl,
                                keyboardType: TextInputType.number,
                                maxLength: 8,
                                decoration: const InputDecoration(
                                  labelText: 'Código de verificación',
                                  hintText: '123456',
                                  counterText: '',
                                  prefixIcon: Icon(Icons.check_circle_outline),
                                ),
                                validator: (v) => (v == null || v.trim().length < 6)
                                    ? 'Ingrese el código de 6 dígitos'
                                    : null,
                              ),
                              const SizedBox(height: 14),
                            ],
                            if (_modo != _ModoAuth.recuperar) ...[
                              TextFormField(
                                controller: _passCtrl,
                                obscureText: !_verClave,
                                decoration: InputDecoration(
                                  labelText: _modo == _ModoAuth.codigo
                                      ? 'Nueva contraseña'
                                      : 'Contraseña',
                                  prefixIcon: const Icon(Icons.lock_outline),
                                  suffixIcon: IconButton(
                                    onPressed: () => setState(() => _verClave = !_verClave),
                                    icon: Icon(
                                      _verClave ? Icons.visibility_off : Icons.visibility,
                                    ),
                                  ),
                                ),
                                validator: (v) => (v == null || v.length < 8)
                                    ? 'Mínimo 8 caracteres'
                                    : null,
                              ),
                            ],
                            if (_modo == _ModoAuth.login) ...[
                              Align(
                                alignment: Alignment.centerRight,
                                child: TextButton(
                                  onPressed: () => setState(() => _modo = _ModoAuth.recuperar),
                                  child: const Text('¿Olvidaste tu contraseña?'),
                                ),
                              ),
                            ] else
                              const SizedBox(height: 22),
                            FilledButton(
                              onPressed: _cargando ? null : _enviar,
                              child: _cargando
                                  ? const SizedBox(
                                      width: 20,
                                      height: 20,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: Colors.white,
                                      ),
                                    )
                                  : Text(textoBoton),
                            ),
                            const SizedBox(height: 10),
                            if (_modo == _ModoAuth.login || _modo == _ModoAuth.registro)
                              TextButton(
                                onPressed: () => setState(
                                  () => _modo = _modo == _ModoAuth.login
                                      ? _ModoAuth.registro
                                      : _ModoAuth.login,
                                ),
                                child: Text(
                                  _modo == _ModoAuth.registro
                                      ? '¿Ya tiene cuenta? Inicie sesión'
                                      : '¿No tiene cuenta? Crear una',
                                ),
                              )
                            else ...[
                              if (_modo == _ModoAuth.codigo)
                                TextButton(
                                  onPressed: _cargando ? null : _reenviarCodigo,
                                  child: const Text('Reenviar código al correo'),
                                ),
                              TextButton(
                                onPressed: () => setState(() => _modo = _ModoAuth.login),
                                child: const Text('Volver a iniciar sesión'),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
