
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
import { CaseStatus } from '@ecp/shared-types';

const API = 'http://localhost:3001';

export default function CrewHomeScreen() {
  const [token, setToken] = useState('');
  const [caseId, setCaseId] = useState('');
  const [assignmentId, setAssignmentId] = useState('');

  async function crewLogin() {
    try {
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'crew@ecp.test',
          password: 'Password123!',
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(body.message || 'Login failed.');
      }

      setToken(body.accessToken);
      Alert.alert('Login successful', 'Crew member authenticated.');
    } catch (error) {
      Alert.alert(
        'Login failed',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    }
  }

  async function respond(accept: boolean) {
    try {
      const response = await fetch(
        `${API}/dispatch/cases/${caseId}/assignments/${assignmentId}/respond`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            accept,
            reason: accept ? undefined : 'Too far',
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Unable to respond to assignment.');
      }

      Alert.alert(accept ? 'Assignment accepted' : 'Assignment declined');
    } catch (error) {
      Alert.alert(
        'Request failed',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    }
  }

  async function setStatus(status: CaseStatus) {
    Alert.alert('Status sent', status);
  }

  async function sendPreAlert() {
    Alert.alert('Pre-alert sent');
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Ambulance Crew</Text>

        <Text style={styles.subtitle}>Crew authentication</Text>

        <Button
          title="Log in as crew"
          onPress={crewLogin}
        />

        {token ? (
          <Text style={styles.success}>You are logged in.</Text>
        ) : null}

        <Text style={styles.subtitle}>Assignment details</Text>

        <TextInput
          style={styles.input}
          value={caseId}
          onChangeText={setCaseId}
          placeholder="Case ID"
        />

        <TextInput
          style={styles.input}
          value={assignmentId}
          onChangeText={setAssignmentId}
          placeholder="Assignment ID"
        />

        <Button
          title="Accept assignment"
          onPress={() => respond(true)}
          disabled={!token || !caseId || !assignmentId}
        />

        <Button
          title="Decline assignment"
          onPress={() => respond(false)}
          disabled={!token || !caseId || !assignmentId}
        />

        <Text style={styles.subtitle}>Case updates</Text>

        <Button
          title="Status: at scene"
          onPress={() => setStatus(CaseStatus.AT_SCENE)}
        />

        <Button
          title="Status: transporting"
          onPress={() => setStatus(CaseStatus.TRANSPORTING)}
        />

        <Button
          title="Send pre-alert"
          onPress={sendPreAlert}
        />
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
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  success: {
    color: 'green',
    fontWeight: '600',
  },
});
