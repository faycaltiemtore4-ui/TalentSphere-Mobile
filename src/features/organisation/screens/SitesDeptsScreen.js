import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointeusesApi } from '../../pointeuses/api';
import { useEntreprises } from '../../entreprises/hooks';
import { useAuth } from '../../../hooks/useAuth';
import { usePermission } from '../../../hooks/usePermission';
import { PERMISSIONS, NIVEAU } from '../../../config/permissions';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

export default function SitesDeptsScreen() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const canWriteSites = usePermission(PERMISSIONS.GERER_SITES, NIVEAU.ECRITURE);
  const canWriteDepts = usePermission(PERMISSIONS.GERER_DEPARTEMENTS, NIVEAU.ECRITURE);

  const entreprises = useEntreprises();
  const entList = entreprises.data || [];

  const [selectedEntId, setSelectedEntId] = useState(null);
  const [selectedSite, setSelectedSite] = useState(null);

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [editingSite, setEditingSite] = useState(null);
  const [siteNom, setSiteNom] = useState('');
  const [siteAdresse, setSiteAdresse] = useState('');
  const [siteVille, setSiteVille] = useState('');
  const [sitePays, setSitePays] = useState('Burkina Faso');
  const [siteLat, setSiteLat] = useState('');
  const [siteLng, setSiteLng] = useState('');
  const [siteRayon, setSiteRayon] = useState('100');

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptNom, setDeptNom] = useState('');

  useEffect(() => {
    if (!selectedEntId && (user?.entreprise_id || entList.length > 0)) {
      setSelectedEntId(user?.entreprise_id || entList[0].id);
    }
  }, [entList, selectedEntId, user?.entreprise_id]);

  const sitesQuery = useQuery({
    queryKey: ['sites-org', selectedEntId],
    queryFn: () => pointeusesApi.sitesForEntreprise(selectedEntId),
    enabled: Boolean(selectedEntId),
  });

  const deptsQuery = useQuery({
    queryKey: ['depts-org', selectedSite?.id],
    queryFn: () => pointeusesApi.departementsForSite(selectedSite.id),
    enabled: Boolean(selectedSite?.id),
  });

  const saveSiteMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? pointeusesApi.updateSite(id, payload) : pointeusesApi.createSite(payload),
    onSuccess: (saved, vars) => {
      qc.invalidateQueries({ queryKey: ['sites-org', selectedEntId] });
      qc.invalidateQueries({ queryKey: ['sites-move'] });
      setSiteModalOpen(false);
      setEditingSite(null);
      if (selectedSite && vars.id === selectedSite.id) setSelectedSite(saved);
      Alert.alert('Succès', vars.id ? 'Site mis à jour' : 'Site créé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const archiveSiteMutation = useMutation({
    mutationFn: (id) => pointeusesApi.deleteSite(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['sites-org', selectedEntId] });
      if (selectedSite?.id === id) setSelectedSite(null);
      Alert.alert('Succès', 'Site archivé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const saveDeptMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? pointeusesApi.updateDepartement(id, payload) : pointeusesApi.createDepartement(payload),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['depts-org', selectedSite?.id] });
      qc.invalidateQueries({ queryKey: ['depts-move'] });
      setDeptModalOpen(false);
      setEditingDept(null);
      setDeptNom('');
      Alert.alert('Succès', vars.id ? 'Département mis à jour' : 'Département créé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const archiveDeptMutation = useMutation({
    mutationFn: (id) => pointeusesApi.deleteDepartement(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['depts-org', selectedSite?.id] });
      Alert.alert('Succès', 'Département archivé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const openCreateSite = () => {
    setEditingSite(null);
    setSiteNom('');
    setSiteAdresse('');
    setSiteVille('');
    setSitePays('Burkina Faso');
    setSiteLat('');
    setSiteLng('');
    setSiteRayon('100');
    setSiteModalOpen(true);
  };

  const openEditSite = (item) => {
    setEditingSite(item);
    setSiteNom(item.nom || '');
    setSiteAdresse(item.adresse || '');
    setSiteVille(item.ville || '');
    setSitePays(item.pays || 'Burkina Faso');
    setSiteLat(item.latitude != null ? String(item.latitude) : '');
    setSiteLng(item.longitude != null ? String(item.longitude) : '');
    setSiteRayon(item.rayon_metres != null ? String(item.rayon_metres) : '100');
    setSiteModalOpen(true);
  };

  const handleSaveSite = () => {
    if (!siteNom.trim()) return Alert.alert('Erreur', 'Le nom du site est obligatoire');
    const payload = {
      entreprise_id: selectedEntId,
      nom: siteNom.trim(),
      adresse: siteAdresse.trim() || undefined,
      ville: siteVille.trim() || undefined,
      pays: sitePays.trim() || 'Burkina Faso',
      latitude: siteLat.trim() !== '' ? Number(siteLat) : null,
      longitude: siteLng.trim() !== '' ? Number(siteLng) : null,
      rayon_metres: siteRayon.trim() !== '' ? parseInt(siteRayon, 10) : 100,
    };
    saveSiteMutation.mutate({ id: editingSite?.id, payload });
  };

  const handleSaveDept = () => {
    if (!deptNom.trim()) return Alert.alert('Erreur', 'Le nom du département est obligatoire');
    const payload = editingDept
      ? { nom: deptNom.trim() }
      : { site_id: selectedSite.id, nom: deptNom.trim() };
    saveDeptMutation.mutate({ id: editingDept?.id, payload });
  };

  if (entreprises.isLoading || (selectedEntId && sitesQuery.isLoading)) {
    return <Loading />;
  }
  if (sitesQuery.error) {
    return <ErrorState message={sitesQuery.error.message} onRetry={sitesQuery.refetch} />;
  }

  const sites = sitesQuery.data || [];
  const depts = deptsQuery.data || [];

  return (
    <ScrollView
      style={s.container}
      refreshControl={
        <RefreshControl refreshing={sitesQuery.isRefetching} onRefresh={sitesQuery.refetch} />
      }
    >
      {entList.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          {entList.map((ent) => {
            const active = selectedEntId === ent.id;
            return (
              <TouchableOpacity
                key={ent.id}
                style={[s.chip, active && s.chipActive]}
                onPress={() => {
                  setSelectedEntId(ent.id);
                  setSelectedSite(null);
                }}
              >
                <Text style={[s.chipText, active && s.chipTextActive]}>{ent.nom}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <View style={s.headerRow}>
        <Text style={s.count}>{sites.length} site(s) d&apos;implantation</Text>
        {canWriteSites && selectedEntId && (
          <TouchableOpacity style={s.addBtn} onPress={openCreateSite}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.addBtnText}>Nouveau site</Text>
          </TouchableOpacity>
        )}
      </View>

      {sites.length === 0 ? (
        <EmptyState message="Aucun site configuré pour cette entreprise" />
      ) : (
        sites.map((site) => {
          const isSelected = selectedSite?.id === site.id;
          const hasGps = site.latitude != null && site.longitude != null;
          return (
            <Card key={site.id} style={isSelected ? { borderWidth: 2, borderColor: colors.primary } : null}>
              <TouchableOpacity onPress={() => setSelectedSite(isSelected ? null : site)}>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.siteTitle}>{site.nom}</Text>
                    <Text style={s.muted}>
                      {[site.adresse, site.ville, site.pays].filter(Boolean).join(', ') ||
                        'Adresse non renseignée'}
                    </Text>
                    <View style={s.badgesRow}>
                      <Badge
                        label={hasGps ? `GPS OK (${site.rayon_metres || 100}m)` : 'GPS non configuré'}
                        tone={hasGps ? 'success' : 'warning'}
                      />
                      <Badge
                        label={isSelected ? 'Dépts ouverts' : 'Voir dépts'}
                        tone="neutral"
                      />
                    </View>
                  </View>
                  {canWriteSites && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={() => openEditSite(site)}>
                        <Ionicons name="create-outline" size={20} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Archiver', `Archiver le site "${site.nom}" ?`, [
                            { text: 'Annuler', style: 'cancel' },
                            {
                              text: 'Archiver',
                              style: 'destructive',
                              onPress: () => archiveSiteMutation.mutate(site.id),
                            },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={20} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </TouchableOpacity>

              {isSelected && (
                <View style={s.deptBox}>
                  <View style={s.rowBetween}>
                    <Text style={s.deptHeading}>Départements ({depts.length})</Text>
                    {canWriteDepts && (
                      <TouchableOpacity
                        onPress={() => {
                          setEditingDept(null);
                          setDeptNom('');
                          setDeptModalOpen(true);
                        }}
                      >
                        <Text style={s.addLink}>+ Ajouter</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {depts.length === 0 ? (
                    <Text style={s.muted}>Aucun département dans ce site.</Text>
                  ) : (
                    depts.map((d) => (
                      <View key={d.id} style={s.deptRow}>
                        <Text style={s.deptName}>{d.nom}</Text>
                        {canWriteDepts && (
                          <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TouchableOpacity
                              onPress={() => {
                                setEditingDept(d);
                                setDeptNom(d.nom);
                                setDeptModalOpen(true);
                              }}
                            >
                              <Ionicons name="create-outline" size={18} color={colors.primary} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => archiveDeptMutation.mutate(d.id)}>
                              <Ionicons name="trash-outline" size={18} color={colors.danger} />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    ))
                  )}
                </View>
              )}
            </Card>
          );
        })
      )}

      <Modal visible={siteModalOpen} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <ScrollView>
              <Text style={s.modalTitle}>{editingSite ? 'Modifier le site' : 'Nouveau site'}</Text>
              <TextInput
                style={s.input}
                placeholder="Nom du site *"
                value={siteNom}
                onChangeText={setSiteNom}
              />
              <TextInput
                style={s.input}
                placeholder="Adresse"
                value={siteAdresse}
                onChangeText={setSiteAdresse}
              />
              <TextInput
                style={s.input}
                placeholder="Ville"
                value={siteVille}
                onChangeText={setSiteVille}
              />
              <TextInput
                style={s.input}
                placeholder="Pays"
                value={sitePays}
                onChangeText={setSitePays}
              />
              <Text style={s.sectionHint}>Géolocalisation (pour QR Code)</Text>
              <TextInput
                style={s.input}
                placeholder="Latitude (ex: 12.3714)"
                keyboardType="numeric"
                value={siteLat}
                onChangeText={setSiteLat}
              />
              <TextInput
                style={s.input}
                placeholder="Longitude (ex: -1.5197)"
                keyboardType="numeric"
                value={siteLng}
                onChangeText={setSiteLng}
              />
              <TextInput
                style={s.input}
                placeholder="Rayon autorisé en mètres (défaut 100)"
                keyboardType="numeric"
                value={siteRayon}
                onChangeText={setSiteRayon}
              />
              <Button
                title="Enregistrer"
                loading={saveSiteMutation.isPending}
                onPress={handleSaveSite}
              />
              <TouchableOpacity style={s.closeBtn} onPress={() => setSiteModalOpen(false)}>
                <Text style={s.closeBtnText}>Annuler</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={deptModalOpen} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>
              {editingDept ? 'Renommer le département' : 'Nouveau département'}
            </Text>
            <TextInput
              style={s.input}
              placeholder="Nom du département *"
              value={deptNom}
              onChangeText={setDeptNom}
            />
            <Button
              title="Enregistrer"
              loading={saveDeptMutation.isPending}
              onPress={handleSaveDept}
            />
            <TouchableOpacity style={s.closeBtn} onPress={() => setDeptModalOpen(false)}>
              <Text style={s.closeBtnText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  count: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  siteTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  deptBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  deptHeading: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 8 },
  addLink: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  deptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    marginBottom: 6,
  },
  deptName: { fontSize: 14, fontWeight: '600', color: colors.text },
  sectionHint: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6, marginTop: 4 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: 19, fontWeight: '700', color: '#1a237e', marginBottom: 14, textAlign: 'center' },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  closeBtn: { padding: 14, alignItems: 'center' },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
