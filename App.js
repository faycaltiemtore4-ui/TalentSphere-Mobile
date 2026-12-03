import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import AppProviders from "./src/bootstrap/AppProviders";
import RootNavigator from "./src/bootstrap/RootNavigator";

export default function App() {
  return (
    <AppProviders>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </AppProviders>
  );
}
