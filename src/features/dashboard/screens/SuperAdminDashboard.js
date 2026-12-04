import React from 'react';
import { ScrollView, View, Text, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import client from '../../../services/http/client';
import { useEntreprises } from '../../entreprises/hooks';
import { pointeusesApi } from '../../pointeuses/api';
import { pointagesApi } from '../../pointages/api';
import { useAuth } from '../../../hooks/useAuth';
import Can from '../../../components/Can';
import { ACCESS } from '../../../config/access';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

export default function SuperAdminDashboard({ onNavigateSpace, onInstallTerminal }) {
  const { user } = useAuth();
  const entreprises = useEntreprises();

  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      try {
        const { data } = await client.get('/health');
        return { state: 'ok', db: data?.db ?? true, mqtt: data?.mqtt ?? true };
      } catch (e) {
        if (e.status === 503) {
          return {
            state: 'degraded',
            db: e.data?.db ?? false,
            mqtt: e.data?.mqtt ?? false,
          };
        }
        throw e;
      }
    },
    retry: false,
  });

  const stats = useQuery({
    queryKey: ['admin-stats-fallback'],
    queryFn: async () => {
      const todayStr = new Date().toISOString().slice(0, 10);
      try {
        const [s, pgesRes] = await Promise.all([
          pointagesApi.stats(),
          pointagesApi.list({ date: todayStr, limit: 200 }).catch(() => ({ items: [] })),
        ]);
        const todayLogs = (pgesRes.items || []).filter((l) =>
          String(l.date || l.date_heure || l.horodatage || l.cree_le || '').startsWith(todayStr)
        );
        const retards = todayLogs.filter(
          (l) =>
            l.statut_presence === 'retard' ||
            l.en_retard ||
            (l.retard_minutes && l.retard_minutes > 0)
        );
        return {
          entreprises: s.entreprises,
          pointeuses: s.pointeuses_total ?? s.pointeuses ?? 0,
          pointages_jour: s.pointages_aujourd_hui ?? s.pointages_jour ?? todayLogs.length,
          retards_jour: s.retards_jour ?? retards.length,
        };
      } catch {
        const [pts, pges] = await Promise.allSettled([
          pointeusesApi.list(),
          pointagesApi.list({ date: todayStr, limit: 200 }),
        ]);
        const terminals = pts.status === 'fulfilled' ? pts.value : [];
        const logs = pges.status === 'fulfilled' ? pges.value.items : [];
        const todayLogs = logs.filter((l) =>
          String(l.date || l.date_heure || l.horodatage || l.cree_le || '').startsWith(todayStr)
        );
        const retards = todayLogs.filter(
          (l) =>
            l.statut_presence === 'retard' ||
            l.en_retard ||
            (l.retard_minutes && l.retard_minutes > 0)
        );
        return {
          pointeuses: terminals.length,
          pointages_jour: todayLogs.length,
          retards_jour: retards.length,
        };
      }
    },
    retry: false,
  });

  const activityLogs = useQuery({
    queryKey: ['admin-logs'],
    queryFn: async () => {
      try {
        return await pointagesApi.logs();
      } catch {
        return [];
      }
    },
    retry: false,
  });

  const refresh = () => {
    entreprises.refetch();
    health.refetch();
    stats.refetch();
    activityLogs.refetch();
  };

  const healthBadge = health.isLoading
    ? ['Test...', 'neutral']
    : health.isError
      ? ['Hors ligne', 'danger']
      : health.data?.state === 'degraded'
        ? ['Dégradé', 'warning']
        : ['En ligne', 'success'];

  return (
    <ScrollView
      style={s.container}
      refreshControl={
        <RefreshControl
          refreshing={entreprises.isRefetching || health.isRefetching || stats.isRefetching}
          onRefresh={refresh}
        />
      }
    >
      <Text style={s.hello}>Bienvenue 👋</Text>
      <Text style={s.muted}>{user?.email}</Text>

      <View style={s.row}>
        <Card style={s.half}>
          <Text style={s.big}>{stats.data?.entreprises ?? entreprises.data?.length ?? '–'}</Text>
          <Text style={s.muted}>Entreprises</Text>
        </Card>
        <Card style={s.half}>
          <Text style={s.big}>{stats.data?.pointeuses ?? '–'}</Text>
          <Text style={s.muted}>Équipements</Text>
        </Card>
      </View>

      <View style={s.row}>
        <Card style={s.half}>
          <Text style={[s.big, { color: colors.success }]}>{stats.data?.pointages_jour ?? '–'}</Text>
          <Text style={s.muted}>Pointages du jour</Text>
        </Card>
        <Card style={s.half}>
          <Text style={[s.big, { color: colors.warning }]}>{stats.data?.retards_jour ?? '–'}</Text>
          <Text style={s.muted}>Retards du jour</Text>
        </Card>
      </View>

      <Card style={{ marginTop: 12 }}>
        <Text style={s.sectionTitle}>État de l&apos;infrastructure</Text>
        <View style={s.badgesWrap}>
          <Badge label={`Serveur : ${healthBadge[0]}`} tone={healthBadge[1]} />
          <Badge
            label={`Base Turso : ${health.data?.db ? 'Connectée' : 'Vérification...'}`}
            tone={health.data?.db ? 'success' : 'neutral'}
          />
          <Badge
            label={`MQTT EMQX : ${health.data?.mqtt ? 'Connecté' : 'Vérification...'}`}
            tone={health.data?.mqtt ? 'success' : 'neutral'}
          />
        </View>
      </Card>

      <View style={s.actionsRow}>
        <Can rule={ACCESS.equipements}>
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: colors.primary }]}
            onPress={() => onNavigateSpace?.('admin', 'equipements')}
          >
            <Text style={s.actionBtnTextWhite}>Équipements & Licences</Text>
          </TouchableOpacity>
        </Can>
        <Can rule={ACCESS.genererBios}>
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#2e7d32' }]}
            onPress={onInstallTerminal}
          >
            <Text style={s.actionBtnTextWhite}>Assistant BIOS</Text>
          </TouchableOpacity>
        </Can>
      </View>

      <View style={s.actionsRow}>
        <TouchableOpacity
          style={s.actionBtnOutline}
          onPress={() => onNavigateSpace?.('organisation', 'entreprises')}
        >
          <Text style={s.actionBtnText}>Organisation & RH</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.actionBtnOutline}
          onPress={() => onNavigateSpace?.('presences', 'presences')}
        >
          <Text style={s.actionBtnText}>Présences & Exports</Text>
        </TouchableOpacity>
      </View>

      {activityLogs.data?.length > 0 && (
        <Card>
          <Text style={s.sectionTitle}>Activité récente</Text>
          {activityLogs.data.slice(0, 5).map((log, i) => (
            <View key={log.id || i} style={s.logRow}>
              <Text style={s.logText}>{log.action || log.description || 'Événement'}</Text>
              {log.cree_le && (
                <Text style={s.logDate}>{new Date(log.cree_le).toLocaleString('fr-FR')}</Text>
              )}
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  hello: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { color: colors.textMuted },
  big: { fontSize: 28, fontWeight: '700', color: colors.primary },
  row: { flexDirection: 'row', gap: 12, marginTop: spacing.md },
  half: { flex: 1, marginBottom: 0 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 10 },
  badgesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionsRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.sm },
  actionBtn: { flex: 1, padding: 12, borderRadius: radius.md, alignItems: 'center' },
  actionBtnOutline: {
    flex: 1,
    padding: 12,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionBtnTextWhite: { color: '#fff', fontWeight: '600', fontSize: 13 },
  actionBtnText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  logRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  logText: { color: colors.text, fontWeight: '500', fontSize: 13 },
  logDate: { color: colors.textMuted, fontSize: 11 },
});
