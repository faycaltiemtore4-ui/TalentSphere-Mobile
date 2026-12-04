import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, View } from 'react-native';
import { useAuth } from '../../../hooks/useAuth';
import { ROLE_LABELS } from '../../../config/roles';
import { ACCESS, isAllowed } from '../../../config/access';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

const MENU = [
  { label: 'Modules des entreprises', screen: 'Modules', rule: ACCESS.menuModules },
  { label: 'Utilisateurs & Permissions', screen: 'Utilisateurs', rule: ACCESS.menuUtilisateurs },
  { label: 'Employés, Horaires & Jours fériés', screen: 'Employes', rule: ACCESS.menuEmployes },
  { label: 'Rapports & Exports (PDF/CSV)', screen: 'Rapports', rule: ACCESS.menuRapports },
  { label: 'Notifications & Alertes', screen: 'Notifications', rule: ACCESS.menuNotifications },
];

export default function MoreScreen({ navigation }) {
  const ctx = useAuth();
  const { user, logout } = ctx;
  const items = MENU.filter((m) => isAllowed(m.rule, ctx));

  return (
    <ScrollView style={s.container}>
      <Card>
        <Text style={s.label}>Connecté en tant que</Text>
        <Text style={s.value}>{user?.email}</Text>
        <Text style={[s.label, { marginTop: 12 }]}>Rôle</Text>
        <Text style={s.value}>{ROLE_LABELS[user?.role] || user?.role}</Text>
      </Card>

      {items.map((m) => (
        <TouchableOpacity key={m.screen} onPress={() => navigation.navigate(m.screen)}>
          <Card>
            <View style={s.row}>
              <Text style={s.item}>{m.label}</Text>
              <Text style={s.chevron}>›</Text>
            </View>
          </Card>
        </TouchableOpacity>
      ))}

      <Button
        title="Se déconnecter"
        variant="danger"
        onPress={() => logout({ remote: true })}
        style={{ marginTop: spacing.lg }}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  label: { color: colors.textMuted, fontSize: 12 },
  value: { fontSize: 16, fontWeight: '600', color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  item: { fontSize: 15, color: colors.text },
  chevron: { fontSize: 22, color: colors.textMuted },
});
