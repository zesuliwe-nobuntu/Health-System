
import React, { useEffect, useRef } from 'react';
import {
  NavigationContainer,
  createNavigationContainerRef,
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

// Crew case and clinical screens
import CaseDetailsScreen from '../screens/crew/CaseDetailsScreen';
import ClinicalObservationsScreen from '../screens/crew/ClinicalObservationsScreen';
import HospitalPreAlertScreen from '../screens/crew/HospitalPreAlertScreen';
import PreAlertStatusScreen from '../screens/crew/PreAlertStatusScreen';
import PatientHandoverScreen from '../screens/crew/PatientHandoverScreen';

// MOB-07: Import notification tap listener and payload type.
import {
  addNotificationResponseListener,
  type PushNotificationData,
} from '../services/notifications/notificationService';

// MOB-07: Access the crew authentication state.
import { useAuthStore } from '../store/authStore';

// Define all navigation routes and their parameters.
export type RootStackParamList = {
  Home: undefined;
  PatientHome: undefined;
  PatientProfile: undefined;
  CrewLogin: undefined;
  CrewHome: undefined;

  // A notification can provide a case ID to open.
  CaseDetails: { caseId: string } | undefined;

  ClinicalObservations: undefined;
  HospitalPreAlert: undefined;
  PreAlertStatus: undefined;
  PatientHandover: undefined;
};

// Create a navigation reference so notification handlers
// can navigate without being inside a screen component.
export const navigationRef =
  createNavigationContainerRef<RootStackParamList>();

// Create the typed navigation stack.
const Stack = createNativeStackNavigator<RootStackParamList>();

// Main screen where the user chooses their application role.
function HomeScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Emergency Care Platform
      </Text>

      <Text style={styles.description}>
        Select how you want to use the application.
      </Text>

      {/* Allows a patient to access the emergency request flow. */}
      <Button
        title="Patient"
        onPress={() => navigation.navigate('PatientHome')}
      />

      {/* Ambulance crew members must authenticate before accessing crew features. */}
      <Button
        title="Ambulance Crew"
        onPress={() => navigation.navigate('CrewLogin')}
      />
    </View>
  );
}

export default function AppNavigator() {
  // Store a case ID received from a notification.
  // It stays here until navigation and crew login are ready.
  const pendingCaseId = useRef<string | null>(null);

  // Prevent the same notification response from being handled twice.
  const lastHandledResponse = useRef<string | null>(null);

  // Open a pending case when navigation and crew authentication are ready.
  function openPendingCase() {
    const caseId = pendingCaseId.current;

    // Do nothing if there is no pending case or navigation is not ready.
    if (!caseId || !navigationRef.isReady()) {
      return;
    }

    // Read the latest authentication information from Zustand.
    const auth = useAuthStore.getState();

    // Only authenticated ambulance crew members can open crew cases.
    if (
      !auth.isAuthenticated ||
      auth.role !== 'AMBULANCE_CREW'
    ) {
      // Keep the case ID while redirecting the user to crew login.
      // This allows the case to open after successful login.
      const currentRoute = navigationRef.getCurrentRoute();

      // Avoid repeatedly navigating to the same login screen.
      if (currentRoute?.name !== 'CrewLogin') {
        navigationRef.navigate('CrewLogin');
      }

      return;
    }

    // Clear the pending case before navigating to prevent duplicate opens.
    pendingCaseId.current = null;

    // Navigate directly to the case supplied by the notification.
    navigationRef.navigate('CaseDetails', { caseId });
  }

  // Handle a notification when the user taps it.
  function handleNotificationTap(data: PushNotificationData) {
    // Ignore notifications that do not contain a valid case ID.
    if (
      typeof data.caseId !== 'string' ||
      !data.caseId.trim()
    ) {
      console.warn(
        'Notification does not contain a valid case ID.',
      );
      return;
    }

    // Save the case ID until the app is ready to open it.
    pendingCaseId.current = data.caseId.trim();

    // Attempt to open the case or redirect to crew login.
    openPendingCase();
  }

  // Check whether the app was launched by tapping a notification.
  async function checkLastNotificationResponse() {
    try {
      // Import Expo Notifications to inspect the launch notification.
      const Notifications = await import('expo-notifications');

      // Retrieve the notification response that launched the app.
      const response =
        await Notifications.getLastNotificationResponseAsync();

      // There is nothing to process if the app was not opened
      // through a notification tap.
      if (!response) {
        return;
      }

      // Get a unique identifier for this notification response.
      const responseId =
        response.notification.request.identifier;

      // Ignore a response that has already been processed.
      if (lastHandledResponse.current === responseId) {
        return;
      }

      // Remember the response identifier.
      lastHandledResponse.current = responseId;

      // Extract the custom data attached to the notification.
      const data =
        response.notification.request.content
          .data as PushNotificationData;

      // Process the notification's case ID.
      handleNotificationTap(data);
    } catch (error) {
      // Log an error without crashing the application.
      console.error(
        'Unable to process the last notification response:',
        error,
      );
    }
  }

  // Set up notification and authentication listeners.
  useEffect(() => {
    // Listen for a notification tapped while the app is running
    // or when the user returns to the app.
    const responseSubscription =
      addNotificationResponseListener((data) => {
        handleNotificationTap(data);
      });

    // Check for a notification that launched the app from a closed state.
    void checkLastNotificationResponse();

    // Listen for authentication changes.
    // After successful crew login, try opening the pending case again.
    const unsubscribeAuth = useAuthStore.subscribe(() => {
      openPendingCase();
    });

    // Remove listeners when the navigator is unmounted.
    return () => {
      responseSubscription.remove();
      unsubscribeAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ErrorBoundary>
      <NavigationContainer
        ref={navigationRef}
        // Process pending notification navigation when the app is ready.
        onReady={openPendingCase}
      >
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

          {/* Ambulance crew authentication and dashboard */}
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

          {/* Case details and clinical observations */}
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

          {/* Hospital pre-alert and acknowledgement */}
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

          {/* Patient handover */}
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

// Styling for the main role-selection screen.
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
