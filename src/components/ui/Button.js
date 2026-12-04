import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import { radius } from '../../theme/spacing';

const BG = { primary: colors.primary, danger: colors.danger, secondary: colors.secondary };

export default function Button({ title, onPress, variant = 'primary', loading, disabled, style }) {
  return (
    <TouchableOpacity
      style={[s.btn, { backgroundColor: BG[variant] }, (disabled || loading) && { opacity: 0.6 }, style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.text}>{title}</Text>}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  btn: { padding: 14, borderRadius: radius.md, alignItems: 'center' },
  text: { color: '#fff', fontWeight: '600' },
});
