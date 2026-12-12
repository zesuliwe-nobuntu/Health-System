
import React, { useEffect, useState } from 'react';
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

// MOB-07: Describes the optional case ID passed through navigation.
type CaseDetailsScreenProps = {
  route?: {
    params?: {
      caseId?: string;
    };
  };
};

type CaseDetails = {
  id?: string;
  caseNumber?: string;
  status?: string;
  priority?: string;
  callbackNumber?: string;
  symptoms?: string[];
  latitude?: number;
  longitude?: number;
  address?: string;
  landmark?: string;
  building?: string;
  floor?: string;
  accessDirections?: string;
  hospitalId?: string;
  preAlerts?: {
    id: string;
    requiredService?: string;
    clinicalSummary?: string;
    priority?: string;
    etaMinutes?: number;
    status?: string;
    sentAt?: string;
    acknowledgedAt?: string;
    receivingClinician?: string;
  }[];
};

export default function CaseDetailsScreen({
  route,
}: CaseDetailsScreenProps) {
  // Read the case ID supplied by a notification or navigation.
  const incomingCaseId = route?.params?.caseId;

  const [caseId, setCaseId] = useState(incomingCaseId ?? '');
  const [caseDetails, setCaseDetails] =
    useState<CaseDetails | null>(null);
  const [loading, setLoading] = useState(false);

  // Load case information using the supplied or manually entered ID.
  async function loadCaseDetails(requestedCaseId?: string) {
    const idToLoad = (requestedCaseId ?? caseId).trim();

    if (!idToLoad) {
      Alert.alert('Missing case ID', 'Please enter a case ID.');
      return;
    }

    try {
      setLoading(true);
      setCaseDetails(null);

      const result = await apiRequest<CaseDetails>(
        `/emergency/cases/${encodeURIComponent(idToLoad)}`
      );

      setCaseDetails(result);
    } catch (error) {
      Alert.alert(
        'Unable to load case',
        error instanceof Error
          ? error.message
          : 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  // MOB-07: Automatically load the correct case when opened
  // using a push notification containing a caseId.
  useEffect(() => {
    if (incomingCaseId) {
      setCaseId(incomingCaseId);
      void loadCaseDetails(incomingCaseId);
    }
  }, [incomingCaseId]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Case Details</Text>

        <Text style={styles.description}>
          View the assigned emergency case information.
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
          onPress={() => loadCaseDetails()}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Load Case Details</Text>
          )}
        </Pressable>

        {caseDetails && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Emergency Information
            </Text>

            <Info label="Case number" value={caseDetails.caseNumber} />
            <Info label="Case ID" value={caseDetails.id} />
            <Info label="Status" value={caseDetails.status} />
            <Info label="Priority" value={caseDetails.priority} />
            <Info
              label="Callback number"
              value={caseDetails.callbackNumber}
            />
            <Info
              label="Symptoms"
              value={caseDetails.symptoms?.join(', ')}
            />

            <Text style={styles.cardTitle}>Location</Text>

            <Info label="Address" value={caseDetails.address} />
            <Info label="Landmark" value={caseDetails.landmark} />
            <Info label="Building" value={caseDetails.building} />
            <Info label="Floor" value={caseDetails.floor} />
            <Info
              label="Access instructions"
              value={caseDetails.accessDirections}
            />
            <Info
              label="Latitude"
              value={caseDetails.latitude?.toString()}
            />
            <Info
              label="Longitude"
              value={caseDetails.longitude?.toString()}
            />

            <Text style={styles.cardTitle}>Hospital Pre-alerts</Text>

            {caseDetails.preAlerts?.length ? (
              caseDetails.preAlerts.map((alert) => (
                <View key={alert.id} style={styles.alertCard}>
                  <Info label="Service" value={alert.requiredService} />
                  <Info label="Summary" value={alert.clinicalSummary} />
                  <Info label="Priority" value={alert.priority} />
                  <Info
                    label="ETA"
                    value={
                      alert.etaMinutes !== undefined
                        ? `${alert.etaMinutes} minutes`
                        : undefined
                    }
                  />
                  <Info label="Status" value={alert.status} />
                  <Info
                    label="Acknowledged by"
                    value={alert.receivingClinician}
                  />
                  <Info
                    label="Acknowledged at"
                    value={alert.acknowledgedAt}
                  />
                </View>
              ))
            ) : (
              <Text style={styles.description}>
                No hospital pre-alerts recorded for this case.
              </Text>
            )}
          </View>
        )}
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
      <Text style={styles.infoValue}>
        {value || 'Not available'}
      </Text>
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
    fontSize: 25,
    fontWeight: '800',
    color: '#123047',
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
    borderRadius: 10,
    backgroundColor: '#123047',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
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
    marginTop: 8,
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
  alertCard: {
    backgroundColor: '#F4F7FA',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
});
