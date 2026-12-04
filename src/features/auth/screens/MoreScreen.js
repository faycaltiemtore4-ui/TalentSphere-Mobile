import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  StyleSheet,
  View,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../hooks/useAuth';
import { useScope } from '../../../hooks/useScope';
import client from '../../../services/http/client';
import { ROLES, ROLE_LABELS } from '../../../config/roles';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import { colors } from '../../../theme/colors';
import { spacing, radius } from '../../../theme/spacing';

export default function MoreScreen({ onOpenNotifications }) {
  const { user, logout } = useAuth();
  const { isGlobal, portee, siteIds, entrepriseIds } = useScope();

  const [pwdOpen, setPwdOpen] = useState(false);
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  let perimetre = 'Toute votre entreprise';
  if (isGlobal) perimetre = 'Toutes les entreprises';
  else if (user?.role === ROLES.TECHNICIEN) perimetre = `${entrepriseIds.length} entreprise(s) confiée(s)`;
  else if (portee === 'sites') perimetre = `${siteIds.length} site(s) autorisé(s)`;

  const handleChangePassword = async () => {
    if (!oldPwd || !newPwd) {
      return Alert.alert('Erreur', 'Ancien et nouveau mot de passe requis');
    }
    if (newPwd.length < 8) {
      return Alert.alert('Erreur', 'Le nouveau mot de passe doit contenir au moins 8 caractères');
    }
    if (newPwd !== confirmPwd) {
      return Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
    }
    setSavingPwd(true);
    try {
      await client.put('/api/auth/change-password', {
        old_password: oldPwd,
        new_password: newPwd,
      });
      setPwdOpen(false);
      setOldPwd('');
      setNewPwd('');
      setConfirmPwd('');
      Alert.alert('Succès', 'Mot de passe mis à jour');
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible de changer le mot de passe');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <ScrollView style={s.container}>
      <Card>
        <Text style={s.label}>Connecté en tant que</Text>
        <Text style={s.value}>{user?.email}</Text>
        <View style={s.metaRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Rôle</Text>
            <Text style={s.metaVal}>{ROLE_LABELS[user?.role] || user?.role}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Périmètre</Text>
            <Text style={s.metaVal}>{perimetre}</Text>
          </View>
        </View>
      </Card>

      {onOpenNotifications && (
        <TouchableOpacity onPress={onOpenNotifications}>
          <Card style={s.menuCard}>
            <View style={s.row}>
              <View style={s.leftRow}>
                <Ionicons name="notifications-outline" size={18} color={colors.primary} />
                <Text style={s.item}>Notifications & Alertes</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </Card>
        </TouchableOpacity>
      )}

      <TouchableOpacity onPress={() => setPwdOpen(true)}>
        <Card style={s.menuCard}>
          <View style={s.row}>
            <View style={s.leftRow}>
              <Ionicons name="key-outline" size={18} color={colors.textMuted} />
              <Text style={s.item}>Changer mon mot de passe</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </View>
        </Card>
      </TouchableOpacity>

      <Button
        title="Se déconnecter"
        variant="danger"
        onPress={() => logout({ remote: true })}
        style={{ marginTop: spacing.md, marginBottom: spacing.xl }}
      />

      <Modal visible={pwdOpen} animationType="slide" transparent>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Changer mon mot de passe</Text>
            <TextInput
              style={s.input}
              placeholder="Ancien mot de passe *"
              secureTextEntry
              value={oldPwd}
              onChangeText={setOldPwd}
            />
            <TextInput
              style={s.input}
              placeholder="Nouveau mot de passe * (8 caractères min.)"
              secureTextEntry
              value={newPwd}
              onChangeText={setNewPwd}
            />
            <TextInput
              style={s.input}
              placeholder="Confirmer le nouveau mot de passe *"
              secureTextEntry
              value={confirmPwd}
              onChangeText={setConfirmPwd}
            />
            <Button
              title="Mettre à jour"
              loading={savingPwd}
              onPress={handleChangePassword}
            />
            <TouchableOpacity style={s.closeBtn} onPress={() => setPwdOpen(false)}>
              <Text style={s.closeBtnText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  label: { color: colors.textMuted, fontSize: 12 },
  value: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  metaVal: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 2 },
  menuCard: { marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  item: { fontSize: 15, fontWeight: '500', color: colors.text },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalTitle: { fontSize: 19, fontWeight: '700', color: '#1a237e', marginBottom: 14, textAlign: 'center' },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  closeBtn: { padding: 14, alignItems: 'center' },
  closeBtnText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});
