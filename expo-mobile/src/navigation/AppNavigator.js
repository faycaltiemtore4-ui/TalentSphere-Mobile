import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../hooks/useAuth';
import { ACCESS, isAllowed } from '../config/access';
import { colors } from '../theme/colors';

import DashboardScreen from '../features/dashboard/screens/DashboardScreen';
import EntreprisesScreen from '../screens/EntreprisesScreen';
import EntrepriseDetailScreen from '../screens/EntrepriseDetailScreen';
import InstallationAssistantScreen from '../screens/InstallationAssistantScreen';
import PointeusesScreen from '../features/pointeuses/screens/PointeusesScreen';
import PointagesScreen from '../features/pointages/screens/PointagesScreen';
import PlusStack from './PlusStack';

const Tab = createBottomTabNavigator();
const EntreprisesStack = createNativeStackNavigator();
const PointeusesStack = createNativeStackNavigator();

function EntreprisesStackScreen() {
  return (
    <EntreprisesStack.Navigator>
      <EntreprisesStack.Screen
        name="EntreprisesList"
        component={EntreprisesScreen}
        options={{ headerShown: false }}
      />
      <EntreprisesStack.Screen
        name="EntrepriseDetail"
        component={EntrepriseDetailScreen}
        options={{ title: 'Fiche entreprise' }}
      />
      <EntreprisesStack.Screen
        name="InstallationAssistant"
        component={InstallationAssistantScreen}
        options={{ title: "Assistant d'installation" }}
      />
    </EntreprisesStack.Navigator>
  );
}

function PointeusesStackScreen() {
  return (
    <PointeusesStack.Navigator>
      <PointeusesStack.Screen
        name="PointeusesList"
        component={PointeusesScreen}
        options={{ headerShown: false }}
      />
      <PointeusesStack.Screen
        name="InstallationAssistant"
        component={InstallationAssistantScreen}
        options={{ title: "Assistant d'installation" }}
      />
    </PointeusesStack.Navigator>
  );
}

const TABS = [
  {
    name: 'Dashboard',
    title: 'Accueil',
    icon: 'home',
    component: DashboardScreen,
    rule: null,
  },
  {
    name: 'Entreprises',
    title: 'Entreprises',
    icon: 'business',
    component: EntreprisesStackScreen,
    rule: ACCESS.entreprises,
  },
  {
    name: 'Pointeuses',
    title: 'Pointeuses',
    icon: 'hardware-chip',
    component: PointeusesStackScreen,
    rule: ACCESS.pointeuses,
  },
  {
    name: 'Pointages',
    title: 'Pointages',
    icon: 'time',
    component: PointagesScreen,
    rule: ACCESS.pointages,
  },
  {
    name: 'Plus',
    title: 'Plus',
    icon: 'menu',
    component: PlusStack,
    rule: null,
    hideHeader: true,
  },
];

export default function AppNavigator() {
  const ctx = useAuth();
  const visibles = TABS.filter((t) => isAllowed(t.rule, ctx));

  return (
    <Tab.Navigator
      key={ctx.user.id}
      screenOptions={{ tabBarActiveTintColor: colors.primary }}
    >
      {visibles.map((t) => (
        <Tab.Screen
          key={t.name}
          name={t.name}
          component={t.component}
          options={{
            title: t.title,
            headerShown: !t.hideHeader,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={t.icon} size={size} color={color} />
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}
