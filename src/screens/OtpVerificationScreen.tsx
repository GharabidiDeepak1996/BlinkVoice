import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';

type Props = {demo: boolean; error: string; listening: boolean};

function OtpVerificationScreen({demo, error, listening}: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.step}>PHONE VERIFICATION</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {demo ? 'Speak your OTP' : 'Verifying automatically'}
      </Text>
      <Text style={styles.help}>
        {demo
          ? 'Demo OTP: 1 2 3 4 5 6'
          : 'BlinkVoice is waiting for Firebase to securely verify the SMS code.'}
      </Text>
      <View
        accessibilityLabel={
          demo ? 'Demo OTP is 1 2 3 4 5 6' : 'Waiting for automatic OTP verification'
        }
        accessibilityLiveRegion="polite"
        style={styles.status}>
        <ActivityIndicator color="#FFD700" size="large" />
        <Text style={styles.statusText}>
          {listening
            ? 'Listening for OTP'
            : demo
              ? 'Tap anywhere to speak OTP'
              : 'Waiting for SMS'}
        </Text>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1, justifyContent: 'center', padding: 24},
  step: {color: '#FFD700', fontSize: 15, fontWeight: '900', letterSpacing: 1.3},
  title: {color: '#FFFFFF', fontSize: 40, fontWeight: '900', lineHeight: 48, marginTop: 20},
  help: {color: '#FFD700', fontSize: 20, fontWeight: '700', lineHeight: 28, marginTop: 18},
  status: {alignItems: 'center', borderColor: '#FFD700', borderRadius: 14, borderWidth: 4, marginTop: 32, minHeight: 130, padding: 22},
  statusText: {color: '#FFFFFF', fontSize: 19, fontWeight: '800', marginTop: 16},
  error: {color: '#FF767A', fontSize: 18, fontWeight: '700', lineHeight: 25, marginTop: 18},
});

export default OtpVerificationScreen;
