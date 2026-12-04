import React, { useState, useEffect } from 'react';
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
import { pointeusesApi } from '../../pointeuses/api';
import { useEntreprisesWithModules } from '../../entreprises/hooks';
import { useAuth } from '../../../hooks/useAuth';
import { usePermission } from '../../../hooks/usePermission';
import { useModule } from '../../../hooks/useModule';
import { PERMISSIONS, NIVEAU } from '../../../config/permissions';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { Loading, EmptyState, ErrorState } from '../../../components/feedback/States';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

const FINGER_SLOTS = [
  { num: 1, label: 'Empreinte 1 — Principale', hint: 'Doigt principal (ex: index droit)' },
  { num: 2, label: 'Empreinte 2 — Secours 1', hint: 'Doigt de secours' },
  { num: 3, label: 'Empreinte 3 — Secours 2', hint: 'Doigt de secours' },
  { num: 4, label: 'Empreinte 4 — Secours 3', hint: 'Doigt de secours' },
  { num: 5, label: 'Empreinte 5 — Secours 4', hint: 'Doigt de secours' },
];

const WEEK_DAYS = [
  { num: '1', label: 'Lun' },
  { num: '2', label: 'Mar' },
  { num: '3', label: 'Mer' },
  { num: '4', label: 'Jeu' },
  { num: '5', label: 'Ven' },
  { num: '6', label: 'Sam' },
  { num: '7', label: 'Dim' },
];

const CONTRAT_TYPES = ['CDI', 'CDD', 'Stage', 'Intérim', 'Prestataire'];

function isTerminalOnline(p) {
  if (typeof p.en_ligne === 'boolean') return p.en_ligne;
  if (typeof p.online === 'boolean') return p.online;
  if (p.statut === 'en_ligne' || p.statut === 'online') return true;
  const seen = p.last_seen || p.derniere_connexion;
  if (seen) {
    return Date.now() - new Date(seen).getTime() < 2 * 60 * 1000;
  }
  return false;
}

export default function EmployesScreen({ sectionMode = 'all' }) {
  const qc = useQueryClient();
  const { user } = useAuth();

  const canReadEmployes = usePermission(PERMISSIONS.GERER_EMPLOYES, NIVEAU.LECTURE);
  const canWriteEmployes = usePermission(PERMISSIONS.GERER_EMPLOYES, NIVEAU.ECRITURE);
  const canReadHoraires = usePermission(PERMISSIONS.GERER_HORAIRES, NIVEAU.LECTURE);
  const canWriteHoraires = usePermission(PERMISSIONS.GERER_HORAIRES, NIVEAU.ECRITURE);
  const canWriteJoursFeries = usePermission(PERMISSIONS.GERER_JOURS_FERIES, NIVEAU.ECRITURE);
  const canUseBiometrie = useModule('biometrie');

  const isHrEmployes = sectionMode === 'hr_employes';
  const isHrHoraires = sectionMode === 'hr_horaires';
  const isBioEnroll = sectionMode === 'biometrie_enroll';

  const allowedSubTabs = [
    !isHrHoraires && canReadEmployes && ['employes', 'Employés'],
    !isHrEmployes && !isBioEnroll && canReadHoraires && ['horaires', 'Horaires'],
    !isHrEmployes &&
      !isBioEnroll &&
      (canReadEmployes || canReadHoraires || canWriteJoursFeries) && ['feries', 'Jours fériés'],
  ].filter(Boolean);

  const [subTab, setSubTab] = useState(allowedSubTabs[0]?.[0] || 'employes');
  const [search, setSearch] = useState('');
  const [filterEntrepriseId, setFilterEntrepriseId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [enrolEmp, setEnrolEmp] = useState(null);
  const [selectedSerial, setSelectedSerial] = useState(null);
  const [enrolInfo, setEnrolInfo] = useState(null);

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [matricule, setMatricule] = useState('');
  const [poste, setPoste] = useState('');
  const [telephone, setTelephone] = useState('');
  const [email, setEmail] = useState('');
  const [dateEmbauche, setDateEmbauche] = useState('');
  const [typeContrat, setTypeContrat] = useState('CDI');
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [siteId, setSiteId] = useState(null);
  const [horaireId, setHoraireId] = useState(null);

  const [horaireEntrepriseId, setHoraireEntrepriseId] = useState(null);
  const [horaireNom, setHoraireNom] = useState('');
  const [heureDebut, setHeureDebut] = useState('08:00');
  const [heureFin, setHeureFin] = useState('17:00');
  const [pauseDebut, setPauseDebut] = useState('12:00');
  const [pauseFin, setPauseFin] = useState('13:00');
  const [selectedDays, setSelectedDays] = useState(['1', '2', '3', '4', '5']);
  const [tolerance, setTolerance] = useState('15');

  const [ferieNom, setFerieNom] = useState('');
  const [ferieDate, setFerieDate] = useState('');

  const entreprises = useEntreprisesWithModules();
  const rawEntList = entreprises.data || [];
  const entList = isBioEnroll
    ? rawEntList.filter((e) => (e.modules_actifs || []).includes('biometrie'))
    : rawEntList;
  const activeEntrepriseForHoraires =
    horaireEntrepriseId || filterEntrepriseId || user?.entreprise_id || entList[0]?.id || null;

  useEffect(() => {
    const valid = [
      !isHrHoraires && canReadEmployes && 'employes',
      !isHrEmployes && !isBioEnroll && canReadHoraires && 'horaires',
      !isHrEmployes && !isBioEnroll && (canReadEmployes || canReadHoraires || canWriteJoursFeries) && 'feries',
    ].filter(Boolean);
    if (valid.length > 0 && !valid.includes(subTab)) {
      setSubTab(valid[0]);
    }
  }, [canReadEmployes, canReadHoraires, canWriteJoursFeries, subTab, isHrHoraires, isHrEmployes, isBioEnroll]);

  useEffect(() => {
    if (!horaireEntrepriseId && (user?.entreprise_id || entList.length > 0)) {
      setHoraireEntrepriseId(user?.entreprise_id || entList[0].id);
    }
  }, [entList, horaireEntrepriseId, user?.entreprise_id]);

  const sitesForForm = useQuery({
    queryKey: ['emp-form-sites', entrepriseId],
    queryFn: () => pointeusesApi.sitesForEntreprise(entrepriseId),
    enabled: !!entrepriseId,
  });

  const employes = useQuery({
    queryKey: ['employes', filterEntrepriseId],
    queryFn: () =>
      employesApi.list({
        entreprise_id: filterEntrepriseId || undefined,
      }),
    enabled: canReadEmployes,
  });

  const horairesForForm = useQuery({
    queryKey: ['horaires', entrepriseId || activeEntrepriseForHoraires],
    queryFn: () =>
      employesApi.horaires({
        entreprise_id: entrepriseId || activeEntrepriseForHoraires,
      }),
    enabled: canReadHoraires && Boolean(entrepriseId || activeEntrepriseForHoraires),
  });

  const horairesList = useQuery({
    queryKey: ['horaires', activeEntrepriseForHoraires],
    queryFn: () => employesApi.horaires({ entreprise_id: activeEntrepriseForHoraires }),
    enabled: canReadHoraires && subTab === 'horaires' && Boolean(activeEntrepriseForHoraires),
  });

  const feries = useQuery({
    queryKey: ['jours-feries', activeEntrepriseForHoraires],
    queryFn: async () => {
      try {
        return await employesApi.joursFeries({
          entreprise_id: activeEntrepriseForHoraires || undefined,
        });
      } catch (e) {
        if (e.status === 404) return { unavailable: true, items: [] };
        throw e;
      }
    },
    enabled: subTab === 'feries',
    retry: false,
  });

  const pointeuses = useQuery({
    queryKey: ['pointeuses-for-enrol', enrolEmp?.entreprise_id],
    queryFn: () =>
      pointeusesApi.list(
        enrolEmp?.entreprise_id ? { entreprise_id: enrolEmp.entreprise_id } : {}
      ),
    enabled: !!enrolEmp,
  });

  const empreintesQuery = useQuery({
    queryKey: ['empreintes', enrolEmp?.id],
    queryFn: () => employesApi.empreintes(enrolEmp.id),
    enabled: !!enrolEmp,
  });

  const enrolId = enrolInfo?.enrollment_id;
  const enrolStatusQuery = useQuery({
    queryKey: ['enrollment-status', enrolId],
    queryFn: () => employesApi.getEnrollmentStatus(enrolId),
    enabled: Boolean(enrolEmp && enrolId),
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      return !st || st === 'pending' ? 2500 : false;
    },
  });

  const liveEnrol = enrolStatusQuery.data;
  const liveEnrolStatus = liveEnrol?.status || (enrolId ? 'pending' : null);

  useEffect(() => {
    if (liveEnrolStatus === 'done' && enrolEmp?.id) {
      qc.invalidateQueries({ queryKey: ['empreintes', enrolEmp.id] });
    }
  }, [liveEnrolStatus, enrolEmp?.id, qc]);

  const resetForm = () => {
    setEditingEmp(null);
    setNom('');
    setPrenom('');
    setMatricule('');
    setPoste('');
    setTelephone('');
    setEmail('');
    setDateEmbauche('');
    setTypeContrat('CDI');
    setEntrepriseId(filterEntrepriseId || user?.entreprise_id || entList[0]?.id || null);
    setSiteId(null);
    setHoraireId(null);
  };

  const openCreateModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (emp) => {
    setEditingEmp(emp);
    setNom(emp.nom || '');
    setPrenom(emp.prenom || '');
    setMatricule(emp.matricule || '');
    setPoste(emp.poste || '');
    setTelephone(emp.telephone || '');
    setEmail(emp.email || '');
    setDateEmbauche(emp.date_embauche || '');
    setTypeContrat(emp.type_contrat || 'CDI');
    setEntrepriseId(emp.entreprise_id || null);
    setSiteId(emp.site_id || null);
    setHoraireId(null);
    setModalOpen(true);
  };

  const saveEmploye = useMutation({
    mutationFn: async ({ id, payload, horaireToAssign }) => {
      const saved = id
        ? await employesApi.update(id, payload)
        : await employesApi.create(payload);
      const targetId = id || saved?.id;
      if (horaireToAssign && targetId) {
        await employesApi.assignHoraire(targetId, horaireToAssign);
      }
      return saved;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['employes'] });
      setModalOpen(false);
      resetForm();
      Alert.alert('Succès', vars.id ? 'Employé mis à jour' : 'Employé enregistré');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const archiveEmploye = useMutation({
    mutationFn: (id) => employesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employes'] });
      setModalOpen(false);
      resetForm();
      Alert.alert('Succès', 'Employé archivé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const enroler = useMutation({
    mutationFn: ({ id, payload }) => employesApi.enroll(id, payload),
    onSuccess: (data) => {
      setEnrolInfo(data);
      qc.invalidateQueries({ queryKey: ['empreintes', enrolEmp?.id] });
      Alert.alert(
        'Commande envoyée',
        data?.message || "Demandez à l'employé de poser son doigt sur le capteur."
      );
    },
    onError: (e) => {
      if (e.data?.enrollment_id) {
        setEnrolInfo({
          enrollment_id: e.data.enrollment_id,
          expire_le: e.data.expire_le,
          serial: selectedSerial,
          message: e.message,
        });
      } else {
        Alert.alert('Erreur', e.message);
      }
    },
  });

  const deleteEmpreinte = useMutation({
    mutationFn: ({ employeId, serial, fingerId }) =>
      employesApi.deleteEmpreinte(employeId, serial, fingerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['empreintes', enrolEmp?.id] });
      Alert.alert('Succès', 'Empreinte supprimée');
    },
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

  const deleteHoraire = useMutation({
    mutationFn: employesApi.deleteHoraire,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['horaires'] });
      Alert.alert('Succès', 'Horaire archivé');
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

  const generateFeries = useMutation({
    mutationFn: employesApi.generateJoursFeries,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['jours-feries'] });
      const added = res?.ajoutes ?? 0;
      Alert.alert('Succès', `${added} jour(s) férié(s) ajouté(s) pour ${res?.annee || new Date().getFullYear()}`);
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const deleteFerie = useMutation({
    mutationFn: employesApi.deleteJourFerie,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jours-feries'] });
      Alert.alert('Succès', 'Jour férié supprimé');
    },
    onError: (e) => Alert.alert('Erreur', e.message),
  });

  const entrepriseNameById = Object.fromEntries(
    entList.map((ent) => [String(ent.id), ent.nom])
  );

  const bioEntIds = new Set(entList.map((e) => String(e.id)));

  const filteredEmployes = (employes.data || []).filter((emp) => {
    if (isBioEnroll && !entreprises.isModulesLoading && !bioEntIds.has(String(emp.entreprise_id))) {
      return false;
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const entNom = emp.entreprise_nom || entrepriseNameById[String(emp.entreprise_id)] || '';
    const hay = `${emp.prenom || ''} ${emp.nom || ''} ${emp.matricule || ''} ${emp.poste || ''} ${entNom}`.toLowerCase();
    return hay.includes(q);
  });

  const enrolledList = [...(empreintesQuery.data || [])].sort(
    (a, b) => (b.est_principal ? 1 : 0) - (a.est_principal ? 1 : 0)
  );

  const availablePointeuses = (pointeuses.data || []).filter(
    (p) => !enrolEmp?.entreprise_id || String(p.entreprise_id) === String(enrolEmp.entreprise_id)
  );

  const enrolEnt = entList.find((ent) => String(ent.id) === String(enrolEmp?.entreprise_id));
  const maxFingers = Math.max(1, Number(enrolEnt?.max_fingers_per_employe || 5));
  const dynamicFingerSlots = Array.from({ length: maxFingers }, (_, idx) => {
    const preset = FINGER_SLOTS[idx];
    return (
      preset || {
        num: idx + 1,
        label: `Empreinte ${idx + 1} — Secours ${idx}`,
        hint: 'Doigt de secours',
      }
    );
  });

  const feriesUnavailable = Boolean(feries.data && !Array.isArray(feries.data) && feries.data.unavailable);
  const feriesItems = Array.isArray(feries.data) ? feries.data : [];

  const canAddCurrentTab =
    (!isBioEnroll && subTab === 'employes' && canWriteEmployes) ||
    (subTab === 'horaires' && canWriteHoraires) ||
    (subTab === 'feries' && !feriesUnavailable && canWriteJoursFeries);

  const toggleDay = (dayNum) => {
    setSelectedDays((prev) => {
      const next = prev.includes(dayNum)
        ? prev.filter((d) => d !== dayNum)
        : [...prev, dayNum];
      return next.sort((a, b) => Number(a) - Number(b));
    });
  };

  return (
    <View style={s.container}>
      {allowedSubTabs.length > 1 && (
        <View style={s.tabsRow}>
          {allowedSubTabs.map(([k, lbl]) => (
            <TouchableOpacity
              key={k}
              style={[s.tabChip, subTab === k && s.tabChipActive]}
              onPress={() => setSubTab(k)}
            >
              <Text style={[s.tabText, subTab === k && s.tabTextActive]}>{lbl}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {canAddCurrentTab && (
        <View style={s.addRow}>
          <TouchableOpacity style={s.addBtn} onPress={openCreateModal}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.addBtnText}>Ajouter</Text>
          </TouchableOpacity>
        </View>
      )}

      {subTab === 'employes' && canReadEmployes && (
        <>
          <TextInput
            style={s.input}
            placeholder="Rechercher (nom, matricule, poste)..."
            value={search}
            onChangeText={setSearch}
          />
          {entList.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizFilter}>
              <TouchableOpacity
                style={[s.chip, !filterEntrepriseId && s.tabChipActive]}
                onPress={() => setFilterEntrepriseId(null)}
              >
                <Text style={[s.tabText, !filterEntrepriseId && s.tabTextActive]}>Toutes</Text>
              </TouchableOpacity>
              {entList.map((ent) => (
                <TouchableOpacity
                  key={ent.id}
                  style={[s.chip, filterEntrepriseId === ent.id && s.tabChipActive]}
                  onPress={() => setFilterEntrepriseId(ent.id)}
                >
                  <Text style={[s.tabText, filterEntrepriseId === ent.id && s.tabTextActive]}>
                    {ent.nom}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {employes.isLoading ? (
            <Loading />
          ) : employes.error ? (
            <ErrorState message={employes.error.message} onRetry={employes.refetch} />
          ) : (
            <FlatList
              data={filteredEmployes}
              keyExtractor={(e) => String(e.id)}
              refreshControl={
                <RefreshControl refreshing={employes.isRefetching} onRefresh={employes.refetch} />
              }
              ListEmptyComponent={<EmptyState message="Aucun employé enregistré" />}
              renderItem={({ item: emp }) => {
                const entNom = emp.entreprise_nom || entrepriseNameById[String(emp.entreprise_id)];
                return (
                  <Card>
                    <View style={s.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.title}>
                          {[emp.prenom, emp.nom].filter(Boolean).join(' ')}
                        </Text>
                        <Text style={s.muted}>
                          {[
                            emp.matricule ? `Matricule : ${emp.matricule}` : null,
                            emp.poste || null,
                            emp.type_contrat || null,
                          ]
                            .filter(Boolean)
                            .join(' • ') || 'Employé'}
                        </Text>
                        {(entNom || emp.site_nom) && (
                          <Text style={s.muted}>
                            {[entNom, emp.site_nom].filter(Boolean).join(' • ')}
                          </Text>
                        )}
                      </View>
                      {canWriteEmployes && (
                        <View style={{ gap: 6 }}>
                          {!isHrEmployes && canUseBiometrie && (
                            <TouchableOpacity
                              style={s.enrolBtn}
                              onPress={() => {
                                setEnrolEmp(emp);
                                setSelectedSerial(null);
                                setEnrolInfo(null);
                              }}
                            >
                              <Ionicons name="finger-print" size={15} color={colors.primary} />
                              <Text style={s.enrolText}>Empreintes</Text>
                            </TouchableOpacity>
                          )}
                          {!isBioEnroll && (
                            <TouchableOpacity style={s.editBtn} onPress={() => openEditModal(emp)}>
                              <Text style={s.editBtnText}>Modifier</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </View>
                  </Card>
                );
              }}
            />
          )}
        </>
      )}

      {subTab === 'horaires' && canReadHoraires && (
        <>
          {entList.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizFilter}>
              {entList.map((ent) => (
                <TouchableOpacity
                  key={ent.id}
                  style={[s.chip, activeEntrepriseForHoraires === ent.id && s.tabChipActive]}
                  onPress={() => setHoraireEntrepriseId(ent.id)}
                >
                  <Text style={[s.tabText, activeEntrepriseForHoraires === ent.id && s.tabTextActive]}>
                    {ent.nom}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {horairesList.isLoading ? (
            <Loading />
          ) : horairesList.error ? (
            <ErrorState message={horairesList.error.message} onRetry={horairesList.refetch} />
          ) : (
            <FlatList
              data={horairesList.data || []}
              keyExtractor={(h) => String(h.id)}
              refreshControl={
                <RefreshControl refreshing={horairesList.isRefetching} onRefresh={horairesList.refetch} />
              }
              ListEmptyComponent={<EmptyState message="Aucun horaire configuré pour cette entreprise" />}
              renderItem={({ item: h }) => (
                <Card>
                  <View style={s.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.title}>{h.nom}</Text>
                      <Text style={s.muted}>
                        {h.heure_debut} – {h.heure_fin}
                        {h.pause_debut && h.pause_fin ? ` (pause ${h.pause_debut}–${h.pause_fin})` : ''}
                      </Text>
                      <Text style={s.muted}>
                        Tolérance : {h.tolerance_retard_min ?? 15} min • Jours :{' '}
                        {String(h.jours_semaine || '1,2,3,4,5')
                          .split(',')
                          .map((d) => WEEK_DAYS.find((w) => w.num === d)?.label || d)
                          .join(', ')}
                      </Text>
                    </View>
                    {canWriteHoraires && (
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Confirmation', `Archiver l'horaire "${h.nom}" ?`, [
                            { text: 'Annuler', style: 'cancel' },
                            {
                              text: 'Archiver',
                              style: 'destructive',
                              onPress: () => deleteHoraire.mutate(h.id),
                            },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                </Card>
              )}
            />
          )}
        </>
      )}

      {subTab === 'feries' && (
        <>
          {entList.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizFilter}>
              {entList.map((ent) => (
                <TouchableOpacity
                  key={ent.id}
                  style={[s.chip, activeEntrepriseForHoraires === ent.id && s.tabChipActive]}
                  onPress={() => setHoraireEntrepriseId(ent.id)}
                >
                  <Text style={[s.tabText, activeEntrepriseForHoraires === ent.id && s.tabTextActive]}>
                    {ent.nom}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {canWriteJoursFeries && !feriesUnavailable && activeEntrepriseForHoraires && (
            <Button
              title={`Générer jours fériés ${new Date().getFullYear()} (Burkina)`}
              variant="secondary"
              loading={generateFeries.isPending}
              style={{ marginBottom: 10 }}
              onPress={() =>
                generateFeries.mutate({
                  entreprise_id: activeEntrepriseForHoraires,
                  annee: new Date().getFullYear(),
                })
              }
            />
          )}

          {feries.isLoading ? (
            <Loading />
          ) : feriesUnavailable ? (
            <Card>
              <Text style={s.title}>Jours fériés automatiques (Burkina Faso)</Text>
              <Text style={[s.muted, { marginTop: 6, lineHeight: 19 }]}>
                Les jours fériés légaux du Burkina Faso sont enregistrés automatiquement à la création de chaque entreprise pour le calcul des retards et absences.
              </Text>
            </Card>
          ) : feries.error ? (
            <ErrorState message={feries.error.message} onRetry={feries.refetch} />
          ) : (
            <FlatList
              data={feriesItems}
              keyExtractor={(jf) => String(jf.id)}
              refreshControl={<RefreshControl refreshing={feries.isRefetching} onRefresh={feries.refetch} />}
              ListEmptyComponent={<EmptyState message="Aucun jour férié configuré" />}
              renderItem={({ item: jf }) => (
                <Card>
                  <View style={s.rowBetween}>
                    <Text style={[s.title, { flex: 1 }]}>{jf.nom}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Badge label={jf.date} tone="neutral" />
                      {canWriteJoursFeries && (
                        <TouchableOpacity
                          onPress={() =>
                            Alert.alert('Confirmation', `Supprimer "${jf.nom}" ?`, [
                              { text: 'Annuler', style: 'cancel' },
                              {
                                text: 'Supprimer',
                                style: 'destructive',
                                onPress: () => deleteFerie.mutate(jf.id),
                              },
                            ])
                          }
                        >
                          <Ionicons name="trash-outline" size={18} color={colors.danger} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </Card>
              )}
            />
          )}
        </>
      )}

      {/* Modal Création / Modification Employé / Horaire / Férié */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <ScrollView>
              <Text style={s.modalTitle}>
                {subTab === 'employes'
                  ? editingEmp
                    ? "Modifier l'employé"
                    : 'Nouvel employé'
                  : subTab === 'horaires'
                    ? 'Nouvel horaire'
                    : 'Nouveau jour férié'}
              </Text>

              {subTab === 'employes' && (
                <>
                  {!editingEmp && entList.length > 0 && (
                    <>
                      <Text style={s.label}>Entreprise *</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                        {entList.map((ent) => (
                          <TouchableOpacity
                            key={ent.id}
                            style={[s.chip, entrepriseId === ent.id && s.tabChipActive]}
                            onPress={() => {
                              setEntrepriseId(ent.id);
                              setSiteId(null);
                              setHoraireId(null);
                            }}
                          >
                            <Text style={[s.tabText, entrepriseId === ent.id && s.tabTextActive]}>
                              {ent.nom}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  )}

                  {!!entrepriseId && (
                    <>
                      <Text style={s.label}>Site d'affectation</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                        {(sitesForForm.data || []).map((st) => (
                          <TouchableOpacity
                            key={st.id}
                            style={[s.chip, siteId === st.id && s.tabChipActive]}
                            onPress={() => setSiteId(siteId === st.id ? null : st.id)}
                          >
                            <Text style={[s.tabText, siteId === st.id && s.tabTextActive]}>
                              {st.nom}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  )}

                  <TextInput style={s.input} placeholder="Prénom" value={prenom} onChangeText={setPrenom} />
                  <TextInput style={s.input} placeholder="Nom *" value={nom} onChangeText={setNom} />
                  <TextInput style={s.input} placeholder="Matricule (ex: EMP-001)" value={matricule} onChangeText={setMatricule} />
                  <TextInput style={s.input} placeholder="Poste / Fonction" value={poste} onChangeText={setPoste} />

                  {!editingEmp && (
                    <>
                      <TextInput style={s.input} placeholder="Téléphone" keyboardType="phone-pad" value={telephone} onChangeText={setTelephone} />
                      <TextInput style={s.input} placeholder="Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
                      <TextInput style={s.input} placeholder="Date d'embauche (AAAA-MM-JJ)" value={dateEmbauche} onChangeText={setDateEmbauche} />
                      <Text style={s.label}>Type de contrat</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                        {CONTRAT_TYPES.map((t) => (
                          <TouchableOpacity
                            key={t}
                            style={[s.chip, typeContrat === t && s.tabChipActive]}
                            onPress={() => setTypeContrat(t)}
                          >
                            <Text style={[s.tabText, typeContrat === t && s.tabTextActive]}>{t}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  )}

                  {canReadHoraires && (
                    <>
                      <Text style={s.label}>Horaire de travail (optionnel)</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                        {(horairesForForm.data || []).map((h) => (
                          <TouchableOpacity
                            key={h.id}
                            style={[s.chip, horaireId === h.id && s.tabChipActive]}
                            onPress={() => setHoraireId(horaireId === h.id ? null : h.id)}
                          >
                            <Text style={[s.tabText, horaireId === h.id && s.tabTextActive]}>
                              {h.nom} ({h.heure_debut})
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  )}

                  <Button
                    title={editingEmp ? 'Enregistrer' : "Créer l'employé"}
                    loading={saveEmploye.isPending}
                    onPress={() => {
                      if (!nom.trim()) return Alert.alert('Erreur', 'Le nom est requis');
                      if (!editingEmp && !entrepriseId) {
                        return Alert.alert('Erreur', 'Veuillez choisir une entreprise');
                      }
                      const payload = editingEmp
                        ? {
                            nom: nom.trim(),
                            prenom: prenom.trim(),
                            matricule: matricule.trim() || null,
                            poste: poste.trim() || null,
                            site_id: siteId || null,
                          }
                        : {
                            entreprise_id: entrepriseId,
                            site_id: siteId || undefined,
                            nom: nom.trim(),
                            prenom: prenom.trim() || undefined,
                            matricule: matricule.trim() || undefined,
                            poste: poste.trim() || undefined,
                            telephone: telephone.trim() || undefined,
                            email: email.trim() || undefined,
                            date_embauche: dateEmbauche.trim() || undefined,
                            type_contrat: typeContrat || undefined,
                          };
                      saveEmploye.mutate({
                        id: editingEmp?.id,
                        payload,
                        horaireToAssign: horaireId || null,
                      });
                    }}
                  />

                  {editingEmp && (
                    <Button
                      title="Archiver cet employé"
                      variant="danger"
                      loading={archiveEmploye.isPending}
                      style={{ marginTop: 10 }}
                      onPress={() =>
                        Alert.alert(
                          'Confirmation',
                          `Archiver ${[editingEmp.prenom, editingEmp.nom].filter(Boolean).join(' ')} ?`,
                          [
                            { text: 'Annuler', style: 'cancel' },
                            {
                              text: 'Archiver',
                              style: 'destructive',
                              onPress: () => archiveEmploye.mutate(editingEmp.id),
                            },
                          ]
                        )
                      }
                    />
                  )}
                </>
              )}

              {subTab === 'horaires' && (
                <>
                  {entList.length > 0 && (
                    <>
                      <Text style={s.label}>Entreprise *</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                        {entList.map((ent) => (
                          <TouchableOpacity
                            key={ent.id}
                            style={[s.chip, activeEntrepriseForHoraires === ent.id && s.tabChipActive]}
                            onPress={() => setHoraireEntrepriseId(ent.id)}
                          >
                            <Text style={[s.tabText, activeEntrepriseForHoraires === ent.id && s.tabTextActive]}>
                              {ent.nom}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  )}
                  <TextInput style={s.input} placeholder="Nom de l'horaire *" value={horaireNom} onChangeText={setHoraireNom} />
                  <TextInput style={s.input} placeholder="Heure début (HH:MM)" value={heureDebut} onChangeText={setHeureDebut} />
                  <TextInput style={s.input} placeholder="Heure fin (HH:MM)" value={heureFin} onChangeText={setHeureFin} />
                  <TextInput style={s.input} placeholder="Début pause (HH:MM)" value={pauseDebut} onChangeText={setPauseDebut} />
                  <TextInput style={s.input} placeholder="Fin pause (HH:MM)" value={pauseFin} onChangeText={setPauseFin} />
                  <Text style={s.label}>Jours travaillés *</Text>
                  <View style={s.daysRow}>
                    {WEEK_DAYS.map((d) => {
                      const active = selectedDays.includes(d.num);
                      return (
                        <TouchableOpacity
                          key={d.num}
                          style={[s.dayChip, active && s.tabChipActive]}
                          onPress={() => toggleDay(d.num)}
                        >
                          <Text style={[s.tabText, active && s.tabTextActive]}>{d.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TextInput style={s.input} placeholder="Tolérance retard (minutes)" keyboardType="numeric" value={tolerance} onChangeText={setTolerance} />
                  <Button
                    title="Créer"
                    loading={createHoraire.isPending}
                    onPress={() => {
                      if (!horaireNom.trim() || !activeEntrepriseForHoraires) {
                        return Alert.alert('Erreur', 'Nom et entreprise requis');
                      }
                      if (selectedDays.length === 0) {
                        return Alert.alert('Erreur', 'Sélectionnez au moins un jour');
                      }
                      createHoraire.mutate({
                        entreprise_id: activeEntrepriseForHoraires,
                        nom: horaireNom.trim(),
                        heure_debut: heureDebut.trim(),
                        heure_fin: heureFin.trim(),
                        pause_debut: pauseDebut.trim() || undefined,
                        pause_fin: pauseFin.trim() || undefined,
                        jours_semaine: selectedDays.join(','),
                        tolerance_retard_min: Math.max(0, Number(tolerance) || 15),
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
                      createFerie.mutate({
                        entreprise_id: activeEntrepriseForHoraires || undefined,
                        nom: ferieNom.trim(),
                        date: ferieDate.trim(),
                      });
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

      {/* Modal Enrôlement Biométrique 5 doigts */}
      <Modal visible={!!enrolEmp} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {enrolEmp && (
              <ScrollView>
                <View style={s.rowBetween}>
                  <Text style={s.modalTitle}>Enrôlement biométrique</Text>
                  <TouchableOpacity onPress={() => empreintesQuery.refetch()}>
                    <Ionicons name="refresh" size={20} color={colors.primary} />
                  </TouchableOpacity>
                </View>
                <Text style={s.empHighlight}>
                  {[enrolEmp.prenom, enrolEmp.nom].filter(Boolean).join(' ')}
                </Text>
                <Text style={[s.muted, { marginBottom: 12 }]}>
                  {enrolledList.length}/{maxFingers} empreinte(s) enregistrée(s)
                </Text>

                <Text style={s.label}>1. Choisir la pointeuse ESP32 cible</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.horizList}>
                  {availablePointeuses.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[s.chip, selectedSerial === p.serial && s.tabChipActive]}
                      onPress={() => setSelectedSerial(p.serial)}
                    >
                      <Text style={[s.tabText, selectedSerial === p.serial && s.tabTextActive]}>
                        {p.nom || p.serial} ({isTerminalOnline(p) ? 'En ligne' : 'Hors ligne'})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                {!pointeuses.isLoading && availablePointeuses.length === 0 && (
                  <Text style={[s.muted, { color: colors.warning, marginBottom: 10 }]}>
                    Aucune pointeuse rattachée à l'entreprise de cet employé.
                  </Text>
                )}

                <Text style={s.label}>2. Empreintes de l'employé ({maxFingers} emplacements)</Text>
                {dynamicFingerSlots.map((slot, idx) => {
                  const fp = enrolledList[idx];
                  return (
                    <View
                      key={slot.num}
                      style={[s.fingerSlot, fp && { borderColor: colors.success, backgroundColor: '#F3FBF4' }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.fingerTitle}>
                          {fp?.est_principal ? 'Empreinte principale' : slot.label}
                        </Text>
                        <Text style={s.fingerHint}>
                          {fp ? `Capteur #${fp.finger_id} • ${fp.serial}` : slot.hint}
                        </Text>
                      </View>
                      <Badge
                        label={fp ? 'Enregistrée' : 'Disponible'}
                        tone={fp ? 'success' : 'neutral'}
                      />
                      {fp && fp.serial && fp.finger_id != null && (
                        <TouchableOpacity
                          style={{ marginLeft: 8 }}
                          onPress={() =>
                            deleteEmpreinte.mutate({
                              employeId: enrolEmp.id,
                              serial: fp.serial,
                              fingerId: fp.finger_id,
                            })
                          }
                        >
                          <Ionicons name="trash-outline" size={18} color={colors.danger} />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}

                {enrolInfo && (
                  <View
                    style={[
                      s.enrolNotice,
                      liveEnrolStatus === 'done' && { borderColor: colors.success, backgroundColor: '#E8F5E9' },
                      (liveEnrolStatus === 'failed' || liveEnrolStatus === 'expired') && {
                        borderColor: colors.danger,
                        backgroundColor: '#FDECEA',
                      },
                    ]}
                  >
                    <Text style={s.enrolNoticeText}>
                      {liveEnrolStatus === 'done'
                        ? `Empreinte enregistrée avec succès ! (Capteur #${liveEnrol?.finger_id ?? enrolInfo.finger_id} sur ${liveEnrol?.serial || enrolInfo.serial})`
                        : liveEnrolStatus === 'failed' || liveEnrolStatus === 'expired'
                          ? `Échec de l'enrôlement (${liveEnrolStatus}) : ${liveEnrol?.error || 'délai dépassé'}.`
                          : `En attente du doigt sur le capteur... (ID #${enrolInfo.finger_id || liveEnrol?.finger_id || '?'})\n1. Posez le doigt sur la pointeuse ${enrolInfo.serial || liveEnrol?.serial}.\n2. Suivi automatique en cours...`}
                    </Text>
                  </View>
                )}

                <Button
                  title={
                    enrolledList.length >= maxFingers
                      ? `Maximum ${maxFingers} empreintes atteint`
                      : liveEnrolStatus === 'pending'
                        ? 'Capture en cours sur la pointeuse...'
                        : `Enrôler une nouvelle empreinte (${enrolledList.length + 1}/${maxFingers})`
                  }
                  disabled={!selectedSerial || enrolledList.length >= maxFingers || liveEnrolStatus === 'pending'}
                  loading={enroler.isPending}
                  style={{ marginTop: 12 }}
                  onPress={() =>
                    enroler.mutate({
                      id: enrolEmp.id,
                      payload: {
                        serial: selectedSerial,
                        entreprise_id: enrolEmp.entreprise_id,
                      },
                    })
                  }
                />

                <TouchableOpacity style={s.closeBtn} onPress={() => setEnrolEmp(null)}>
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
  tabText: { fontSize: 12, fontWeight: '600', color: colors.text },
  tabTextActive: { color: '#fff' },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 10 },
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
  horizFilter: { marginBottom: 10, maxHeight: 38 },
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
    borderColor: colors.primary,
    backgroundColor: '#EEF4FF',
  },
  enrolText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  editBtnText: { fontSize: 12, fontWeight: '600', color: colors.text },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a237e', marginBottom: 12, textAlign: 'center' },
  empHighlight: { fontSize: 15, fontWeight: '700', color: colors.text },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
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
  daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
  },
  fingerSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  fingerTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  fingerHint: { fontSize: 11, color: colors.textMuted },
  enrolNotice: {
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 6,
  },
  enrolNoticeText: { fontSize: 13, color: colors.text, lineHeight: 20 },
  closeBtn: { padding: 14, alignItems: 'center' },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
