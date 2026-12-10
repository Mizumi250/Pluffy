import 'package:flutter/material.dart';

/// Default chrome: the screens fill the window inside the safe area. Write a
/// `@arkzen:native:frame:flutter` block to replace it (app bar, bottom navigation, ...).
class Frame extends StatelessWidget {
  const Frame({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => SafeArea(child: child);
}
