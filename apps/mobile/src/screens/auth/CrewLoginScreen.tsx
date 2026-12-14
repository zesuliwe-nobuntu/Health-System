
import React, { useState } from 'react';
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

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { apiRequest } from '../../services/api/client';

import {
  saveToken,
  saveRefreshToken,
} from '../../services/api/tokenStorage';

import { useAuthStore } from '../../store/authStore';

// MOB-07: Request notification permission after successful authentication.
import {
  requestNotificationPermission,
} from '../../services/notifications/notificationService';

// Navigation routes available in the application.
type RootStackParamList = {
  Home: undefined;
  PatientHome: undefined;
  CrewLogin: undefined;
  CrewHome: undefined;
};

type CrewLoginNavigation = NativeStackNavigationProp<
  RootStackParamList,
  'CrewLogin'
>;

// Sne's backend wraps successful responses inside a data property.
type ApiEnvelope<T> = {
  data: T;
};

// User information returned after authentication.
type AuthUser = {
  id: string;
  role: string;
  email: string;
  fullName: string;
  hospitalId: string | null;
  ambulanceId: string | null;
};

// Successful authentication response.
type AuthTokensResponse = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

// Response returned when MFA is required.
type MfaChallengeResponse = {
  mfaRequired: true;
  challengeToken: string;
};

// Supports both the normal login response and the nested MFA response.
type LoginPayload =
  | AuthTokensResponse
  | MfaChallengeResponse
  | ApiEnvelope<MfaChallengeResponse>;

/**
 * Extracts an MFA challenge from either supported response format.
 *
 * Sne's login controller wraps the MFA response in data,
 * and the global interceptor adds another data wrapper.
 */
function getMfaChallenge(
  payload: LoginPayload
): MfaChallengeResponse | null {
  if ('mfaRequired' in payload && payload.mfaRequired) {
    return payload;
  }

  if ('data' in payload && payload.data?.mfaRequired === true) {
    return payload.data;
  }

  return null;
}

export default function CrewLoginScreen() {
  const navigation = useNavigation<CrewLoginNavigation>();

  // Login form values.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Temporary MFA verification values.
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');

  // Prevent repeated requests while authentication is processing.
  const [loading, setLoading] = useState(false);

  // Update the shared authentication store.
  const setAuth = useAuthStore((state) => state.setAuth);

  /**
   * Completes authentication after ordinary login or MFA verification.
   */
  async function completeLogin(auth: AuthTokensResponse) {
    // Only ambulance crew accounts can access the crew dashboard.
    if (auth.user.role !== 'AMBULANCE_CREW') {
      throw new Error(
        'This account is not registered as an ambulance crew member.'
      );
    }

    // Securely save both backend-issued tokens.
    await saveToken(auth.accessToken);
    await saveRefreshToken(auth.refreshToken);

    // Update the shared authentication state.
    setAuth(auth.accessToken, auth.user);

    // MOB-07: Request notification permission.
    // Notification permission failure must not prevent login.
    try {
      const permissionGranted = await requestNotificationPermission();

      if (permissionGranted) {
        console.log('Notification permission granted.');
      } else {
        console.log('Notification permission was not granted.');
      }
    } catch (notificationError) {
      console.warn(
        'Unable to request notification permission:',
        notificationError
      );
    }

    // Remove the login screen and open the crew dashboard.
    navigation.replace('CrewHome');
  }

  /**
   * Submits the crew member's email and password.
   */
  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert(
        'Missing details',
        'Please enter your email and password.'
      );
      return;
    }

    try {
      setLoading(true);

      // Login is public because the user does not have a token yet.
      const response = await apiRequest<ApiEnvelope<LoginPayload>>(
        '/auth/login',
        {
          method: 'POST',
          requiresAuth: false,
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        }
      );

      // Check whether the backend requires MFA.
      const challenge = getMfaChallenge(response.data);

      if (challenge) {
        setChallengeToken(challenge.challengeToken);

        Alert.alert(
          'Verification required',
          'Your account requires an MFA verification code. Enter the code to continue.'
        );

        return;
      }

      // Normal login tokens are inside response.data.
      const auth = response.data as AuthTokensResponse;

      if (!auth.accessToken || !auth.refreshToken || !auth.user) {
        throw new Error(
          'The backend returned an incomplete login response.'
        );
      }

      await completeLogin(auth);
    } catch (error) {
      Alert.alert(
        'Login failed',
        error instanceof Error
          ? error.message
          : 'Unable to log in. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Verifies an MFA challenge using the temporary challenge token.
   */
  async function handleVerifyMfa() {
    if (!challengeToken) {
      Alert.alert(
        'Verification error',
        'Please log in again to request a new verification challenge.'
      );
      return;
    }

    if (!/^[0-9]{6,10}$/.test(verificationCode)) {
      Alert.alert(
        'Invalid code',
        'Please enter a verification code containing 6 to 10 digits.'
      );
      return;
    }

    try {
      setLoading(true);

      // MFA verification is public because authentication is not complete.
      const response = await apiRequest<ApiEnvelope<AuthTokensResponse>>(
        '/auth/mfa/verify',
        {
          method: 'POST',
          requiresAuth: false,
          body: JSON.stringify({
            challengeToken,
            code: verificationCode,
          }),
        }
      );

      if (
        !response.data.accessToken ||
        !response.data.refreshToken ||
        !response.data.user
      ) {
        throw new Error(
          'The backend returned an incomplete authentication response.'
        );
      }

      await completeLogin(response.data);
    } catch (error) {
      Alert.alert(
        'Verification failed',
        error instanceof Error
          ? error.message
          : 'Unable to verify the code. Please try again.'
      );
    } finally {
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
                {challengeToken
                  ? 'Enter your authenticator verification code to continue.'
                  : 'Sign in to access your ambulance crew dashboard and emergency assignments.'}
              </Text>
            </View>

            <View style={styles.form}>
              {!challengeToken ? (
                <>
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
                </>
              ) : (
                <>
                  <Text style={styles.mfaTitle}>
                    Verify your identity
                  </Text>

                  <Text style={styles.label}>
                    Verification code
                  </Text>

                  <TextInput
                    style={styles.input}
                    value={verificationCode}
                    onChangeText={setVerificationCode}
                    placeholder="Enter verification code"
                    placeholderTextColor="#777777"
                    keyboardType="number-pad"
                    maxLength={10}
                    editable={!loading}
                    accessibilityLabel="MFA verification code"
                  />

                  <Pressable
                    style={[
                      styles.loginButton,
                      loading && styles.disabledButton,
                    ]}
                    onPress={handleVerifyMfa}
                    disabled={loading}
                    accessibilityRole="button"
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.loginButtonText}>
                        Verify code
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => {
                      // Clear the temporary MFA values before restarting login.
                      setChallengeToken(null);
                      setVerificationCode('');
                      setPassword('');
                    }}
                    disabled={loading}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Back to login
                    </Text>
                  </Pressable>
                </>
              )}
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

// Styles for the crew login and MFA verification screens.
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

  mfaTitle: {
    color: '#123047',
    fontSize: 21,
    fontWeight: 'bold',
    textAlign: 'center',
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

  secondaryButton: {
    padding: 12,
    alignItems: 'center',
  },

  secondaryButtonText: {
    color: '#123047',
    fontSize: 15,
    fontWeight: '700',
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
