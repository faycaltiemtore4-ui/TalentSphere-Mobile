import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { View, Text } from "react-native";
import MoreScreen from "../features/auth/screens/MoreScreen";

const Tab = createBottomTabNavigator();

const Bientot = () => (
  <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
    <Text>Écrans bientôt disponibles</Text>
  </View>
);

export default function PlaceholderNavigator() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Accueil" component={Bientot} />
      <Tab.Screen name="Plus" component={MoreScreen} />
    </Tab.Navigator>
  );
}
