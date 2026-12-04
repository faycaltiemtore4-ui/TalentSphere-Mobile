import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointagesApi } from '../../pointages/api';
import { employesApi } from '../../employes/api';
import { useEntreprises } from '../../entreprises/hooks';
import { usePermission } from '../../../hooks/usePermission';
import { PERMISSIONS, NIVEAU } from '../../../config/permissions';
import { exportToCSV, exportToPDF } from '../../../utils/exportReports';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

const STATUT_LABELS = {
  present: 'Présent',
  retard: 'Retard',
  absent: 'Absent',
  ferie: 'Férié',
  ferie_travaille: 'Férié travaillé',
  repos: 'Repos',
  justifie: 'Justifié',
};

function formatTime(val) {
  if (!val) return '—';
  if (/^\d{2}:\d{2}/.test(String(val))) return String(val).slice(0, 5);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatMinutes(mins) {
  const n = Number(mins);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return `${Math.floor(n / 60)}h${String(n % 60).padStart(2, '0')}`;
}

function mapPresenceRow(r, i, entMap) {
  const rawStatut = String(r.statut || '').toLowerCase();
  const retardMin = Number(r.retard_min ?? r.retard_minutes ?? 0);
  const statutLabel =
    STATUT_LABELS[rawStatut] ||
    (r.statut && STATUT_LABELS[rawStatut] === undefined && /^[A-Z]/.test(r.statut)
      ? r.statut
      : retardMin > 0
        ? 'Retard'
        : 'Présent');

  return {
    id: r.id || `${r.employe_id || i}_${r.date || ''}`,
    employe_id: r.employe_id,
    date: r.date,
    employe:
      [r.prenom || r.employe_prenom, r.nom || r.employe_nom].filter(Boolean).join(' ') ||
      r.employe ||
      `Employé #${r.employe_id || i + 1}`,
    entreprise: r.entreprise_nom || entMap[String(r.entreprise_id)] || '—',
    premiere_entree: formatTime(r.premiere_entree || r.heure_entree),
    derniere_sortie: formatTime(r.derniere_sortie || r.heure_sortie),
    heures_travaillees: r.heures_travaillees || formatMinutes(r.temps_travaille_min),
    retard_minutes: retardMin,
    est_justifie: Boolean(r.est_justifie),
    motif_justification: r.motif_justification || '',
    statut: statutLabel,
  };
}

function computePresencesFromLogs(pointages, employes, dateStr, entMap) {
  const byEmp = new Map();
  const filteredLogs = pointages.filter((p) => {
    if (p.resultat === 'refuse' || p.resultat === 'inconnu') return false;
    if (!dateStr) return true;
    return String(p.date || p.date_heure || p.horodatage || p.cree_le || '').startsWith(dateStr);
  });

  const empLookup = Object.fromEntries(employes.map((e) => [String(e.id), e]));

  for (const pt of filteredLogs) {
    if (!pt.employe_id) continue;
    const id = String(pt.employe_id);
    const empRecord = empLookup[id];
    if (!byEmp.has(id)) {
      byEmp.set(id, {
        employe_id: id,
        nom:
          [pt.employe_prenom || empRecord?.prenom, pt.employe_nom || empRecord?.nom]
            .filter(Boolean)
            .join(' ') ||
          pt.nom ||
          `Employé #${id}`,
        entreprise: pt.entreprise_nom || entMap[String(pt.entreprise_id || empRecord?.entreprise_id)] || '—',
        entrees: [],
        sorties: [],
        retard_minutes: 0,
        en_retard: false,
      });
    }
    const rec = byEmp.get(id);
    const ts = new Date(pt.date || pt.date_heure || pt.horodatage || pt.cree_le);
    if (!Number.isNaN(ts.getTime())) {
      if ((pt.type_pointage || pt.type) === 'sortie') rec.sorties.push(ts);
      else rec.entrees.push(ts);
    }
    if (pt.retard_minutes) {
      rec.retard_minutes = Math.max(rec.retard_minutes, Number(pt.retard_minutes) || 0);
      rec.en_retard = true;
    } else if (pt.statut_presence === 'retard' || pt.en_retard) {
      rec.en_retard = true;
    }
  }

  for (const emp of employes) {
    const id = String(emp.id);
    if (!byEmp.has(id)) {
      byEmp.set(id, {
        employe_id: id,
        nom: [emp.prenom, emp.nom].filter(Boolean).join(' ') || `Employé #${id}`,
        entreprise: emp.entreprise_nom || entMap[String(emp.entreprise_id)] || '—',
        entrees: [],
        sorties: [],
        retard_minutes: 0,
        absent: true,
      });
    }
  }

  return Array.from(byEmp.values()).map((r) => {
    const firstIn = r.entrees.sort((a, b) => a - b)[0];
    const lastOut = r.sorties.sort((a, b) => b - a)[0];
    let heures = '—';
    if (firstIn && lastOut && lastOut > firstIn) {
      const mins = Math.round((lastOut - firstIn) / 60000);
      heures = `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`;
    }
    return {
      id: r.employe_id,
      employe_id: r.employe_id,
      date: dateStr,
      employe: r.nom,
      entreprise: r.entreprise,
      premiere_entree: firstIn
        ? firstIn.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : '—',
      derniere_sortie: lastOut
        ? lastOut.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : '—',
      heures_travaillees: heures,
      retard_minutes: r.retard_minutes,
      est_justifie: false,
      motif_justification: '',
      statut: r.absent ? 'Absent' : r.en_retard || r.retard_minutes > 0 ? 'Retard' : 'Présent',
    };
  });
}

export default function RapportsScreen() {
  const qc = useQueryClient();
  const canManagePresences = usePermission(PERMISSIONS.GERER_PRESENCES, NIVEAU.ECRITURE);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [justifRow, setJustifRow] = useState(null);
  const [motif, setMotif] = useState('');
  const entreprises = useEntreprises();

  const entMap = Object.fromEntries(
    (entreprises.data || []).map((ent) => [String(ent.id), ent.nom])
  );

  const report = useQuery({
    queryKey: ['rapports-presences', date, entrepriseId],
    queryFn: async () => {
      try {
        const direct = await pointagesApi.presences({
          date,
          entreprise_id: entrepriseId || undefined,
        });
        if (Array.isArray(direct)) {
          return direct.map((r, i) => mapPresenceRow(r, i, entMap));
        }
      } catch {
        // fallback computed below
      }
      const [logsRes, empsRes] = await Promise.allSettled([
        pointagesApi.list({ date, entreprise_id: entrepriseId || undefined, limit: 500 }),
        employesApi.list({ entreprise_id: entrepriseId || undefined, limit: 500 }),
      ]);
      if (logsRes.status === 'rejected' && empsRes.status === 'rejected') {
        throw logsRes.reason || new Error('Impossible de charger le rapport');
      }
      const logs = logsRes.status === 'fulfilled' ? logsRes.value.items : [];
      const emps = empsRes.status === 'fulfilled' ? empsRes.value : [];
      return computePresencesFromLogs(logs, emps, date, entMap);
    },
  });

  const recalcMutation = useMutation({
    mutationFn: () =>
      pointagesApi.recalculerPresences({
        date,
        entreprise_id: entrepriseId || undefined,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['rapports-presences'] });
      Alert.alert('Succès', `Présences recalculées (${res?.recalcules ?? 0} fiche(s))`);
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const justifMutation = useMutation({
    mutationFn: ({ employeId, targetDate, textMotif, estJustifie }) =>
      pointagesApi.justifierPresence(employeId, targetDate, {
        est_justifie: estJustifie,
        motif: textMotif,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rapports-presences'] });
      setJustifRow(null);
      setMotif('');
      Alert.alert('Succès', 'Justification enregistrée');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  if (report.isLoading) return <Loading />;
  if (report.error) return <ErrorState message={report.error.message} onRetry={report.refetch} />;

  const rows = report.data || [];
  const presents = rows.filter((r) => ['Présent', 'Retard', 'Férié travaillé'].includes(r.statut)).length;
  const retards = rows.filter((r) => r.statut === 'Retard' || r.retard_minutes > 0).length;
  const absents = rows.filter((r) => r.statut === 'Absent').length;

  const headers = ['Employé', 'Entreprise', 'Entrée', 'Sortie', 'Heures', 'Retard', 'Statut'];
  const exportRows = rows.map((r) => [
    r.employe,
    r.entreprise,
    r.premiere_entree,
    r.derniere_sortie,
    r.heures_travaillees,
    r.retard_minutes > 0 ? `${r.retard_minutes} min` : r.statut === 'Retard' ? 'Oui' : '0',
    r.motif_justification ? `${r.statut} (${r.motif_justification})` : r.statut,
  ]);
  const hasEntList = (entreprises.data || []).length > 0;

  return (
    <View style={s.container}>
      <View style={s.exportRow}>
        <TouchableOpacity
          style={[s.exportBtn, rows.length === 0 && { opacity: 0.5 }]}
          disabled={rows.length === 0}
          onPress={() => exportToCSV(`presences_${date}.csv`, headers, exportRows)}
        >
          <Ionicons name="document-text-outline" size={16} color={colors.success} />
          <Text style={s.exportText}>CSV</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.exportBtn, rows.length === 0 && { opacity: 0.5 }]}
          disabled={rows.length === 0}
          onPress={() =>
            exportToPDF({
              title: `Rapport de Présence — ${date}`,
              subtitle: `Présents : ${presents} | Retards : ${retards} | Absents : ${absents}`,
              filename: `presences_${date}.pdf`,
              headers,
              rows: exportRows,
            })
          }
        >
          <Ionicons name="download-outline" size={16} color={colors.danger} />
          <Text style={s.exportText}>PDF</Text>
        </TouchableOpacity>
        {canManagePresences && (
          <TouchableOpacity
            style={s.exportBtn}
            disabled={recalcMutation.isPending}
            onPress={() => recalcMutation.mutate()}
          >
            <Ionicons name="calculator-outline" size={16} color={colors.primary} />
            <Text style={s.exportText}>
              {recalcMutation.isPending ? 'Calcul...' : 'Recalculer'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <TextInput
        style={s.input}
        placeholder="Date (AAAA-MM-JJ)"
        value={date}
        onChangeText={setDate}
      />

      {hasEntList && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
          <TouchableOpacity
            style={[s.chip, !entrepriseId && s.chipActive]}
            onPress={() => setEntrepriseId(null)}
          >
            <Text style={[s.chipText, !entrepriseId && s.chipTextActive]}>Toutes</Text>
          </TouchableOpacity>
          {(entreprises.data || []).map((ent) => (
            <TouchableOpacity
              key={ent.id}
              style={[s.chip, entrepriseId === ent.id && s.chipActive]}
              onPress={() => setEntrepriseId(ent.id)}
            >
              <Text style={[s.chipText, entrepriseId === ent.id && s.chipTextActive]}>
                {ent.nom}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <View style={s.statsRow}>
        <Card style={s.statBox}>
          <Text style={[s.statNum, { color: colors.success }]}>{presents}</Text>
          <Text style={s.muted}>Présents</Text>
        </Card>
        <Card style={s.statBox}>
          <Text style={[s.statNum, { color: colors.warning }]}>{retards}</Text>
          <Text style={s.muted}>Retards</Text>
        </Card>
        <Card style={s.statBox}>
          <Text style={[s.statNum, { color: colors.danger }]}>{absents}</Text>
          <Text style={s.muted}>Absents</Text>
        </Card>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item, idx) => String(item.id || idx)}
        refreshControl={<RefreshControl refreshing={report.isRefetching} onRefresh={report.refetch} />}
        ListEmptyComponent={<EmptyState message="Aucune donnée de présence pour cette date" />}
        renderItem={({ item: r }) => {
          const tone =
            r.statut === 'Absent'
              ? 'danger'
              : r.statut === 'Retard'
                ? 'warning'
                : ['Repos', 'Férié'].includes(r.statut)
                  ? 'neutral'
                  : 'success';
          return (
            <Card>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={s.empName}>{r.employe}</Text>
                  <Text style={s.muted}>
                    Entrée : {r.premiere_entree} • Sortie : {r.derniere_sortie} • Heures : {r.heures_travaillees}
                    {r.retard_minutes > 0 ? ` • Retard : ${r.retard_minutes} min` : ''}
                  </Text>
                  {!!r.motif_justification && (
                    <Text style={s.motifText}>Motif : {r.motif_justification}</Text>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={r.statut} tone={tone} />
                  {canManagePresences &&
                    r.employe_id &&
                    ['Absent', 'Retard', 'Justifié'].includes(r.statut) && (
                      <TouchableOpacity
                        style={s.justifBtn}
                        onPress={() => {
                          setMotif(r.motif_justification || '');
                          setJustifRow(r);
                        }}
                      >
                        <Text style={s.justifBtnText}>
                          {r.est_justifie ? 'Modifier motif' : 'Justifier'}
                        </Text>
                      </TouchableOpacity>
                    )}
                </View>
              </View>
            </Card>
          );
        }}
      />

      <Modal visible={!!justifRow} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Justification d'absence / retard</Text>
            <Text style={s.muted}>
              {justifRow?.employe} — {justifRow?.date || date}
            </Text>
            <TextInput
              style={[s.input, { marginTop: 12 }]}
              placeholder="Motif (Permission, Maladie, Mission) *"
              value={motif}
              onChangeText={setMotif}
            />
            <Button
              title={justifMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
              onPress={() => {
                if (!motif.trim()) {
                  Alert.alert('Erreur', 'Veuillez saisir un motif');
                  return;
                }
                justifMutation.mutate({
                  employeId: justifRow.employe_id,
                  targetDate: justifRow.date || date,
                  textMotif: motif.trim(),
                  estJustifie: true,
                });
              }}
              disabled={justifMutation.isPending}
            />
            {justifRow?.est_justifie && (
              <Button
                title="Annuler la justification"
                variant="outline"
                onPress={() =>
                  justifMutation.mutate({
                    employeId: justifRow.employe_id,
                    targetDate: justifRow.date || date,
                    textMotif: null,
                    estJustifie: false,
                  })
                }
                style={{ marginTop: 8 }}
              />
            )}
            <Button
              title="Fermer"
              variant="ghost"
              onPress={() => setJustifRow(null)}
              style={{ marginTop: 4 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  exportRow: { flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  exportText: { fontWeight: '600', color: colors.text, fontSize: 13 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 8,
  },
  horizList: { marginBottom: 10, maxHeight: 38 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statBox: { flex: 1, alignItems: 'center', marginBottom: 0, padding: 12 },
  statNum: { fontSize: 22, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  empName: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  motifText: { fontSize: 12, color: colors.primary, marginTop: 4 },
  justifBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#fff',
  },
  justifBtnText: { fontSize: 11, fontWeight: '600', color: colors.primary },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: spacing.lg },
  modalSheet: { backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.lg },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
});
