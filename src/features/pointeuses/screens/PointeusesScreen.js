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
  Alert,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointeusesApi } from '../api';
import { useEntreprisesWithModules } from '../../entreprises/hooks';
import client from '../../../services/http/client';
import Can from '../../../components/Can';
import { ACCESS } from '../../../config/access';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

function isTerminalOnline(p) {
  if (typeof p.en_ligne === 'boolean') return p.en_ligne;
  if (typeof p.online === 'boolean') return p.online;
  if (p.statut === 'en_ligne' || p.statut === 'online') return true;
  const seen = p.last_seen || p.derniere_connexion;
  if (seen) {
    const diff = Date.now() - new Date(seen).getTime();
    return diff < 2 * 60 * 1000;
  }
  return false;
}

export default function PointeusesScreen({ navigation, moduleFilter = '' }) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [renameVal, setRenameVal] = useState('');
  const [moveEntrepriseId, setMoveEntrepriseId] = useState(null);
  const [moveSiteId, setMoveSiteId] = useState(null);
  const [moveDeptId, setMoveDeptId] = useState(null);

  const pointeuses = useQuery({
    queryKey: ['pointeuses'],
    queryFn: () => pointeusesApi.list(),
  });

  const entreprises = useEntreprisesWithModules();

  const mqttHealth = useQuery({
    queryKey: ['health-detail'],
    queryFn: async () => {
      try {
        const { data } = await client.get('/health');
        return data;
      } catch (e) {
        if (e.status === 503) return { status: 'degraded', db: false, mqtt: false };
        throw e;
      }
    },
    retry: false,
  });

  const moveSites = useQuery({
    queryKey: ['sites-move', moveEntrepriseId],
    queryFn: () => pointeusesApi.sitesForEntreprise(moveEntrepriseId),
    enabled: !!moveEntrepriseId,
  });

  const moveDepts = useQuery({
    queryKey: ['depts-move', moveSiteId],
    queryFn: () => pointeusesApi.departementsForSite(moveSiteId),
    enabled: !!moveSiteId,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => pointeusesApi.update(id, payload),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['pointeuses'] });
      Alert.alert('Succès', 'Pointeuse mise à jour');
      if (selected) setSelected((prev) => ({ ...prev, ...updated }));
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  if (pointeuses.isLoading) return <Loading />;
  if (pointeuses.error) {
    return <ErrorState message={pointeuses.error.message} onRetry={pointeuses.refetch} />;
  }

  const rawList = pointeuses.data || [];
  const allEnts = entreprises.data || [];
  const subscribedEnts = moduleFilter
    ? allEnts.filter((ent) => (ent.modules_actifs || []).includes(moduleFilter))
    : allEnts;
  const subscribedEntIds = new Set(subscribedEnts.map((e) => String(e.id)));

  const list = rawList.filter((p) => {
    if (!moduleFilter) return true;
    const pType = String(p.type_appareil || 'biometrie').toLowerCase();
    if (moduleFilter === 'biometrie' && pType !== 'biometrie') return false;
    if (moduleFilter !== 'biometrie' && pType !== moduleFilter) return false;
    if (!entreprises.isModulesLoading && p.entreprise_id && !subscribedEntIds.has(String(p.entreprise_id))) {
      return false;
    }
    return true;
  });

  const onlineCount = list.filter((p) => isTerminalOnline(p)).length;
  const offlineCount = list.length - onlineCount;

  const filtered = list.filter((p) => {
    const online = isTerminalOnline(p);
    const maint = Boolean(p.en_maintenance || p.statut === 'maintenance' || p.mode === 'maintenance');
    if (filter === 'online' && !online) return false;
    if (filter === 'offline' && online) return false;
    if (filter === 'maintenance' && !maint) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${p.nom || ''} ${p.serial || p.code_bios || ''} ${p.entreprise_nom || ''} ${p.site_nom || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const openDetail = (p) => {
    setSelected(p);
    setRenameVal(p.nom || '');
    setMoveEntrepriseId(p.entreprise_id || null);
    setMoveSiteId(p.site_id || null);
    setMoveDeptId(p.departement_id || null);
  };

  return (
    <View style={s.container}>
      <View style={s.topRow}>
        <View style={s.mqttWrap}>
          <Badge
            label={mqttHealth.data?.mqtt ? 'MQTT Connecté' : mqttHealth.isLoading ? 'MQTT...' : 'MQTT Hors ligne'}
            tone={mqttHealth.data?.mqtt ? 'success' : mqttHealth.isLoading ? 'neutral' : 'danger'}
          />
          <Text style={s.countMuted}>
            {onlineCount} en ligne / {offlineCount} hors ligne
          </Text>
        </View>
        <Can rule={ACCESS.genererBios}>
          <TouchableOpacity
            style={s.installBtn}
            onPress={() => navigation.navigate('InstallationAssistant')}
          >
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.installBtnText}>Installer</Text>
          </TouchableOpacity>
        </Can>
      </View>

      <TextInput
        style={s.input}
        placeholder="Rechercher par nom, code BIOS, entreprise..."
        value={search}
        onChangeText={setSearch}
      />

      <View style={s.filtersRow}>
        {[
          ['all', `Toutes (${list.length})`],
          ['online', `En ligne (${onlineCount})`],
          ['offline', `Hors ligne (${offlineCount})`],
          ['maintenance', 'Maintenance'],
        ].map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={[s.chip, filter === key && s.chipActive]}
            onPress={() => setFilter(key)}
          >
            <Text style={[s.chipText, filter === key && s.chipTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={pointeuses.isRefetching || mqttHealth.isRefetching}
            onRefresh={() => {
              pointeuses.refetch();
              mqttHealth.refetch();
            }}
          />
        }
        ListEmptyComponent={<EmptyState message="Aucune pointeuse trouvée" />}
        renderItem={({ item: p }) => {
          const online = isTerminalOnline(p);
          const maint = Boolean(p.en_maintenance || p.statut === 'maintenance' || p.mode === 'maintenance');
          const lastSeen = p.last_seen || p.derniere_connexion;
          return (
            <TouchableOpacity onPress={() => openDetail(p)}>
              <Card>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={s.titleRow}>
                      <Ionicons name="hardware-chip" size={17} color={colors.primary} />
                      <Text style={s.cardTitle}>{p.nom || 'Pointeuse'}</Text>
                    </View>
                    <Text style={s.serial}>
                      {p.serial || p.code_bios || 'BIOS-XXXXXX'}
                      {p.bios_statut ? ` • BIOS ${p.bios_statut}` : ''}
                    </Text>
                    {(p.entreprise_nom || p.site_nom || p.departement_nom) && (
                      <Text style={s.muted}>
                        {[p.entreprise_nom, p.site_nom, p.departement_nom].filter(Boolean).join(' • ')}
                      </Text>
                    )}
                    <Text style={s.smallMuted}>
                      Dernier signal : {lastSeen ? new Date(lastSeen).toLocaleString('fr-FR') : 'Jamais'}
                      {p.templates != null ? ` • ${p.templates} empreinte(s)` : ''}
                    </Text>
                  </View>
                  <View style={s.badgesCol}>
                    <Badge label={online ? 'En ligne' : 'Hors ligne'} tone={online ? 'success' : 'danger'} />
                    {maint && (
                      <View style={{ marginTop: 4 }}>
                        <Badge label="Maintenance" tone="warning" />
                      </View>
                    )}
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={!!selected} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {selected && (
              <ScrollView>
                <View style={s.modalHeader}>
                  <Text style={s.modalTitle}>{selected.nom || 'Pointeuse'}</Text>
                  <Badge
                    label={isTerminalOnline(selected) ? 'En ligne' : 'Hors ligne'}
                    tone={isTerminalOnline(selected) ? 'success' : 'danger'}
                  />
                </View>

                <View style={s.diagBox}>
                  <Text style={s.diagTitle}>Diagnostic MQTT & Matériel</Text>
                  <Text style={s.diagText}>
                    Code BIOS : {selected.serial || selected.code_bios || '—'} ({selected.bios_statut || '—'})
                  </Text>
                  <Text style={s.diagText}>
                    Broker EMQX : {mqttHealth.data?.mqtt ? 'Connecté' : 'Dégradé / Hors ligne'}
                  </Text>
                  <Text style={s.diagText}>
                    Dernier signal :{' '}
                    {selected.last_seen || selected.derniere_connexion
                      ? new Date(selected.last_seen || selected.derniere_connexion).toLocaleString('fr-FR')
                      : 'Aucun signal reçu'}
                  </Text>
                  {selected.version && (
                    <Text style={s.diagText}>Firmware : v{selected.version}</Text>
                  )}
                  {selected.rssi != null && (
                    <Text style={s.diagText}>Signal Wi-Fi (RSSI) : {selected.rssi} dBm</Text>
                  )}
                  {selected.templates != null && (
                    <Text style={s.diagText}>Empreintes capteur : {selected.templates}</Text>
                  )}
                  {selected.offline_pending != null && (
                    <Text style={s.diagText}>Pointages en attente : {selected.offline_pending}</Text>
                  )}
                </View>

                <Text style={s.label}>Renommer la pointeuse</Text>
                <View style={s.renameRow}>
                  <TextInput
                    style={[s.input, { flex: 1, marginBottom: 0 }]}
                    value={renameVal}
                    onChangeText={setRenameVal}
                  />
                  <TouchableOpacity
                    style={s.okBtn}
                    disabled={updateMutation.isPending}
                    onPress={() =>
                      updateMutation.mutate({ id: selected.id, payload: { nom: renameVal.trim() } })
                    }
                  >
                    <Text style={s.okBtnText}>OK</Text>
                  </TouchableOpacity>
                </View>

                <Button
                  title={
                    selected.en_maintenance || selected.statut === 'maintenance' || selected.mode === 'maintenance'
                      ? 'Désactiver le mode maintenance'
                      : 'Activer le mode maintenance'
                  }
                  variant={
                    selected.en_maintenance || selected.statut === 'maintenance' || selected.mode === 'maintenance'
                      ? 'primary'
                      : 'secondary'
                  }
                  loading={updateMutation.isPending}
                  style={{ marginTop: 12 }}
                  onPress={() => {
                    const nextMaint = !(
                      selected.en_maintenance ||
                      selected.statut === 'maintenance' ||
                      selected.mode === 'maintenance'
                    );
                    updateMutation.mutate({
                      id: selected.id,
                      payload: {
                        en_maintenance: nextMaint,
                        mode: nextMaint ? 'maintenance' : 'normal',
                        statut: nextMaint ? 'maintenance' : 'actif',
                      },
                    });
                  }}
                />

                <Text style={[s.label, { marginTop: 16 }]}>Déplacer vers un autre département</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                  {(entreprises.data || []).map((ent) => (
                    <TouchableOpacity
                      key={ent.id}
                      style={[s.chip, moveEntrepriseId === ent.id && s.chipActive]}
                      onPress={() => {
                        setMoveEntrepriseId(ent.id);
                        setMoveSiteId(null);
                        setMoveDeptId(null);
                      }}
                    >
                      <Text style={[s.chipText, moveEntrepriseId === ent.id && s.chipTextActive]}>
                        {ent.nom}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {!!moveEntrepriseId && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                    {(moveSites.data || []).map((site) => (
                      <TouchableOpacity
                        key={site.id}
                        style={[s.chip, moveSiteId === site.id && s.chipActive]}
                        onPress={() => {
                          setMoveSiteId(site.id);
                          setMoveDeptId(null);
                        }}
                      >
                        <Text style={[s.chipText, moveSiteId === site.id && s.chipTextActive]}>
                          {site.nom}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {!!moveSiteId && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                    {(moveDepts.data || []).map((d) => (
                      <TouchableOpacity
                        key={d.id}
                        style={[s.chip, moveDeptId === d.id && s.chipActive]}
                        onPress={() => setMoveDeptId(d.id)}
                      >
                        <Text style={[s.chipText, moveDeptId === d.id && s.chipTextActive]}>
                          {d.nom}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {!!moveDeptId && (
                  <Button
                    title="Déplacer la pointeuse"
                    loading={updateMutation.isPending}
                    onPress={() =>
                      updateMutation.mutate({
                        id: selected.id,
                        payload: { departement_id: moveDeptId },
                      })
                    }
                  />
                )}

                <TouchableOpacity style={s.closeBtn} onPress={() => setSelected(null)}>
                  <Text style={s.closeBtnText}>Fermer</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  mqttWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 },
  countMuted: { fontSize: 12, color: colors.textMuted },
  installBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  installBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 10,
  },
  filtersRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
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
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  serial: { fontSize: 13, fontWeight: '600', color: colors.primary, marginTop: 4 },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
  smallMuted: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  badgesCol: { alignItems: 'flex-end' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a237e' },
  diagBox: { backgroundColor: colors.background, padding: 12, borderRadius: radius.md, marginBottom: 14 },
  diagTitle: { fontWeight: '700', color: colors.text, marginBottom: 6 },
  diagText: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  label: { fontSize: 13, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  renameRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  okBtn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 11, borderRadius: radius.md },
  okBtnText: { color: '#fff', fontWeight: '700' },
  horizList: { marginBottom: 10 },
  closeBtn: { padding: 14, alignItems: 'center', marginTop: 8 },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
