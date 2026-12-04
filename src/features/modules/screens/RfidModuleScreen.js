import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useEntreprisesWithModules } from '../../entreprises/hooks';
import PointeusesScreen from '../../pointeuses/screens/PointeusesScreen';
import PointagesScreen from '../../pointages/screens/PointagesScreen';
import { useAuth } from '../../../hooks/useAuth';
import { ROLES } from '../../../config/roles';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import { Loading } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

export default function RfidModuleScreen({ activeTab = 'lecteurs', navigation, onNavigateAdmin }) {
  const { user } = useAuth();
  const isGlobal = [ROLES.SUPERADMIN, ROLES.TECHNICIEN].includes(user?.role);
  const entreprises = useEntreprisesWithModules();
  const subscribedEnts = (entreprises.data || []).filter((e) =>
    (e.modules_actifs || []).includes('rfid')
  );

  if (activeTab === 'pointages') {
    return <PointagesScreen defaultMethode="rfid" />;
  }

  if (entreprises.isLoading || entreprises.isModulesLoading) {
    return <Loading />;
  }

  if (isGlobal && subscribedEnts.length === 0) {
    return (
      <View style={s.container}>
        <Card>
          <Text style={s.title}>Module RFID & Badges</Text>
          <Text style={s.muted}>
            Aucune entreprise n&apos;a encore activé le module RFID. Activez-le dans
            Administration &gt; Équipements &amp; Licences.
          </Text>
          {onNavigateAdmin && (
            <Button
              title="Ouvrir Équipements & Licences"
              onPress={onNavigateAdmin}
              style={{ marginTop: 12 }}
            />
          )}
        </Card>
      </View>
    );
  }

  return <PointeusesScreen navigation={navigation} moduleFilter="rfid" />;
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 6 },
  muted: { fontSize: 13, color: colors.textMuted },
});
