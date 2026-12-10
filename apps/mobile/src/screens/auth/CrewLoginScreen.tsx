
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { apiRequest } from '../../services/api/client';
import {
  saveToken,
  saveRefreshToken,
} from '../../services/api/tokenStorage';
import { useAuthStore } from '../../store/authStore';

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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const setAuth = useAuthStore((state) => state.setAuth);

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing details', 'Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);

      const response = await apiRequest<LoginResponse>(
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

      await saveToken(response.accessToken);
      await saveRefreshToken(response.refreshToken);

      setAuth(response.accessToken, response.user);

      Alert.alert(
        'Login successful',
        `Welcome, ${response.user.fullName}`
      );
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Crew Login</Text>

        <Text style={styles.description}>
          Sign in to access your ambulance crew dashboard.
        </Text>

        <Text style={styles.label}>Email address</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Email address"
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          secureTextEntry
          accessibilityLabel="Password"
        />

        <Button
          title={loading ? 'Signing in...' : 'Sign in'}
          onPress={handleLogin}
          disabled={loading}
        />

        {loading && <ActivityIndicator style={styles.loader} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 20,
    justifyContent: 'center',
  },
  content: {
    gap: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  loader: {
    marginTop: 10,
  },
});
