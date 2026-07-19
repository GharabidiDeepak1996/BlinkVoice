import React from 'react';
import {ActivityIndicator, StyleSheet, Text, TouchableOpacity, View} from 'react-native';

type Props = {busy: boolean; error: string; onRequest: () => void};

function PermissionIntroScreen({busy, error, onRequest}: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Enable microphone permission"
      accessibilityHint="Double-tap to open microphone permission setup"
      accessibilityState={{busy}}
      activeOpacity={0.8}
      disabled={busy}
      onPress={onRequest}
      style={styles.screen}>
      <View pointerEvents="none" style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Welcome to BlinkVoice</Text>
        <Text style={styles.message}>Microphone access is required for voice commands.</Text>
        <View style={styles.action}>
          {busy ? <ActivityIndicator color="#000000" size="large" /> : (
            <Text style={styles.actionText}>DOUBLE-TAP OR PRESS VOLUME</Text>
          )}
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1},
  content: {alignItems: 'center', flex: 1, justifyContent: 'center', padding: 24},
  title: {color: '#FFD700', fontSize: 43, fontWeight: '900', textAlign: 'center'},
  message: {color: '#FFFFFF', fontSize: 22, fontWeight: '700', lineHeight: 31, marginTop: 22, textAlign: 'center'},
  action: {alignItems: 'center', backgroundColor: '#FFD700', borderRadius: 14, justifyContent: 'center', marginTop: 36, minHeight: 96, padding: 18, width: '100%'},
  actionText: {color: '#000000', fontSize: 21, fontWeight: '900', textAlign: 'center'},
  error: {color: '#FFFFFF', fontSize: 17, fontWeight: '700', lineHeight: 24, marginTop: 22, textAlign: 'center'},
});

export default PermissionIntroScreen;
