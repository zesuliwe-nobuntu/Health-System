
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';

import { apiRequest } from '../../services/api/client';

type PreAlert = {
  id: string;
  requiredService?: string;
  clinicalSummary?: string;
  priority?: string;
  etaMinutes?: number;
  status?: string;
  sentAt?: string;
  acknowledgedAt?: string;
  receivingClinician?: string;
  escalationLevel?: number;
};

type CaseResponse = {
  preAlerts?: PreAlert[];
};

export default function PreAlertStatusScreen() {
  const [caseId, setCaseId] = useState('');
  const [alerts, setAlerts] = useState<PreAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function loadPreAlerts() {
    if (!caseId.trim()) {
      Alert.alert('Missing case ID', 'Please enter a case ID.');
      return;
    }

    try {
      setLoading(true);
      setLoaded(false);

      const result = await apiRequest<CaseResponse>(
        `/emergency/cases/${encodeURIComponent(caseId.trim())}`
      );

      setAlerts(result.preAlerts ?? []);
      setLoaded(true);
    } catch (error) {
      Alert.alert(
        'Unable to load pre-alerts',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  function statusColor(status?: string) {
    switch (status) {
      case 'ACKNOWLEDGED':
        return '#16803C';
      case 'ESCALATED':
        return '#B42318';
      default:
        return '#B58A35';
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pre-alert Tracking</Text>

        <Text style={styles.description}>
          Check whether the receiving hospital has acknowledged your pre-alert.
        </Text>

        <Text style={styles.label}>Case ID</Text>

        <TextInput
          style={styles.input}
          value={caseId}
          onChangeText={setCaseId}
          placeholder="Enter case ID"
          autoCapitalize="none"
        />

        <Pressable
          style={styles.button}
          onPress={loadPreAlerts}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Check Pre-alert Status</Text>
          )}
        </Pressable>

        {loaded && alerts.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.description}>
              No pre-alerts have been recorded for this case.
            </Text>
          </View>
        )}

        {alerts.map((alert) => (
          <View key={alert.id} style={styles.card}>
            <Text style={styles.cardTitle}>Hospital Pre-alert</Text>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor(alert.status) },
              ]}
            >
              <Text style={styles.statusText}>
                {alert.status || 'PENDING'}
              </Text>
            </View>

            <Info label="Pre-alert ID" value={alert.id} />
            <Info label="Required service" value={alert.requiredService} />
            <Info label="Clinical summary" value={alert.clinicalSummary} />
            <Info label="Urgency" value={alert.priority} />
            <Info
              label="ETA"
              value={
                alert.etaMinutes !== undefined
                  ? `${alert.etaMinutes} minutes`
                  : undefined
              }
            />
            <Info label="Sent at" value={alert.sentAt} />
            <Info
              label="Acknowledged at"
              value={alert.acknowledgedAt}
            />
            <Info
              label="Receiving clinician"
              value={alert.receivingClinician}
            />
            <Info
              label="Escalation level"
              value={alert.escalationLevel?.toString()}
            />

            {alert.status === 'PENDING' && (
              <Text style={styles.warning}>
                Awaiting hospital acknowledgement. Follow your escalation
                procedure if the acknowledgement is delayed.
              </Text>
            )}

            {alert.status === 'ESCALATED' && (
              <Text style={styles.warning}>
                This pre-alert has been escalated. Follow your organisation&apos;s
                escalation procedure.
              </Text>
            )}

            {alert.status === 'ACKNOWLEDGED' && (
              <Text style={styles.success}>
                Hospital acknowledgement recorded.
              </Text>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value?: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || 'Not available'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  content: {
    padding: 20,
    gap: 14,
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
  button: {
    minHeight: 56,
    backgroundColor: '#123047',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    color: '#123047',
    fontSize: 18,
    fontWeight: '800',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  infoRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
    gap: 4,
  },
  infoLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  infoValue: {
    color: '#123047',
    fontSize: 15,
    fontWeight: '700',
  },
  warning: {
    color: '#B42318',
    fontWeight: '700',
  },
  success: {
    color: '#16803C',
    fontWeight: '800',
  },
});
