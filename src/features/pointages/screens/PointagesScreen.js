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
import { employesApi } from '../../employes/api';
import { useEntreprises } from '../../entreprises/hooks';
import { METHODE_LABELS } from '../../../modules/registry';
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

export default function PointagesScreen({ defaultMethode = '' }) {
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const [resultatFilter, setResultatFilter] = useState('');
  const [methodeFilter, setMethodeFilter] = useState(defaultMethode);
  const [retardOnly, setRetardOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const pageSize = 20;
  const activeMethode = defaultMethode || methodeFilter;

  const entreprises = useEntreprises();

  const employes = useQuery({
    queryKey: ['employes-lookup', entrepriseId],
    queryFn: () =>
      employesApi.list({
        entreprise_id: entrepriseId || undefined,
        statut: 'tous',
        limit: 500,
      }),
    retry: false,
  });

  const pointages = useQuery({
    queryKey: ['pointages', entrepriseId, dateFilter, resultatFilter],
    queryFn: () =>
      pointagesApi.list({
        entreprise_id: entrepriseId || undefined,
        date: dateFilter.trim() || undefined,
        resultat: resultatFilter || undefined,
      }),
  });

  if (pointages.isLoading) return <Loading />;
  if (pointages.error) {
    return <ErrorState message={pointages.error.message} onRetry={pointages.refetch} />;
  }

  const empMap = Object.fromEntries(
    (employes.data || []).map((e) => [
      String(e.id),
      [e.prenom, e.nom].filter(Boolean).join(' '),
    ])
  );
  const entMap = Object.fromEntries(
    (entreprises.data || []).map((ent) => [String(ent.id), ent.nom])
  );

  const allItems = pointages.data?.items || [];

  const isPtRetard = (pt) =>
    Boolean(
      pt.statut_presence === 'retard' ||
        pt.en_retard ||
        (pt.retard_minutes && pt.retard_minutes > 0)
    );

  const getEmpName = (pt, fallbackIdx) =>
    [pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
      .filter(Boolean)
      .join(' ') ||
    pt.nom ||
    empMap[String(pt.employe_id)] ||
    (pt.employe_id ? `Employé #${pt.employe_id}` : `Empreinte inconnue #${fallbackIdx ?? ''}`);

  const getEntName = (pt) => pt.entreprise_nom || entMap[String(pt.entreprise_id)] || '—';

  const filtered = allItems.filter((pt) => {
    if (activeMethode) {
      const m = String(pt.methode || 'biometrie').toLowerCase();
      if (m !== activeMethode) return false;
    }
    const isRetard = isPtRetard(pt);
    if (retardOnly && !isRetard) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const emp = getEmpName(pt).toLowerCase();
      const ent = getEntName(pt).toLowerCase();
      const serial = String(pt.serial_pointeuse || pt.pointeuse_serial || '').toLowerCase();
      if (!emp.includes(q) && !ent.includes(q) && !serial.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const retardsCount = filtered.filter(isPtRetard).length;

  const buildRows = () =>
    filtered.map((pt, i) => {
      const { date, time } = formatDateTime(pt.date || pt.date_heure || pt.horodatage || pt.cree_le);
      const isRetard = isPtRetard(pt);
      const statut = isRetard
        ? `Retard${pt.retard_minutes ? ` (${pt.retard_minutes} min)` : ''}`
        : pt.resultat || 'Normal';
      return [
        date,
        time,
        getEmpName(pt, i + 1),
        getEntName(pt),
        pt.serial_pointeuse || pt.pointeuse_serial || '—',
        (pt.type_pointage || pt.type) === 'sortie' ? 'Sortie' : 'Entrée',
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
              ['Date', 'Heure', 'Employé', 'Entreprise', 'Pointeuse', 'Type', 'Statut'],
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
              headers: ['Date', 'Heure', 'Employé', 'Entreprise', 'Pointeuse', 'Type', 'Statut'],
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
        placeholder="Rechercher un employé, une pointeuse..."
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

      {!defaultMethode && (
        <View style={s.resRow}>
          {[
            ['', 'Toutes'],
            ['biometrie', 'Biométrie'],
            ['qrcode', 'QR Code'],
            ['rfid', 'RFID'],
          ].map(([k, lbl]) => (
            <TouchableOpacity
              key={k || 'all-m'}
              style={[s.chip, methodeFilter === k && { backgroundColor: '#0D9488', borderColor: '#0D9488' }]}
              onPress={() => {
                setMethodeFilter(k);
                setPage(1);
              }}
            >
              <Text style={[s.chipText, methodeFilter === k && s.chipTextActive]}>{lbl}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={s.resRow}>
        {[
          ['', 'Tous'],
          ['accepte', 'Acceptés'],
          ['refuse', 'Refusés'],
          ['inconnu', 'Inconnus'],
        ].map(([k, lbl]) => (
          <TouchableOpacity
            key={k || 'all'}
            style={[s.chip, resultatFilter === k && s.chipActive]}
            onPress={() => {
              setResultatFilter(k);
              setPage(1);
            }}
          >
            <Text style={[s.chipText, resultatFilter === k && s.chipTextActive]}>{lbl}</Text>
          </TouchableOpacity>
        ))}
      </View>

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
          const { date, time } = formatDateTime(pt.date || pt.date_heure || pt.horodatage || pt.cree_le);
          const empName = getEmpName(pt, index + 1);
          const entName = getEntName(pt);
          const serial = pt.serial_pointeuse || pt.pointeuse_serial || pt.pointeuse_nom;
          const isRetard = isPtRetard(pt);
          const isSortie = (pt.type_pointage || pt.type) === 'sortie';
          const resTone =
            pt.resultat === 'refuse' || pt.resultat === 'inconnu' ? 'danger' : isSortie ? 'neutral' : 'success';

          return (
            <TouchableOpacity onPress={() => setSelected(pt)}>
              <Card>
                <View style={s.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{empName}</Text>
                    <Text style={s.muted}>
                      {date} à {time}
                    </Text>
                    <Text style={s.smallMuted}>
                      {[
                        METHODE_LABELS[String(pt.methode || 'biometrie').toLowerCase()] || pt.methode || 'Biométrie',
                        entName !== '—' ? entName : null,
                        serial,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge
                      label={pt.resultat === 'inconnu' ? 'Inconnu' : pt.resultat === 'refuse' ? 'Refusé' : isSortie ? 'Sortie' : 'Entrée'}
                      tone={resTone}
                    />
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
                <Text style={s.detailLine}>Employé : {getEmpName(selected)}</Text>
                <Text style={s.detailLine}>
                  Date / Heure :{' '}
                  {(() => {
                    const dt = formatDateTime(selected.date || selected.date_heure || selected.horodatage || selected.cree_le);
                    return `${dt.date} ${dt.time}`;
                  })()}
                </Text>
                <Text style={s.detailLine}>Résultat : {selected.resultat || 'accepte'}</Text>
                <Text style={s.detailLine}>
                  Type : {(selected.type_pointage || selected.type) === 'sortie' ? 'Sortie' : 'Entrée'}
                </Text>
                <Text style={s.detailLine}>
                  Statut :{' '}
                  {isPtRetard(selected)
                    ? `En retard${selected.retard_minutes ? ` (${selected.retard_minutes} min)` : ''}`
                    : selected.statut_presence || 'Normal'}
                </Text>
                <Text style={s.detailLine}>Entreprise : {getEntName(selected)}</Text>
                <Text style={s.detailLine}>
                  Pointeuse : {selected.serial_pointeuse || selected.pointeuse_nom || selected.pointeuse_serial || '—'}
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
  horizList: { marginBottom: 8, maxHeight: 38 },
  resRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 8 },
  chip: {
    paddingHorizontal: 10,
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
