
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';

import { apiRequest } from '../../services/api/client';

import {
  saveToken,
  saveRefreshToken,
} from '../../services/api/tokenStorage';

import { useAuthStore } from '../../store/authStore';

// MOB-07: Import the function that requests notification permission.
import {
  requestNotificationPermission,
} from '../../services/notifications/notificationService';

// Describes the information returned by the backend after login.
type LoginResponse = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    role: string;
    email: string;
    fullName: string;
    hospitalId: string | null;
    ambulanceId: string | null;
  };
};

export default function CrewLoginScreen() {
  const navigation = useNavigation<any>();

  // Store the email and password entered by the crew member.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Controls the loading indicator and prevents repeated login attempts.
  const [loading, setLoading] = useState(false);

  // Get the authentication function from the Zustand store.
  const setAuth = useAuthStore((state) => state.setAuth);

  // Handles crew authentication.
  async function handleLogin() {
    // Validate that both login fields have been completed.
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        'Missing details',
        'Please enter your email and password.',
      );
      return;
    }

    try {
      setLoading(true);

      // Send the login details to the existing backend endpoint.
      const response = await apiRequest<LoginResponse>(
        '/auth/login',
        {
          method: 'POST',
          requiresAuth: false,
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        },
      );

      // Only ambulance crew accounts may access the crew dashboard.
      if (response.user.role !== 'AMBULANCE_CREW') {
        throw new Error(
          'This account is not registered as ambulance crew.',
        );
      }

      // Save the access and refresh tokens securely on the device.
      await saveToken(response.accessToken);
      await saveRefreshToken(response.refreshToken);

      // Update the application's authentication state.
      setAuth(response.accessToken, response.user);

      // MOB-07: Request permission to display emergency notifications.
      // Permission failure must not prevent a successful login.
      try {
        const permissionGranted =
          await requestNotificationPermission();

        if (permissionGranted) {
          console.log(
            'Notification permission granted.',
          );
        } else {
          console.log(
            'Notification permission was not granted.',
          );
        }
      } catch (notificationError) {
        // Log notification errors separately.
        // The crew member should still be allowed to log in.
        console.warn(
          'Unable to request notification permission:',
          notificationError,
        );
      }

      // Open the crew dashboard after successful authentication.
      navigation.navigate('CrewHome');
    } catch (error) {
      // Display login errors to the user.
      Alert.alert(
        'Login failed',
        error instanceof Error
          ? error.message
          : 'Unable to log in. Please try again.',
      );
    } finally {
      // Stop the loading indicator whether login succeeds or fails.
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <Text style={styles.eyebrow}>
                EMERGENCY CARE PLATFORM
              </Text>

              <Text style={styles.title}>
                Crew Login
              </Text>

              <Text style={styles.description}>
                Sign in to access your ambulance crew dashboard and
                emergency assignments.
              </Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.label}>
                Email address
              </Text>

              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor="#777777"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Email address"
                editable={!loading}
              />

              <Text style={styles.label}>
                Password
              </Text>

              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor="#777777"
                secureTextEntry
                autoCapitalize="none"
                accessibilityLabel="Password"
                editable={!loading}
              />

              <Pressable
                style={[
                  styles.loginButton,
                  loading && styles.disabledButton,
                ]}
                onPress={handleLogin}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel="Sign in to crew dashboard"
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.loginButtonText}>
                    Sign in
                  </Text>
                )}
              </Pressable>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Authorised ambulance crew members only.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Styles for the crew login screen.
const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    width: '100%',
    gap: 30,
  },
  header: {
    gap: 12,
  },
  eyebrow: {
    color: '#B58A35',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
  },
  title: {
    color: '#123047',
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
  },
  description: {
    color: '#64748B',
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
  form: {
    gap: 14,
    backgroundColor: '#FFFFFF',
    padding: 22,
    borderRadius: 16,
  },
  label: {
    color: '#123047',
    fontSize: 15,
    fontWeight: '700',
  },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 15,
    fontSize: 16,
    color: '#123047',
    backgroundColor: '#FFFFFF',
  },
  loginButton: {
    minHeight: 60,
    borderRadius: 10,
    backgroundColor: '#123047',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
});
