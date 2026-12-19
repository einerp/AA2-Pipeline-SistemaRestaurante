import 'package:flutter/material.dart';

class AppColors {
  static const Color forest950 = Color(0xFF173F35);
  static const Color forest900 = Color(0xFF1F4E42);
  static const Color forest700 = Color(0xFF2D6E5E);
  static const Color sage100 = Color(0xFFE9F2EE);
  static const Color coral600 = Color(0xFFDF714D);
  static const Color coral700 = Color(0xFFC55A38);
  static const Color canvas = Color(0xFFF4F7F5);
  static const Color surface = Color(0xFFFCFDFC);
  static const Color ink900 = Color(0xFF1D2926);
  static const Color ink600 = Color(0xFF5A6B66);
  static const Color line = Color(0xFFDDE5E1);
  static const Color success = Color(0xFF1E7E57);
  static const Color warning = Color(0xFFB7791F);
  static const Color danger = Color(0xFFC53030);
}

class AppTheme {
  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: AppColors.forest950,
      primary: AppColors.forest950,
      secondary: AppColors.coral600,
      surface: AppColors.surface,
      error: AppColors.danger,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: AppColors.canvas,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.forest950,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surface,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.forest700, width: 1.6),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.coral600,
          foregroundColor: Colors.white,
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.forest950,
          side: const BorderSide(color: AppColors.forest700),
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.surface,
        indicatorColor: AppColors.sage100,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? AppColors.forest950 : AppColors.ink600,
          );
        }),
      ),
    );
  }
}
