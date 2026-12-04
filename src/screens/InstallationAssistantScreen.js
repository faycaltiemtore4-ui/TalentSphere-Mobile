// src/screens/InstallationAssistantScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  Clipboard,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../services/api";
import { getEntreprises, getSites, createSite } from "../services/entreprises";

export default function InstallationAssistantScreen({ route, navigation }) {
  const { entrepriseId: initialEntrepriseId } = route.params || {};

  // Étape courante : 1, 2, 3 ou 4
  const [step, setStep] = useState(1);

  // Données
  const [token, setToken] = useState(null);
  const [entreprises, setEntreprises] = useState([]);
  const [selectedEntreprise, setSelectedEntreprise] = useState(
    initialEntrepriseId || null,
  );
  const [sites, setSites] = useState([]);
  const [selectedSite, setSelectedSite] = useState(null);
  const [departements, setDepartements] = useState([]);
  const [selectedDepartement, setSelectedDepartement] = useState(null);
  const [generatedCode, setGeneratedCode] = useState(null);

  // Modales de création
  const [modalSiteVisible, setModalSiteVisible] = useState(false);
  const [modalDeptVisible, setModalDeptVisible] = useState(false);
  const [nomSite, setNomSite] = useState("");
  const [adresseSite, setAdresseSite] = useState("");
  const [nomDept, setNomDept] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Initialisation
  useEffect(() => {
    const init = async () => {
      const t = await AsyncStorage.getItem("@TalentSphere:token");
      setToken(t);
      try {
        const data = await getEntreprises(t);
        setEntreprises(data);
        if (initialEntrepriseId) {
          // Si on a déjà un entrepriseId, on saute à l'étape 2
          const sitesData = await getSites(initialEntrepriseId, t);
          setSites(sitesData);
          setStep(2);
        }
      } catch (error) {
        Alert.alert("Erreur", "Impossible de charger les données");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // Quand on choisit une entreprise
  const handleSelectEntreprise = async (id) => {
    setSelectedEntreprise(id);
    setSelectedSite(null);
    setSelectedDepartement(null);
    setLoading(true);
    try {
      const sitesData = await getSites(id, token);
      setSites(sitesData);
      setStep(2);
    } catch (error) {
      Alert.alert("Erreur", "Impossible de charger les sites");
    } finally {
      setLoading(false);
    }
  };

  // Création d'un site
  const handleCreateSite = async () => {
    if (!nomSite.trim())
      return Alert.alert("Erreur", "Le nom du site est requis");
    setSaving(true);
    try {
      await createSite(
        {
          entreprise_id: selectedEntreprise,
          nom: nomSite,
          adresse: adresseSite,
        },
        token,
      );
      const sitesData = await getSites(selectedEntreprise, token);
      setSites(sitesData);
      setModalSiteVisible(false);
      setNomSite("");
      setAdresseSite("");
    } catch (error) {
      Alert.alert("Erreur", "Impossible de créer le site");
    } finally {
      setSaving(false);
    }
  };

  // Charger les départements d'un site
  const handleSelectSite = async (siteId) => {
    setSelectedSite(siteId);
    setSelectedDepartement(null);
    setLoading(true);
    try {
      const response = await api.get(`/departements?site_id=${siteId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDepartements(response.data);
      setStep(3);
    } catch (error) {
      Alert.alert("Erreur", "Impossible de charger les départements");
    } finally {
      setLoading(false);
    }
  };

  // Création d'un département
  const handleCreateDept = async () => {
    if (!nomDept.trim())
      return Alert.alert("Erreur", "Le nom du département est requis");
    setSaving(true);
    try {
      await api.post(
        "/departements",
        { site_id: selectedSite, nom: nomDept },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const response = await api.get(`/departements?site_id=${selectedSite}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDepartements(response.data);
      setModalDeptVisible(false);
      setNomDept("");
    } catch (error) {
      Alert.alert("Erreur", "Impossible de créer le département");
    } finally {
      setSaving(false);
    }
  };

  // Générer le code BIOS
  const handleGenerateCode = async (deptId) => {
    setSelectedDepartement(deptId);
    setLoading(true);
    try {
      const response = await api.post(
        "/pointeuses",
        { departement_id: deptId, nom: "Pointeuse" },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setGeneratedCode(response.data);
      setStep(4);
    } catch (error) {
      Alert.alert(
        "Erreur",
        error.response?.data?.error || "Impossible de générer le code",
      );
    } finally {
      setLoading(false);
    }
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
      {/* Fil d'Ariane */}
      <View style={styles.breadcrumb}>
        {[1, 2, 3, 4].map((s) => (
          <View
            key={s}
            style={[styles.stepCircle, step >= s && styles.stepCircleActive]}
          >
            <Text style={[styles.stepText, step >= s && styles.stepTextActive]}>
              {s}
            </Text>
          </View>
        ))}
      </View>

      {/* Étape 1 : Entreprise */}
      {step === 1 && (
        <View>
          <Text style={styles.title}>1. Choisir l'entreprise</Text>
          {entreprises.map((ent) => (
            <TouchableOpacity
              key={ent.id}
              style={[
                styles.card,
                selectedEntreprise === ent.id && styles.cardSelected,
              ]}
              onPress={() => handleSelectEntreprise(ent.id)}
            >
              <Text style={styles.cardTitle}>{ent.nom}</Text>
              <Text style={styles.cardSubtitle}>
                {ent.adresse || "Adresse non renseignée"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Étape 2 : Site */}
      {step === 2 && (
        <View>
          <TouchableOpacity
            onPress={() => setStep(1)}
            style={styles.backButton}
          >
            <Text style={styles.backText}>← Retour</Text>
          </TouchableOpacity>
          <Text style={styles.title}>2. Choisir le site</Text>
          {sites.map((site) => (
            <TouchableOpacity
              key={site.id}
              style={[
                styles.card,
                selectedSite === site.id && styles.cardSelected,
              ]}
              onPress={() => handleSelectSite(site.id)}
            >
              <Text style={styles.cardTitle}>{site.nom}</Text>
              <Text style={styles.cardSubtitle}>
                {site.adresse || "Adresse non renseignée"}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalSiteVisible(true)}
          >
            <Text style={styles.addButtonText}>+ Créer un site</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Étape 3 : Département */}
      {step === 3 && (
        <View>
          <TouchableOpacity
            onPress={() => setStep(2)}
            style={styles.backButton}
          >
            <Text style={styles.backText}>← Retour</Text>
          </TouchableOpacity>
          <Text style={styles.title}>3. Choisir le département</Text>
          {departements.map((dept) => (
            <TouchableOpacity
              key={dept.id}
              style={[
                styles.card,
                selectedDepartement === dept.id && styles.cardSelected,
              ]}
              onPress={() => handleGenerateCode(dept.id)}
            >
              <Text style={styles.cardTitle}>{dept.nom}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalDeptVisible(true)}
          >
            <Text style={styles.addButtonText}>+ Créer un département</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Étape 4 : Code BIOS */}
      {step === 4 && generatedCode && (
        <View style={styles.codeContainer}>
          <Text style={styles.title}>4. Code BIOS généré</Text>
          <Text style={styles.codeLabel}>Code de la pointeuse :</Text>
          <Text style={styles.codeValue}>{generatedCode.serial}</Text>
          <TouchableOpacity
            style={styles.copyButton}
            onPress={() => {
              Clipboard.setString(generatedCode.serial);
              Alert.alert(
                "Copié !",
                "Le code BIOS a été copié dans le presse-papiers.",
              );
            }}
          >
            <Text style={styles.copyButtonText}>📋 Copier le code</Text>
          </TouchableOpacity>

          <View style={styles.instructions}>
            <Text style={styles.instructionsTitle}>Instructions :</Text>
            <Text style={styles.instructionsText}>
              1. Allumez la pointeuse.{"\n"}
              2. Connectez-vous au Wi-Fi "presense-fp".{"\n"}
              3. Ouvrez le portail sur 192.168.4.1.{"\n"}
              4. Saisissez le code BIOS : {generatedCode.serial}.{"\n"}
              5. Remplissez le Wi-Fi et l'accès MQTT.{"\n"}
              6. La pointeuse se connectera automatiquement.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.doneButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.doneButtonText}>✅ Terminer</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Modale création site */}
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

      {/* Modale création département */}
      <Modal visible={modalDeptVisible} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nouveau Département</Text>
            <TextInput
              style={styles.input}
              placeholder="Nom du département *"
              value={nomDept}
              onChangeText={setNomDept}
            />
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleCreateDept}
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
              onPress={() => setModalDeptVisible(false)}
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
  breadcrumb: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 20,
  },
  stepCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#ddd",
    justifyContent: "center",
    alignItems: "center",
  },
  stepCircleActive: { backgroundColor: "#1a237e" },
  stepText: { color: "#888", fontWeight: "bold" },
  stepTextActive: { color: "#fff" },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1a237e",
    marginBottom: 15,
  },
  card: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: "transparent",
  },
  cardSelected: { borderColor: "#1a237e" },
  cardTitle: { fontSize: 16, fontWeight: "600", color: "#333" },
  cardSubtitle: { fontSize: 13, color: "#888", marginTop: 4 },
  backButton: { marginBottom: 10 },
  backText: { fontSize: 16, color: "#1a237e", fontWeight: "bold" },
  addButton: {
    backgroundColor: "#2e7d32",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  addButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  codeContainer: { backgroundColor: "#fff", padding: 20, borderRadius: 12 },
  codeLabel: { fontSize: 14, color: "#666", marginBottom: 10 },
  codeValue: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#1a237e",
    textAlign: "center",
    marginVertical: 15,
    letterSpacing: 2,
  },
  copyButton: {
    backgroundColor: "#1a237e",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  copyButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  instructions: {
    marginTop: 20,
    backgroundColor: "#f5f5f5",
    padding: 15,
    borderRadius: 8,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  instructionsText: { fontSize: 14, color: "#555", lineHeight: 22 },
  doneButton: {
    backgroundColor: "#2e7d32",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  doneButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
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
