import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useEntreprises } from '../../entreprises/hooks';
import { useEntrepriseModules, useToggleModule } from '../../modules/hooks';
import { pointeusesApi } from '../../pointeuses/api';
import { MODULE_REGISTRY, DEVICE_TYPE_LABELS } from '../../../modules/registry';
import { buildSiteQrPayload } from '../../../utils/deviceGeo';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

export default function EquipementsScreen({ onNavigateSpace }) {
  const qc = useQueryClient();
  const entreprises = useEntreprises();
  const entList = entreprises.data || [];

  const [selectedEntId, setSelectedEntId] = useState(null);
  const [selectedModCode, setSelectedModCode] = useState('biometrie');
  const [siteId, setSiteId] = useState(null);
  const [deptId, setDeptId] = useState(null);
  const [deviceNom, setDeviceNom] = useState('');
  const [provisionResult, setProvisionResult] = useState(null);

  useEffect(() => {
    if (!selectedEntId && entList.length > 0) {
      setSelectedEntId(entList[0].id);
    }
  }, [entList, selectedEntId]);

  const modulesQuery = useEntrepriseModules(selectedEntId);
  const toggleModule = useToggleModule(selectedEntId);

  const sitesQuery = useQuery({
    queryKey: ['eq-sites', selectedEntId],
    queryFn: () => pointeusesApi.sitesForEntreprise(selectedEntId),
    enabled: Boolean(selectedEntId),
  });

  const deptsQuery = useQuery({
    queryKey: ['eq-depts', siteId],
    queryFn: () => pointeusesApi.departementsForSite(siteId),
    enabled: Boolean(siteId),
  });

  const devicesQuery = useQuery({
    queryKey: ['pointeuses', selectedEntId],
    queryFn: () => pointeusesApi.list({ entreprise_id: selectedEntId }),
    enabled: Boolean(selectedEntId),
  });

  const provisionMutation = useMutation({
    mutationFn: (payload) => pointeusesApi.create(payload),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['pointeuses'] });
      setProvisionResult({
        type: selectedModCode,
        serial: data.serial,
        pairing_code: data.pairing_code,
      });
      setDeviceNom('');
      Alert.alert('Succès', 'Équipement rattaché à l’entreprise.');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  if (entreprises.isLoading) return <Loading />;
  if (entreprises.error) {
    return <ErrorState message={entreprises.error.message} onRetry={entreprises.refetch} />;
  }

  const catalogue = modulesQuery.data || [];
  const sites = sitesQuery.data || [];
  const depts = deptsQuery.data || [];
  const devices = devicesQuery.data || [];
  const selectedSiteObj = sites.find((s) => s.id === siteId);

  const isModuleEnabled = (code) => Boolean(catalogue.find((c) => c.code === code)?.active);

  const handleToggle = (code) => {
    toggleModule.mutate(
      { code, enable: !isModuleEnabled(code) },
      { onError: (e) => Alert.alert('Erreur', e.message) }
    );
  };

  const handleProvision = async () => {
    setProvisionResult(null);
    if (!selectedEntId) return Alert.alert('Erreur', 'Choisissez une entreprise');

    if (!isModuleEnabled(selectedModCode)) {
      try {
        await toggleModule.mutateAsync({ code: selectedModCode, enable: true });
      } catch {
        // Continue silently
      }
    }

    if (selectedModCode === 'qrcode') {
      if (!selectedSiteObj) return Alert.alert('Erreur', 'Choisissez un site');
      if (deptId) {
        provisionMutation.mutate({
          departement_id: deptId,
          nom: deviceNom.trim() || `QR ${selectedSiteObj.nom}`,
          type_appareil: 'qrcode_site',
        });
      } else {
        setProvisionResult({
          type: 'qrcode',
          qrPayload: buildSiteQrPayload(selectedSiteObj),
          siteNom: selectedSiteObj.nom,
        });
        Alert.alert('Succès', `Module QR Code activé pour ${selectedSiteObj.nom}`);
      }
      return;
    }

    if (!deptId) return Alert.alert('Erreur', 'Sélectionnez le site et le département');
    provisionMutation.mutate({
      departement_id: deptId,
      nom:
        deviceNom.trim() ||
        (selectedModCode === 'rfid' ? 'Lecteur RFID' : 'Pointeuse Biométrique'),
      type_appareil: selectedModCode,
    });
  };

  return (
    <ScrollView
      style={s.container}
      refreshControl={
        <RefreshControl
          refreshing={modulesQuery.isRefetching || devicesQuery.isRefetching}
          onRefresh={() => {
            entreprises.refetch();
            modulesQuery.refetch();
            devicesQuery.refetch();
          }}
        />
      }
    >
      <Card>
        <Text style={s.sectionTitle}>1. Entreprise cliente</Text>
        {entList.length === 0 ? (
          <EmptyState message="Aucune entreprise" />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {entList.map((ent) => {
              const active = selectedEntId === ent.id;
              return (
                <TouchableOpacity
                  key={ent.id}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => {
                    setSelectedEntId(ent.id);
                    setSiteId(null);
                    setDeptId(null);
                    setProvisionResult(null);
                  }}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{ent.nom}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </Card>

      {selectedEntId && (
        <Card>
          <Text style={s.sectionTitle}>2. Modules souscrits (licences)</Text>
          {MODULE_REGISTRY.map((mod) => {
            const active = isModuleEnabled(mod.code);
            return (
              <View key={mod.code} style={s.modRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={s.modLabel}>{mod.label}</Text>
                  <Text style={s.muted}>{mod.description}</Text>
                </View>
                <Switch
                  value={active}
                  disabled={toggleModule.isPending}
                  onValueChange={() => handleToggle(mod.code)}
                />
              </View>
            );
          })}
        </Card>
      )}

      {selectedEntId && (
        <Card>
          <Text style={s.sectionTitle}>3. Ajouter un équipement / appareil</Text>
          <View style={s.modPicker}>
            {MODULE_REGISTRY.map((mod) => {
              const active = selectedModCode === mod.code;
              return (
                <TouchableOpacity
                  key={mod.code}
                  style={[s.modBtn, active && { backgroundColor: mod.color, borderColor: mod.color }]}
                  onPress={() => {
                    setSelectedModCode(mod.code);
                    setProvisionResult(null);
                  }}
                >
                  <Text style={[s.modBtnText, active && { color: '#fff' }]}>{mod.shortLabel}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={s.label}>Site</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {sites.map((site) => {
              const active = siteId === site.id;
              return (
                <TouchableOpacity
                  key={site.id}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => {
                    setSiteId(site.id);
                    setDeptId(null);
                  }}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{site.nom}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {siteId && (
            <>
              <Text style={s.label}>Département</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                {depts.map((d) => {
                  const active = deptId === d.id;
                  return (
                    <TouchableOpacity
                      key={d.id}
                      style={[s.chip, active && s.chipActive]}
                      onPress={() => setDeptId(d.id)}
                    >
                      <Text style={[s.chipText, active && s.chipTextActive]}>{d.nom}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          <TextInput
            style={s.input}
            placeholder="Nom de l'équipement"
            value={deviceNom}
            onChangeText={setDeviceNom}
          />

          <Button
            title={
              selectedModCode === 'qrcode'
                ? 'Activer & Générer le QR Site'
                : 'Créer l’appareil & Générer le code'
            }
            loading={provisionMutation.isPending}
            onPress={handleProvision}
          />

          {provisionResult && (
            <View style={s.resultBox}>
              <Text style={s.resultTitle}>Équipement prêt</Text>
              {provisionResult.serial && (
                <>
                  <Text style={s.serialText}>{provisionResult.serial}</Text>
                  <Button
                    title="Copier le code BIOS"
                    onPress={async () => {
                      await Clipboard.setStringAsync(provisionResult.serial);
                      Alert.alert('Copié', 'Code BIOS copié dans le presse-papiers');
                    }}
                  />
                </>
              )}
              {provisionResult.qrPayload && (
                <Text style={s.muted}>Jeton QR : {provisionResult.qrPayload}</Text>
              )}
              {onNavigateSpace && (
                <TouchableOpacity
                  style={{ marginTop: 10 }}
                  onPress={() => onNavigateSpace(`mod_${selectedModCode}`)}
                >
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>
                    Ouvrir l&apos;espace {selectedModCode.toUpperCase()} →
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </Card>
      )}

      {selectedEntId && (
        <Card>
          <Text style={s.sectionTitle}>Équipements enregistrés ({devices.length})</Text>
          {devices.length === 0 ? (
            <Text style={s.muted}>Aucun équipement enregistré.</Text>
          ) : (
            devices.map((d) => (
              <View key={d.id} style={s.devRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.modLabel}>{d.nom || 'Équipement'}</Text>
                  <Text style={s.muted}>
                    {d.serial} • {DEVICE_TYPE_LABELS[d.type_appareil || 'biometrie'] || d.type_appareil}
                  </Text>
                </View>
                <Badge
                  label={d.en_ligne ? 'En ligne' : d.bios_statut || 'Hors ligne'}
                  tone={d.en_ligne ? 'success' : 'neutral'}
                />
              </View>
            ))
          )}
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff' },
  modRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  modPicker: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  modBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  modBtnText: { fontSize: 12, fontWeight: '700', color: colors.text },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  resultBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  resultTitle: { fontWeight: '700', color: '#1E40AF', marginBottom: 6 },
  serialText: { fontSize: 22, fontWeight: '800', color: '#1a237e', marginBottom: 8 },
  devRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
