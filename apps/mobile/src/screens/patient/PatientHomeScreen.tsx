import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import Constants from 'expo-constants';
import { patientCopy, PatientLanguage } from './patientCopy';
import { patientTheme } from './patientTheme';

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
const isPrivateDevelopmentHost = Boolean(
  expoHost &&
    /^(localhost|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/.test(expoHost),
);
const API =
  configuredApiUrl ||
  (isPrivateDevelopmentHost ? `http://${expoHost}:3001` : 'http://localhost:3001');

function describeRequestError(body: any, status: number) {
  const apiError = body?.error;
  const details = apiError?.details;
  const detailMessage = Array.isArray(details)
    ? details.filter((item) => typeof item === 'string').join(' ')
    : typeof details === 'string'
      ? details
      : '';
  const message = apiError?.message ?? body?.message;
  return [message, detailMessage].filter(Boolean).join(' ') || `Request failed (HTTP ${status}).`;
}

type PatientHomeScreenProps = {
  navigation: {
    navigate: (screen: 'PatientProfile') => void;
  };
};

export default function PatientHomeScreen({
  navigation,
}: PatientHomeScreenProps) {
  const [callback, setCallback] = useState('');
  const [caseId, setCaseId] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestFor, setRequestFor] = useState<'SELF' | 'OTHER'>('SELF');
  const [patientName, setPatientName] = useState('');
  const [emergencyType, setEmergencyType] = useState('');
  const [emergencyDetails, setEmergencyDetails] = useState('');
  const [voiceCallback, setVoiceCallback] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [language, setLanguage] = useState<PatientLanguage>('en');
  const text = patientCopy[language];

  async function requestHelp() {
    if (!callback.trim()) {
      Alert.alert(
        text.callbackRequired,
        text.callbackRequiredMessage
      );
      return;
    }

    try {
      setLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          text.locationPermission,
          text.locationPermissionMessage
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({});
      const symptoms = [emergencyType, emergencyDetails.trim()]
        .filter(Boolean);
      if (voiceCallback) {
        symptoms.push('Caller prefers a voice callback.');
      }

      const response = await fetch(`${API}/emergency/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `${Date.now()}-${Math.random()}`,
        },
        body: JSON.stringify({
          callbackNumber: callback.trim(),
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy ?? undefined,
          symptoms,
          ...(requestFor === 'OTHER' && patientName.trim()
            ? {
                onBehalfOf: patientName.trim(),
                patientName: patientName.trim(),
              }
            : {}),
        }),
      });

      const responseText = await response.text();
      let body: any;
      try {
        body = responseText ? JSON.parse(responseText) : null;
      } catch {
        body = null;
      }

      if (!response.ok) {
        throw new Error(describeRequestError(body, response.status));
      }
      if (!body?.data?.id || !body?.data?.caseNumber) {
        throw new Error('The API response did not include the emergency case number.');
      }

      setCaseId(body.data.id);
      setCaseNumber(body.data.caseNumber);
      Alert.alert(text.helpRequested, `${text.caseNumber}: ${body.data.caseNumber}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : text.requestFailedMessage;
      const isNetworkError = /network request failed|failed to fetch|networkerror/i.test(message);
      Alert.alert(
        text.requestFailed,
        isNetworkError
          ? `Cannot reach the API at ${API}. Confirm the phone and computer are on the same Wi-Fi and that port 3001 is allowed through the computer firewall.`
          : message,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
        <Text style={[styles.title, largeText && styles.largeTitle]}>
          {text.title}
        </Text>
        <Text style={[styles.description, largeText && styles.largeText]}>
          {text.intro}
        </Text>

        <Pressable
          onPress={() => setLargeText((value) => !value)}
          style={styles.accessibilityButton}
          accessibilityRole="button"
          accessibilityLabel={
            largeText ? text.normalText : text.increaseText
          }
          accessibilityState={{ selected: largeText }}
        >
          <Text style={[styles.accessibilityText, largeText && styles.largeText]}>
            {largeText ? text.normalText : text.increaseText}
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            setLanguage((current) => current === 'en' ? 'zu' : 'en')
          }
          style={styles.accessibilityButton}
          accessibilityRole="button"
          accessibilityLabel={`${text.languageLabel}: ${text.language}`}
        >
          <Text style={styles.accessibilityText}>{text.language}</Text>
        </Pressable>

        <Text style={[styles.label, largeText && styles.largeText]}>
          {text.callbackNumber}
        </Text>
        <TextInput
          style={[styles.input, largeText && styles.largeInputText]}
          value={callback}
          onChangeText={setCallback}
          placeholder={text.callbackPlaceholder}
          placeholderTextColor={patientTheme.muted}
          keyboardType="phone-pad"
          accessibilityLabel={`${text.callbackNumber}, required`}
          textContentType="telephoneNumber"
        />
        <Text style={[styles.locationNote, largeText && styles.largeText]}>
          {text.locationNote}
        </Text>

        <Pressable
          onPress={requestHelp}
          disabled={loading}
          style={[styles.requestButton, loading && styles.disabledButton]}
          accessibilityRole="button"
          accessibilityLabel={text.requestHelp}
          accessibilityState={{ disabled: loading, busy: loading }}
        >
          <Text style={[styles.requestButtonText, largeText && styles.largeText]}>
            {loading ? text.requestingHelp : text.requestHelp}
          </Text>
        </Pressable>

        <Text style={[styles.sectionTitle, largeText && styles.largeText]}>
          {text.optionalDetails}
        </Text>
        <Text style={[styles.description, largeText && styles.largeText]}>
          {text.optionalDetailsDescription}
        </Text>

        <Text style={[styles.label, largeText && styles.largeText]}>
          {text.whatIsHappening}
        </Text>
        <View style={styles.optionContainer}>
          {[
            { value: 'Medical emergency', label: text.medicalEmergency },
            { value: 'Road accident', label: text.roadAccident },
            { value: 'Injury', label: text.injury },
            { value: 'Other', label: text.other },
          ].map(({ value, label }) => (
              <Pressable
                key={value}
                style={[
                  styles.option,
                  emergencyType === value && styles.selectedOption,
                ]}
                onPress={() =>
                  setEmergencyType((current) => current === value ? '' : value)
                }
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: emergencyType === value }}
              >
                <Text style={[styles.optionText, largeText && styles.largeText]}>
                  {label}
                </Text>
              </Pressable>
            ))}
        </View>

        <Text style={[styles.label, largeText && styles.largeText]}>
          {text.briefDetails}
        </Text>
        <TextInput
          style={[
            styles.input,
            styles.detailsInput,
            largeText && styles.largeInputText,
          ]}
          value={emergencyDetails}
          onChangeText={setEmergencyDetails}
          placeholder={text.briefDetailsPlaceholder}
          placeholderTextColor={patientTheme.muted}
          multiline
          textAlignVertical="top"
          accessibilityLabel={text.optionalDetailsDescription}
        />

        <Text style={[styles.label, largeText && styles.largeText]}>
          {text.whoNeedsHelp}
        </Text>
        <View style={styles.optionContainer}>
          {(['SELF', 'OTHER'] as const).map((person) => (
            <Pressable
              key={person}
              style={[
                styles.option,
                requestFor === person && styles.selectedOption,
              ]}
              onPress={() => setRequestFor(person)}
              accessibilityRole="button"
              accessibilityState={{ selected: requestFor === person }}
            >
              <Text style={[styles.optionText, largeText && styles.largeText]}>
                {person === 'SELF' ? text.myself : text.someoneElse}
              </Text>
            </Pressable>
          ))}
        </View>
        {requestFor === 'OTHER' && (
          <TextInput
            style={[styles.input, largeText && styles.largeInputText]}
            value={patientName}
            onChangeText={setPatientName}
            placeholder={text.personNamePlaceholder}
            placeholderTextColor={patientTheme.muted}
            accessibilityLabel={text.personNamePlaceholder}
          />
        )}

        <Text style={[styles.label, largeText && styles.largeText]}>
          {text.callbackPreference}
        </Text>
        <View style={styles.optionContainer}>
          {([false, true] as const).map((preferVoice) => (
            <Pressable
              key={String(preferVoice)}
              style={[
                styles.option,
                voiceCallback === preferVoice && styles.selectedOption,
              ]}
              onPress={() => setVoiceCallback(preferVoice)}
              accessibilityRole="button"
              accessibilityState={{ selected: voiceCallback === preferVoice }}
            >
              <Text style={[styles.optionText, largeText && styles.largeText]}>
                {preferVoice ? text.voiceCallback : text.noPreference}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => navigation.navigate('PatientProfile')}
          style={styles.profileButton}
          accessibilityRole="button"
          accessibilityLabel={text.profileAccessibility}
        >
          <Text style={[styles.profileButtonText, largeText && styles.largeText]}>
            {text.profile}
          </Text>
        </Pressable>

        {caseNumber ? (
          <View style={styles.caseInfo} accessibilityRole="summary">
            <Text style={[styles.caseText, largeText && styles.largeText]}>
              {text.caseNumber}: {caseNumber}
            </Text>
            <Text style={[styles.caseText, largeText && styles.largeText]}>
              {text.caseId}: {caseId}
            </Text>
          </View>
        ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: patientTheme.background,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    gap: 14,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: patientTheme.border,
    backgroundColor: patientTheme.surface,
    shadowColor: patientTheme.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: patientTheme.navy,
  },
  largeTitle: {
    fontSize: 32,
  },
  description: {
    fontSize: 15,
    color: patientTheme.muted,
    lineHeight: 22,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: patientTheme.navy,
  },
  sectionTitle: {
    marginTop: 12,
    fontSize: 19,
    fontWeight: '700',
    color: patientTheme.navy,
  },
  largeText: {
    fontSize: 20,
  },
  accessibilityButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  accessibilityText: {
    color: patientTheme.teal,
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  input: {
    borderWidth: 1,
    borderColor: patientTheme.border,
    borderRadius: 8,
    padding: 12,
    minHeight: 52,
    fontSize: 16,
    color: patientTheme.text,
    backgroundColor: patientTheme.surface,
  },
  largeInputText: {
    fontSize: 20,
  },
  detailsInput: {
    minHeight: 92,
  },
  locationNote: {
    color: patientTheme.muted,
    fontSize: 14,
    lineHeight: 20,
    padding: 12,
    borderRadius: 8,
    backgroundColor: patientTheme.background,
  },
  requestButton: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 10,
    backgroundColor: patientTheme.teal,
  },
  disabledButton: {
    opacity: 0.65,
  },
  requestButtonText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
  optionContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  option: {
    minHeight: 52,
    minWidth: '46%',
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: patientTheme.border,
    borderRadius: 8,
  },
  optionText: {
    color: patientTheme.text,
    fontSize: 16,
    textAlign: 'center',
  },
  selectedOption: {
    borderColor: patientTheme.teal,
    backgroundColor: patientTheme.tealLight,
  },
  profileButton: {
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: patientTheme.teal,
    borderRadius: 8,
    padding: 12,
  },
  profileButtonText: {
    color: patientTheme.teal,
    fontSize: 16,
    fontWeight: '600',
  },
  caseInfo: {
    marginTop: 8,
    padding: 12,
    backgroundColor: patientTheme.tealLight,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: patientTheme.border,
  },
  caseText: {
    fontSize: 15,
    marginBottom: 5,
    color: patientTheme.navy,
  },
});
