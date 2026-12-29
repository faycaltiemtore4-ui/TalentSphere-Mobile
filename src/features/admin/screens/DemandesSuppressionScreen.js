// Écran admin mobile — revue des demandes de suppression de compte (RGPD).
// Équivalent mobile de TalentSphere-Desktop DemandesSuppressionScreen :
// « traiter » anonymise le compte côté backend (routes/rgpd.js).
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import client from '../../../services/http/client';
import { colors } from '../../../theme/colors';

const FILTRES = [
  { key: 'en_attente', label: 'En attente' },
  { key: 'traitee', label: 'Traitées' },
  { key: 'rejetee', label: 'Rejetées' },
  { key: '', label: 'Toutes' },
];

const STATUT_LABELS = {
  en_attente: 'En attente',
  traitee: 'Traitées (compte anonymisé)',
  rejetee: 'Rejetées',
};

function statutColor(statut) {
  if (statut === 'traitee') return colors.success;
  if (statut === 'rejetee') return colors.danger;
  return colors.warning;
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('fr-FR');
}

export default function DemandesSuppressionScreen() {
  const qc = useQueryClient();
  const [filtre, setFiltre] = useState('en_attente');
  const [notes, setNotes] = useState({});
  const [erreurAction, setErreurAction] = useState('');

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'demandes-suppression', filtre],
    queryFn: async () => {
      const { data: res } = await client.get('/api/admin/demandes-suppression', {
        params: filtre ? { statut: filtre } : {},
      });
      return Array.isArray(res) ? res : res?.items || [];
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action, note }) => {
      const { data: res } = await client.put(`/api/admin/demandes-suppression/${id}`, {
        action,
        note: note || '',
      });
      return res;
    },
    onSuccess: (_res, variables) => {
      setErreurAction('');
      setNotes((prev) => ({ ...prev, [variables.id]: '' }));
      qc.invalidateQueries({ queryKey: ['admin', 'demandes-suppression'] });
    },
    onError: (err) => {
      setErreurAction(err?.response?.data?.error || 'Erreur lors du traitement de la demande.');
    },
  });

  const demandes = data || [];
  const enCours = actionMutation.isPending;

  // « Traiter » est irréversible (anonymisation) → confirmation explicite.
  const traiter = (d) => {
    Alert.alert(
      'Traiter la demande',
      `Anonymiser le compte de ${d.email || d.user_id || 'cet utilisateur'} ? Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Anonymiser',
          style: 'destructive',
          onPress: () =>
            actionMutation.mutate({ id: d.id, action: 'traiter', note: notes[d.id] }),
        },
      ],
    );
  };

  const rejeter = (d) => {
    actionMutation.mutate({ id: d.id, action: 'rejeter', note: notes[d.id] });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Text style={styles.title}>Demandes de suppression (RGPD)</Text>
      <Text style={styles.description}>
        Les utilisateurs demandent la suppression de leur compte (conformité Google
        Play / RGPD). « Traiter » anonymise le compte : email et mot de passe sont
        détruits, les sessions et affectations supprimées. L&apos;historique des
        pointages et journaux d&apos;audit reste conservé, sans donnée personnelle
        lisible.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersRow}>
        {FILTRES.map((f) => (
          <TouchableOpacity
            key={f.key || 'toutes'}
            style={[styles.chip, filtre === f.key && styles.chipActive]}
            onPress={() => setFiltre(f.key)}
          >
            <Text style={[styles.chipText, filtre === f.key && styles.chipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={styles.chip} onPress={() => refetch()} disabled={isFetching}>
          <Text style={styles.chipText}>{isFetching ? '…' : 'Actualiser'}</Text>
        </TouchableOpacity>
      </ScrollView>

      {erreurAction ? <Text style={styles.error}>{erreurAction}</Text> : null}

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error ? (
        <Text style={styles.error}>Impossible de charger les demandes.</Text>
      ) : demandes.length === 0 ? (
        <Text style={styles.muted}>Aucune demande de suppression pour ce filtre.</Text>
      ) : (
        demandes.map((d) => (
          <View key={d.id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {d.email || d.user_id || 'Utilisateur inconnu'}
            </Text>
            <Text style={[styles.statut, { color: statutColor(d.statut) }]}>
              {STATUT_LABELS[d.statut] || d.statut}
            </Text>
            <Text style={styles.muted}>
              {d.entreprise_nom ? `• ${d.entreprise_nom}` : ''}
              {d.role ? ` • rôle : ${d.role}` : ''}
            </Text>
            <Text style={styles.muted}>
              Demande du {formatDate(d.created_at)}
              {d.traitee_le ? ` • traitée le ${formatDate(d.traitee_le)}` : ''}
            </Text>
            {d.raison ? <Text style={styles.raison}>Motif : « {d.raison} »</Text> : null}
            {d.note ? <Text style={styles.note}>Note admin : {d.note}</Text> : null}

            {d.statut === 'en_attente' ? (
              <View style={styles.actions}>
                <TextInput
                  style={styles.input}
                  value={notes[d.id] || ''}
                  onChangeText={(v) => setNotes((prev) => ({ ...prev, [d.id]: v }))}
                  placeholder="Note optionnelle…"
                  placeholderTextColor={colors.textMuted}
                  maxLength={500}
                />
                <View style={styles.buttonsRow}>
                  <TouchableOpacity
                    style={[styles.btn, styles.btnSuccess]}
                    disabled={enCours}
                    onPress={() => traiter(d)}
                  >
                    <Text style={styles.btnText}>Traiter (anonymiser)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.btnNeutral]}
                    disabled={enCours}
                    onPress={() => rejeter(d)}
                  >
                    <Text style={[styles.btnText, { color: colors.text }]}>Rejeter</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 6 },
  description: { fontSize: 13, color: colors.textMuted, marginBottom: 12 },
  filtersRow: { marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  chipTextActive: { color: colors.primary },
  error: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  loader: { marginVertical: 20 },
  muted: { fontSize: 13, color: colors.textMuted, marginBottom: 4 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 },
  statut: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  raison: { fontSize: 13, color: colors.text, fontStyle: 'italic', marginTop: 6 },
  note: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  actions: { marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 9,
    fontSize: 13,
    color: colors.text,
    marginBottom: 8,
  },
  buttonsRow: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnSuccess: { backgroundColor: colors.success },
  btnNeutral: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'transparent',
  },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});