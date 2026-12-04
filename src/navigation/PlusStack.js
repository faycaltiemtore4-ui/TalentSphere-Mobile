import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MoreScreen from '../features/auth/screens/MoreScreen';
import ModulesScreen from '../features/modules/screens/ModulesScreen';

const Stack = createNativeStackNavigator();

export default function PlusStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="PlusHome" component={MoreScreen} options={{ title: 'Plus' }} />
      <Stack.Screen name="Modules" component={ModulesScreen} options={{ title: 'Modules' }} />
    </Stack.Navigator>
  );
}
