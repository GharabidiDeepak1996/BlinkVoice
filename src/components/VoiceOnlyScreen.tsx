import React, {ReactNode} from 'react';
import {StyleSheet, Text, View} from 'react-native';

type VoiceOnlyScreenProps = {
  title: string;
  message: string;
  command?: string;
  children?: ReactNode;
};

function VoiceOnlyScreen({title, message, command, children}: VoiceOnlyScreenProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.logo} accessible={false}>
        <Text style={styles.logoText}>B</Text>
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>
      {command ? (
        <View accessible accessibilityLabel={command} style={styles.commandCard}>
          <Text style={styles.commandLabel}>VOICE COMMAND</Text>
          <Text style={styles.command}>{command}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#000000',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    alignItems: 'center',
    backgroundColor: '#FFD700',
    borderRadius: 38,
    height: 76,
    justifyContent: 'center',
    marginBottom: 24,
    width: 76,
  },
  logoText: {color: '#000000', fontSize: 46, fontWeight: '900'},
  title: {
    color: '#FFD700',
    fontSize: 44,
    fontWeight: '900',
    lineHeight: 52,
    textAlign: 'center',
  },
  message: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 30,
    marginTop: 18,
    textAlign: 'center',
  },
  commandCard: {
    backgroundColor: '#111111',
    borderColor: '#FFD700',
    borderRadius: 14,
    borderWidth: 3,
    marginTop: 30,
    padding: 20,
    width: '100%',
  },
  commandLabel: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  command: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    marginTop: 10,
    textAlign: 'center',
  },
});

export default VoiceOnlyScreen;
