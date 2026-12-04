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
import { utilisateursApi } from '../api';
import { useEntreprises } from '../../entreprises/hooks';
import { ROLES, ROLE_LABELS } from '../../../config/roles';
import { PERMISSIONS, NIVEAU } from '../../../config/permissions';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

const PERM_LABELS = {
  [PERMISSIONS.GERER_ENTREPRISES]: 'Gérer entreprises',
  [PERMISSIONS.GERER_UTILISATEURS]: 'Gérer utilisateurs',
  [PERMISSIONS.GERER_SITES]: 'Gérer sites',
  [PERMISSIONS.GERER_DEPARTEMENTS]: 'Gérer départements',
  [PERMISSIONS.GERER_EMPLOYES]: 'Gérer employés',
  [PERMISSIONS.GERER_POINTEUSES]: 'Gérer pointeuses',
  [PERMISSIONS.VOIR_POINTAGES]: 'Voir pointages',
};

export default function UtilisateursScreen() {
  const qc = useQueryClient();
  const [modalCreate, setModalCreate] = useState(false);
  const [permUser, setPermUser] = useState(null);
  const [permMap, setPermMap] = useState({});

  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [role, setRole] = useState(ROLES.ADMIN);
  const [portee, setPortee] = useState('entreprise');
  const [entrepriseId, setEntrepriseId] = useState(null);

  const users = useQuery({ queryKey: ['utilisateurs'], queryFn: utilisateursApi.list });
  const entreprises = useEntreprises();

  const createMutation = useMutation({
    mutationFn: utilisateursApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['utilisateurs'] });
      setModalCreate(false);
      setEmail('');
      setMotDePasse('');
      Alert.alert('Succès', 'Utilisateur créé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => utilisateursApi.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['utilisateurs'] });
      Alert.alert('Succès', 'Utilisateur mis à jour');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const savePermsMutation = useMutation({
    mutationFn: ({ id, permissions }) => utilisateursApi.updatePermissions(id, permissions),
    onSuccess: () => {
      setPermUser(null);
      Alert.alert('Succès', 'Permissions mises à jour');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const openPermissions = async (u) => {
    setPermUser(u);
    try {
      const data = await utilisateursApi.getPermissions(u.id);
      setPermMap(data?.permissions || data || {});
    } catch {
      setPermMap({});
    }
  };

  if (users.isLoading) return <Loading />;
  if (users.error) return <ErrorState message={users.error.message} onRetry={users.refetch} />;

  const list = users.data || [];

  return (
    <View style={s.container}>
      <View style={s.topRow}>
        <Text style={s.muted}>{list.length} utilisateur(s)</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setModalCreate(true)}>
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={s.addBtnText}>Nouvel utilisateur</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={list}
        keyExtractor={(u) => String(u.id)}
        refreshControl={<RefreshControl refreshing={users.isRefetching} onRefresh={users.refetch} />}
        ListEmptyComponent={<EmptyState message="Aucun utilisateur" />}
        renderItem={({ item: u }) => {
          const active = u.actif !== false && u.statut !== 'inactif' && u.statut !== 'desactive';
          return (
            <Card>
              <View style={s.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.email}>{u.email}</Text>
                  <Text style={s.muted}>
                    {ROLE_LABELS[u.role] || u.role} • Portée : {u.portee || 'entreprise'}
                  </Text>
                </View>
                <Badge label={active ? 'Actif' : 'Désactivé'} tone={active ? 'success' : 'danger'} />
              </View>

              <View style={s.actionsRow}>
                <TouchableOpacity style={s.actionBtn} onPress={() => openPermissions(u)}>
                  <Ionicons name="shield-checkmark-outline" size={15} color={colors.primary} />
                  <Text style={s.actionText}>Droits</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.actionBtn}
                  onPress={() =>
                    updateMutation.mutate({
                      id: u.id,
                      payload: { actif: !active, statut: active ? 'inactif' : 'actif' },
                    })
                  }
                >
                  <Text style={[s.actionText, { color: active ? colors.danger : colors.success }]}>
                    {active ? 'Désactiver' : 'Activer'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>
          );
        }}
      />

      <Modal visible={modalCreate} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <ScrollView>
              <Text style={s.modalTitle}>Nouvel utilisateur</Text>
              <TextInput
                style={s.input}
                placeholder="Email *"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                style={s.input}
                placeholder="Mot de passe *"
                secureTextEntry
                value={motDePasse}
                onChangeText={setMotDePasse}
              />

              <Text style={s.label}>Rôle</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                  <TouchableOpacity
                    key={k}
                    style={[s.chip, role === k && s.chipActive]}
                    onPress={() => setRole(k)}
                  >
                    <Text style={[s.chipText, role === k && s.chipTextActive]}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={s.label}>Portée</Text>
              <View style={s.rowGap}>
                {[
                  ['entreprise', 'Entreprise'],
                  ['sites', 'Sites'],
                ].map(([k, lbl]) => (
                  <TouchableOpacity
                    key={k}
                    style={[s.chip, portee === k && s.chipActive]}
                    onPress={() => setPortee(k)}
                  >
                    <Text style={[s.chipText, portee === k && s.chipTextActive]}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[s.label, { marginTop: 10 }]}>Entreprise (optionnel)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                {(entreprises.data || []).map((ent) => (
                  <TouchableOpacity
                    key={ent.id}
                    style={[s.chip, entrepriseId === ent.id && s.chipActive]}
                    onPress={() => setEntrepriseId(entrepriseId === ent.id ? null : ent.id)}
                  >
                    <Text style={[s.chipText, entrepriseId === ent.id && s.chipTextActive]}>
                      {ent.nom}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Button
                title="Créer"
                loading={createMutation.isPending}
                onPress={() =>
                  createMutation.mutate({
                    email: email.trim(),
                    mot_de_passe: motDePasse,
                    password: motDePasse,
                    role,
                    portee,
                    entreprise_id: entrepriseId || undefined,
                  })
                }
              />
              <TouchableOpacity style={s.closeBtn} onPress={() => setModalCreate(false)}>
                <Text style={s.closeBtnText}>Annuler</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!permUser} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {permUser && (
              <ScrollView>
                <Text style={s.modalTitle}>Permissions individuelles</Text>
                <Text style={[s.muted, { marginBottom: 12 }]}>{permUser.email}</Text>

                {Object.values(PERMISSIONS).map((code) => {
                  const current = permMap[code] ?? 0;
                  return (
                    <View key={code} style={s.permRow}>
                      <Text style={s.permLabel}>{PERM_LABELS[code] || code}</Text>
                      <View style={s.rowGap}>
                        {[
                          [NIVEAU.AUCUN, '0'],
                          [NIVEAU.LECTURE, '1'],
                          [NIVEAU.ECRITURE, '2'],
                        ].map(([lvl, txt]) => (
                          <TouchableOpacity
                            key={lvl}
                            style={[s.lvlBtn, current === lvl && s.chipActive]}
                            onPress={() => setPermMap((p) => ({ ...p, [code]: lvl }))}
                          >
                            <Text style={[s.chipText, current === lvl && s.chipTextActive]}>
                              {txt}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  );
                })}

                <Button
                  title="Enregistrer les droits"
                  loading={savePermsMutation.isPending}
                  style={{ marginTop: 16 }}
                  onPress={() =>
                    savePermsMutation.mutate({ id: permUser.id, permissions: permMap })
                  }
                />
                <TouchableOpacity style={s.closeBtn} onPress={() => setPermUser(null)}>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  email: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    padding: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.text },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a237e', marginBottom: 12, textAlign: 'center' },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  horizList: { marginBottom: 10 },
  rowGap: { flexDirection: 'row', gap: 6 },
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
  permRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  permLabel: { fontSize: 14, color: colors.text, flex: 1 },
  lvlBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtn: { padding: 14, alignItems: 'center' },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
