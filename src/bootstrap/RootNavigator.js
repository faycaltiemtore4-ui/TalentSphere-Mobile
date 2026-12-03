import React from "react";
import { useAuth } from "../hooks/useAuth";
import { ROLES } from "../config/roles";
import SplashScreen from "../features/auth/screens/SplashScreen";
import AuthStack from "../navigation/AuthStack";
import SuperAdminNavigator from "../navigation/SuperAdminNavigator";
import PlaceholderNavigator from "../navigation/PlaceholderNavigator";

export default function RootNavigator() {
  const { isLoading, token, user } = useAuth();

  if (isLoading) return <SplashScreen />;
  if (!token || !user) return <AuthStack />;

  if (user.role === ROLES.SUPERADMIN) return <SuperAdminNavigator />;
  return <PlaceholderNavigator />;
}
