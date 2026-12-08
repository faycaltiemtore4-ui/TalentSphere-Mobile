import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointagesApi } from '../api';
import { useEntreprises } from '../../entreprises/hooks';
import { exportToCSV, exportToPDF } from '../../../utils/exportReports';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

function formatDateTime(raw) {
  if (!raw) return { date: '—', time: '—' };
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return { date: String(raw), time: '' };
  return {
    date: d.toLocaleDateString('fr-FR'),
    time: d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  };
}

export default function PointagesScreen() {
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const [retardOnly, setRetardOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const pageSize = 20;

  const entreprises = useEntreprises();

  const pointages = useQuery({
    queryKey: ['pointages', entrepriseId, dateFilter],
    queryFn: () =>
      pointagesApi.list({
        entreprise_id: entrepriseId || undefined,
        date: dateFilter.trim() || undefined,
      }),
  });

  if (pointages.isLoading) return <Loading />;
  if (pointages.error) {
    return <ErrorState message={pointages.error.message} onRetry={pointages.refetch} />;
  }

  const allItems = pointages.data?.items || [];

  const filtered = allItems.filter((pt) => {
    const isRetard = Boolean(pt.en_retard || (pt.retard_minutes && pt.retard_minutes > 0));
    if (retardOnly && !isRetard) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const emp = `${pt.employe_nom || ''} ${pt.employe_prenom || ''} ${pt.employe?.nom || ''} ${pt.employe?.prenom || ''}`.toLowerCase();
      const extra = `${pt.entreprise_nom || ''} ${pt.site_nom || ''} ${pt.pointeuse_nom || ''}`.toLowerCase();
      if (!emp.includes(q) && !extra.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const retardsCount = filtered.filter(
    (pt) => pt.en_retard || (pt.retard_minutes && pt.retard_minutes > 0)
  ).length;

  const buildRows = () =>
    filtered.map((pt) => {
      const { date, time } = formatDateTime(pt.date_heure || pt.horodatage || pt.cree_le);
      const empName =
        [pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
          .filter(Boolean)
          .join(' ') || `Employé #${pt.employe_id || '—'}`;
      const isRetard = Boolean(pt.en_retard || (pt.retard_minutes && pt.retard_minutes > 0));
      const statut = isRetard
        ? `Retard${pt.retard_minutes ? ` (${pt.retard_minutes} min)` : ''}`
        : 'Normal';
      return [
        date,
        time,
        empName,
        pt.entreprise_nom || '—',
        pt.site_nom || '—',
        pt.type === 'sortie' ? 'Sortie' : 'Entrée',
        statut,
      ];
    });

  return (
    <View style={s.container}>
      <View style={s.exportRow}>
        <TouchableOpacity
          style={[s.exportBtn, filtered.length === 0 && { opacity: 0.5 }]}
          disabled={filtered.length === 0}
          onPress={() =>
            exportToCSV(
              `pointages_${dateFilter || 'tous'}.csv`,
              ['Date', 'Heure', 'Employé', 'Entreprise', 'Site', 'Type', 'Statut'],
              buildRows()
            )
          }
        >
          <Ionicons name="document-text-outline" size={16} color={colors.success} />
          <Text style={s.exportText}>CSV</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.exportBtn, filtered.length === 0 && { opacity: 0.5 }]}
          disabled={filtered.length === 0}
          onPress={() =>
            exportToPDF({
              title: 'Historique des Pointages',
              subtitle: `Généré le ${new Date().toLocaleString('fr-FR')} — ${filtered.length} enregistrement(s)`,
              filename: `pointages_${dateFilter || 'tous'}.pdf`,
              headers: ['Date', 'Heure', 'Employé', 'Entreprise', 'Site', 'Type', 'Statut'],
              rows: buildRows(),
            })
          }
        >
          <Ionicons name="download-outline" size={16} color={colors.danger} />
          <Text style={s.exportText}>PDF</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={s.input}
        placeholder="Rechercher un employé, un site..."
        value={search}
        onChangeText={(t) => {
          setSearch(t);
          setPage(1);
        }}
      />

      <TextInput
        style={s.input}
        placeholder="Filtrer par date (AAAA-MM-JJ)"
        value={dateFilter}
        onChangeText={(t) => {
          setDateFilter(t);
          setPage(1);
        }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
        <TouchableOpacity
          style={[s.chip, !entrepriseId && s.chipActive]}
          onPress={() => {
            setEntrepriseId(null);
            setPage(1);
          }}
        >
          <Text style={[s.chipText, !entrepriseId && s.chipTextActive]}>Toutes</Text>
        </TouchableOpacity>
        {(entreprises.data || []).map((ent) => (
          <TouchableOpacity
            key={ent.id}
            style={[s.chip, entrepriseId === ent.id && s.chipActive]}
            onPress={() => {
              setEntrepriseId(ent.id);
              setPage(1);
            }}
          >
            <Text style={[s.chipText, entrepriseId === ent.id && s.chipTextActive]}>
              {ent.nom}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={s.subRow}>
        <TouchableOpacity
          style={[s.chip, retardOnly && { backgroundColor: colors.warning, borderColor: colors.warning }]}
          onPress={() => {
            setRetardOnly((v) => !v);
            setPage(1);
          }}
        >
          <Text style={[s.chipText, retardOnly && { color: '#fff' }]}>
            Retards uniquement ({retardsCount})
          </Text>
        </TouchableOpacity>
        <Text style={s.muted}>{filtered.length} pointage(s)</Text>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item, idx) => String(item.id || idx)}
        refreshControl={
          <RefreshControl refreshing={pointages.isRefetching} onRefresh={pointages.refetch} />
        }
        ListEmptyComponent={<EmptyState message="Aucun pointage trouvé" />}
        renderItem={({ item: pt, index }) => {
          const { date, time } = formatDateTime(pt.date_heure || pt.horodatage || pt.cree_le);
          const empName =
            [pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
              .filter(Boolean)
              .join(' ') || `Employé #${pt.employe_id || index + 1}`;
          const isRetard = Boolean(pt.en_retard || (pt.retard_minutes && pt.retard_minutes > 0));
          const isSortie = pt.type === 'sortie';

          return (
            <TouchableOpacity onPress={() => setSelected(pt)}>
              <Card>
                <View style={s.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{empName}</Text>
                    <Text style={s.muted}>
                      {date} à {time}
                    </Text>
                    {(pt.entreprise_nom || pt.site_nom) && (
                      <Text style={s.smallMuted}>
                        {[pt.entreprise_nom, pt.site_nom].filter(Boolean).join(' • ')}
                      </Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge label={isSortie ? 'Sortie' : 'Entrée'} tone={isSortie ? 'neutral' : 'success'} />
                    <Badge
                      label={isRetard ? `Retard${pt.retard_minutes ? ` ${pt.retard_minutes}m` : ''}` : 'Normal'}
                      tone={isRetard ? 'warning' : 'neutral'}
                    />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={s.pager}>
              <TouchableOpacity
                disabled={safePage <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
                style={[s.pageBtn, safePage <= 1 && { opacity: 0.4 }]}
              >
                <Text>← Précédent</Text>
              </TouchableOpacity>
              <Text style={s.muted}>
                Page {safePage} / {totalPages}
              </Text>
              <TouchableOpacity
                disabled={safePage >= totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={[s.pageBtn, safePage >= totalPages && { opacity: 0.4 }]}
              >
                <Text>Suivant →</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />

      <Modal visible={!!selected} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {selected && (
              <>
                <Text style={s.modalTitle}>Détail du pointage</Text>
                <Text style={s.detailLine}>
                  Employé :{' '}
                  {[selected.employe_prenom || selected.employe?.prenom, selected.employe_nom || selected.employe?.nom]
                    .filter(Boolean)
                    .join(' ') || `Employé #${selected.employe_id || '—'}`}
                </Text>
                <Text style={s.detailLine}>
                  Date / Heure :{' '}
                  {(() => {
                    const dt = formatDateTime(selected.date_heure || selected.horodatage || selected.cree_le);
                    return `${dt.date} ${dt.time}`;
                  })()}
                </Text>
                <Text style={s.detailLine}>
                  Type : {selected.type === 'sortie' ? 'Sortie' : 'Entrée'}
                </Text>
                <Text style={s.detailLine}>
                  Statut :{' '}
                  {selected.en_retard || (selected.retard_minutes && selected.retard_minutes > 0)
                    ? `En retard (${selected.retard_minutes || '?'} min)`
                    : 'Normal'}
                </Text>
                <Text style={s.detailLine}>Entreprise : {selected.entreprise_nom || '—'}</Text>
                <Text style={s.detailLine}>Site : {selected.site_nom || '—'}</Text>
                <Text style={s.detailLine}>
                  Pointeuse : {selected.pointeuse_nom || selected.pointeuse_serial || '—'}
                </Text>
                <Button title="Fermer" onPress={() => setSelected(null)} style={{ marginTop: 16 }} />
              </>
            )}
          </View>
        </View>
      </Modal>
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
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  smallMuted: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  pageBtn: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a237e', marginBottom: 12 },
  detailLine: { fontSize: 14, color: colors.text, marginBottom: 6 },
});
