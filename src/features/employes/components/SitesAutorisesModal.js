// Modal « Sites autorisés » (mobile) — autorisations multi-sites d'un employé
// (table employe_sites côté backend, routes/employeSites.js).
// Équivalent mobile de TalentSphere-Desktop SitesAutorisesModal.
// Le site principal (employes.site_id) est toujours autorisé ; les sites
// secondaires sont accordés/révoqués avec validité optionnelle + motif.
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { employesApi } from '../api';
import { pointeusesApi } from '../../pointeuses/api';
import { colors } from '../../../theme/colors';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('fr-FR');
}

export default function SitesAutorisesModal({ employe, onClose }) {
  const qc = useQueryClient();
  const [ajoutSiteId, setAjoutSiteId] = useState('');
  const [valideDepuis, setValideDepuis] = useState('');
  const [valideJusqu, setValideJusqu] = useState('');
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState('');

  const autorisationsQuery = useQuery({
    queryKey: ['employe-sites', employe?.id],
    queryFn: () => employesApi.getSitesAutorises(employe.id),
    enabled: Boolean(employe?.id),
  });

  const sitesQuery = useQuery({
    queryKey: ['employe-sites-sites', employe?.entreprise_id],
    queryFn: () => pointeusesApi.sitesForEntreprise(employe.entreprise_id),
    enabled: Boolean(employe?.entreprise_id),
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ['employe-sites', employe?.id] });

  const accorderMutation = useMutation({
    mutationFn: (payload) => employesApi.acorderSite(employe.id, payload),
    onSuccess: () => {
      setErreur('');
      setAjoutSiteId('');
      setValideDepuis('');
      setValideJusqu('');
      setMotif('');
      invalidate();
    },
    onError: (err) => {
      setErreur(err?.response?.data?.error || "Erreur lors de l'accord d'autorisation.");
    },
  });

  const revoquerMutation = useMutation({
    mutationFn: (siteId) => employesApi.revoquerSite(employe.id, siteId),
    onSuccess: () => {
      setErreur('');
      invalidate();
    },
    onError: (err) => {
      setErreur(err?.response?.data?.error || 'Erreur lors de la révocation.');
    },
  });

  if (!employe) return null;

  const data = autorisationsQuery.data;
  const autorisations = data?.autorisations || [];
  const sitePrincipal = data?.site_principal || null;
  const sites = Array.isArray(sitesQuery.data) ? sitesQuery.data : [];
  const nomSite = (id) =>
    sites.find((s) => String(s.id) === String(id))?.nom || 'Site inconnu';

  const actifs = autorisations.filter((a) => !a.revoque_le);
  const revoques = autorisations.filter((a) => a.revoque_le);
  const idsActifs = new Set(actifs.map((a) => String(a.site_id)));
  const disponibles = sites.filter(
    (s) => String(s.id) !== String(sitePrincipal) && !idsActifs.has(String(s.id)),
  );

  const busy = accorderMutation.isPending || revoquerMutation.isPending;

  const submitAccord = () => {
    if (!ajoutSiteId) {
      setErreur('Choisissez un site à autoriser.');
      return;
    }
    if (valideDepuis && !DATE_RE.test(valideDepuis)) {
      setErreur('Date « valide à partir du » invalide (format AAAA-MM-JJ).');
      return;
    }
    if (valideJusqu && !DATE_RE.test(valideJusqu)) {
      setErreur('Date « valide jusqu’au » invalide (format AAAA-MM-JJ).');
      return;
    }
    accorderMutation.mutate({
      site_id: ajoutSiteId,
      ...(valideDepuis ? { valide_depuis: valideDepuis } : {}),
      ...(valideJusqu ? { valide_jusqu: valideJusqu } : {}),
      ...(motif.trim() ? { motif: motif.trim() } : {}),
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <Ionicons name="location-outline" size={20} color={colors.primary} />
            <Text style={styles.title}>Sites autorisés</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} title="Fermer">
              <Ionicons name="close-outline" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.subtitle}>
            {employe.prenom ? `${employe.prenom} ${employe.nom}` : employe.nom} • Site
            principal :{' '}
            <Text style={styles.strongText}>
              {sitePrincipal ? nomSite(sitePrincipal) : '—'}
            </Text>{' '}
            (toujours autorisé)
          </Text>

          {!!erreur && <Text style={styles.error}>{erreur}</Text>}

          {autorisationsQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (
            <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.sectionTitle}>
                Autorisations actives ({actifs.length})
              </Text>
              {actifs.length === 0 ? (
                <Text style={styles.muted}>
                  Aucune autorisation secondaire — cet employé ne peut pointer que sur son
                  site principal.
                </Text>
              ) : (
                actifs.map((a) => (
                  <View key={a.id} style={styles.rowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{a.site_nom || nomSite(a.site_id)}</Text>
                      <Text style={styles.muted}>
                        {a.valide_depuis || a.valide_jusqu
                          ? `Valable du ${formatDate(a.valide_depuis)} au ${formatDate(a.valide_jusqu)}`
                          : 'Valable sans limite de date'}
                        {a.motif ? ` • ${a.motif}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnDanger]}
                      disabled={busy}
                      onPress={() => revoquerMutation.mutate(a.site_id)}
                    >
                      <Ionicons name="shield-off-outline" size={14} color={colors.danger} />
                      <Text style={[styles.btnText, { color: colors.danger }]}>Révoquer</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
              <View style={styles.formBox}>
                <Text style={styles.sectionTitle}>Autoriser un site supplémentaire</Text>
                {disponibles.length === 0 ? (
                  <Text style={styles.muted}>
                    Tous les sites (hors principal) sont déjà autorisés.
                  </Text>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipsRow}
                  >
                    {disponibles.map((s) => (
                      <TouchableOpacity
                        key={s.id}
                        style={[styles.chip, ajoutSiteId === s.id && styles.chipActive]}
                        onPress={() => setAjoutSiteId(s.id)}
                      >
                        <Text
                          style={[styles.chipText, ajoutSiteId === s.id && styles.chipTextActive]}
                        >
                          {s.nom}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
                <View style={styles.datesRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Valide à partir du (AAAA-MM-JJ)"
                    placeholderTextColor={colors.textMuted}
                    value={valideDepuis}
                    onChangeText={setValideDepuis}
                    autoCapitalize="none"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Valide jusqu’au (optionnel)"
                    placeholderTextColor={colors.textMuted}
                    value={valideJusqu}
                    onChangeText={setValideJusqu}
                    autoCapitalize="none"
                  />
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Motif (optionnel) — ex. remplace l’intérimaire"
                  placeholderTextColor={colors.textMuted}
                  value={motif}
                  onChangeText={setMotif}
                  maxLength={200}
                />
                <TouchableOpacity
                  style={[styles.btn, styles.btnPrimary]}
                  disabled={busy || disponibles.length === 0}
                  onPress={submitAccord}
                >
                  {accorderMutation.isPending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="add-outline" size={15} color="#fff" />
                      <Text style={styles.btnText}>Accorder l’autorisation</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {revoques.length > 0 && (
                <View style={styles.historyBox}>
                  <Text style={styles.historyTitle}>Historique (révocations)</Text>
                  {revoques.map((a) => (
                    <Text key={a.id} style={styles.muted}>
                      {a.site_nom || nomSite(a.site_id)} — révoqué le {formatDate(a.revoque_le)}
                      {a.motif ? ` (${a.motif})` : ''}
                    </Text>
                  ))}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1 },
  closeBtn: { padding: 4 },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginBottom: 10 },
  strongText: { color: colors.text, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  loader: { marginVertical: 20 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
    marginTop: 4,
  },
  muted: { fontSize: 12, color: colors.textMuted, marginBottom: 4 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
  },
  rowTitle: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 2 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnDanger: { borderWidth: 1, borderColor: colors.danger, backgroundColor: 'transparent' },
  btnPrimary: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    marginTop: 4,
    paddingVertical: 10,
  },
  btnText: { fontSize: 12.5, fontWeight: '700', color: '#fff' },
  formBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 8,
  },
  chipsRow: { marginBottom: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  chipTextActive: { color: colors.primary },
  datesRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 9,
    fontSize: 12.5,
    color: colors.text,
    marginBottom: 8,
    backgroundColor: colors.surfaceMuted,
  },
  historyBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 12,
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 4,
  },
});