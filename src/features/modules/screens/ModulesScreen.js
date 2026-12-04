import React from 'react';
import {
  View,
  Text,
  FlatList,
  Switch,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useEntreprises } from '../../entreprises/hooks';
import { useEntrepriseModules, useToggleModule } from '../hooks';
import Card from '../../../components/ui/Card';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

function EntrepriseModules({ entreprise }) {
  const { data: catalogue = [], isLoading, error } = useEntrepriseModules(entreprise.id);
  const toggle = useToggleModule(entreprise.id);

  return (
    <Card>
      <Text style={s.entTitle}>{entreprise.nom}</Text>
      {isLoading ? (
        <Text style={s.muted}>Chargement...</Text>
      ) : error ? (
        <Text style={s.errorText}>{error.message || 'Impossible de charger les modules'}</Text>
      ) : catalogue.length === 0 ? (
        <Text style={s.muted}>Aucun module configuré</Text>
      ) : (
        catalogue.map((m) => (
          <View key={m.code} style={s.modRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={s.modTitle}>{m.nom}</Text>
              {!!m.description && <Text style={s.modDesc}>{m.description}</Text>}
            </View>
            <Switch
              value={Boolean(m.active)}
              disabled={toggle.isPending}
              onValueChange={(enable) =>
                toggle.mutate(
                  { code: m.code, enable },
                  { onError: (e) => Alert.alert('Erreur', e.message) }
                )
              }
            />
          </View>
        ))
      )}
    </Card>
  );
}

export default function ModulesScreen() {
  const { data = [], isLoading, error, refetch, isRefetching } = useEntreprises();

  if (isLoading) return <Loading />;
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;

  return (
    <View style={s.container}>
      <Text style={s.count}>{data.length} entreprise(s)</Text>
      <FlatList
        data={data}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        ListEmptyComponent={<EmptyState message="Aucune entreprise" />}
        renderItem={({ item }) => <EntrepriseModules entreprise={item} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  count: { fontSize: 13, color: colors.textMuted, marginBottom: 10 },
  entTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
  modRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  modDesc: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  muted: { fontSize: 13, color: colors.textMuted },
  errorText: { fontSize: 13, color: colors.danger },
});
