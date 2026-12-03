import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useAuth } from "../../../hooks/useAuth";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/spacing";

export default function MoreScreen() {
  const { user, logout } = useAuth();
  return (
    <View style={s.container}>
      <Text style={s.label}>Connecté en tant que</Text>
      <Text style={s.value}>{user?.email}</Text>
      <Text style={s.label}>Rôle</Text>
      <Text style={s.value}>{user?.role}</Text>
      <TouchableOpacity
        style={s.button}
        onPress={() => logout({ remote: true })}
      >
        <Text style={s.buttonText}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  label: { color: colors.textMuted, marginTop: spacing.md },
  value: { fontSize: 16, fontWeight: "600", color: colors.text },
  button: {
    marginTop: spacing.xl,
    backgroundColor: colors.danger,
    padding: 14,
    borderRadius: radius.md,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
});
