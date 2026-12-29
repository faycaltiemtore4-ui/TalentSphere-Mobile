// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // ==========================================================
    // Dette de migration React Hooks v6 (SDK 58) — règles nouvelles
    // passées d'erreur à warning le 2026-12-27 pour ne pas bloquer
    // le lint/CI sur du code écrit avant leur introduction.
    // PLAN DE REMONTÉE EN PUISSANCE (corriger fichier par fichier,
    // avec tests, puis repasser en 'error') :
    //  1. react-hooks/purity        (1 occurrence — NotificationsScreen)
    //  2. react-hooks/refs          (~9 — SignaturePad, QrCameraScannerModal, LiveActivityMonitor)
    //  3. react-hooks/set-state-in-effect (~30 — motifs de chargement de
    //     données ; cible : TanStack Query déjà présent dans le projet)
    // Vérifier l'état courant : `npx eslint src -f json` puis compter
    // les messages par ruleId. Ne PAS supprimer ce bloc avant d'avoir
    // ramené les trois règles à zéro occurrence.
    // ==========================================================
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
    },
  },
]);
