
import React, { useCallback, useEffect, useState } from 'react';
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
  Linking,
} from 'react-native';

import MapView, {
  Marker,
  PROVIDER_GOOGLE,
} from 'react-native-maps';

import * as Location from 'expo-location';

import { apiRequest } from '../../services/api/client';

// MOB-07: Describes the optional case ID passed through navigation.
type CaseDetailsScreenProps = {
  route?: {
    params?: {
      caseId?: string;
    };
  };
};

// Describes the emergency case information returned by the backend.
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

// Sne's backend uses a global response envelope.
type ApiEnvelope<T> = {
  data: T;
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

  // MOB-08: Stores the ambulance crew member's current GPS coordinates.
  const [crewLocation, setCrewLocation] =
    useState<Location.LocationObjectCoords | null>(null);

  // MOB-08: Gives feedback about the GPS permission and location request.
  const [locationMessage, setLocationMessage] = useState(
    'Getting your current location...'
  );

  /**
   * Loads case information from the backend.
   *
   * The case ID is passed as an argument so this function does not
   * depend on changing input state.
   */
  const loadCaseDetails = useCallback(async (requestedCaseId: string) => {
    const idToLoad = requestedCaseId.trim();

    if (!idToLoad) {
      Alert.alert('Missing case ID', 'Please enter a case ID.');
      return;
    }

    try {
      setLoading(true);
      setCaseDetails(null);
      setCaseId(idToLoad);

      // The backend returns { data: caseDetails } because of
      // its global EnvelopeInterceptor.
      const response = await apiRequest<ApiEnvelope<CaseDetails>>(
        `/emergency/cases/${encodeURIComponent(idToLoad)}`
      );

      // Store the actual case rather than the outer response wrapper.
      setCaseDetails(response.data);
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
  }, []);

  // MOB-07: Automatically load a case when opened from a notification.
  useEffect(() => {
    if (incomingCaseId) {
      setTimeout(() => { void loadCaseDetails(incomingCaseId); }, 0);
    }
  }, [incomingCaseId, loadCaseDetails]);

  // MOB-08: Retrieve the crew member's current GPS position.
  useEffect(() => {
    let isMounted = true;

    async function getCrewLocation() {
      try {
        const permission =
          await Location.requestForegroundPermissionsAsync();

        if (!permission.granted) {
          if (isMounted) {
            setLocationMessage(
              'Location permission was not granted. ' +
              "The patient's location can still be viewed."
            );
          }
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (isMounted) {
          setCrewLocation(position.coords);
          setLocationMessage(
            'Your current location is available.'
          );
        }
      } catch {
        if (isMounted) {
          setLocationMessage(
            'Unable to retrieve your current location. ' +
            'Please check your device location settings.'
          );
        }
      }
    }

    void getCrewLocation();

    return () => {
      isMounted = false;
    };
  }, []);

  // MOB-08: Check whether valid patient GPS coordinates exist.
  const hasPatientLocation =
    typeof caseDetails?.latitude === 'number' &&
    Number.isFinite(caseDetails.latitude) &&
    typeof caseDetails?.longitude === 'number' &&
    Number.isFinite(caseDetails.longitude);

  // MOB-08: Calculate a map region showing the patient and crew.
  const mapRegion = hasPatientLocation
    ? {
        latitude: crewLocation
          ? (caseDetails!.latitude! + crewLocation.latitude) / 2
          : caseDetails!.latitude!,
        longitude: crewLocation
          ? (caseDetails!.longitude! + crewLocation.longitude) / 2
          : caseDetails!.longitude!,
        latitudeDelta: crewLocation
          ? Math.max(
              Math.abs(
                caseDetails!.latitude! - crewLocation.latitude
              ) * 2,
              0.01
            )
          : 0.01,
        longitudeDelta: crewLocation
          ? Math.max(
              Math.abs(
                caseDetails!.longitude! - crewLocation.longitude
              ) * 2,
              0.01
            )
          : 0.01,
      }
    : undefined;

  // MOB-08: Open Google Maps with driving directions to the patient.
  async function openGoogleMaps() {
    if (!hasPatientLocation || !caseDetails) {
      Alert.alert(
        'Location unavailable',
        "The patient's GPS coordinates are not available."
      );
      return;
    }

    const destination =
      `${caseDetails.latitude},${caseDetails.longitude}`;

    const mapsUrl =
      'https://www.google.com/maps/dir/?api=1' +
      `&destination=${encodeURIComponent(destination)}` +
      '&travelmode=driving';

    try {
      await Linking.openURL(mapsUrl);
    } catch {
      Alert.alert(
        'Unable to open Google Maps',
        'Please check that a maps application or browser is available.'
      );
    }
  }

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
          onPress={() => void loadCaseDetails(caseId)}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              Load Case Details
            </Text>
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

            {/* MOB-08: Display patient and crew positions on a map. */}
            <Text style={styles.cardTitle}>
              Emergency Location Map
            </Text>

            {hasPatientLocation && mapRegion ? (
              <>
                <MapView
                  provider={PROVIDER_GOOGLE}
                  style={styles.map}
                  region={mapRegion}
                  showsCompass
                  showsScale
                >
                  {/* Patient marker uses GPS coordinates from the case. */}
                  <Marker
                    coordinate={{
                      latitude: caseDetails.latitude!,
                      longitude: caseDetails.longitude!,
                    }}
                    title="Patient location"
                    description={
                      caseDetails.address || 'Emergency location'
                    }
                    pinColor="red"
                  />

                  {/* Crew marker shows the device's current GPS position. */}
                  {crewLocation && (
                    <Marker
                      coordinate={{
                        latitude: crewLocation.latitude,
                        longitude: crewLocation.longitude,
                      }}
                      title="Ambulance crew"
                      description="Your current GPS location"
                      pinColor="blue"
                    />
                  )}
                </MapView>

                <View style={styles.mapLegend}>
                  <Text style={styles.legendText}>
                    Red pin: Patient location
                  </Text>

                  <Text style={styles.legendText}>
                    Blue pin: Your current location
                  </Text>
                </View>

                <Pressable
                  style={styles.mapsButton}
                  onPress={openGoogleMaps}
                >
                  <Text style={styles.buttonText}>
                    Open Navigation in Google Maps
                  </Text>
                </Pressable>

                <Text style={styles.locationMessage}>
                  {locationMessage}
                </Text>
              </>
            ) : (
              <View style={styles.locationUnavailable}>
                <Text style={styles.locationUnavailableTitle}>
                  Patient GPS location unavailable
                </Text>

                <Text style={styles.description}>
                  The backend has not supplied valid latitude and
                  longitude coordinates for this case.
                </Text>

                <Text style={styles.locationMessage}>
                  {locationMessage}
                </Text>
              </View>
            )}

            <Text style={styles.cardTitle}>Hospital Pre-alerts</Text>

            {caseDetails.preAlerts?.length ? (
              caseDetails.preAlerts.map((alert) => (
                <View key={alert.id} style={styles.alertCard}>
                  <Info
                    label="Service"
                    value={alert.requiredService}
                  />
                  <Info
                    label="Summary"
                    value={alert.clinicalSummary}
                  />
                  <Info
                    label="Priority"
                    value={alert.priority}
                  />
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

// Reusable component for displaying case information.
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
    textAlign: 'center',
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
  map: {
    width: '100%',
    height: 260,
    borderRadius: 12,
  },
  mapLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingVertical: 10,
  },
  legendText: {
    color: '#123047',
    fontSize: 13,
    fontWeight: '600',
  },
  mapsButton: {
    minHeight: 52,
    borderRadius: 10,
    backgroundColor: '#16804A',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  locationMessage: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
  },
  locationUnavailable: {
    backgroundColor: '#F4F7FA',
    padding: 14,
    borderRadius: 10,
    gap: 8,
  },
  locationUnavailableTitle: {
    color: '#B45309',
    fontWeight: '800',
    fontSize: 15,
  },
});
