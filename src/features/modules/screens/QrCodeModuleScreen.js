import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useQuery, useMutation } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useEntreprisesWithModules } from '../../entreprises/hooks';
import { pointeusesApi } from '../../pointeuses/api';
import { pointagesApi } from '../../pointages/api';
import PointagesScreen from '../../pointages/screens/PointagesScreen';
import { useAuth } from '../../../hooks/useAuth';
import { ROLES } from '../../../config/roles';
import {
  getOrCreateDeviceId,
  haversineDistanceMeters,
  buildSiteQrPayload,
  parseSiteQrPayload,
} from '../../../utils/deviceGeo';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

function QrMatrixMobile({ value }) {
  const cells = 15;
  const grid = useMemo(() => {
    const str = String(value || 'TSQR');
    let seed = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      seed ^= str.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const rows = [];
    let s = seed >>> 0;
    for (let r = 0; r < cells; r += 1) {
      const row = [];
      for (let c = 0; c < cells; c += 1) {
        const corner = (r < 4 && c < 4) || (r < 4 && c >= cells - 4) || (r >= cells - 4 && c < 4);
        if (corner) {
          row.push(
            r === 0 || r === 3 || r === cells - 1 || r === cells - 4 || c === 0 || c === 3 || c === cells - 1 || c === cells - 4
          );
        } else {
          s = (Math.imul(1664525, s) + 1013904223) >>> 0;
          row.push((s & 3) === 0 || (s & 7) === 3);
        }
      }
      rows.push(row);
    }
    return rows;
  }, [value]);

  return (
    <View style={s.qrBox}>
      {grid.map((row, ri) => (
        <View key={ri} style={{ flexDirection: 'row' }}>
          {row.map((on, ci) => (
            <View
              key={ci}
              style={{ width: 6, height: 6, backgroundColor: on ? '#111827' : '#FFFFFF' }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function QrCodeModuleScreen({ activeTab = 'sites_qr', onNavigateAdmin }) {
  const { user } = useAuth();
  const isGlobal = [ROLES.SUPERADMIN, ROLES.TECHNICIEN].includes(user?.role);

  const entreprises = useEntreprisesWithModules();
  const allEnts = entreprises.data || [];
  const subscribedEnts = useMemo(
    () => allEnts.filter((e) => (e.modules_actifs || []).includes('qrcode')),
    [allEnts]
  );

  const [selectedEntId, setSelectedEntId] = useState(null);
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [qrInput, setQrInput] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [typePointage, setTypePointage] = useState('entree');
  const [deviceId, setDeviceId] = useState('TSDEV-INIT');

  useEffect(() => {
    getOrCreateDeviceId().then(setDeviceId);
  }, []);

  useEffect(() => {
    if (!selectedEntId) {
      if (subscribedEnts.length > 0) setSelectedEntId(subscribedEnts[0].id);
      else if (!isGlobal && user?.entreprise_id) setSelectedEntId(user.entreprise_id);
    }
  }, [subscribedEnts, selectedEntId, isGlobal, user?.entreprise_id]);

  const targetEntId = selectedEntId || (!isGlobal ? user?.entreprise_id : null);

  const sitesQuery = useQuery({
    queryKey: ['qr-sites', targetEntId],
    queryFn: () => pointeusesApi.sitesForEntreprise(targetEntId || undefined),
    enabled: activeTab !== 'pointages',
  });

  const sites = useMemo(() => sitesQuery.data || [], [sitesQuery.data]);

  useEffect(() => {
    if (!selectedSiteId && sites.length > 0) {
      setSelectedSiteId(sites[0].id);
      setQrInput(buildSiteQrPayload(sites[0]));
    }
  }, [sites, selectedSiteId]);

  const parsedQr = parseSiteQrPayload(qrInput);
  const matchedSite =
    sites.find((st) => String(st.id) === String(parsedQr.site_id || selectedSiteId)) ||
    sites.find((st) => st.id === selectedSiteId);

  const distanceM =
    matchedSite?.latitude != null && matchedSite?.longitude != null && lat !== '' && lng !== ''
      ? haversineDistanceMeters(lat, lng, matchedSite.latitude, matchedSite.longitude)
      : null;

  const allowedRadius = Number(matchedSite?.rayon_metres || 100);
  const isWithinZone = distanceM !== null && distanceM <= allowedRadius;

  const clockMutation = useMutation({
    mutationFn: (payload) => pointagesApi.pointageMobile(payload),
    onSuccess: (res) =>
      Alert.alert('Succès', res?.message || `Pointage QR (${typePointage}) enregistré !`),
    onError: (err) => {
      if (err.status === 404) {
        Alert.alert(
          'Endpoint non déployé',
          "La route POST /api/pointages/mobile n'est pas encore active sur le serveur."
        );
      } else {
        Alert.alert('Erreur', err.message);
      }
    },
  });

  if (activeTab === 'pointages') {
    return <PointagesScreen defaultMethode="qrcode" />;
  }

  if (entreprises.isLoading || entreprises.isModulesLoading) {
    return <Loading />;
  }

  if (isGlobal && subscribedEnts.length === 0) {
    return (
      <View style={s.container}>
        <Card>
          <Text style={s.title}>Module QR Code & Mobile</Text>
          <Text style={s.muted}>
            Aucune entreprise n&apos;a encore le module QR Code activé. Activez-le dans
            Administration &gt; Équipements &amp; Licences.
          </Text>
          {onNavigateAdmin && (
            <Button
              title="Ouvrir Équipements & Licences"
              onPress={onNavigateAdmin}
              style={{ marginTop: 12 }}
            />
          )}
        </Card>
      </View>
    );
  }

  const handleClockIn = () => {
    if (!matchedSite) return Alert.alert('Erreur', 'Choisissez un site valide');
    if (lat === '' || lng === '') {
      return Alert.alert('Erreur', 'Coordonnées GPS requises pour vérifier votre présence sur site');
    }
    if (matchedSite.latitude != null && matchedSite.longitude != null && !isWithinZone) {
      return Alert.alert(
        'Hors périmètre',
        `Vous êtes à ${distanceM}m du site (rayon autorisé : ${allowedRadius}m).`
      );
    }
    clockMutation.mutate({
      site_id: matchedSite.id,
      qr_token: qrInput.trim() || buildSiteQrPayload(matchedSite),
      device_id: deviceId,
      latitude: Number(lat),
      longitude: Number(lng),
      type_pointage: typePointage,
    });
  };

  return (
    <ScrollView
      style={s.container}
      refreshControl={
        <RefreshControl refreshing={sitesQuery.isRefetching} onRefresh={sitesQuery.refetch} />
      }
    >
      {subscribedEnts.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          {subscribedEnts.map((ent) => {
            const active = selectedEntId === ent.id;
            return (
              <TouchableOpacity
                key={ent.id}
                style={[s.chip, active && s.chipActive]}
                onPress={() => {
                  setSelectedEntId(ent.id);
                  setSelectedSiteId(null);
                }}
              >
                <Text style={[s.chipText, active && s.chipTextActive]}>{ent.nom}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {activeTab === 'sites_qr' && (
        <>
          {sitesQuery.isLoading ? (
            <Loading />
          ) : sites.length === 0 ? (
            <EmptyState message="Aucun site configuré" />
          ) : (
            sites.map((site) => {
              const payload = buildSiteQrPayload(site);
              const hasGps = site.latitude != null && site.longitude != null;
              return (
                <Card key={site.id}>
                  <View style={s.qrRow}>
                    <QrMatrixMobile value={payload} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.title}>{site.nom}</Text>
                      <Text style={s.muted}>{site.adresse || site.ville || 'Site'}</Text>
                      <View style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                        <Badge
                          label={hasGps ? `Géofence ${site.rayon_metres || 100}m` : 'GPS à configurer'}
                          tone={hasGps ? 'success' : 'warning'}
                        />
                      </View>
                      <Text style={s.tokenText}>{payload}</Text>
                      <TouchableOpacity
                        style={s.copyBtn}
                        onPress={async () => {
                          await Clipboard.setStringAsync(payload);
                          Alert.alert('Copié', 'Jeton QR copié');
                        }}
                      >
                        <Ionicons name="copy-outline" size={14} color={colors.text} />
                        <Text style={s.copyText}>Copier le jeton</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      {activeTab === 'pointer' && (
        <Card>
          <Text style={s.title}>Pointage mobile QR + GPS</Text>
          <View style={s.deviceBox}>
            <Text style={s.muted}>ID unique appareil : {deviceId}</Text>
          </View>

          <Text style={s.label}>Site scanné</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {sites.map((site) => {
              const active = selectedSiteId === site.id;
              return (
                <TouchableOpacity
                  key={site.id}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => {
                    setSelectedSiteId(site.id);
                    setQrInput(buildSiteQrPayload(site));
                  }}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{site.nom}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <TextInput
            style={s.input}
            placeholder="Jeton QR scanné"
            value={qrInput}
            onChangeText={setQrInput}
          />
          <TextInput
            style={s.input}
            placeholder="Latitude GPS"
            keyboardType="numeric"
            value={lat}
            onChangeText={setLat}
          />
          <TextInput
            style={s.input}
            placeholder="Longitude GPS"
            keyboardType="numeric"
            value={lng}
            onChangeText={setLng}
          />

          {matchedSite && (
            <View style={[s.geoAlert, isWithinZone ? s.geoOk : s.geoWarn]}>
              <Text style={s.geoText}>
                {matchedSite.latitude == null
                  ? 'Coordonnées GPS du site non configurées.'
                  : distanceM === null
                    ? `Rayon requis : ${allowedRadius}m`
                    : isWithinZone
                      ? `Sur site (${distanceM}m / max ${allowedRadius}m) — autorisé`
                      : `Hors zone (${distanceM}m > max ${allowedRadius}m)`}
              </Text>
            </View>
          )}

          <View style={s.typeRow}>
            {[
              ['entree', 'Entrée'],
              ['sortie', 'Sortie'],
            ].map(([k, lbl]) => (
              <TouchableOpacity
                key={k}
                style={[s.typeBtn, typePointage === k && { backgroundColor: '#0D9488', borderColor: '#0D9488' }]}
                onPress={() => setTypePointage(k)}
              >
                <Text style={[s.typeText, typePointage === k && { color: '#fff' }]}>{lbl}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Button
            title={`Valider le pointage (${typePointage})`}
            loading={clockMutation.isPending}
            onPress={handleClockIn}
          />
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#fff' },
  qrRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  qrBox: {
    padding: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  tokenText: { fontSize: 11, color: colors.textMuted, marginTop: 6 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'flex-start',
  },
  copyText: { fontSize: 12, fontWeight: '600', color: colors.text },
  deviceBox: {
    backgroundColor: colors.background,
    padding: 10,
    borderRadius: radius.md,
    marginVertical: 10,
  },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  geoAlert: { padding: 10, borderRadius: radius.md, marginBottom: 10 },
  geoOk: { backgroundColor: '#DCFCE7' },
  geoWarn: { backgroundColor: '#FEF3C7' },
  geoText: { fontSize: 12, fontWeight: '600', color: colors.text },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  typeBtn: {
    flex: 1,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  typeText: { fontWeight: '700', color: colors.text },
});
