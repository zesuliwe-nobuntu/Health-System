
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

// Patient screens
import PatientHomeScreen from '../screens/patient/PatientHomeScreen';
import PatientProfileScreen from '../screens/patient/PatientProfileScreen';
import { patientTheme } from '../screens/patient/patientTheme';

// Crew authentication and dashboard
import CrewLoginScreen from '../screens/auth/CrewLoginScreen';
import CrewHomeScreen from '../screens/crew/CrewHomeScreen';

// MOB-06: Import the five new crew screens
import CaseDetailsScreen from '../screens/crew/CaseDetailsScreen';
import ClinicalObservationsScreen from '../screens/crew/ClinicalObservationsScreen';
import HospitalPreAlertScreen from '../screens/crew/HospitalPreAlertScreen';
import PreAlertStatusScreen from '../screens/crew/PreAlertStatusScreen';
import PatientHandoverScreen from '../screens/crew/PatientHandoverScreen';

// Define all available navigation routes.
// Each route currently takes no navigation parameters because
// the screens collect their case IDs through their own forms.
export type RootStackParamList = {
  Home: undefined;
  PatientHome: undefined;
  PatientProfile: undefined;
  CrewLogin: undefined;
  CrewHome: undefined;

  // MOB-06 routes
  CaseDetails: undefined;
  ClinicalObservations: undefined;
  HospitalPreAlert: undefined;
  PreAlertStatus: undefined;
  PatientHandover: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// First screen where users choose their application role.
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
            headerStyle: {
              backgroundColor: patientTheme.navy,
            },
            headerTintColor: patientTheme.surface,
            headerTitleStyle: {
              fontWeight: '700',
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: patientTheme.background,
            },
          }}
        >
          {/* Main application screens */}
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

          {/* Ambulance crew screens */}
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

          {/* MOB-06: Case details and clinical observations */}
          <Stack.Screen
            name="CaseDetails"
            component={CaseDetailsScreen}
            options={{ title: 'Case Details' }}
          />

          <Stack.Screen
            name="ClinicalObservations"
            component={ClinicalObservationsScreen}
            options={{ title: 'Clinical Observations' }}
          />

          {/* MOB-06: Hospital pre-alert and acknowledgement */}
          <Stack.Screen
            name="HospitalPreAlert"
            component={HospitalPreAlertScreen}
            options={{ title: 'Hospital Pre-alert' }}
          />

          <Stack.Screen
            name="PreAlertStatus"
            component={PreAlertStatusScreen}
            options={{ title: 'Pre-alert Status' }}
          />

          {/* MOB-06: Patient handover */}
          <Stack.Screen
            name="PatientHandover"
            component={PatientHandoverScreen}
            options={{ title: 'Patient Handover' }}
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
