import React, { useState } from 'react';
import { SafeAreaView, Text, TextInput, Button, View, Alert, ScrollView } from 'react-native';
import * as Location from 'expo-location';
import { CaseStatus } from '@ecp/shared-types';
const API = 'http://localhost:3001';
export default function App() {
  const [mode, setMode] = useState<'PATIENT' | 'CREW'>('PATIENT');
  const [caseId, setCaseId] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [callback, setCallback] = useState('0820000000');
  const [token, setToken] = useState('');
  const [assignmentId, setAssignmentId] = useState('');
  async function requestHelp() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    let coords = { latitude: -26.2041, longitude: 28.0473 };
    if (status === 'granted') { const pos = await Location.getCurrentPositionAsync({}); coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude }; }
    const res = await fetch(API + '/emergency/requests', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': String(Date.now()) }, body: JSON.stringify({ callbackNumber: callback, latitude: coords.latitude, longitude: coords.longitude, accuracyMeters: 10, symptoms: ['chest pain'] }) });
    const body = await res.json();
    setCaseId(body.data.id); setCaseNumber(body.data.caseNumber);
    Alert.alert('Help requested', 'Case ' + body.data.caseNumber);
  }
  async function crewLogin() {
    const res = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'crew@ecp.test', password: 'Password123!' }) });
    const body = await res.json();
    setToken(body.data.accessToken);
  }
  async function respond(accept: boolean) {
    await fetch(API + '/dispatch/cases/' + caseId + '/assignments/' + assignmentId + '/respond', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ accept, reason: accept ? undefined : 'Too far' }) });
    Alert.alert(accept ? 'Accepted' : 'Declined');
  }
  async function setStatus(status: CaseStatus) { Alert.alert('Status sent', status); }
  async function sendPreAlert() { Alert.alert('Pre-alert sent'); }
  return <SafeAreaView style={{ flex: 1, padding: 16 }}><ScrollView>
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
      <Button title="Patient" onPress={() => setMode('PATIENT')} />
      <Button title="Crew" onPress={() => setMode('CREW')} />
    </View>
    {mode === 'PATIENT' && <View style={{ gap: 8 }}>
      <Text style={{ fontSize: 20 }}>Request help</Text>
      <TextInput value={callback} onChangeText={setCallback} placeholder="Callback number" style={{ borderWidth: 1, padding: 8 }} />
      <Button title="Request help now" onPress={requestHelp} />
      {caseNumber ? <Text>Case: {caseNumber}</Text> : null}
    </View>}
    {mode === 'CREW' && <View style={{ gap: 8 }}>
      <Button title="Log in as crew" onPress={crewLogin} />
      <TextInput value={caseId} onChangeText={setCaseId} placeholder="Case ID" style={{ borderWidth: 1, padding: 8 }} />
      <TextInput value={assignmentId} onChangeText={setAssignmentId} placeholder="Assignment ID" style={{ borderWidth: 1, padding: 8 }} />
      <Button title="Accept assignment" onPress={() => respond(true)} />
      <Button title="Decline assignment" onPress={() => respond(false)} />
      <Button title="Send pre-alert" onPress={sendPreAlert} />
      <Button title="Status: at scene" onPress={() => setStatus(CaseStatus.AT_SCENE)} />
      <Button title="Status: transporting" onPress={() => setStatus(CaseStatus.TRANSPORTING)} />
    </View>}
  </ScrollView></SafeAreaView>;
}
