import React from 'react';
import { useAuth } from '../hooks/useAuth';
import SplashScreen from '../features/auth/screens/SplashScreen';
import AuthStack from '../navigation/AuthStack';
import AppNavigator from '../navigation/AppNavigator';

export default function RootNavigator() {
  const { isLoading, token, user } = useAuth();

  if (isLoading) return <SplashScreen />;
  if (!token || !user) return <AuthStack />;

  // Tous les rôles passent par le même navigateur : les onglets dépendent des droits
  return <AppNavigator />;
}
