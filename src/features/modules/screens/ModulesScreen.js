import React from 'react';
import { View, Text, FlatList, Switch, StyleSheet, Alert } from 'react-native';
import { useEntreprises } from '../../entreprises/hooks';
import { useEntrepriseModules, useToggleModule } from '../hooks';
import Card from '../../../components/ui/Card';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

function EntrepriseModules({ entreprise }) {
  const { data: catalogue = [], isLoading } = useEntrepriseModules(entreprise.id);
  const toggle = useToggleModule(entreprise.id);

  return (
    <Card>
      <Text style={s.name}>{entreprise.nom}</Text>
      {isLoading ? <Text style={s.muted}>Chargement...</Text> : catalogue.map((m) => (
        <View key={m.code} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text }}>{m.nom}</Text>
            {!!m.description && <Text style={s.muted}>{m.description}</Text>}
          </View>
          <Switch
            value={m.active}
            disabled={toggle.isPending}
            onValueChange={(enable) =>
              toggle.mutate({ code: m.code, enable }, { onError: (e) => Alert.alert('Erreur', e.message) })
            }
          />
        </View>
      ))}
    </Card>
  );
}

export default function ModulesScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useEntreprises();

  if (isLoading) return <Loading />;
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;

  return (
    <View style={s.container}>
      <FlatList
        data={data}
        keyExtractor={(e) => String(e.id)}
        refreshing={isRefetching}
        onRefresh={refetch}
        ListEmptyComponent={<EmptyState message="Aucune entreprise" />}
        renderItem={({ item }) => <EntrepriseModules entreprise={item} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  name: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 8 },
  muted: { color: colors.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
});
