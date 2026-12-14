
import React from 'react';
import {
  NavigationContainer,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';
import {
  View,
  Text,
  Button,
  StyleSheet,
} from 'react-native';

import ErrorBoundary from '../components/ErrorBoundary';
import PatientHomeScreen from '../screens/patient/PatientHomeScreen';
import PatientProfileScreen from '../screens/patient/PatientProfileScreen';
import { patientTheme } from '../screens/patient/patientTheme';
import CrewLoginScreen from '../screens/auth/CrewLoginScreen';
import CrewHomeScreen from '../screens/crew/CrewHomeScreen';

type RootStackParamList = {
  Home: undefined;
  PatientHome: undefined;
  PatientProfile: undefined;
  CrewLogin: undefined;
  CrewHome: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function HomeScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Emergency Care Platform
      </Text>

      <Text style={styles.description}>
        Select how you want to use the application.
      </Text>

      <Button
        title="Patient"
        onPress={() => navigation.navigate('PatientHome')}
      />

      <Button
        title="Ambulance Crew"
        onPress={() => navigation.navigate('CrewLogin')}
      />
    </View>
  );
}

export default function AppNavigator() {
  return (
    <ErrorBoundary>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerStyle: { backgroundColor: patientTheme.navy },
            headerTintColor: patientTheme.surface,
            headerTitleStyle: { fontWeight: '700' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: patientTheme.background },
          }}
        >
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{ title: 'Emergency Care' }}
          />

          <Stack.Screen
            name="PatientHome"
            component={PatientHomeScreen}
            options={{ title: 'Patient' }}
          />

          <Stack.Screen
            name="PatientProfile"
            component={PatientProfileScreen}
            options={{ title: 'Optional Medical Profile' }}
          />

          <Stack.Screen
            name="CrewLogin"
            component={CrewLoginScreen}
            options={{ title: 'Crew Login' }}
          />

          <Stack.Screen
            name="CrewHome"
            component={CrewHomeScreen}
            options={{ title: 'Crew Dashboard' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 20,
  },
  title: {
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 10,
  },
});
