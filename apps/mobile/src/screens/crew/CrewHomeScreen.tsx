
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  Pressable,
  View,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

// MOB-06: Allows navigation from the crew dashboard to other screens.
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AmbulanceStatus } from '@ecp/shared-types';
import { apiRequest } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';

// MOB-06: Define the screens that can be opened from this dashboard.
type CrewNavigationParamList = {
  CaseDetails: undefined;
  ClinicalObservations: undefined;
  HospitalPreAlert: undefined;
  PreAlertStatus: undefined;
  PatientHandover: undefined;
};

type CrewNavigation =
  NativeStackNavigationProp<CrewNavigationParamList>;

const DELAY_REASONS = [
  'Heavy traffic',
  'Road closure',
  'Vehicle breakdown',
  'Bad weather',
  'Patient-related delay',
  'Scene access difficulty',
  'Other',
];

export default function CrewHomeScreen() {
  // MOB-06: Navigation hook for opening the new crew screens.
  const navigation = useNavigation<CrewNavigation>();

  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const [caseId, setCaseId] = useState('');
  const [assignmentId, setAssignmentId] = useState('');
  const [responding, setResponding] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [currentStatus, setCurrentStatus] =
    useState<AmbulanceStatus | null>(null);

  const [selectedDelay, setSelectedDelay] =
    useState<string | null>(null);

  const [cleaningConfirmed, setCleaningConfirmed] =
    useState(false);

  const [restockingConfirmed, setRestockingConfirmed] =
    useState(false);

  const isLoggedIn = Boolean(accessToken && user);

  // Sends the crew's acceptance or rejection of an assignment to the API.
  async function respondToAssignment(accept: boolean) {
    if (!caseId.trim() || !assignmentId.trim()) {
      Alert.alert(
        'Missing assignment details',
        'Please enter both the case ID and assignment ID.',
      );
      return;
    }

    try {
      setResponding(true);

      await apiRequest(
        `/dispatch/cases/${encodeURIComponent(caseId.trim())}/assignments/${encodeURIComponent(assignmentId.trim())}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({
            accept,
            reason: accept
              ? undefined
              : 'Unable to respond to assignment',
          }),
        },
      );

      Alert.alert(
        accept ? 'Assignment accepted' : 'Assignment declined',
        accept
          ? 'You have accepted this assignment.'
          : 'You have declined this assignment.',
      );

      if (accept) {
        setAssignmentId('');
      } else {
        setCaseId('');
        setAssignmentId('');
      }
    } catch (error) {
      Alert.alert(
        'Assignment response failed',
        error instanceof Error
          ? error.message
          : 'Unable to respond to assignment.',
      );
    } finally {
      setResponding(false);
    }
  }

  // Sends an ambulance status update to the backend.
  async function updateAmbulanceStatus(
    status: AmbulanceStatus,
    delayReason?: string,
  ) {
    if (!user?.ambulanceId) {
      Alert.alert(
        'Ambulance unavailable',
        'Your account is not linked to an ambulance. Please contact your administrator.',
      );
      return;
    }

    try {
      setUpdatingStatus(true);

      await apiRequest(
        `/dispatch/ambulances/${encodeURIComponent(user.ambulanceId)}/status`,
        {
          method: 'POST',
          body: JSON.stringify({
            status,
            delayReason,
          }),
        },
      );

      setCurrentStatus(status);
      setSelectedDelay(null);

      Alert.alert(
        'Status updated',
        `Ambulance status: ${status}`,
      );
    } catch (error) {
      Alert.alert(
        'Status update failed',
        error instanceof Error
          ? error.message
          : 'Unable to update ambulance status.',
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  // Makes sure a delay reason and current status have been selected.
  function reportDelay() {
    if (!selectedDelay) {
      Alert.alert(
        'Select a reason',
        'Please select a reason for the delay.',
      );
      return;
    }

    if (!currentStatus) {
      Alert.alert(
        'Status required',
        'Please update your ambulance status before reporting a delay.',
      );
      return;
    }

    updateAmbulanceStatus(currentStatus, selectedDelay);
  }

  // Requires cleaning and restocking confirmation before availability.
  function confirmAvailableAgain() {
    if (!cleaningConfirmed || !restockingConfirmed) {
      Alert.alert(
        'Readiness confirmation required',
        'Please confirm that the ambulance has been cleaned and restocked.',
      );
      return;
    }

    Alert.alert(
      'Confirm availability',
      'Is the ambulance cleaned, restocked and ready for another emergency?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Yes, make available',
          onPress: () => {
            updateAmbulanceStatus(AmbulanceStatus.AVAILABLE);
          },
        },
      ],
    );
  }

  // Confirms that the crew member wants to log out.
  function handleLogout() {
    Alert.alert(
      'Log out',
      'Are you sure you want to log out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: logout,
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Dashboard header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>
              EMERGENCY CARE PLATFORM
            </Text>

            <Text style={styles.title}>
              Crew Dashboard
            </Text>

            <Text style={styles.welcome}>
              Welcome, {user?.fullName || 'Crew Member'}
            </Text>
          </View>

          <Pressable
            style={styles.logoutButton}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Log out"
          >
            <Text style={styles.logoutText}>
              Log out
            </Text>
          </Pressable>
        </View>

        {/* Login status */}
        <View style={styles.statusCard}>
          <View style={styles.statusIndicator} />

          <View style={styles.statusTextContainer}>
            <Text style={styles.cardTitle}>
              Authentication
            </Text>

            <Text style={styles.cardDescription}>
              {isLoggedIn
                ? 'You are signed in as ambulance crew.'
                : 'You are not currently authenticated.'}
            </Text>
          </View>
        </View>

        {/* Crew information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Crew information
          </Text>

          <View style={styles.infoCard}>
            <InfoRow label="Full name" value={user?.fullName} />
            <InfoRow label="Email" value={user?.email} />
            <InfoRow label="Crew role" value={user?.role} />
            <InfoRow
              label="Ambulance ID"
              value={user?.ambulanceId || 'Not assigned'}
            />
          </View>
        </View>

        {/* Assignment alert */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Assignment alert
          </Text>

          <View style={styles.assignmentCard}>
            <Text style={styles.assignmentTitle}>
              No live assignment feed connected
            </Text>

            <Text style={styles.cardDescription}>
              Assignment notifications and automatic case delivery
              are awaiting backend integration.
            </Text>

            <View style={styles.divider} />

            <Text style={styles.label}>Case ID</Text>

            <TextInput
              style={styles.input}
              value={caseId}
              onChangeText={setCaseId}
              placeholder="Enter assigned case ID"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              editable={!responding}
            />

            <Text style={styles.label}>Assignment ID</Text>

            <TextInput
              style={styles.input}
              value={assignmentId}
              onChangeText={setAssignmentId}
              placeholder="Enter assignment ID"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              editable={!responding}
            />

            <Pressable
              style={[
                styles.acceptButton,
                (!isLoggedIn || responding) && styles.disabledButton,
              ]}
              onPress={() => respondToAssignment(true)}
              disabled={!isLoggedIn || responding}
              accessibilityRole="button"
            >
              {responding ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.actionButtonText}>
                  Accept assignment
                </Text>
              )}
            </Pressable>

            <Pressable
              style={[
                styles.declineButton,
                (!isLoggedIn || responding) && styles.disabledButton,
              ]}
              onPress={() => respondToAssignment(false)}
              disabled={!isLoggedIn || responding}
              accessibilityRole="button"
            >
              <Text style={styles.actionButtonText}>
                Decline assignment
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Case brief */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Case brief
          </Text>

          <View style={styles.infoCard}>
            <Text style={styles.cardDescription}>
              Case information will appear here once the backend
              provides the assigned case details.
            </Text>

            <InfoRow label="Case number" value="Awaiting assignment" />
            <InfoRow label="Location" value="Awaiting case details" />
            <InfoRow label="Presenting problem" value="Awaiting case details" />
            <InfoRow label="Triage priority" value="Awaiting case details" />
            <InfoRow label="Access hazards" value="Awaiting case details" />
            <InfoRow label="Medical alerts" value="Awaiting case details" />
            <InfoRow label="Destination" value="Awaiting case details" />
            <InfoRow label="Case owner" value="Awaiting case details" />
            <InfoRow label="Clinical contact" value="Awaiting case details" />
          </View>
        </View>

        {/* MOB-06: New navigation section for the five clinical screens */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Case Management
          </Text>

          <Text style={styles.cardDescription}>
            Open the tools needed to manage your assigned emergency case.
          </Text>

          {/* Opens the case details screen */}
          <Pressable
            style={styles.navigationButton}
            onPress={() => navigation.navigate('CaseDetails')}
            accessibilityRole="button"
          >
            <Text style={styles.navigationButtonText}>
              Case Details
            </Text>
          </Pressable>

          {/* Opens the clinical observations screen */}
          <Pressable
            style={styles.navigationButton}
            onPress={() => navigation.navigate('ClinicalObservations')}
            accessibilityRole="button"
          >
            <Text style={styles.navigationButtonText}>
              Clinical Observations
            </Text>
          </Pressable>

          {/* Opens the hospital pre-alert form */}
          <Pressable
            style={styles.navigationButton}
            onPress={() => navigation.navigate('HospitalPreAlert')}
            accessibilityRole="button"
          >
            <Text style={styles.navigationButtonText}>
              Send Hospital Pre-alert
            </Text>
          </Pressable>

          {/* Opens the pre-alert acknowledgement tracking screen */}
          <Pressable
            style={styles.navigationButton}
            onPress={() => navigation.navigate('PreAlertStatus')}
            accessibilityRole="button"
          >
            <Text style={styles.navigationButtonText}>
              Check Pre-alert Status
            </Text>
          </Pressable>

          {/* Opens the patient handover form */}
          <Pressable
            style={styles.navigationButton}
            onPress={() => navigation.navigate('PatientHandover')}
            accessibilityRole="button"
          >
            <Text style={styles.navigationButtonText}>
              Patient Handover
            </Text>
          </Pressable>
        </View>

        {/* MOB-05: Existing ambulance status functionality */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Ambulance status
          </Text>

          <Text style={styles.cardDescription}>
            Update your ambulance status using the large buttons below.
          </Text>

          <View style={styles.currentStatusCard}>
            <Text style={styles.currentStatusLabel}>
              Current status in this session
            </Text>

            <Text style={styles.currentStatusValue}>
              {currentStatus || 'Not updated yet'}
            </Text>
          </View>

          <View style={styles.statusButtons}>
            <StatusButton
              title="Travelling"
              disabled={!isLoggedIn || updatingStatus}
              onPress={() =>
                updateAmbulanceStatus(AmbulanceStatus.TRAVELLING)
              }
            />

            <StatusButton
              title="At scene"
              disabled={!isLoggedIn || updatingStatus}
              onPress={() =>
                updateAmbulanceStatus(AmbulanceStatus.AT_SCENE)
              }
            />

            <StatusButton
              title="Transporting"
              disabled={!isLoggedIn || updatingStatus}
              onPress={() =>
                updateAmbulanceStatus(AmbulanceStatus.TRANSPORTING)
              }
            />

            <StatusButton
              title="At hospital"
              disabled={!isLoggedIn || updatingStatus}
              onPress={() =>
                updateAmbulanceStatus(AmbulanceStatus.AT_HOSPITAL)
              }
            />

            <StatusButton
              title="Cleaning"
              disabled={!isLoggedIn || updatingStatus}
              onPress={() =>
                updateAmbulanceStatus(AmbulanceStatus.CLEANING)
              }
            />
          </View>

          {/* Delay reasons */}
          <View style={styles.delayCard}>
            <Text style={styles.subsectionTitle}>
              Report a delay
            </Text>

            <Text style={styles.cardDescription}>
              Select the reason for the delay.
            </Text>

            {DELAY_REASONS.map((reason) => (
              <Pressable
                key={reason}
                style={[
                  styles.delayOption,
                  selectedDelay === reason && styles.selectedDelayOption,
                ]}
                onPress={() => setSelectedDelay(reason)}
                disabled={!isLoggedIn || updatingStatus}
                accessibilityRole="button"
                accessibilityState={{
                  selected: selectedDelay === reason,
                }}
              >
                <Text
                  style={[
                    styles.delayOptionText,
                    selectedDelay === reason && styles.selectedDelayText,
                  ]}
                >
                  {selectedDelay === reason ? '✓  ' : '○  '}
                  {reason}
                </Text>
              </Pressable>
            ))}

            <Pressable
              style={[
                styles.delayButton,
                (!isLoggedIn ||
                  updatingStatus ||
                  !selectedDelay ||
                  !currentStatus) &&
                  styles.disabledButton,
              ]}
              onPress={reportDelay}
              disabled={
                !isLoggedIn ||
                updatingStatus ||
                !selectedDelay ||
                !currentStatus
              }
            >
              <Text style={styles.actionButtonText}>
                Report delay
              </Text>
            </Pressable>
          </View>

          {/* Cleaning and restocking confirmation */}
          <View style={styles.readinessCard}>
            <Text style={styles.subsectionTitle}>
              Ready for another emergency?
            </Text>

            <Text style={styles.cardDescription}>
              Confirm both tasks before making your ambulance available.
            </Text>

            <Pressable
              style={styles.confirmationRow}
              onPress={() => setCleaningConfirmed(!cleaningConfirmed)}
              disabled={updatingStatus}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: cleaningConfirmed }}
            >
              <Text style={styles.confirmationIcon}>
                {cleaningConfirmed ? '☑' : '□'}
              </Text>

              <Text style={styles.confirmationText}>
                Ambulance has been cleaned
              </Text>
            </Pressable>

            <Pressable
              style={styles.confirmationRow}
              onPress={() => setRestockingConfirmed(!restockingConfirmed)}
              disabled={updatingStatus}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: restockingConfirmed }}
            >
              <Text style={styles.confirmationIcon}>
                {restockingConfirmed ? '☑' : '□'}
              </Text>

              <Text style={styles.confirmationText}>
                Medical equipment and supplies have been restocked
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.availableButton,
                (!isLoggedIn ||
                  updatingStatus ||
                  !cleaningConfirmed ||
                  !restockingConfirmed) &&
                  styles.disabledButton,
              ]}
              onPress={confirmAvailableAgain}
              disabled={
                !isLoggedIn ||
                updatingStatus ||
                !cleaningConfirmed ||
                !restockingConfirmed
              }
              accessibilityRole="button"
              accessibilityLabel="Confirm ambulance is ready and available"
            >
              <Text style={styles.actionButtonText}>
                Available again
              </Text>
            </Pressable>
          </View>

          {updatingStatus && (
            <ActivityIndicator
              style={styles.loader}
              color="#123047"
              size="large"
            />
          )}
        </View>

        <Text style={styles.footer}>
          Emergency Care Platform · Ambulance Crew
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable component for displaying crew and case information.
function InfoRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>
        {label}
      </Text>

      <Text style={styles.infoValue}>
        {value || 'Not available'}
      </Text>
    </View>
  );
}

// Reusable component for changing the ambulance status.
function StatusButton({
  title,
  onPress,
  disabled,
}: {
  title: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      style={[
        styles.statusButton,
        disabled && styles.disabledButton,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Set ambulance status to ${title}`}
    >
      <Text style={styles.statusButtonText}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  eyebrow: {
    color: '#B58A35',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    color: '#123047',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 5,
  },
  welcome: {
    color: '#64748B',
    fontSize: 14,
    marginTop: 5,
  },
  logoutButton: {
    minHeight: 48,
    paddingHorizontal: 15,
    justifyContent: 'center',
    backgroundColor: '#FCE8E8',
    borderRadius: 10,
  },
  logoutText: {
    color: '#B42318',
    fontWeight: '700',
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#123047',
  },
  subsectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#123047',
  },
  statusCard: {
    backgroundColor: '#E7F5EC',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#16803C',
  },
  statusTextContainer: {
    flex: 1,
  },
  cardTitle: {
    color: '#123047',
    fontSize: 16,
    fontWeight: '800',
  },
  cardDescription: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 21,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  infoRow: {
    gap: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF0F3',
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
  assignmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  assignmentTitle: {
    color: '#123047',
    fontSize: 17,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },
  label: {
    color: '#123047',
    fontWeight: '700',
    fontSize: 14,
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    color: '#123047',
    fontSize: 15,
    backgroundColor: '#FFFFFF',
  },
  acceptButton: {
    minHeight: 64,
    borderRadius: 12,
    backgroundColor: '#16803C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  declineButton: {
    minHeight: 64,
    borderRadius: 12,
    backgroundColor: '#B42318',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  currentStatusCard: {
    backgroundColor: '#E8EEF5',
    padding: 16,
    borderRadius: 12,
    gap: 6,
  },
  currentStatusLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  currentStatusValue: {
    color: '#123047',
    fontSize: 19,
    fontWeight: '800',
  },
  statusButtons: {
    gap: 10,
  },
  statusButton: {
    minHeight: 68,
    borderRadius: 12,
    backgroundColor: '#123047',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  statusButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },

  // MOB-06: Styling for the new case management navigation buttons.
  navigationButton: {
    minHeight: 60,
    backgroundColor: '#176B57',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  navigationButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },

  delayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  delayOption: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    justifyContent: 'center',
  },
  selectedDelayOption: {
    backgroundColor: '#E7F5EC',
    borderColor: '#16803C',
  },
  delayOptionText: {
    color: '#123047',
    fontSize: 15,
    fontWeight: '600',
  },
  selectedDelayText: {
    color: '#16803C',
    fontWeight: '800',
  },
  delayButton: {
    minHeight: 58,
    backgroundColor: '#B58A35',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  readinessCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  confirmationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    gap: 12,
    paddingVertical: 8,
  },
  confirmationIcon: {
    color: '#16803C',
    fontSize: 27,
    fontWeight: '800',
  },
  confirmationText: {
    color: '#123047',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  availableButton: {
    minHeight: 64,
    backgroundColor: '#16803C',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  disabledButton: {
    opacity: 0.45,
  },
  loader: {
    marginTop: 10,
  },
  footer: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
  },
});
