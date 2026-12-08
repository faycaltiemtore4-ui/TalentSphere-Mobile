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
import { employesApi } from '../api';
import { useEntreprises } from '../../entreprises/hooks';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

export default function EmployesScreen() {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState('employes');
  const [modalOpen, setModalOpen] = useState(false);

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [matricule, setMatricule] = useState('');
  const [entrepriseId, setEntrepriseId] = useState(null);

  const [horaireNom, setHoraireNom] = useState('');
  const [heureDebut, setHeureDebut] = useState('08:00');
  const [heureFin, setHeureFin] = useState('17:00');
  const [tolerance, setTolerance] = useState('15');

  const [ferieNom, setFerieNom] = useState('');
  const [ferieDate, setFerieDate] = useState('');

  const entreprises = useEntreprises();

  const employes = useQuery({ queryKey: ['employes'], queryFn: () => employesApi.list() });
  const horaires = useQuery({
    queryKey: ['horaires'],
    queryFn: () => employesApi.horaires(),
    enabled: subTab === 'horaires',
  });
  const feries = useQuery({
    queryKey: ['jours-feries'],
    queryFn: () => employesApi.joursFeries(),
    enabled: subTab === 'feries',
  });

  const createEmploye = useMutation({
    mutationFn: employesApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employes'] });
      setModalOpen(false);
      setNom('');
      setPrenom('');
      setMatricule('');
      Alert.alert('Succès', 'Employé ajouté');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const enroler = useMutation({
    mutationFn: (id) => employesApi.enroler(id),
    onSuccess: () => Alert.alert('Succès', "Commande d'enrôlement envoyée via MQTT"),
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const createHoraire = useMutation({
    mutationFn: employesApi.createHoraire,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['horaires'] });
      setModalOpen(false);
      setHoraireNom('');
      Alert.alert('Succès', 'Horaire créé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const createFerie = useMutation({
    mutationFn: employesApi.createJourFerie,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jours-feries'] });
      setModalOpen(false);
      setFerieNom('');
      setFerieDate('');
      Alert.alert('Succès', 'Jour férié ajouté');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  return (
    <View style={s.container}>
      <View style={s.tabsRow}>
        {[
          ['employes', 'Employés'],
          ['horaires', 'Horaires'],
          ['feries', 'Jours fériés'],
        ].map(([k, lbl]) => (
          <TouchableOpacity
            key={k}
            style={[s.tabChip, subTab === k && s.tabChipActive]}
            onPress={() => setSubTab(k)}
          >
            <Text style={[s.tabText, subTab === k && s.tabTextActive]}>{lbl}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.addRow}>
        <TouchableOpacity style={s.addBtn} onPress={() => setModalOpen(true)}>
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={s.addBtnText}>Ajouter</Text>
        </TouchableOpacity>
      </View>

      {subTab === 'employes' && (
        employes.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            data={employes.data || []}
            keyExtractor={(e) => String(e.id)}
            refreshControl={<RefreshControl refreshing={employes.isRefetching} onRefresh={employes.refetch} />}
            ListEmptyComponent={<EmptyState message="Aucun employé enregistré" />}
            renderItem={({ item: emp }) => (
              <Card>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.title}>
                      {[emp.prenom, emp.nom].filter(Boolean).join(' ')}
                    </Text>
                    <Text style={s.muted}>
                      {emp.matricule ? `Matricule : ${emp.matricule}` : 'Sans matricule'}
                      {emp.entreprise_nom ? ` • ${emp.entreprise_nom}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={s.enrolBtn}
                    disabled={enroler.isPending}
                    onPress={() => enroler.mutate(emp.id)}
                  >
                    <Ionicons name="finger-print" size={15} color={colors.primary} />
                    <Text style={s.enrolText}>Enrôler</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}
          />
        )
      )}

      {subTab === 'horaires' && (
        horaires.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            data={horaires.data || []}
            keyExtractor={(h) => String(h.id)}
            refreshControl={<RefreshControl refreshing={horaires.isRefetching} onRefresh={horaires.refetch} />}
            ListEmptyComponent={<EmptyState message="Aucun horaire configuré" />}
            renderItem={({ item: h }) => (
              <Card>
                <Text style={s.title}>{h.nom}</Text>
                <Text style={s.muted}>
                  {h.heure_debut} – {h.heure_fin} (tolérance : {h.tolerance_minutes ?? 0} min)
                </Text>
              </Card>
            )}
          />
        )
      )}

      {subTab === 'feries' && (
        feries.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            data={feries.data || []}
            keyExtractor={(jf) => String(jf.id)}
            refreshControl={<RefreshControl refreshing={feries.isRefetching} onRefresh={feries.refetch} />}
            ListEmptyComponent={<EmptyState message="Aucun jour férié configuré" />}
            renderItem={({ item: jf }) => (
              <Card>
                <View style={s.rowBetween}>
                  <Text style={s.title}>{jf.nom}</Text>
                  <Badge label={jf.date} tone="neutral" />
                </View>
              </Card>
            )}
          />
        )
      )}

      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <ScrollView>
              <Text style={s.modalTitle}>
                {subTab === 'employes'
                  ? 'Nouvel employé'
                  : subTab === 'horaires'
                    ? 'Nouvel horaire'
                    : 'Nouveau jour férié'}
              </Text>

              {subTab === 'employes' && (
                <>
                  <TextInput style={s.input} placeholder="Prénom *" value={prenom} onChangeText={setPrenom} />
                  <TextInput style={s.input} placeholder="Nom *" value={nom} onChangeText={setNom} />
                  <TextInput style={s.input} placeholder="Matricule" value={matricule} onChangeText={setMatricule} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                    {(entreprises.data || []).map((ent) => (
                      <TouchableOpacity
                        key={ent.id}
                        style={[s.chip, entrepriseId === ent.id && s.tabChipActive]}
                        onPress={() => setEntrepriseId(entrepriseId === ent.id ? null : ent.id)}
                      >
                        <Text style={[s.tabText, entrepriseId === ent.id && s.tabTextActive]}>
                          {ent.nom}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <Button
                    title="Créer"
                    loading={createEmploye.isPending}
                    onPress={() => {
                      if (!prenom.trim() || !nom.trim()) return Alert.alert('Erreur', 'Prénom et nom requis');
                      createEmploye.mutate({
                        nom: nom.trim(),
                        prenom: prenom.trim(),
                        matricule: matricule.trim() || undefined,
                        entreprise_id: entrepriseId || undefined,
                      });
                    }}
                  />
                </>
              )}

              {subTab === 'horaires' && (
                <>
                  <TextInput style={s.input} placeholder="Nom de l'horaire *" value={horaireNom} onChangeText={setHoraireNom} />
                  <TextInput style={s.input} placeholder="Heure début (HH:MM)" value={heureDebut} onChangeText={setHeureDebut} />
                  <TextInput style={s.input} placeholder="Heure fin (HH:MM)" value={heureFin} onChangeText={setHeureFin} />
                  <TextInput style={s.input} placeholder="Tolérance (minutes)" keyboardType="numeric" value={tolerance} onChangeText={setTolerance} />
                  <Button
                    title="Créer"
                    loading={createHoraire.isPending}
                    onPress={() => {
                      if (!horaireNom.trim()) return Alert.alert('Erreur', 'Nom requis');
                      createHoraire.mutate({
                        nom: horaireNom.trim(),
                        heure_debut: heureDebut,
                        heure_fin: heureFin,
                        tolerance_minutes: Number(tolerance) || 0,
                      });
                    }}
                  />
                </>
              )}

              {subTab === 'feries' && (
                <>
                  <TextInput style={s.input} placeholder="Libellé *" value={ferieNom} onChangeText={setFerieNom} />
                  <TextInput style={s.input} placeholder="Date (AAAA-MM-JJ) *" value={ferieDate} onChangeText={setFerieDate} />
                  <Button
                    title="Créer"
                    loading={createFerie.isPending}
                    onPress={() => {
                      if (!ferieNom.trim() || !ferieDate.trim()) return Alert.alert('Erreur', 'Libellé et date requis');
                      createFerie.mutate({ nom: ferieNom.trim(), date: ferieDate.trim() });
                    }}
                  />
                </>
              )}

              <TouchableOpacity style={s.closeBtn} onPress={() => setModalOpen(false)}>
                <Text style={s.closeBtnText}>Annuler</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  tabsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  tabChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  tabChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.text },
  tabTextActive: { color: '#fff' },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  enrolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  enrolText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a237e', marginBottom: 12, textAlign: 'center' },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  horizList: { marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  closeBtn: { padding: 14, alignItems: 'center' },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
