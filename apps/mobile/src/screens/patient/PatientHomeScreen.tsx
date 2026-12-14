
import React, { useState } from 'react';
import {
  SafeAreaView,
  Text,
  TextInput,
  Button,
  View,
  Alert,
  StyleSheet,
} from 'react-native';
import * as Location from 'expo-location';

const API = 'http://localhost:3001';

export default function PatientHomeScreen() {
  const [callback, setCallback] = useState('');
  const [caseId, setCaseId] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [loading, setLoading] = useState(false);

  async function requestHelp() {
    try {
      setLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Location permission required',
          'Please allow location access to request emergency assistance.'
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({});

      const response = await fetch(`${API}/emergency/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': String(Date.now()),
        },
        body: JSON.stringify({
          callbackNumber: callback,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
          symptoms: ['chest pain'],
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(body.message || 'Unable to request assistance.');
      }

      setCaseId(body.data.id);
      setCaseNumber(body.data.caseNumber);

      Alert.alert(
        'Help requested',
        `Your case number is ${body.data.caseNumber}`
      );
    } catch (error) {
      Alert.alert(
        'Request failed',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Request Emergency Help</Text>

        <Text style={styles.description}>
          Enter your callback number so emergency services can contact you.
        </Text>

        <TextInput
          style={styles.input}
          value={callback}
          onChangeText={setCallback}
          placeholder="Callback number"
          keyboardType="phone-pad"
          accessibilityLabel="Callback phone number"
        />

        <Button
          title={loading ? 'Requesting help...' : 'Request help now'}
          onPress={requestHelp}
          disabled={loading || !callback.trim()}
        />

        {caseNumber ? (
          <View style={styles.caseInfo}>
            <Text style={styles.caseText}>
              Case number: {caseNumber}
            </Text>
            <Text style={styles.caseText}>
              Case ID: {caseId}
            </Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#FFFFFF',
  },
  content: {
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 15,
    color: '#555555',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  caseInfo: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
  },
  caseText: {
    fontSize: 15,
    marginBottom: 5,
  },
});
