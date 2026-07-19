import React, {useCallback, useEffect, useRef, useState} from 'react';
import Tts from 'react-native-tts';
import {
  ActivityIndicator,
  AppState,
  Animated,
  KeyboardAvoidingView,
  Keyboard,
  DeviceEventEmitter,
  PermissionsAndroid,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import {TRANSITION_DELAY_MS, VOICE_PROMPTS} from '../constants/voicePrompts';
import type {AppScreen} from './types';
import {voiceInput} from '../services/voiceInput';
import SignInScreen from '../screens/SignInScreen';
import SignUpScreen from '../screens/SignUpScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import HomeView from '../screens/HomeScreen';
import NameRegistrationScreen from '../screens/NameRegistrationScreen';
import PermissionView from '../screens/PermissionIntroScreen';
import PhoneRegistrationScreen from '../screens/PhoneRegistrationScreen';
import LocationScreen from '../screens/LocationScreen';

function VoiceFlowController() {
  const [screen, setScreen] = useState<AppScreen>('PERMISSION_INTRO');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [nameError, setNameError] = useState('');
  const [_submitting, setSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [permissionError, setPermissionError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pendingTransition = useRef<ReturnType<typeof setTimeout> | null>(null);
  const permissionRequestActive = useRef(false);
  const waitingForVoiceAccess = useRef(false);
  const voiceMode = useRef<'welcome' | 'phone' | 'confirm' | 'name'>('welcome');
  const recognizedPhone = useRef('');
  const speakThenListenRef = useRef<
    (message: string, mode: 'welcome' | 'phone' | 'confirm' | 'name') => void
  >(() => undefined);

  const beginNativeListening = useCallback(
    (mode: 'welcome' | 'phone' | 'confirm' | 'name') => {
    voiceMode.current = mode;
    setIsListening(true);
    Vibration.vibrate(mode === 'confirm' ? [0, 70, 70, 70] : 90);
    voiceInput.startListening();
  }, []);

  const speakThenListen = useCallback((
    message: string,
    mode: 'welcome' | 'phone' | 'confirm' | 'name',
  ) => {
    let utteranceId: string | number;
    let started = false;
    let fallbackTimer: ReturnType<typeof setTimeout>;
    let finishSubscription: {remove: () => void} | undefined;

    const startListeningOnce = () => {
      if (started) {
        return;
      }
      started = true;
      clearTimeout(fallbackTimer);
      finishSubscription?.remove();
      // Give Android audio focus time to move from TTS output to microphone input.
      setTimeout(() => beginNativeListening(mode), 700);
    };

    const onFinish = (event: {utteranceId: string | number}) => {
      if (String(event.utteranceId) !== String(utteranceId)) {
        return;
      }
      startListeningOnce();
    };
    // The runtime returns an EventSubscription even though react-native-tts's
    // bundled TypeScript declaration incorrectly says this returns void.
    finishSubscription = Tts.addEventListener(
      'tts-finish',
      onFinish,
    ) as unknown as {remove: () => void};
    utteranceId = Tts.speak(message);
    // Some Android TTS engines omit tts-finish. Never leave voice users stuck.
    fallbackTimer = setTimeout(startListeningOnce, 8000);
  }, [beginNativeListening]);
  speakThenListenRef.current = speakThenListen;

  useEffect(() => {
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO).then(
      granted => {
        if (granted) {
          setScreen('WELCOME');
        }
      },
    );
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async nextState => {
      if (nextState !== 'active' || !waitingForVoiceAccess.current) {
        return;
      }

      const enabled = await voiceInput.isVoiceAccessEnabled();
      if (enabled) {
        waitingForVoiceAccess.current = false;
        setTimeout(() => requestMicrophonePermission(), 500);
      } else {
        Tts.speak(
          'Voice Access is not enabled yet. Enable Voice Access in Accessibility settings, then return to BlinkVoice.',
        );
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;

    Vibration.vibrate(80);
    Tts.getInitStatus()
      .then(() => {
        if (active) {
          Tts.stop();
          if (screen === 'WELCOME') {
            speakThenListenRef.current(
              `${VOICE_PROMPTS.WELCOME} Say sign in or sign up.`,
              'welcome',
            );
          } else if (screen === 'REG_PHONE') {
            speakThenListenRef.current(VOICE_PROMPTS.REG_PHONE, 'phone');
          } else if (screen === 'REG_NAME') {
            speakThenListenRef.current(
              'Name registration. Please say your full name.',
              'name',
            );
          } else {
            Tts.speak(VOICE_PROMPTS[screen]);
          }
        }
      })
      .catch(() => {
        // The phone has no enabled TTS engine; keep the UI usable.
      });

    return () => {
      active = false;
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== 'PERMISSION_INTRO') {
      return;
    }

    const subscription = DeviceEventEmitter.addListener(
      'hardwareVolumeKey',
      () => {
        requestMicrophonePermission();
      },
    );

    return () => subscription.remove();
  }, [screen]);

  useEffect(() => {
    const resultSubscription = DeviceEventEmitter.addListener(
      'voiceInputResult',
      (spoken: string) => {
        setIsListening(false);
        const command = spoken.trim().toLowerCase();

        if (voiceMode.current === 'welcome') {
          if (/\b(sign up|signup|register|new account)\b/.test(command)) {
            setScreen('SIGN_UP');
          } else if (/\b(sign in|signin|login|log in)\b/.test(command)) {
            setName(currentName => currentName.trim() || 'Friend');
            setScreen('SIGN_IN');
          } else {
            speakThenListen(
              'I did not understand. Please say sign in or sign up.',
              'welcome',
            );
          }
          return;
        }

        if (voiceMode.current === 'name') {
          const spokenName = spoken.trim().replace(/[^a-zA-Z '-]/g, '');
          if (spokenName.length >= 2) {
            setName(spokenName);
            Vibration.vibrate([0, 110, 90, 110]);
            setScreen('HOME_MOCK');
          } else {
            speakThenListen(
              'I could not hear your name clearly. Please say your full name again.',
              'name',
            );
          }
          return;
        }

        if (voiceMode.current === 'confirm') {
          const answer = command;
          if (/\b(yes|yeah|correct|confirm|okay|ok)\b/.test(answer)) {
            Vibration.vibrate([0, 110, 90, 110]);
            setPhoneError('');
            setScreen('REG_NAME');
          } else if (/\b(no|wrong|retry|again)\b/.test(answer)) {
            recognizedPhone.current = '';
            setPhone('');
            setPhoneError('');
            speakThenListen(
              'Okay. Please say your mobile number again, one digit at a time.',
              'phone',
            );
          } else {
            speakThenListen(
              'I did not understand. Say yes to confirm, or no to speak the number again.',
              'confirm',
            );
          }
          return;
        }

        const expandedSpoken = spoken
          .toLowerCase()
          .replace(
            /\btriple\s+(zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b/g,
            '$1 $1 $1',
          )
          .replace(
            /\bdouble\s+(zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b/g,
            '$1 $1',
          );
        const digits = expandedSpoken
          .replace(/zero|oh/g, '0')
          .replace(/one/g, '1')
          .replace(/two|to|too/g, '2')
          .replace(/three/g, '3')
          .replace(/four|for/g, '4')
          .replace(/five/g, '5')
          .replace(/six/g, '6')
          .replace(/seven/g, '7')
          .replace(/eight|ate/g, '8')
          .replace(/nine/g, '9')
          .replace(/\D/g, '');

        if (digits.length < 7) {
          setPhone('');
          setPhoneError('I could not hear a complete mobile number. Please try again.');
          speakThenListen(
            'I could not hear a complete mobile number. Please say it again, one digit at a time.',
            'phone',
          );
          return;
        }

        recognizedPhone.current = digits;
        setPhone(digits);
        setPhoneError('');
        Vibration.vibrate(120);
        speakThenListen(
          `I heard ${digits.split('').join(' ')}. Say yes if this is correct, or no to try again.`,
          'confirm',
        );
      },
    );
    const errorSubscription = DeviceEventEmitter.addListener('voiceInputError', () => {
      setIsListening(false);
      setPhoneError('I could not hear you. Listening again.');
      speakThenListen('I could not hear you. Please try again.', voiceMode.current);
    });

    return () => {
      resultSubscription.remove();
      errorSubscription.remove();
    };
  }, [speakThenListen]);

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [screen, fadeAnim]);

  useEffect(() => {
    if (screen !== 'SIGN_IN' && screen !== 'SIGN_UP') {
      return;
    }

    const destination = screen === 'SIGN_IN' ? 'HOME_MOCK' : 'LOCATION';
    const timer = setTimeout(() => setScreen(destination), 2500);
    return () => clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    return () => {
      if (pendingTransition.current) {
        clearTimeout(pendingTransition.current);
      }
    };
  }, []);

  // TODO: remove with the remaining legacy presentation helpers below.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const press = (action: () => void) => {
    Vibration.vibrate(80);
    action();
  };

  const requestMicrophonePermission = async () => {
    if (permissionRequestActive.current || waitingForVoiceAccess.current) {
      return;
    }

    permissionRequestActive.current = true;
    setPermissionBusy(true);
    setPermissionError('');
    Vibration.vibrate(140);
    await Tts.stop();

    try {
      const voiceAccessEnabled =
        await voiceInput.isVoiceAccessEnabled();
      if (!voiceAccessEnabled) {
        const setupMessage =
          'Voice Access is not enabled. Android Accessibility settings will open now. Select Voice Access and turn it on, then return to BlinkVoice.';
        setPermissionError(setupMessage);
        Tts.speak(setupMessage);
        waitingForVoiceAccess.current = true;
        setTimeout(() => voiceInput.openVoiceAccessSettings(), 4500);
        return;
      }

      const status = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );

      if (status === PermissionsAndroid.RESULTS.GRANTED) {
        Vibration.vibrate([0, 110, 100, 110]);
        setScreen('WELCOME');
        return;
      }

      const neverAskAgain = status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
      const message = neverAskAgain
        ? 'Microphone permission is blocked. Open Android Settings, choose Apps, BlinkVoice, Permissions, and allow Microphone. Then return and double-tap this screen.'
        : 'Microphone permission was denied. Double-tap anywhere to try again, then select While using the app.';
      setPermissionError(message);
      Tts.speak(message);
    } catch {
      const message =
        'BlinkVoice could not open the permission window. Please double-tap to try again.';
      setPermissionError(message);
      Tts.speak(message);
    } finally {
      permissionRequestActive.current = false;
      setPermissionBusy(false);
    }
  };

  const showHome = () => {
    setName(currentName => currentName.trim() || 'Friend');
    setScreen('HOME_MOCK');
  };

  const runWithTransition = (after: () => void) => {
    setSubmitting(true);
    pendingTransition.current = setTimeout(() => {
      setSubmitting(false);
      after();
    }, TRANSITION_DELAY_MS);
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const submitPhone = () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      setPhoneError('Enter a valid phone number with at least 7 digits.');
      Tts.stop();
      Tts.speak('Please enter a valid mobile number with at least 7 digits.');
      return;
    }
    Keyboard.dismiss();
    setPhoneError('');
    runWithTransition(() => setScreen('REG_NAME'));
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const startVoiceInput = async () => {
    Vibration.vibrate(80);
    setPhoneError('');

    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone access',
        message: 'BlinkVoice needs the microphone to hear your mobile number.',
        buttonPositive: 'Allow',
        buttonNegative: 'Not now',
      },
    );

    if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
      setPhoneError('Microphone permission is needed for voice entry.');
      Tts.speak('Microphone permission is needed to enter your number by voice.');
      return;
    }

    await Tts.stop();
    beginNativeListening('phone');
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const submitName = () => {
    if (name.trim().length < 2) {
      setNameError('Please enter at least 2 characters.');
      return;
    }
    Keyboard.dismiss();
    setNameError('');
    runWithTransition(showHome);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View
          style={[
            styles.animatedScreen,
            {
              opacity: fadeAnim,
              transform: [
                {
                  translateY: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}>
          {screen === 'PERMISSION_INTRO' && (
            <PermissionView
              busy={permissionBusy}
              error={permissionError}
              onRequest={requestMicrophonePermission}
            />
          )}

          {screen === 'WELCOME' && (
            <WelcomeScreen />
          )}

          {screen === 'LOCATION' && (
            <LocationScreen onSave={() => setScreen('REG_PHONE')} />
          )}

          {screen === 'SIGN_IN' && <SignInScreen />}

          {screen === 'SIGN_UP' && <SignUpScreen />}

          {screen === 'REG_PHONE' && (
            <SignUpScreen stage="phone">
              <PhoneRegistrationScreen
                phone={phone}
                error={phoneError}
                listening={isListening}
              />
            </SignUpScreen>
          )}

          {screen === 'REG_NAME' && (
            <SignUpScreen stage="name">
              <NameRegistrationScreen
                name={name}
                error={nameError}
                listening={isListening}
              />
            </SignUpScreen>
          )}

          {screen === 'HOME_MOCK' && (
            <HomeView name={name} />
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type PermissionIntroScreenProps = {
  busy: boolean;
  error: string;
  onRequest: () => void;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function PermissionIntroScreen({busy, error, onRequest}: PermissionIntroScreenProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Enable microphone permission"
      accessibilityHint="Double-tap to open the Android microphone permission window"
      accessibilityState={{busy}}
      activeOpacity={0.78}
      disabled={busy}
      onPress={onRequest}
      style={styles.permissionScreen}>
      <View pointerEvents="none" style={styles.permissionContent}>
        <View style={styles.permissionIcon}>
          <Text style={styles.permissionIconText}>MIC</Text>
        </View>
        <Text accessibilityRole="header" style={styles.permissionTitle}>
          Welcome to BlinkVoice
        </Text>
        <Text style={styles.permissionMessage}>
          We need microphone access to hear your voice commands.
        </Text>
        <View style={styles.permissionAction}>
          {busy ? (
            <ActivityIndicator color="#000000" size="large" />
          ) : (
            <>
              <Text style={styles.permissionActionTitle}>DOUBLE-TAP OR PRESS VOLUME</Text>
              <Text style={styles.permissionActionText}>
                Then select “While using the app”
              </Text>
            </>
          )}
        </View>
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={styles.permissionError}>
            {error}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

type ActionButtonProps = {
  label: string;
  hint?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
};

function ActionButton({
  label,
  hint,
  variant = 'primary',
  loading = false,
}: ActionButtonProps) {
  const isDisabled = true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{disabled: isDisabled, busy: loading}}
      onPress={undefined}
      style={({pressed}) => [
        styles.button,
        variant === 'secondary' && styles.secondaryButton,
        pressed && !isDisabled && styles.buttonPressed,
        isDisabled && styles.buttonDisabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? '#FFD700' : '#000000'} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant === 'secondary' && styles.secondaryButtonText,
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

type FormScreenProps = {
  step: string;
  title: string;
  prompt: string;
  value: string;
  onChangeText: (text: string) => void;
  inputLabel: string;
  placeholder: string;
  keyboardType: 'default' | 'phone-pad';
  error: string;
  buttonLabel: string;
  submitting: boolean;
  onPress: () => void;
  onBack: () => void;
};

type VoicePhoneScreenProps = FormScreenProps & {
  isListening: boolean;
  onSpeak: () => void;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function VoicePhoneScreen({
  value,
  error,
  submitting,
  isListening,
}: VoicePhoneScreenProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Start mobile number voice entry"
      accessibilityHint="Tap anywhere to start listening"
      accessibilityState={{busy: isListening, disabled: submitting}}
      activeOpacity={0.9}
      disabled
      onPress={undefined}
      style={styles.screen}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={undefined}
        hitSlop={12}
        style={({pressed}) => [styles.backButton, pressed && styles.backPressed]}>
        <Text style={styles.backText}>{'\u2039'} Back</Text>
      </Pressable>
      <View style={styles.formContent}>
        <Text style={styles.progressText}>STEP 1 OF 2</Text>
        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>
        <Text accessibilityRole="header" style={styles.stepTitle}>
          Say your mobile number
        </Text>
        <Text style={styles.inputPrompt}>
          Tap anywhere, then speak each digit clearly. BlinkVoice will ask you to say Yes or No.
        </Text>
        <View
          accessible
          accessibilityLabel={value ? `Mobile number ${value}` : 'No mobile number captured'}
          style={[styles.voiceNumberBox, Boolean(error) && styles.inputError]}>
          {isListening ? (
            <>
              <ActivityIndicator color="#FFD700" size="large" />
              <Text style={styles.listeningText}>Listening...</Text>
            </>
          ) : (
            <Text style={[styles.voiceNumber, !value && styles.voicePlaceholder]}>
              {value ? value.split('').join(' ') : 'Your number will appear here'}
            </Text>
          )}
        </View>
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
        )}
      </View>
      <View pointerEvents="none" style={styles.tapToSpeakAction}>
        {isListening ? (
          <ActivityIndicator color="#000000" size="large" />
        ) : (
          <Text style={styles.tapToSpeakText}>TAP ANYWHERE TO SPEAK</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function FormScreen({
  step,
  title,
  prompt,
  value,
  onChangeText,
  inputLabel,
  placeholder,
  keyboardType,
  error,
  buttonLabel,
  submitting,
}: FormScreenProps) {
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!error) {
      return;
    }
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, {toValue: 1, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnim, {toValue: -1, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnim, {toValue: 1, duration: 50, useNativeDriver: true}),
      Animated.timing(shakeAnim, {toValue: 0, duration: 50, useNativeDriver: true}),
    ]).start();
  }, [error, shakeAnim]);

  return (
    <View style={styles.screen}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        accessibilityState={{disabled: submitting}}
        onPress={undefined}
        hitSlop={12}
        style={({pressed}) => [
          styles.backButton,
          pressed && styles.backPressed,
          submitting && styles.backDisabled,
        ]}>
        <Text style={styles.backText}>{'‹'} Back</Text>
      </Pressable>
      <View style={styles.formContent}>
        <Text style={styles.progressText}>STEP {step}</Text>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, step.startsWith('2') && styles.progressComplete]}
          />
        </View>
        <Text accessibilityRole="header" style={styles.stepTitle}>
          {title}
        </Text>
        <Text style={styles.inputPrompt}>{prompt}</Text>
        <Animated.View
          style={{
            transform: [
              {
                translateX: shakeAnim.interpolate({
                  inputRange: [-1, 1],
                  outputRange: [-10, 10],
                }),
              },
            ],
          }}>
          <TextInput
            accessibilityLabel={inputLabel}
            accessibilityHint={prompt}
            accessibilityState={{disabled: submitting}}
            autoFocus
            autoCapitalize={keyboardType === 'default' ? 'words' : 'none'}
            keyboardType={keyboardType}
            editable={false}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#777777"
            returnKeyType={keyboardType === 'default' ? 'done' : 'next'}
            selectionColor="#FFD700"
            style={[
              styles.input,
              Boolean(error) && styles.inputError,
              submitting && styles.inputDisabled,
            ]}
            value={value}
          />
        </Animated.View>
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
        )}
      </View>
      <ActionButton
        label={buttonLabel}
        onPress={() => undefined}
        loading={submitting}
      />
    </View>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function HomeScreen({name, onBack}: {name: string; onBack: () => void}) {
  const scaleAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  return (
    <View style={[styles.screen, styles.homeScreen]}>
      <Animated.View style={[styles.successCircle, {transform: [{scale: scaleAnim}]}]}>
        <Text style={styles.successMark}>{'✓'}</Text>
      </Animated.View>
      <Text accessibilityRole="header" style={styles.homeTitle}>
        Welcome to BlinkVoice, {name}!
      </Text>
      <Text style={styles.homeMessage}>Your smart pantry is ready.</Text>
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>ACCOUNT STATUS</Text>
        <Text style={styles.statusValue}>Setup complete</Text>
        <Text style={styles.statusDescription}>
          You can now start adding pantry items.
        </Text>
      </View>
      <ActionButton
        label="Back to Welcome"
        hint="Sign out and return to the welcome screen"
        onPress={onBack}
        variant="secondary"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {flex: 1, backgroundColor: '#000000'},
  container: {flex: 1, backgroundColor: '#000000'},
  animatedScreen: {flex: 1},
  permissionScreen: {flex: 1, backgroundColor: '#000000'},
  permissionContent: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 36,
  },
  permissionIcon: {
    alignItems: 'center',
    borderColor: '#FFD700',
    borderRadius: 54,
    borderWidth: 5,
    height: 108,
    justifyContent: 'center',
    marginBottom: 28,
    width: 108,
  },
  permissionIconText: {color: '#FFD700', fontSize: 26, fontWeight: '900'},
  permissionTitle: {
    color: '#FFD700',
    fontSize: 43,
    fontWeight: '900',
    lineHeight: 50,
    textAlign: 'center',
  },
  permissionMessage: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 31,
    marginTop: 20,
    maxWidth: 380,
    textAlign: 'center',
  },
  permissionAction: {
    alignItems: 'center',
    backgroundColor: '#FFD700',
    borderColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 3,
    justifyContent: 'center',
    marginTop: 36,
    minHeight: 106,
    padding: 18,
    width: '100%',
  },
  permissionActionTitle: {color: '#000000', fontSize: 22, fontWeight: '900'},
  permissionActionText: {
    color: '#000000',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  permissionError: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
    marginTop: 22,
    textAlign: 'center',
  },
  screen: {flex: 1, paddingHorizontal: 20, paddingVertical: 24},
  hero: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  logoMark: {
    alignItems: 'center',
    backgroundColor: '#FFD700',
    borderRadius: 38,
    height: 76,
    justifyContent: 'center',
    marginBottom: 20,
    width: 76,
  },
  logoMarkText: {color: '#000000', fontSize: 46, fontWeight: '900'},
  brand: {
    color: '#FFFFFF',
    fontSize: 64,
    fontWeight: '900',
    letterSpacing: -2,
    textAlign: 'center',
  },
  tagline: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
    marginTop: 12,
    maxWidth: 340,
    textAlign: 'center',
  },
  volumeHint: {
    backgroundColor: '#111111',
    borderColor: '#444444',
    borderRadius: 12,
    borderWidth: 2,
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 14,
    width: '100%',
  },
  volumeHintTitle: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 8,
    textAlign: 'center',
  },
  volumeHintText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 26,
    textAlign: 'center',
  },
  buttonStack: {gap: 16},
  button: {
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD700',
    borderColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 3,
    paddingHorizontal: 18,
    paddingVertical: 18,
    width: '100%',
  },
  buttonPressed: {backgroundColor: '#FFFFFF', transform: [{scale: 0.98}]},
  buttonDisabled: {opacity: 0.55},
  buttonText: {color: '#000000', fontSize: 23, fontWeight: '900', textAlign: 'center'},
  secondaryButton: {backgroundColor: '#000000', borderColor: '#FFD700'},
  secondaryButtonText: {color: '#FFD700'},
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingRight: 20,
  },
  backPressed: {opacity: 0.6},
  backDisabled: {opacity: 0.4},
  backText: {color: '#FFD700', fontSize: 21, fontWeight: '800'},
  formContent: {flex: 1, justifyContent: 'center'},
  progressText: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  progressTrack: {
    backgroundColor: '#333333',
    borderRadius: 4,
    height: 8,
    marginBottom: 30,
    overflow: 'hidden',
  },
  progressFill: {backgroundColor: '#FFD700', height: '100%', width: '50%'},
  progressComplete: {width: '100%'},
  stepTitle: {
    color: '#FFFFFF',
    fontSize: 42,
    fontWeight: '900',
    lineHeight: 50,
    marginBottom: 18,
  },
  inputPrompt: {color: '#FFD700', fontSize: 21, fontWeight: '700', marginBottom: 12},
  input: {
    minHeight: 82,
    backgroundColor: '#111111',
    borderColor: '#FFD700',
    borderRadius: 10,
    borderWidth: 4,
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    paddingHorizontal: 20,
  },
  inputError: {borderColor: '#FF5A5F'},
  voiceNumberBox: {
    alignItems: 'center',
    backgroundColor: '#111111',
    borderColor: '#FFD700',
    borderRadius: 12,
    borderWidth: 4,
    justifyContent: 'center',
    minHeight: 112,
    padding: 18,
  },
  voiceNumber: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 36,
    textAlign: 'center',
  },
  voicePlaceholder: {color: '#8A8A8A', fontSize: 18, fontWeight: '600'},
  listeningText: {color: '#FFD700', fontSize: 20, fontWeight: '800', marginTop: 10},
  tapToSpeakAction: {
    alignItems: 'center',
    backgroundColor: '#FFD700',
    borderColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 3,
    justifyContent: 'center',
    minHeight: 88,
    padding: 18,
    width: '100%',
  },
  tapToSpeakText: {
    color: '#000000',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  inputDisabled: {opacity: 0.5},
  errorText: {
    color: '#FF767A',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
    marginTop: 10,
  },
  homeScreen: {alignItems: 'center', justifyContent: 'center'},
  successCircle: {
    alignItems: 'center',
    borderColor: '#FFD700',
    borderRadius: 52,
    borderWidth: 5,
    height: 104,
    justifyContent: 'center',
    marginBottom: 24,
    width: 104,
  },
  successMark: {color: '#FFD700', fontSize: 68, fontWeight: '900'},
  homeTitle: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '900',
    lineHeight: 50,
    textAlign: 'center',
  },
  homeMessage: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 36,
    marginTop: 24,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: '#111111',
    borderColor: '#333333',
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 22,
    marginTop: 28,
    padding: 20,
    width: '100%',
  },
  statusLabel: {color: '#FFD700', fontSize: 14, fontWeight: '900', letterSpacing: 1.3},
  statusValue: {color: '#FFFFFF', fontSize: 25, fontWeight: '900', marginTop: 8},
  statusDescription: {color: '#CFCFCF', fontSize: 17, lineHeight: 24, marginTop: 6},
});

export default VoiceFlowController;
