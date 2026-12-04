import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Switch,
  TextInput,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getEntreprise,
  getSites,
  createSite,
  getModulesEntreprise,
  activerModule,
  desactiverModule,
  updateEntreprise,
  archiveEntreprise,
} from "../services/entreprises";

export default function EntrepriseDetailScreen({ route, navigation }) {
  const { entrepriseId } = route.params;
  const [token, setToken] = useState(null);
  const [entreprise, setEntreprise] = useState(null);
  const [sites, setSites] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalSiteVisible, setModalSiteVisible] = useState(false);
  const [modalEditVisible, setModalEditVisible] = useState(false);
  const [nomSite, setNomSite] = useState("");
  const [adresseSite, setAdresseSite] = useState("");
  const [nomEntreprise, setNomEntreprise] = useState("");
  const [adresseEntreprise, setAdresseEntreprise] = useState("");
  const [telephoneEntreprise, setTelephoneEntreprise] = useState("");
  const [contactEntreprise, setContactEntreprise] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const init = async () => {
      const t = await AsyncStorage.getItem("@TalentSphere:token");
      setToken(t);
      await chargerDonnees(t);
    };
    init();
  }, []);

  const chargerDonnees = async (t) => {
    setLoading(true);
    try {
      const [ent, sitesData, modulesData] = await Promise.all([
        getEntreprise(entrepriseId, t),
        getSites(entrepriseId, t),
        getModulesEntreprise(entrepriseId, t),
      ]);
      setEntreprise(ent);
      setSites(sitesData);
      setModules(modulesData.catalogue || []);
      setNomEntreprise(ent.nom || "");
      setAdresseEntreprise(ent.adresse || "");
      setTelephoneEntreprise(ent.telephone || "");
      setContactEntreprise(ent.contact || "");
    } catch (error) {
      Alert.alert("Erreur", "Impossible de charger les données");
    } finally {
      setLoading(false);
    }
  };

  const toggleModule = async (moduleCode, isActive) => {
    try {
      if (isActive) {
        await desactiverModule(entrepriseId, moduleCode, token);
      } else {
        await activerModule(entrepriseId, moduleCode, token);
      }
      setModules(
        modules.map((m) =>
          m.code === moduleCode ? { ...m, active: !isActive } : m,
        ),
      );
    } catch (error) {
      Alert.alert("Erreur", "Impossible de modifier le module");
    }
  };

  const handleCreateSite = async () => {
    if (!nomSite.trim())
      return Alert.alert("Erreur", "Le nom du site est requis");
    setSaving(true);
    try {
      await createSite(
        {
          entreprise_id: entrepriseId,
          nom: nomSite,
          adresse: adresseSite,
        },
        token,
      );
      Alert.alert("Succès", "Site créé !");
      setModalSiteVisible(false);
      setNomSite("");
      setAdresseSite("");
      await chargerDonnees(token);
    } catch (error) {
      Alert.alert(
        "Erreur",
        error.response?.data?.error || "Erreur de création",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEntreprise = async () => {
    setSaving(true);
    try {
      await updateEntreprise(
        entrepriseId,
        {
          nom: nomEntreprise,
          adresse: adresseEntreprise,
          telephone: telephoneEntreprise,
          contact: contactEntreprise,
        },
        token,
      );
      Alert.alert("Succès", "Entreprise mise à jour !");
      setModalEditVisible(false);
      await chargerDonnees(token);
    } catch (error) {
      Alert.alert(
        "Erreur",
        error.response?.data?.error || "Erreur de mise à jour",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = () => {
    Alert.alert(
      "Archiver l'entreprise",
      `Voulez-vous vraiment archiver "${entreprise.nom}" ? Elle ne sera plus visible dans la liste.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Archiver",
          style: "destructive",
          onPress: async () => {
            try {
              await archiveEntreprise(entrepriseId, token);
              Alert.alert("Succès", "Entreprise archivée");
              navigation.goBack();
            } catch (error) {
              Alert.alert("Erreur", "Impossible d'archiver");
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a237e" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
      >
        <Text style={styles.backText}>← Retour</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{entreprise.nom}</Text>
      {entreprise.adresse && (
        <Text style={styles.subtitle}>{entreprise.adresse}</Text>
      )}
      {entreprise.telephone && (
        <Text style={styles.info}>📞 {entreprise.telephone}</Text>
      )}
      {entreprise.contact && (
        <Text style={styles.info}>✉️ {entreprise.contact}</Text>
      )}
      <Text style={styles.info}>
        📅 Créée le : {new Date(entreprise.cree_le).toLocaleDateString()}
      </Text>

      {/* Compteurs */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {entreprise.compteurs?.sites || 0}
          </Text>
          <Text style={styles.statLabel}>Sites</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {entreprise.compteurs?.employes || 0}
          </Text>
          <Text style={styles.statLabel}>Employés</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {entreprise.compteurs?.pointeuses || 0}
          </Text>
          <Text style={styles.statLabel}>Pointeuses</Text>
        </View>
      </View>

      {/* Boutons d'action */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => setModalEditVisible(true)}
        >
          <Text style={styles.actionText}>✏️ Modifier</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: "#d32f2f" }]}
          onPress={handleArchive}
        >
          <Text style={styles.actionText}>🗑️ Archiver</Text>
        </TouchableOpacity>
      </View>

      {/* Assistant d'installation */}
      <TouchableOpacity
        style={styles.installButton}
        onPress={() =>
          navigation.navigate("InstallationAssistant", { entrepriseId })
        }
      >
        <Text style={styles.installText}>🔧 Installer une pointeuse</Text>
      </TouchableOpacity>

      {/* Sites */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Sites ({sites.length})</Text>
        <TouchableOpacity onPress={() => setModalSiteVisible(true)}>
          <Text style={styles.addLink}>+ Ajouter</Text>
        </TouchableOpacity>
      </View>
      {sites.length === 0 ? (
        <Text style={styles.empty}>Aucun site pour cette entreprise</Text>
      ) : (
        sites.map((site) => (
          <View key={site.id} style={styles.itemCard}>
            <Text style={styles.itemName}>{site.nom}</Text>
            <Text style={styles.itemMuted}>
              {site.adresse || "Adresse non renseignée"}
            </Text>
          </View>
        ))
      )}

      {/* Modules */}
      <Text style={styles.sectionTitle}>Modules</Text>
      {modules.map((mod) => (
        <View key={mod.code} style={styles.moduleCard}>
          <View style={styles.moduleInfo}>
            <Text style={styles.moduleName}>{mod.nom}</Text>
            <Text style={styles.moduleDesc}>{mod.description}</Text>
          </View>
          <Switch
            value={mod.active}
            onValueChange={() => toggleModule(mod.code, mod.active)}
            trackColor={{ false: "#ccc", true: "#1a237e" }}
            thumbColor={mod.active ? "#fff" : "#f4f3f4"}
          />
        </View>
      ))}

      {/* Modal Ajout Site */}
      <Modal visible={modalSiteVisible} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nouveau Site</Text>
            <TextInput
              style={styles.input}
              placeholder="Nom du site *"
              value={nomSite}
              onChangeText={setNomSite}
            />
            <TextInput
              style={styles.input}
              placeholder="Adresse"
              value={adresseSite}
              onChangeText={setAdresseSite}
            />
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleCreateSite}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Créer</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setModalSiteVisible(false)}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Modification Entreprise */}
      <Modal visible={modalEditVisible} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Modifier l'entreprise</Text>
            <TextInput
              style={styles.input}
              placeholder="Nom"
              value={nomEntreprise}
              onChangeText={setNomEntreprise}
            />
            <TextInput
              style={styles.input}
              placeholder="Adresse"
              value={adresseEntreprise}
              onChangeText={setAdresseEntreprise}
            />
            <TextInput
              style={styles.input}
              placeholder="Téléphone"
              value={telephoneEntreprise}
              onChangeText={setTelephoneEntreprise}
            />
            <TextInput
              style={styles.input}
              placeholder="Contact"
              value={contactEntreprise}
              onChangeText={setContactEntreprise}
            />
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleUpdateEntreprise}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Enregistrer</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setModalEditVisible(false)}
            >
              <Text style={styles.cancelButtonText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5", padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  backButton: { marginBottom: 10 },
  backText: { fontSize: 16, color: "#1a237e", fontWeight: "bold" },
  title: { fontSize: 26, fontWeight: "bold", color: "#1a237e" },
  subtitle: { fontSize: 14, color: "#666", marginTop: 4 },
  info: { fontSize: 14, color: "#555", marginTop: 4 },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginVertical: 20,
  },
  statCard: {
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 12,
    flex: 1,
    marginHorizontal: 4,
  },
  statNumber: { fontSize: 24, fontWeight: "bold", color: "#1a237e" },
  statLabel: { fontSize: 12, color: "#888" },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  actionButton: {
    backgroundColor: "#1a237e",
    padding: 12,
    borderRadius: 8,
    flex: 0.48,
  },
  actionText: { color: "#fff", textAlign: "center", fontWeight: "bold" },
  installButton: {
    backgroundColor: "#2e7d32",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 20,
  },
  installText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: "bold", color: "#333" },
  addLink: { fontSize: 14, color: "#1a237e", fontWeight: "bold" },
  itemCard: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
  },
  itemName: { fontSize: 16, fontWeight: "600", color: "#333" },
  itemMuted: { fontSize: 13, color: "#888", marginTop: 2 },
  moduleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
  },
  moduleInfo: { flex: 1, marginRight: 10 },
  moduleName: { fontSize: 16, fontWeight: "600", color: "#333" },
  moduleDesc: { fontSize: 12, color: "#888", marginTop: 2 },
  empty: {
    textAlign: "center",
    color: "#999",
    marginTop: 10,
    marginBottom: 20,
  },
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "90%",
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1a237e",
    marginBottom: 20,
    textAlign: "center",
  },
  input: {
    backgroundColor: "#f9f9f9",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 10,
  },
  saveButton: {
    backgroundColor: "#1a237e",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  saveButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  cancelButton: { padding: 15, alignItems: "center" },
  cancelButtonText: { color: "#d32f2f", fontSize: 16, fontWeight: "bold" },
});
