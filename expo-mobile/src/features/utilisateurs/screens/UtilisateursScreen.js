import React, { useState } from "react";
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
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { utilisateursApi } from "../api";
import { pointeusesApi } from "../../pointeuses/api";
import { useEntreprises } from "../../entreprises/hooks";
import { useAuth } from "../../../hooks/useAuth";
import { usePermission } from "../../../hooks/usePermission";
import { ROLES, ROLE_LABELS } from "../../../config/roles";
import { ACCESS, isAllowed } from "../../../config/access";
import { PERMISSIONS, NIVEAU } from "../../../config/permissions";
import Card from "../../../components/ui/Card";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import {
  Loading,
  EmptyState,
  ErrorState,
} from "../../../components/feedback/States";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/spacing";

const PERM_LABELS = {
  [PERMISSIONS.CREER_ENTREPRISE]: "Créer une entreprise",
  [PERMISSIONS.GERER_ENTREPRISES]: "Gérer entreprises",
  [PERMISSIONS.GERER_MODULES]: "Gérer modules entreprise",
  [PERMISSIONS.GERER_UTILISATEURS]: "Gérer utilisateurs & droits",
  [PERMISSIONS.CREER_COMPTES]: "Créer des comptes",
  [PERMISSIONS.GERER_SITES]: "Gérer sites",
  [PERMISSIONS.GERER_DEPARTEMENTS]: "Gérer départements",
  [PERMISSIONS.GERER_EMPLOYES]: "Gérer employés & enrôlement",
  [PERMISSIONS.GERER_HORAIRES]: "Gérer horaires",
  [PERMISSIONS.GERER_JOURS_FERIES]: "Gérer jours fériés",
  [PERMISSIONS.GENERER_BIOS]: "Générer codes BIOS",
  [PERMISSIONS.VOIR_POINTEUSES]: "Voir pointeuses",
  [PERMISSIONS.GERER_POINTEUSES]: "Gérer pointeuses",
  [PERMISSIONS.VOIR_POINTAGES]: "Voir pointages",
  [PERMISSIONS.VOIR_PRESENCES]: "Voir présences quotidiennes",
  [PERMISSIONS.GERER_PRESENCES]: "Gérer / justifier présences",
};

function normalizePerms(raw = {}) {
  const out = {};
  for (const code of Object.values(PERMISSIONS)) {
    const entry = raw[code];
    if (entry && typeof entry === "object") {
      out[code] = {
        niveau: Number(entry.niveau ?? 0),
        source: entry.source || "role",
      };
    } else {
      out[code] = { niveau: Number(entry ?? 0), source: "role" };
    }
  }
  return out;
}

export default function UtilisateursScreen() {
  const qc = useQueryClient();
  const ctx = useAuth();
  const canCreateUser = isAllowed(ACCESS.creerUtilisateur, ctx);
  const canWriteUsers = usePermission(
    PERMISSIONS.GERER_UTILISATEURS,
    NIVEAU.ECRITURE,
  );
  const isSuperadmin = ctx.user?.role === ROLES.SUPERADMIN;

  const [modalCreate, setModalCreate] = useState(false);
  const [permUser, setPermUser] = useState(null);
  const [permMap, setPermMap] = useState({});
  const [initialPermMap, setInitialPermMap] = useState({});
  const [permLoading, setPermLoading] = useState(false);
  const [scopeUser, setScopeUser] = useState(null);
  const [selectedScopeIds, setSelectedScopeIds] = useState([]);

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [role, setRole] = useState(ROLES.ADMIN);
  const [entrepriseId, setEntrepriseId] = useState(null);

  const users = useQuery({
    queryKey: ["utilisateurs"],
    queryFn: utilisateursApi.list,
  });
  const entreprises = useEntreprises();

  const scopeSitesQuery = useQuery({
    queryKey: ["user-scope-sites", scopeUser?.entreprise_id],
    queryFn: () => pointeusesApi.sitesForEntreprise(scopeUser.entreprise_id),
    enabled: Boolean(
      scopeUser &&
      scopeUser.role !== ROLES.TECHNICIEN &&
      scopeUser.entreprise_id,
    ),
  });

  const createMutation = useMutation({
    mutationFn: utilisateursApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["utilisateurs"] });
      setModalCreate(false);
      setEmail("");
      setMotDePasse("");
      setShowCreatePwd(false);
      setEntrepriseId(null);
      Alert.alert("Succès", "Utilisateur créé");
    },
    onError: (e) => Alert.alert("Erreur", e.message),
  });

  const savePermsMutation = useMutation({
    mutationFn: async ({ id, currentMap, originalMap }) => {
      const updates = Object.entries(currentMap).filter(([code, entry]) => {
        const prev = originalMap[code];
        return !prev || Number(prev.niveau) !== Number(entry.niveau);
      });
      for (const [permission, entry] of updates) {
        await utilisateursApi.setPermission(
          id,
          permission,
          Number(entry.niveau),
        );
      }
      return updates.length;
    },
    onSuccess: (count) => {
      setPermUser(null);
      Alert.alert(
        "Succès",
        count > 0
          ? `${count} permission(s) mise(s) à jour`
          : "Aucune modification",
      );
    },
    onError: (e) => Alert.alert("Erreur", e.message),
  });

  const resetPermMutation = useMutation({
    mutationFn: ({ id, permission }) =>
      utilisateursApi.resetPermission(id, permission),
    onSuccess: async (_, vars) => {
      const data = await utilisateursApi.getPermissions(vars.id);
      const normalized = normalizePerms(data?.permissions || {});
      setPermMap(normalized);
      setInitialPermMap(normalized);
      Alert.alert("Succès", "Surcharge réinitialisée au niveau du rôle");
    },
    onError: (e) => Alert.alert("Erreur", e.message),
  });

  const toggleStatutMutation = useMutation({
    mutationFn: ({ id, statut }) => utilisateursApi.update(id, { statut }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["utilisateurs"] });
      Alert.alert(
        "Succès",
        res?.statut === "desactive" ? "Compte désactivé" : "Compte réactivé",
      );
    },
    onError: (e) => Alert.alert("Erreur", e.message),
  });

  const saveScopeMutation = useMutation({
    mutationFn: async ({ userObj, ids }) => {
      if (userObj.role === ROLES.TECHNICIEN) {
        return utilisateursApi.setEntreprises(userObj.id, ids);
      }
      return utilisateursApi.setSites(userObj.id, ids);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["utilisateurs"] });
      setScopeUser(null);
      Alert.alert("Succès", "Périmètre mis à jour");
    },
    onError: (e) => Alert.alert("Erreur", e.message),
  });

  const openScope = (u) => {
    setScopeUser(u);
    setSelectedScopeIds([]);
  };

  const toggleScopeId = (id) => {
    const strId = String(id);
    setSelectedScopeIds((prev) =>
      prev.includes(strId)
        ? prev.filter((item) => item !== strId)
        : [...prev, strId],
    );
  };

  const openPermissions = async (u) => {
    setPermUser(u);
    setPermLoading(true);
    try {
      const data = await utilisateursApi.getPermissions(u.id);
      const normalized = normalizePerms(data?.permissions || {});
      setPermMap(normalized);
      setInitialPermMap(normalized);
    } catch (e) {
      Alert.alert(
        "Erreur",
        e.message || "Impossible de charger les permissions",
      );
      const empty = normalizePerms({});
      setPermMap(empty);
      setInitialPermMap(empty);
    } finally {
      setPermLoading(false);
    }
  };

  if (users.isLoading) return <Loading />;
  if (users.error)
    return <ErrorState message={users.error.message} onRetry={users.refetch} />;

  const list = users.data || [];
  const needsEntreprise = ["admin", "rh", "employe"].includes(role);
  const isSuperadminTarget = role === ROLES.SUPERADMIN;

  return (
    <View style={s.container}>
      <View style={s.topRow}>
        <Text style={s.muted}>{list.length} utilisateur(s)</Text>
        {canCreateUser && (
          <TouchableOpacity
            style={s.addBtn}
            onPress={() => setModalCreate(true)}
          >
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.addBtnText}>Nouvel utilisateur</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={list}
        keyExtractor={(u) => String(u.id)}
        contentContainerStyle={{ paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={users.isRefetching}
            onRefresh={users.refetch}
          />
        }
        ListEmptyComponent={<EmptyState message="Aucun utilisateur" />}
        renderItem={({ item: u }) => {
          const isDesactive = u.statut === "desactive";
          const isSelf = String(u.id) === String(ctx.user?.id);
          const canManageScope =
            canWriteUsers &&
            ((u.role === ROLES.TECHNICIEN && isSuperadmin) ||
              (["admin", "rh", "employe"].includes(u.role) &&
                Boolean(u.entreprise_id)));

          return (
            <Card>
              <View style={s.cardHeader}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.email}>{u.email}</Text>
                  <Text style={s.muted}>
                    {ROLE_LABELS[u.role] || u.role}
                    {u.entreprise_nom ? ` • ${u.entreprise_nom}` : ""}
                    {["admin", "rh", "employe"].includes(u.role)
                      ? ` • ${u.portee === "sites" ? "Portée : sites" : "Portée : entreprise"}`
                      : ""}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
                  <Badge label={ROLE_LABELS[u.role] || u.role} tone="neutral" />
                  <Badge
                    label={isDesactive ? "Désactivé" : "Actif"}
                    tone={isDesactive ? "danger" : "success"}
                  />
                </View>
              </View>

              {u.role !== ROLES.SUPERADMIN && canWriteUsers && (
                <View style={s.actionsRow}>
                  <TouchableOpacity
                    style={s.actionBtn}
                    onPress={() => openPermissions(u)}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={s.actionText}>Droits</Text>
                  </TouchableOpacity>

                  {canManageScope && (
                    <TouchableOpacity
                      style={s.actionBtn}
                      onPress={() => openScope(u)}
                    >
                      <Ionicons
                        name="location-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text style={s.actionText}>Portée</Text>
                    </TouchableOpacity>
                  )}

                  {!isSelf && (
                    <TouchableOpacity
                      style={[
                        s.actionBtn,
                        {
                          borderColor: isDesactive
                            ? colors.success
                            : colors.danger,
                          backgroundColor: isDesactive ? "#E8F5E9" : "#FDECEA",
                        },
                      ]}
                      onPress={() =>
                        toggleStatutMutation.mutate({
                          id: u.id,
                          statut: isDesactive ? "actif" : "desactive",
                        })
                      }
                    >
                      <Ionicons
                        name="power-outline"
                        size={15}
                        color={isDesactive ? colors.success : colors.danger}
                      />
                      <Text
                        style={[
                          s.actionText,
                          {
                            color: isDesactive ? colors.success : colors.danger,
                          },
                        ]}
                      >
                        {isDesactive ? "Activer" : "Désactiver"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </Card>
          );
        }}
      />

      <Modal
        visible={modalCreate}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setModalCreate(false);
          setShowCreatePwd(false);
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={s.modalBackdrop}>
            <View style={s.modalSheet}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                <Text style={s.modalTitle}>Nouvel utilisateur</Text>
                <TextInput
                  style={s.input}
                  placeholder="Email *"
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
                <View style={s.passwordRow}>
                  <TextInput
                    style={s.passwordInput}
                    placeholder="Mot de passe * (8 caractères min.)"
                    secureTextEntry={!showCreatePwd}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    value={motDePasse}
                    onChangeText={setMotDePasse}
                  />
                  <TouchableOpacity
                    style={s.eyeBtn}
                    onPress={() => setShowCreatePwd((v) => !v)}
                  >
                    <Ionicons
                      name={showCreatePwd ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={s.label}>Rôle</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={s.horizList}
                >
                  {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                    <TouchableOpacity
                      key={k}
                      style={[s.chip, role === k && s.chipActive]}
                      onPress={() => {
                        setRole(k);
                        if (k === ROLES.SUPERADMIN) setEntrepriseId(null);
                      }}
                    >
                      <Text
                        style={[s.chipText, role === k && s.chipTextActive]}
                      >
                        {lbl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {!isSuperadminTarget && (
                  <>
                    <Text style={[s.label, { marginTop: 6 }]}>
                      {needsEntreprise
                        ? "Entreprise * (obligatoire)"
                        : "Entreprise (optionnel)"}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={s.horizList}
                    >
                      {(entreprises.data || []).map((ent) => (
                        <TouchableOpacity
                          key={ent.id}
                          style={[
                            s.chip,
                            entrepriseId === ent.id && s.chipActive,
                          ]}
                          onPress={() =>
                            setEntrepriseId(
                              entrepriseId === ent.id ? null : ent.id,
                            )
                          }
                        >
                          <Text
                            style={[
                              s.chipText,
                              entrepriseId === ent.id && s.chipTextActive,
                            ]}
                          >
                            {ent.nom}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </>
                )}

                <Button
                  title="Créer"
                  loading={createMutation.isPending}
                  onPress={() => {
                    const cleanEmail = email.trim().toLowerCase();
                    const cleanPwd = motDePasse.trim();
                    if (!cleanEmail || cleanPwd.length < 8) {
                      return Alert.alert(
                        "Erreur",
                        "Email et mot de passe (8 caractères min.) requis",
                      );
                    }
                    if (needsEntreprise && !entrepriseId) {
                      return Alert.alert(
                        "Erreur",
                        "Veuillez sélectionner une entreprise pour ce rôle",
                      );
                    }
                    createMutation.mutate({
                      email: cleanEmail,
                      password: cleanPwd,
                      role,
                      entreprise_id: isSuperadminTarget
                        ? undefined
                        : entrepriseId || undefined,
                    });
                  }}
                />
                <TouchableOpacity
                  style={s.closeBtn}
                  onPress={() => {
                    setModalCreate(false);
                    setShowCreatePwd(false);
                  }}
                >
                  <Text style={s.closeBtnText}>Annuler</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={!!permUser}
        animationType="slide"
        transparent
        onRequestClose={() => setPermUser(null)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {permUser && (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                <Text style={s.modalTitle}>Permissions individuelles</Text>
                <Text style={[s.muted, { marginBottom: 12 }]}>
                  {permUser.email} (
                  {ROLE_LABELS[permUser.role] || permUser.role})
                </Text>

                {permLoading ? (
                  <Loading />
                ) : (
                  Object.values(PERMISSIONS).map((code) => {
                    const entry = permMap[code] || {
                      niveau: 0,
                      source: "role",
                    };
                    const isOverride = entry.source === "override";
                    return (
                      <View key={code} style={s.permRow}>
                        <View style={{ flex: 1, minWidth: 0, marginRight: 6 }}>
                          <Text style={s.permLabel}>
                            {PERM_LABELS[code] || code}
                          </Text>
                          <Text
                            style={[
                              s.sourceHint,
                              isOverride && { color: colors.warning },
                            ]}
                          >
                            {isOverride ? "Surcharge" : "Rôle"}
                          </Text>
                        </View>
                        <View style={[s.rowGap, { flexShrink: 0 }]}>
                          {isOverride && (
                            <TouchableOpacity
                              style={s.resetBtn}
                              onPress={() =>
                                resetPermMutation.mutate({
                                  id: permUser.id,
                                  permission: code,
                                })
                              }
                            >
                              <Ionicons
                                name="refresh"
                                size={14}
                                color={colors.textMuted}
                              />
                            </TouchableOpacity>
                          )}
                          {[
                            [NIVEAU.AUCUN, "0"],
                            [NIVEAU.LECTURE, "1"],
                            [NIVEAU.ECRITURE, "2"],
                          ].map(([lvl, txt]) => (
                            <TouchableOpacity
                              key={lvl}
                              style={[
                                s.lvlBtn,
                                entry.niveau === lvl && s.chipActive,
                              ]}
                              onPress={() =>
                                setPermMap((p) => ({
                                  ...p,
                                  [code]: { niveau: lvl, source: "override" },
                                }))
                              }
                            >
                              <Text
                                style={[
                                  s.chipText,
                                  entry.niveau === lvl && s.chipTextActive,
                                ]}
                              >
                                {txt}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    );
                  })
                )}

                <Button
                  title="Enregistrer les droits"
                  loading={savePermsMutation.isPending}
                  disabled={permLoading}
                  style={{ marginTop: 16 }}
                  onPress={() =>
                    savePermsMutation.mutate({
                      id: permUser.id,
                      currentMap: permMap,
                      originalMap: initialPermMap,
                    })
                  }
                />
                <TouchableOpacity
                  style={s.closeBtn}
                  onPress={() => setPermUser(null)}
                >
                  <Text style={s.closeBtnText}>Fermer</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!scopeUser}
        animationType="slide"
        transparent
        onRequestClose={() => setScopeUser(null)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            {scopeUser && (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                <Text style={s.modalTitle}>
                  {scopeUser.role === ROLES.TECHNICIEN
                    ? "Entreprises confiées"
                    : "Sites autorisés (portée)"}
                </Text>
                <Text style={[s.muted, { marginBottom: 12 }]}>
                  {scopeUser.email} •{" "}
                  {scopeUser.role === ROLES.TECHNICIEN
                    ? "Entreprises accessibles au technicien"
                    : "Aucun site = accès à toute l'entreprise"}
                </Text>

                {scopeUser.role === ROLES.TECHNICIEN ? (
                  (entreprises.data || []).length === 0 ? (
                    <EmptyState message="Aucune entreprise disponible" />
                  ) : (
                    (entreprises.data || []).map((ent) => {
                      const checked = selectedScopeIds.includes(String(ent.id));
                      return (
                        <TouchableOpacity
                          key={ent.id}
                          style={[s.scopeRow, checked && s.scopeRowActive]}
                          onPress={() => toggleScopeId(ent.id)}
                        >
                          <Text
                            style={[
                              s.scopeRowText,
                              checked && { color: colors.primary },
                            ]}
                          >
                            {checked ? "✓ " : ""}
                            {ent.nom}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  )
                ) : scopeSitesQuery.isLoading ? (
                  <Loading />
                ) : (scopeSitesQuery.data || []).length === 0 ? (
                  <EmptyState message="Aucun site actif pour cette entreprise" />
                ) : (
                  (scopeSitesQuery.data || []).map((st) => {
                    const checked = selectedScopeIds.includes(String(st.id));
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[s.scopeRow, checked && s.scopeRowActive]}
                        onPress={() => toggleScopeId(st.id)}
                      >
                        <Text
                          style={[
                            s.scopeRowText,
                            checked && { color: colors.primary },
                          ]}
                        >
                          {checked ? "✓ " : ""}
                          {st.nom}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}

                <Button
                  title="Enregistrer la portée"
                  loading={saveScopeMutation.isPending}
                  style={{ marginTop: 14 }}
                  onPress={() =>
                    saveScopeMutation.mutate({
                      userObj: scopeUser,
                      ids: selectedScopeIds,
                    })
                  }
                />
                <TouchableOpacity
                  style={s.closeBtn}
                  onPress={() => setScopeUser(null)}
                >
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
  container: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  addBtnText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  email: { fontSize: 15, fontWeight: "700", color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  actionBtn: {
    flexGrow: 1,
    minWidth: "30%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { fontSize: 13, fontWeight: "600", color: colors.text },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === "android" ? 28 : 20,
    maxHeight: "90%",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1a237e",
    marginBottom: 12,
    textAlign: "center",
  },
  input: {
    backgroundColor: "#f9f9f9",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9f9f9",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginBottom: 10,
  },
  passwordInput: {
    flex: 1,
    padding: 12,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
    marginBottom: 6,
  },
  horizList: { marginBottom: 10, flexGrow: 0 },
  rowGap: { flexDirection: "row", gap: 5, alignItems: "center" },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.text },
  chipTextActive: { color: "#fff" },
  permRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  permLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  sourceHint: { fontSize: 11, color: colors.textMuted },
  resetBtn: {
    padding: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lvlBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtn: { padding: 14, alignItems: "center" },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: "700" },
  scopeRow: {
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
    marginBottom: 8,
  },
  scopeRowActive: {
    borderColor: colors.primary,
    backgroundColor: "#EEF4FF",
  },
  scopeRowText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
});
