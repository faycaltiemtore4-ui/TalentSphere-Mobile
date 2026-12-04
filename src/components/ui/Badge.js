import React from 'react';
import { View, Text } from 'react-native';
import { colors } from '../../theme/colors';

const TONES = { success: colors.success, warning: colors.warning, danger: colors.danger, neutral: colors.secondary };

export default function Badge({ label, tone = 'neutral' }) {
  return (
    <View style={{ backgroundColor: TONES[tone], paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start' }}>
      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}
