
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  StyleSheet,
} from 'react-native';

  function ObservationInput({
    label,
    value,
    onChangeText,
    placeholder,
    decimal = false,
  }: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    placeholder: string;
    decimal?: boolean;
  }) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        />
      </View>
    );
  }

export default function ClinicalObservationsScreen() {
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [temperature, setTemperature] = useState('');
  const [oxygenSaturation, setOxygenSaturation] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');

  function validateObservations() {
    const fields = [
      { label: 'Systolic blood pressure', value: systolic, min: 1, max: 300 },
      { label: 'Diastolic blood pressure', value: diastolic, min: 1, max: 200 },
      { label: 'Pulse rate', value: pulse, min: 1, max: 300 },
      { label: 'Respiratory rate', value: respiratoryRate, min: 1, max: 100 },
      { label: 'Temperature', value: temperature, min: 25, max: 45 },
      { label: 'Oxygen saturation', value: oxygenSaturation, min: 0, max: 100 },
    ];

    for (const field of fields) {
      if (!field.value.trim()) {
        Alert.alert('Missing information', `Enter ${field.label.toLowerCase()}.`);
        return false;
      }

      const value = Number(field.value);

      if (!Number.isFinite(value) || value < field.min || value > field.max) {
        Alert.alert(
          'Invalid value',
          `Check the ${field.label.toLowerCase()} value.`
        );
        return false;
      }
    }

    return true;
  }

  function handleReview() {
    if (!validateObservations()) {
      return;
    }

    Alert.alert(
      'Observations captured',
      'The information has been entered on this screen but has NOT been saved to the backend. Backend integration is still required.'
    );
  }


  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Clinical Observations</Text>

        <Text style={styles.description}>
          Record the patient&apos;s clinical observations.
        </Text>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Backend integration pending</Text>
          <Text style={styles.noticeText}>
            Observations entered here are not yet saved to the patient&apos;s
            emergency case. Do not use this screen as the official clinical
            record.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Blood pressure</Text>

          <ObservationInput
            label="Systolic (mmHg)"
            value={systolic}
            onChangeText={setSystolic}
            placeholder="e.g. 120"
          />

          <ObservationInput
            label="Diastolic (mmHg)"
            value={diastolic}
            onChangeText={setDiastolic}
            placeholder="e.g. 80"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Vital signs</Text>

          <ObservationInput
            label="Pulse rate (beats/min)"
            value={pulse}
            onChangeText={setPulse}
            placeholder="e.g. 75"
          />

          <ObservationInput
            label="Respiratory rate (breaths/min)"
            value={respiratoryRate}
            onChangeText={setRespiratoryRate}
            placeholder="e.g. 16"
          />

          <ObservationInput
            label="Temperature (°C)"
            value={temperature}
            onChangeText={setTemperature}
            placeholder="e.g. 37.0"
            decimal
          />

          <ObservationInput
            label="Oxygen saturation (SpO2 %)"
            value={oxygenSaturation}
            onChangeText={setOxygenSaturation}
            placeholder="e.g. 98"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Clinical notes</Text>

          <TextInput
            style={styles.notesInput}
            value={clinicalNotes}
            onChangeText={setClinicalNotes}
            placeholder="Enter additional clinical observations or concerns..."
            multiline
            textAlignVertical="top"
          />
        </View>

        <Pressable
          style={styles.button}
          onPress={handleReview}
        >
          <Text style={styles.buttonText}>Validate Observations</Text>
        </Pressable>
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
  notice: {
    backgroundColor: '#FFF4D6',
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  noticeTitle: {
    color: '#8A5A00',
    fontSize: 15,
    fontWeight: '800',
  },
  noticeText: {
    color: '#654A13',
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  sectionTitle: {
    color: '#123047',
    fontSize: 18,
    fontWeight: '800',
  },
  field: {
    gap: 6,
  },
  label: {
    color: '#123047',
    fontSize: 14,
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
  notesInput: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 14,
    backgroundColor: '#FFFFFF',
    color: '#123047',
  },
  button: {
    minHeight: 58,
    borderRadius: 10,
    backgroundColor: '#123047',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
