import React from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../../hooks/useAuth';
import { useScope } from '../../../hooks/useScope';
import { ROLES, ROLE_LABELS } from '../../../config/roles';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import SuperAdminDashboard from './SuperAdminDashboard';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

function GenericDashboard() {
  const navigation = useNavigation();
  const { user, modules } = useAuth();
  const { portee, siteIds, entrepriseIds } = useScope();

  let perimetre = 'Toute votre entreprise';
  if (user.role === ROLES.TECHNICIEN) perimetre = `${entrepriseIds.length} entreprise(s) confiée(s)`;
  else if (portee === 'sites') perimetre = `${siteIds.length} site(s) autorisé(s)`;

  return (
    <ScrollView style={s.container}>
      <Text style={s.hello}>Bienvenue 👋</Text>
      <Text style={s.muted}>{user.email}</Text>
      <Card style={{ marginTop: spacing.md }}>
        <Text style={s.label}>Rôle</Text>
        <Text style={s.value}>{ROLE_LABELS[user.role] || user.role}</Text>
        <Text style={[s.label, { marginTop: 12 }]}>Périmètre</Text>
        <Text style={s.value}>{perimetre}</Text>
        {modules.length > 0 && (
          <>
            <Text style={[s.label, { marginTop: 12, marginBottom: 6 }]}>Modules actifs</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {modules.map((m) => (
                <Badge key={m} label={m} tone="success" />
              ))}
            </View>
          </>
        )}
      </Card>
      <Button
        title="Rapports & Exports PDF/CSV"
        onPress={() => navigation.navigate('Plus', { screen: 'Rapports' })}
      />
    </ScrollView>
  );
}

export default function DashboardScreen() {
  const { user } = useAuth();
  return user.role === ROLES.SUPERADMIN ? <SuperAdminDashboard /> : <GenericDashboard />;
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  hello: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { color: colors.textMuted },
  label: { color: colors.textMuted, fontSize: 12 },
  value: { fontSize: 16, fontWeight: '600', color: colors.text },
});
