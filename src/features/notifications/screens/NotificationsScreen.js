import React, { useState, useEffect } from 'react';
import { ScrollView, View, Text, Switch, StyleSheet, RefreshControl } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointeusesApi } from '../../pointeuses/api';
import { pointagesApi } from '../../pointages/api';
import { employesApi } from '../../employes/api';
import { useAuth } from '../../../hooks/useAuth';
import { usePermission } from '../../../hooks/usePermission';
import { PERMISSIONS, NIVEAU } from '../../../config/permissions';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

const PREFS_KEY_PREFIX = '@TalentSphere:notif_prefs_';

function isTerminalOffline(p) {
  if (typeof p.en_ligne === 'boolean') return !p.en_ligne;
  if (typeof p.online === 'boolean') return !p.online;
  if (p.statut === 'en_ligne' || p.statut === 'online') return false;
  if (p.statut === 'hors_ligne' || p.statut === 'offline') return true;
  const seen = p.last_seen || p.derniere_connexion;
  if (seen) {
    return Date.now() - new Date(seen).getTime() >= 2 * 60 * 1000;
  }
  return true;
}

export default function NotificationsScreen() {
  const { user } = useAuth();
  const canViewTerminals = usePermission(PERMISSIONS.VOIR_POINTEUSES, NIVEAU.LECTURE);
  const canManageTerminals = usePermission(PERMISSIONS.GERER_POINTEUSES, NIVEAU.LECTURE);
  const canSeeTerminals = canViewTerminals || canManageTerminals;
  const canSeePointages = usePermission(PERMISSIONS.VOIR_POINTAGES, NIVEAU.LECTURE);

  const storageKey = `${PREFS_KEY_PREFIX}${user?.id || 'default'}`;

  const [prefs, setPrefs] = useState({
    pointeuse_hors_ligne: true,
    retard_employe: true,
    empreinte_inconnue: true,
  });

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (raw) {
          try {
            setPrefs(JSON.parse(raw));
          } catch {
            /* ignore corrupted prefs */
          }
        }
      })
      .catch(() => {});
  }, [storageKey]);

  const togglePref = (key) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const pointeuses = useQuery({
    queryKey: ['notif-pointeuses'],
    queryFn: async () => {
      try {
        return await pointeusesApi.list();
      } catch {
        return [];
      }
    },
    enabled: canSeeTerminals,
  });

  const pointages = useQuery({
    queryKey: ['notif-pointages'],
    queryFn: async () => {
      try {
        const res = await pointagesApi.list({ limit: 50 });
        return res.items || [];
      } catch {
        return [];
      }
    },
    enabled: canSeePointages,
  });

  const employes = useQuery({
    queryKey: ['notif-employes-lookup'],
    queryFn: async () => {
      try {
        return await employesApi.list({ statut: 'tous', limit: 500 });
      } catch {
        return [];
      }
    },
    enabled: canSeePointages,
    retry: false,
  });

  const empMap = Object.fromEntries(
    (employes.data || []).map((e) => [
      String(e.id),
      [e.prenom, e.nom].filter(Boolean).join(' '),
    ])
  );

  const getEmpName = (pt) =>
    [pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
      .filter(Boolean)
      .join(' ') ||
    pt.nom ||
    empMap[String(pt.employe_id)] ||
    `Employé #${pt.employe_id}`;

  const offlineTerminals = canSeeTerminals
    ? (pointeuses.data || []).filter(isTerminalOffline)
    : [];

  const recentLates = canSeePointages
    ? (pointages.data || [])
        .filter(
          (pt) =>
            pt.statut_presence === 'retard' ||
            pt.en_retard ||
            (pt.retard_minutes && pt.retard_minutes > 0)
        )
        .slice(0, 5)
    : [];

  const unknownScans = canSeePointages
    ? (pointages.data || [])
        .filter((pt) => pt.resultat === 'inconnu' || pt.resultat === 'refuse')
        .slice(0, 5)
    : [];

  const prefItems = [
    canSeeTerminals && [
      'pointeuse_hors_ligne',
      'Pointeuse hors ligne',
      'Alerte lorsqu’un terminal ESP32 ne répond plus',
    ],
    canSeePointages && [
      'retard_employe',
      'Retard employé',
      'Alerte lors d’un pointage en retard',
    ],
    canSeePointages && [
      'empreinte_inconnue',
      'Empreinte inconnue',
      'Alerte en cas d’échec ou empreinte non reconnue',
    ],
  ].filter(Boolean);

  const hasAlerts =
    (canSeeTerminals && prefs.pointeuse_hors_ligne && offlineTerminals.length > 0) ||
    (canSeePointages && prefs.retard_employe && recentLates.length > 0) ||
    (canSeePointages && prefs.empreinte_inconnue && unknownScans.length > 0);

  const refreshAll = () => {
    if (canSeeTerminals) pointeuses.refetch();
    if (canSeePointages) pointages.refetch();
  };

  return (
    <ScrollView
      style={s.container}
      refreshControl={
        <RefreshControl
          refreshing={pointeuses.isRefetching || pointages.isRefetching}
          onRefresh={refreshAll}
        />
      }
    >
      <Card>
        <View style={s.headerRow}>
          <Ionicons name="notifications" size={18} color={colors.primary} />
          <Text style={s.cardTitle}>Préférences d'alertes</Text>
        </View>

        {prefItems.length === 0 ? (
          <Text style={s.muted}>
            Aucune alerte de supervision n'est activée pour votre rôle.
          </Text>
        ) : (
          prefItems.map(([key, title, desc]) => (
            <View key={key} style={s.prefRow}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={s.prefTitle}>{title}</Text>
                <Text style={s.muted}>{desc}</Text>
              </View>
              <Switch value={prefs[key]} onValueChange={() => togglePref(key)} />
            </View>
          ))
        )}
      </Card>

      {(canSeeTerminals || canSeePointages) && (
        <>
          <Text style={s.sectionTitle}>Alertes en cours</Text>

          {!hasAlerts ? (
            <Card>
              <Text style={[s.muted, { textAlign: 'center' }]}>
                Aucune alerte active pour le moment.
              </Text>
            </Card>
          ) : (
            <>
              {canSeeTerminals &&
                prefs.pointeuse_hors_ligne &&
                offlineTerminals.map((p) => (
                  <Card key={`off-${p.id}`}>
                    <View style={s.alertRow}>
                      <Ionicons name="cloud-offline" size={18} color={colors.danger} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.prefTitle}>Pointeuse hors ligne : {p.nom || p.serial}</Text>
                        <Text style={s.muted}>{p.serial || p.code_bios}</Text>
                      </View>
                      <Badge label="Critique" tone="danger" />
                    </View>
                  </Card>
                ))}

              {canSeePointages &&
                prefs.retard_employe &&
                recentLates.map((pt, idx) => (
                  <Card key={`late-${pt.id || idx}`}>
                    <View style={s.alertRow}>
                      <Ionicons name="time" size={18} color={colors.warning} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.prefTitle}>Retard : {getEmpName(pt)}</Text>
                        <Text style={s.muted}>
                          {pt.retard_minutes ? `+${pt.retard_minutes} min` : 'Retard signalé'}
                        </Text>
                      </View>
                      <Badge label="Retard" tone="warning" />
                    </View>
                  </Card>
                ))}

              {canSeePointages &&
                prefs.empreinte_inconnue &&
                unknownScans.map((pt, idx) => (
                  <Card key={`unk-${pt.id || idx}`}>
                    <View style={s.alertRow}>
                      <Ionicons name="alert-circle" size={18} color={colors.danger} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.prefTitle}>
                          Empreinte {pt.resultat === 'refuse' ? 'refusée' : 'inconnue'}
                        </Text>
                        <Text style={s.muted}>
                          {pt.serial_pointeuse || 'Pointeuse'} •{' '}
                          {pt.date ? new Date(pt.date).toLocaleString('fr-FR') : ''}
                        </Text>
                      </View>
                      <Badge label={pt.resultat || 'Inconnu'} tone="danger" />
                    </View>
                  </Card>
                ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  prefTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 10 },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
