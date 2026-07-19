import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';

type Props = {phone: string; error: string; listening: boolean};

function PhoneRegistrationScreen({phone, error, listening}: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.step}>STEP 1 OF 2</Text>
      <Text accessibilityRole="header" style={styles.title}>Say your mobile number</Text>
      <Text style={styles.help}>Wait for the vibration, then speak one digit at a time.</Text>
      <View accessible accessibilityLabel={phone ? `Mobile number ${phone}` : 'Waiting for mobile number'} style={styles.result}>
        {listening ? <ActivityIndicator color="#FFD700" size="large" /> : (
          <Text style={phone ? styles.number : styles.placeholder}>
            {phone ? phone.split('').join(' ') : 'Voice input ready'}
          </Text>
        )}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Text style={styles.voiceOnly}>VOICE CONTROL ACTIVE</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1, justifyContent: 'center', padding: 24},
  step: {color: '#FFD700', fontSize: 15, fontWeight: '900', letterSpacing: 1.3},
  title: {color: '#FFFFFF', fontSize: 40, fontWeight: '900', lineHeight: 48, marginTop: 20},
  help: {color: '#FFD700', fontSize: 20, fontWeight: '700', lineHeight: 28, marginTop: 18},
  result: {alignItems: 'center', backgroundColor: '#111111', borderColor: '#FFD700', borderRadius: 14, borderWidth: 4, justifyContent: 'center', marginTop: 32, minHeight: 120, padding: 18},
  number: {color: '#FFFFFF', fontSize: 27, fontWeight: '900', textAlign: 'center'},
  placeholder: {color: '#999999', fontSize: 19, fontWeight: '700'},
  error: {color: '#FF767A', fontSize: 18, fontWeight: '700', lineHeight: 25, marginTop: 16},
  voiceOnly: {color: '#000000', backgroundColor: '#FFD700', borderRadius: 10, fontSize: 18, fontWeight: '900', marginTop: 30, padding: 18, textAlign: 'center'},
});

export default PhoneRegistrationScreen;
