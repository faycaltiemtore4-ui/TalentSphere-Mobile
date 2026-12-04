import React from 'react';
import { ScrollView, Text, StyleSheet, View, TouchableOpacity } from 'react-native';
import { useAuth } from '../../../hooks/useAuth';
import { useScope } from '../../../hooks/useScope';
import { ROLES, ROLE_LABELS } from '../../../config/roles';
import { ACCESS } from '../../../config/access';
import { getModuleMeta } from '../../../modules/registry';
import Can from '../../../components/Can';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import SuperAdminDashboard from './SuperAdminDashboard';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

function GenericDashboard({ onNavigateSpace }) {
  const { user, modules = [] } = useAuth();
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
              {modules.map((m) => {
                const meta = getModuleMeta(m);
                return (
                  <TouchableOpacity key={m} onPress={() => onNavigateSpace?.(`mod_${m}`)}>
                    <Badge label={meta?.label || m} tone="success" />
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </Card>

      <View style={{ gap: 10 }}>
        <Can rule={ACCESS.moduleQrcode}>
          <Button
            title="Pointer avec QR Code & GPS"
            onPress={() => onNavigateSpace?.('mod_qrcode', 'pointer')}
          />
        </Can>
        <Can rule={ACCESS.sectionOrganisation}>
          <Button
            title="Organisation (Sites, Employés, Horaires)"
            variant="secondary"
            onPress={() => onNavigateSpace?.('organisation')}
          />
        </Can>
        <Can rule={ACCESS.menuRapports}>
          <Button
            title="Présences & Exports PDF/CSV"
            onPress={() => onNavigateSpace?.('presences', 'presences')}
          />
        </Can>
      </View>
    </ScrollView>
  );
}

export default function DashboardScreen({ onNavigateSpace, onInstallTerminal }) {
  const { user } = useAuth();
  return user.role === ROLES.SUPERADMIN ? (
    <SuperAdminDashboard
      onNavigateSpace={onNavigateSpace}
      onInstallTerminal={onInstallTerminal}
    />
  ) : (
    <GenericDashboard onNavigateSpace={onNavigateSpace} />
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  hello: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { color: colors.textMuted },
  label: { color: colors.textMuted, fontSize: 12 },
  value: { fontSize: 16, fontWeight: '600', color: colors.text },
});
