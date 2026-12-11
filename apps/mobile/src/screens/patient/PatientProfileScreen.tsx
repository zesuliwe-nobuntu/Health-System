import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { patientCopy, PatientLanguage } from './patientCopy';
import { patientTheme } from './patientTheme';

export default function PatientProfileScreen() {
  const [allergies, setAllergies] = useState('');
  const [medications, setMedications] = useState('');
  const [conditions, setConditions] = useState('');
  const [pregnancy, setPregnancy] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [emergencyContactNumber, setEmergencyContactNumber] = useState('');
  const [medicalAid, setMedicalAid] = useState('');
  const [language, setLanguage] = useState<PatientLanguage>('en');
  const text = patientCopy[language];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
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
        <View style={styles.card}>
        <Text style={styles.title}>{text.profileTitle}</Text>
        <Text style={styles.description}>
          {text.profileDescription}
        </Text>

        <Text style={styles.label}>{text.allergies}</Text>
        <TextInput
          style={styles.input}
          value={allergies}
          onChangeText={setAllergies}
          placeholder={text.allergiesPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.allergies}, optional`}
        />

        <Text style={styles.label}>{text.medications}</Text>
        <TextInput
          style={styles.input}
          value={medications}
          onChangeText={setMedications}
          placeholder={text.medicationsPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.medications}, optional`}
        />

        <Text style={styles.label}>{text.conditions}</Text>
        <TextInput
          style={styles.input}
          value={conditions}
          onChangeText={setConditions}
          placeholder={text.conditionsPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.conditions}, optional`}
        />

        <Text style={styles.label}>{text.pregnancy}</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={pregnancy}
          onChangeText={setPregnancy}
          placeholder={text.pregnancyPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.pregnancy}, optional`}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>{text.emergencyContact}</Text>
        <TextInput
          style={styles.input}
          value={emergencyContact}
          onChangeText={setEmergencyContact}
          placeholder={text.emergencyContactPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.emergencyContact}, optional`}
        />

        <Text style={styles.label}>{text.emergencyContactNumber}</Text>
        <TextInput
          style={styles.input}
          value={emergencyContactNumber}
          onChangeText={setEmergencyContactNumber}
          placeholder={text.emergencyContactNumber}
          placeholderTextColor={patientTheme.muted}
          keyboardType="phone-pad"
          accessibilityLabel={`${text.emergencyContactNumber}, optional`}
        />

        <Text style={styles.label}>{text.medicalAid}</Text>
        <TextInput
          style={styles.input}
          value={medicalAid}
          onChangeText={setMedicalAid}
          placeholder={text.medicalAidPlaceholder}
          placeholderTextColor={patientTheme.muted}
          accessibilityLabel={`${text.medicalAid}, optional`}
        />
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
    gap: 12,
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
    fontSize: 25,
    fontWeight: 'bold',
    color: patientTheme.navy,
  },
  description: {
    fontSize: 15,
    color: patientTheme.muted,
    lineHeight: 22,
  },
  accessibilityButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  accessibilityText: {
    color: patientTheme.teal,
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: patientTheme.navy,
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
  multilineInput: {
    minHeight: 96,
  },
});
