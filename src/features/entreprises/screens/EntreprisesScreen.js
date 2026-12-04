import React, { useState } from 'react';
import { View, Text, FlatList, Modal, TextInput, StyleSheet, Alert } from 'react-native';
import { useEntreprises, useCreateEntreprise } from '../hooks';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import Can from '../../../components/Can';
import { ACCESS } from '../../../config/access';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

const EMPTY_FORM = { nom: '', adresse: '', contact: '', telephone: '' };

export default function EntreprisesScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useEntreprises();
  const create = useCreateEntreprise();
  const [visible, setVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const submit = () => {
    if (!form.nom.trim()) return Alert.alert('Erreur', "Le nom de l'entreprise est requis.");
    create.mutate(form, {
      onSuccess: () => { setVisible(false); setForm(EMPTY_FORM); },
      onError: (e) => Alert.alert('Erreur', e.message),
    });
  };

  if (isLoading) return <Loading />;
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;

  return (
    <View style={s.container}>
      <Can rule={ACCESS.creerEntreprise}>
        <Button title="+ Nouvelle entreprise" onPress={() => setVisible(true)} style={{ marginBottom: spacing.md }} />
      </Can>

      <FlatList
        data={data}
        keyExtractor={(item) => String(item.id)}
        refreshing={isRefetching}
        onRefresh={refetch}
        ListEmptyComponent={<EmptyState message="Aucune entreprise trouvée" />}
        renderItem={({ item }) => (
          <Card>
            <Text style={s.name}>{item.nom}</Text>
            {!!item.adresse && <Text style={s.muted}>{item.adresse}</Text>}
            {!!item.telephone && <Text style={s.muted}>{item.telephone}</Text>}
            <View style={{ marginTop: 8 }}>
              <Badge label={item.statut || 'actif'} tone={item.statut === 'archive' ? 'neutral' : 'success'} />
            </View>
          </Card>
        )}
      />

      <Modal visible={visible} animationType="slide" transparent>
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.name}>Nouvelle entreprise</Text>
            {[['nom', 'Nom *'], ['adresse', 'Adresse'], ['contact', 'Contact'], ['telephone', 'Téléphone']].map(([key, label]) => (
              <TextInput key={key} style={s.input} placeholder={label} value={form[key]}
                onChangeText={(v) => setForm({ ...form, [key]: v })} />
            ))}
            <Button title="Créer" onPress={submit} loading={create.isPending} />
            <Button title="Annuler" variant="secondary" onPress={() => setVisible(false)} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  name: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 4 },
  muted: { color: colors.textMuted },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modal: { backgroundColor: colors.card, padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, marginVertical: 6 },
});
