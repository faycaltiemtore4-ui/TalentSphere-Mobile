import React, { useState, useEffect } from 'react';
import { ScrollView, View, Text, Switch, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { pointeusesApi } from '../../pointeuses/api';
import { pointagesApi } from '../../pointages/api';
import { useAuth } from '../../../hooks/useAuth';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import { colors } from '../../../theme/colors';
import { spacing } from '../../../theme/spacing';

const PREFS_KEY_PREFIX = '@TalentSphere:notif_prefs_';

export default function NotificationsScreen() {
  const { user } = useAuth();
  const storageKey = `${PREFS_KEY_PREFIX}${user?.id || 'default'}`;

  const [prefs, setPrefs] = useState({
    pointeuse_hors_ligne: true,
    retard_employe: true,
    empreinte_inconnue: true,
  });

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((raw) => {
      if (raw) setPrefs(JSON.parse(raw));
    });
  }, [storageKey]);

  const togglePref = (key) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      AsyncStorage.setItem(storageKey, JSON.stringify(next));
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
  });

  const pointages = useQuery({
    queryKey: ['notif-pointages'],
    queryFn: async () => {
      try {
        const res = await pointagesApi.list();
        return res.items || [];
      } catch {
        return [];
      }
    },
  });

  const offlineTerminals = (pointeuses.data || []).filter((p) => {
    if (typeof p.en_ligne === 'boolean') return !p.en_ligne;
    if (typeof p.online === 'boolean') return !p.online;
    return p.statut === 'hors_ligne' || p.statut === 'offline';
  });

  const recentLates = (pointages.data || [])
    .filter((pt) => pt.en_retard || (pt.retard_minutes && pt.retard_minutes > 0))
    .slice(0, 5);

  return (
    <ScrollView style={s.container}>
      <Card>
        <View style={s.headerRow}>
          <Ionicons name="notifications" size={18} color={colors.primary} />
          <Text style={s.cardTitle}>Préférences d'alertes</Text>
        </View>

        {[
          ['pointeuse_hors_ligne', 'Pointeuse hors ligne', 'Alerte lorsqu’un terminal ESP32 ne répond plus'],
          ['retard_employe', 'Retard employé', 'Alerte lors d’un pointage en retard'],
          ['empreinte_inconnue', 'Empreinte inconnue', 'Alerte en cas d’échec biométrique répété'],
        ].map(([key, title, desc]) => (
          <View key={key} style={s.prefRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={s.prefTitle}>{title}</Text>
              <Text style={s.muted}>{desc}</Text>
            </View>
            <Switch value={prefs[key]} onValueChange={() => togglePref(key)} />
          </View>
        ))}
      </Card>

      <Text style={s.sectionTitle}>Alertes en cours</Text>

      {offlineTerminals.length === 0 && recentLates.length === 0 ? (
        <Card>
          <Text style={[s.muted, { textAlign: 'center' }]}>
            Aucune alerte active pour le moment.
          </Text>
        </Card>
      ) : (
        <>
          {prefs.pointeuse_hors_ligne &&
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

          {prefs.retard_employe &&
            recentLates.map((pt, idx) => (
              <Card key={`late-${pt.id || idx}`}>
                <View style={s.alertRow}>
                  <Ionicons name="time" size={18} color={colors.warning} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.prefTitle}>
                      Retard :{' '}
                      {[pt.employe_prenom || pt.employe?.prenom, pt.employe_nom || pt.employe?.nom]
                        .filter(Boolean)
                        .join(' ') || `Employé #${pt.employe_id}`}
                    </Text>
                    <Text style={s.muted}>
                      {pt.retard_minutes ? `+${pt.retard_minutes} min` : 'Retard signalé'}
                    </Text>
                  </View>
                  <Badge label="Retard" tone="warning" />
                </View>
              </Card>
            ))}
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
