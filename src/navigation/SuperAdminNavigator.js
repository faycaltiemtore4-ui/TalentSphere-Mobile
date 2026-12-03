import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import HomeScreen from "../screens/HomeScreen";
import EntreprisesScreen from "../screens/EntreprisesScreen";
import ModulesScreen from "../screens/ModulesScreen";
import MoreScreen from "../features/auth/screens/MoreScreen";

const Tab = createBottomTabNavigator();

export default function SuperAdminNavigator() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Dashboard" component={HomeScreen} />
      <Tab.Screen name="Entreprises" component={EntreprisesScreen} />
      <Tab.Screen name="Modules" component={ModulesScreen} />
      <Tab.Screen name="Plus" component={MoreScreen} />
    </Tab.Navigator>
  );
}
