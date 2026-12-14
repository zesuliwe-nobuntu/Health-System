
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import { Priority } from '@ecp/shared-types';
import { apiRequest } from '../../services/api/client';

export default function HospitalPreAlertScreen() {
  const [caseId, setCaseId] = useState('');
  const [hospitalId, setHospitalId] = useState('');
  const [requiredService, setRequiredService] = useState('');
  const [clinicalSummary, setClinicalSummary] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.P2);
  const [etaMinutes, setEtaMinutes] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function sendPreAlert() {
    if (
      !caseId.trim() ||
      !hospitalId.trim() ||
      !requiredService.trim() ||
      !clinicalSummary.trim()
    ) {
      Alert.alert('Missing information', 'Please complete all required fields.');
      return;
    }

    if (
      etaMinutes.trim() &&
      (!Number.isInteger(Number(etaMinutes)) ||
        Number(etaMinutes) < 0)
    ) {
      Alert.alert('Invalid ETA', 'Enter a valid number of minutes.');
      return;
    }

    try {
      setSending(true);
      setSent(false);

      await apiRequest(
        `/hospital/cases/${encodeURIComponent(caseId.trim())}/prealert`,
        {
          method: 'POST',
          body: JSON.stringify({
            hospitalId: hospitalId.trim(),
            requiredService: requiredService.trim(),
            clinicalSummary: clinicalSummary.trim(),
            priority,
            etaMinutes: etaMinutes.trim()
              ? Number(etaMinutes)
              : undefined,
          }),
        }
      );

      setSent(true);

      Alert.alert(
        'Pre-alert sent',
        'The hospital pre-alert was submitted successfully. Check its acknowledgement status.'
      );
    } catch (error) {
      Alert.alert(
        'Pre-alert failed',
        error instanceof Error ? error.message : 'Unable to send pre-alert.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Hospital Pre-alert</Text>

        <Text style={styles.description}>
          Send emergency information to the selected hospital.
        </Text>

        <Text style={styles.label}>Case ID *</Text>
        <TextInput
          style={styles.input}
          value={caseId}
          onChangeText={setCaseId}
          placeholder="Enter case ID"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Hospital ID *</Text>
        <TextInput
          style={styles.input}
          value={hospitalId}
          onChangeText={setHospitalId}
          placeholder="Enter hospital ID"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Required service *</Text>
        <TextInput
          style={styles.input}
          value={requiredService}
          onChangeText={setRequiredService}
          placeholder="e.g. Emergency department, maternity"
        />

        <Text style={styles.label}>Clinical summary *</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={clinicalSummary}
          onChangeText={setClinicalSummary}
          placeholder="Describe the patient's condition and support needs"
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Urgency *</Text>

        <View style={styles.priorityContainer}>
          {[
            { value: Priority.P1, label: 'P1 - Critical' },
            { value: Priority.P2, label: 'P2 - Urgent' },
            { value: Priority.P3, label: 'P3 - Routine' },
          ].map((item) => (
            <Pressable
              key={item.value}
              style={[
                styles.priorityButton,
                priority === item.value && styles.selectedPriority,
              ]}
              onPress={() => setPriority(item.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: priority === item.value }}
            >
              <Text
                style={[
                  styles.priorityText,
                  priority === item.value && styles.selectedPriorityText,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Estimated arrival (minutes)</Text>
        <TextInput
          style={styles.input}
          value={etaMinutes}
          onChangeText={setEtaMinutes}
          placeholder="e.g. 15"
          keyboardType="numeric"
        />

        <Pressable
          style={[styles.sendButton, sending && styles.disabledButton]}
          onPress={sendPreAlert}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.sendButtonText}>Send Hospital Pre-alert</Text>
          )}
        </Pressable>

        {sent && (
          <View style={styles.successCard}>
            <Text style={styles.successText}>Pre-alert submitted.</Text>
            <Text style={styles.description}>
              This confirms submission only. It does not mean the hospital
              has acknowledged the pre-alert.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  content: {
    padding: 20,
    gap: 12,
  },
  title: {
    color: '#123047',
    fontSize: 25,
    fontWeight: '800',
  },
  description: {
    color: '#64748B',
    fontSize: 14,
  },
  label: {
    color: '#123047',
    fontWeight: '700',
    marginTop: 6,
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    color: '#123047',
  },
  multiline: {
    minHeight: 120,
    paddingTop: 12,
  },
  priorityContainer: {
    gap: 8,
  },
  priorityButton: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
  },
  selectedPriority: {
    backgroundColor: '#123047',
    borderColor: '#123047',
  },
  priorityText: {
    color: '#123047',
    fontWeight: '700',
  },
  selectedPriorityText: {
    color: '#FFFFFF',
  },
  sendButton: {
    minHeight: 60,
    backgroundColor: '#16803C',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  successCard: {
    padding: 14,
    backgroundColor: '#E7F5EC',
    borderRadius: 10,
    gap: 6,
  },
  successText: {
    color: '#16803C',
    fontWeight: '800',
    fontSize: 16,
  },
});
