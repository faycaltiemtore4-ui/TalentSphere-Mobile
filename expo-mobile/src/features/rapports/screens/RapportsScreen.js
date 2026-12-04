import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointagesApi } from '../../pointages/api';
import { employesApi } from '../../employes/api';
import { useEntreprises } from '../../entreprises/hooks';
import { exportToCSV, exportToPDF } from '../../../utils/exportReports';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import { Loading, EmptyState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

function computePresencesFromLogs(pointages, employes, dateStr) {
  const byEmp = new Map();
  const filteredLogs = dateStr
    ? pointages.filter((p) =>
        String(p.date_heure || p.horodatage || p.cree_le || '').startsWith(dateStr)
      )
    : pointages;

  for (const pt of filteredLogs) {
    const id = pt.employe_id || `${pt.employe_nom}_${pt.employe_prenom}`;
    if (!byEmp.has(id)) {
      byEmp.set(id, {
        employe_id: id,
        nom:
          [pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
            .filter(Boolean)
            .join(' ') || `Employé #${id}`,
        entreprise: pt.entreprise_nom || '—',
        entrees: [],
        sorties: [],
        retard_minutes: 0,
      });
    }
    const rec = byEmp.get(id);
    const ts = new Date(pt.date_heure || pt.horodatage || pt.cree_le);
    if (!Number.isNaN(ts.getTime())) {
      if (pt.type === 'sortie') rec.sorties.push(ts);
      else rec.entrees.push(ts);
    }
    if (pt.retard_minutes) {
      rec.retard_minutes = Math.max(rec.retard_minutes, Number(pt.retard_minutes) || 0);
    } else if (pt.en_retard && rec.retard_minutes === 0) {
      rec.retard_minutes = 1;
    }
  }

  for (const emp of employes) {
    if (!byEmp.has(emp.id)) {
      byEmp.set(emp.id, {
        employe_id: emp.id,
        nom: [emp.prenom, emp.nom].filter(Boolean).join(' ') || `Employé #${emp.id}`,
        entreprise: emp.entreprise_nom || '—',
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
      statut: r.absent ? 'Absent' : r.retard_minutes > 0 ? 'Retard' : 'Présent',
    };
  });
}

export default function RapportsScreen() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entrepriseId, setEntrepriseId] = useState(null);
  const entreprises = useEntreprises();

  const report = useQuery({
    queryKey: ['rapports-presences', date, entrepriseId],
    queryFn: async () => {
      try {
        const direct = await pointagesApi.presences({
          date,
          entreprise_id: entrepriseId || undefined,
        });
        if (direct.length > 0) {
          return direct.map((r, i) => ({
            id: r.id || i,
            employe:
              [r.employe_prenom, r.employe_nom].filter(Boolean).join(' ') ||
              r.employe ||
              `Employé #${r.employe_id || i + 1}`,
            entreprise: r.entreprise_nom || '—',
            premiere_entree: r.premiere_entree || r.heure_entree || '—',
            derniere_sortie: r.derniere_sortie || r.heure_sortie || '—',
            heures_travaillees: r.heures_travaillees || '—',
            retard_minutes: r.retard_minutes || 0,
            statut: r.statut || (r.retard_minutes > 0 ? 'Retard' : 'Présent'),
          }));
        }
      } catch {
        // fallback computed below
      }
      const [logsRes, empsRes] = await Promise.allSettled([
        pointagesApi.list({ date, entreprise_id: entrepriseId || undefined }),
        employesApi.list({ entreprise_id: entrepriseId || undefined }),
      ]);
      const logs = logsRes.status === 'fulfilled' ? logsRes.value.items : [];
      const emps = empsRes.status === 'fulfilled' ? empsRes.value : [];
      return computePresencesFromLogs(logs, emps, date);
    },
  });

  if (report.isLoading) return <Loading />;

  const rows = report.data || [];
  const presents = rows.filter((r) => r.statut !== 'Absent').length;
  const retards = rows.filter((r) => r.statut === 'Retard' || r.retard_minutes > 0).length;
  const absents = rows.filter((r) => r.statut === 'Absent').length;

  const headers = ['Employé', 'Entreprise', 'Entrée', 'Sortie', 'Heures', 'Retard', 'Statut'];
  const exportRows = rows.map((r) => [
    r.employe,
    r.entreprise,
    r.premiere_entree,
    r.derniere_sortie,
    r.heures_travaillees,
    r.retard_minutes > 0 ? `${r.retard_minutes} min` : '0',
    r.statut,
  ]);

  return (
    <View style={s.container}>
      <View style={s.exportRow}>
        <TouchableOpacity
          style={[s.exportBtn, rows.length === 0 && { opacity: 0.5 }]}
          disabled={rows.length === 0}
          onPress={() => exportToCSV(`presences_${date}.csv`, headers, exportRows)}
        >
          <Ionicons name="document-text-outline" size={16} color={colors.success} />
          <Text style={s.exportText}>Exporter CSV</Text>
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
          <Text style={s.exportText}>Exporter PDF</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={s.input}
        placeholder="Date (AAAA-MM-JJ)"
        value={date}
        onChangeText={setDate}
      />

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
        renderItem={({ item: r }) => (
          <Card>
            <View style={s.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={s.empName}>{r.employe}</Text>
                <Text style={s.muted}>
                  Entrée : {r.premiere_entree} • Sortie : {r.derniere_sortie} • Heures : {r.heures_travaillees}
                </Text>
              </View>
              <Badge
                label={r.statut}
                tone={r.statut === 'Absent' ? 'danger' : r.statut === 'Retard' ? 'warning' : 'success'}
              />
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  exportRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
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
});
