# TalentSphere-Mobile

Application mobile **TalentSphere** (Expo / React Native) : gestion
multi-entreprises, sites, employés, pointeuses biométriques, pointages
(biométrie, QR, téléphone), plannings, rapports et notifications push.
Version actuelle : **1.1.3** (voir `app.json`).

Fonctionne en complément de :
- `Pointeuse-Backend` (API Express + MQTT + Turso) — le serveur métier
- `TalentSphere-Desktop` (web + Electron) — le client ordinateur

## Stack

- **Expo SDK 58** / React Native 0.88 / React 19
- **React Navigation** (bottom tabs + native stack)
- **TanStack Query** + **axios** (données serveur)
- **expo-notifications** (push), **expo-camera** (scan QR), **expo-location**
  (pointage géolocalisé), **expo-secure-store** (jetons), **expo-updates** (OTA)
- **Vitest** (tests), **ESLint 9** (lint), TypeScript

## Installation

```bash
npm install
```

## Lancer en développement

```bash
npm start            # expo start (Dev Server)
npm run android      # app sur Android (device/émulateur)
npm run ios          # app sur iOS
npm run web          # version web (react-native-web)
```

## Qualité

```bash
npm run lint         # expo lint
npm test             # vitest run (tests unitaires)
npm run test:watch   # vitest en mode surveillance
```

## Builds et mises à jour (EAS)

Voir [`README-EXPO.md`](README-EXPO.md) pour le guide complet. Résumé :

```bash
npm run build:android:apk    # APK de test (profil preview)
npm run build:android:aab    # AAB pour Google Play (profil production)
npm run build:ios:preview    # iOS distribution interne
npm run build:ios:prod       # iOS TestFlight / App Store
npm run update:preview "Message"   # mise à jour OTA sur les builds preview
npm run update:prod "Message"      # mise à jour OTA production
```

Prérequis EAS (une seule fois) : `npm install -g eas-cli` puis `eas login`.
Si vous modifiez le nom, l'icône ou un module natif dans `app.json`, un
`eas build` complet est nécessaire (les OTA ne couvrent que le JS).

## Architecture

```
App.js / index.js     point d'entrée Expo
src/
  bootstrap/          initialisation au démarrage
  navigation/         AppNavigator (menu dynamique selon rôle/permissions)
  features/           un dossier par domaine métier, avec api.js + screens/
    admin/            équipements (EquipementsScreen)
    auth/             login, onboarding, splash, menu « Plus »
    dashboard/        tableau de bord + super-admin
    employes/         gestion des employés
    entreprises/      multi-entreprises (api + hooks)
    modules/          modules QR, RFID, pointage téléphone
    notifications/    notifications push
    organisation/     sites et départements
    planning/         plannings
    pointages/        historique des pointages
    pointeuses/       pointeuses biométriques (appairage, empreintes)
    rapports/         rapports et exports
    techniciens/      espace technicien / installations
    utilisateurs/     gestion des comptes et rôles
  components/         UI partagée (ui/, feedback/)
  services/           http (client axios), storage
  i18n/ theme/ hooks/ context/ config/ modules/ utils/
tests/                tests unitaires (Vitest)
docs/                 documentation projet (audit, etc.)
```

## Règles de développement

- Le projet suit les conventions Expo décrites dans [`AGENTS.md`](AGENTS.md)
  (toujours `npx expo install` pour ajouter une dépendance native, vérifier la
  doc de la version du SDK avant d'écrire du code Expo).
- Lancer `npm run lint` avant de considérer une tâche comme terminée.
