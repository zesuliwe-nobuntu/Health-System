
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';

export default function PatientHandoverScreen() {
  const [receivingClinician, setReceivingClinician] = useState('');
  const [unresolvedIssues, setUnresolvedIssues] = useState('');
  const [nextResponsibleTeam, setNextResponsibleTeam] = useState('');

  const validateHandover = () => {
    if (!receivingClinician.trim()) {
      Alert.alert(
        'Required information',
        "Please enter the receiving clinician's name.",
      );
      return;
    }

    Alert.alert(
      'Handover details captured',
      'The information has been checked on this screen but has NOT been submitted or saved. Backend permission is still required for ambulance crew handover.',
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Patient Handover</Text>

        <Text style={styles.description}>
          Record the information needed when transferring patient care
          to the receiving hospital team.
        </Text>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Backend integration pending</Text>
          <Text style={styles.noticeText}>
            Ambulance crew handover submission is not currently authorised
            by the backend. These details will not be saved or submitted.
          </Text>
        </View>

        <Text style={styles.label}>
          Receiving clinician name *
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Enter clinician's full name"
          value={receivingClinician}
          onChangeText={setReceivingClinician}
        />

        <Text style={styles.label}>Outstanding concerns</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Enter any unresolved issues or concerns"
          value={unresolvedIssues}
          onChangeText={setUnresolvedIssues}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Next responsible team</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter the next responsible team"
          value={nextResponsibleTeam}
          onChangeText={setNextResponsibleTeam}
        />

        <Pressable
          style={styles.button}
          onPress={validateHandover}
        >
          <Text style={styles.buttonText}>
            Validate Handover Details
          </Text>
        </Pressable>

        <Text style={styles.footer}>
          Patient routing is never changed automatically by this screen.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#153B35',
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    color: '#555',
    lineHeight: 22,
    marginBottom: 20,
  },
  notice: {
    backgroundColor: '#FFF3CD',
    borderColor: '#E5C76B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    marginBottom: 22,
  },
  noticeTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#765B00',
    marginBottom: 6,
  },
  noticeText: {
    fontSize: 14,
    color: '#654F00',
    lineHeight: 21,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#263B36',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0D7D5',
    borderRadius: 8,
    padding: 13,
    fontSize: 15,
    color: '#222',
  },
  multiline: {
    minHeight: 110,
  },
  button: {
    backgroundColor: '#176B57',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 25,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  footer: {
    textAlign: 'center',
    color: '#666',
    fontSize: 13,
    marginTop: 20,
  },
});
