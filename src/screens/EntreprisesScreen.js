// src/screens/EntreprisesScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getEntreprises, createEntreprise } from "../services/entreprises";

export default function EntreprisesScreen({ navigation }) {
  const [entreprises, setEntreprises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [token, setToken] = useState(null);
  const [nom, setNom] = useState("");
  const [adresse, setAdresse] = useState("");
  const [telephone, setTelephone] = useState("");
  const [contact, setContact] = useState("");

  useEffect(() => {
    const init = async () => {
      const t = await AsyncStorage.getItem("@TalentSphere:token");
      setToken(t);
      chargerEntreprises(t);
    };
    init();
  }, []);

  const chargerEntreprises = async (t) => {
    setLoading(true);
    try {
      const data = await getEntreprises(t);
      setEntreprises(data);
    } catch (error) {
      Alert.alert("Erreur", "Impossible de charger les entreprises");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!nom) return Alert.alert("Erreur", "Le nom est obligatoire");
    setSaving(true);
    try {
      await createEntreprise({ nom, adresse, telephone, contact }, token);
      Alert.alert("Succès", "Entreprise créée !");
      setModalVisible(false);
      setNom("");
      setAdresse("");
      setTelephone("");
      setContact("");
      chargerEntreprises(token);
    } catch (error) {
      Alert.alert(
        "Erreur",
        error.response?.data?.error || "Erreur de création",
      );
    } finally {
      setSaving(false);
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Entreprises</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={entreprises}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              navigation.navigate("EntrepriseDetail", { entrepriseId: item.id })
            }
          >
            <Text style={styles.cardTitle}>{item.nom}</Text>
            <Text style={styles.cardSubtitle}>
              {item.adresse || "Adresse non renseignée"}
            </Text>
            {item.telephone && (
              <Text style={styles.cardInfo}>📞 {item.telephone}</Text>
            )}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Aucune entreprise. Cliquez sur + pour en créer une.
          </Text>
        }
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>Nouvelle Entreprise</Text>
              <Text style={styles.label}>Nom *</Text>
              <TextInput
                style={styles.input}
                value={nom}
                onChangeText={setNom}
                placeholder="Ex: TalentSphere SARL"
              />
              <Text style={styles.label}>Adresse</Text>
              <TextInput
                style={styles.input}
                value={adresse}
                onChangeText={setAdresse}
                placeholder="Ex: Ouagadougou"
              />
              <Text style={styles.label}>Téléphone</Text>
              <TextInput
                style={styles.input}
                value={telephone}
                onChangeText={setTelephone}
                placeholder="Ex: +226 70 00 00 00"
                keyboardType="phone-pad"
              />
              <Text style={styles.label}>Contact (email)</Text>
              <TextInput
                style={styles.input}
                value={contact}
                onChangeText={setContact}
                placeholder="Ex: contact@entreprise.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[styles.saveButton, saving && { opacity: 0.5 }]}
                onPress={handleCreate}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Créer l'entreprise</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5", padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  title: { fontSize: 24, fontWeight: "bold", color: "#1a237e" },
  addButton: {
    backgroundColor: "#1a237e",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: { color: "#fff", fontSize: 24, fontWeight: "bold" },
  card: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 2,
  },
  cardTitle: { fontSize: 18, fontWeight: "bold", color: "#333" },
  cardSubtitle: { fontSize: 14, color: "#888", marginTop: 4 },
  cardInfo: { fontSize: 13, color: "#555", marginTop: 6 },
  empty: { textAlign: "center", color: "#999", marginTop: 30 },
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
  label: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#666",
    marginTop: 12,
    marginBottom: 4,
  },
  input: {
    backgroundColor: "#f9f9f9",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  saveButton: {
    backgroundColor: "#1a237e",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  saveButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  cancelButton: { padding: 15, alignItems: "center", marginTop: 5 },
  cancelButtonText: { color: "#d32f2f", fontSize: 16, fontWeight: "bold" },
});
