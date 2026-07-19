import React, {useCallback, useEffect, useRef, useState} from 'react';
import Tts from 'react-native-tts';
import auth, {type FirebaseAuthTypes} from '@react-native-firebase/auth';
import database, {firebase as databaseFirebase} from '@react-native-firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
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
import LocationScreen, {type SavedAddress} from '../screens/LocationScreen';
import OtpVerificationScreen from '../screens/OtpVerificationScreen';
import GroceryListScreen from '../screens/GroceryListScreen';
import CartScreen from '../screens/CartScreen';
import OrderSuccessScreen from '../screens/OrderSuccessScreen';
import {
  GROCERY_PRODUCTS,
  findProduct,
  type CartItem,
  type GroceryProduct,
} from '../data/groceryProducts';

type VoiceMode =
  | 'welcome'
  | 'phone'
  | 'confirm'
  | 'otp'
  | 'name'
  | 'house'
  | 'building'
  | 'landmark'
  | 'home'
  | 'catalog'
  | 'cart'
  | 'order_confirm'
  | 'order_success';

const COMPLETED_PROFILE_KEY = 'blinkvoice.completedProfile';
const LOGIN_SESSION_KEY = 'blinkvoice.loginSession';
const DEMO_OTP_ENABLED = true;
const DEMO_OTP = '123456';
const PRODUCTS_PER_PAGE = 3;
const FIREBASE_DATABASE_URL =
  'https://blinkvoice-94242-default-rtdb.firebaseio.com';

function blinkVoiceDatabase() {
  return databaseFirebase.app().database(FIREBASE_DATABASE_URL);
}

async function speakWithUtteranceId(message: string) {
  // react-native-tts declares a synchronous ID, but Android resolves the
  // native Promise with the real utterance ID after it has been queued.
  const result = Tts.speak(message) as unknown as
    | string
    | number
    | Promise<string | number>;
  return String(await Promise.resolve(result));
}

function cartSpeech(items: CartItem[]) {
  if (items.length === 0) {
    return 'Your cart is empty.';
  }
  const itemSpeech = items
    .map(item => `${item.quantity} ${item.name}`)
    .join(', ');
  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  return `Your cart contains ${itemSpeech}. Cash on Delivery total is ${total} rupees.`;
}

function quantityFromSpeech(spoken: string) {
  const match = spoken.match(/\b(10|[1-9])\b/);
  if (match) {
    return Number(match[1]);
  }
  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };
  const quantityWord = Object.keys(words).find(word =>
    new RegExp(`\\b${word}\\b`, 'i').test(spoken),
  );
  return quantityWord ? words[quantityWord] : 1;
}

function digitsFromSpeech(spoken: string) {
  return spoken
    .toLowerCase()
    .replace(
      /\btriple\s+(zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b/g,
      '$1 $1 $1',
    )
    .replace(
      /\bdouble\s+(zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b/g,
      '$1 $1',
    )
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
}

function normalizeIndianMobileNumber(digits: string) {
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function VoiceFlowController() {
  const [screen, setScreen] = useState<AppScreen>('PERMISSION_INTRO');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [nameError, setNameError] = useState('');
  const [otpError, setOtpError] = useState('');
  const [_submitting, setSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [permissionError, setPermissionError] = useState('');
  const [startupReady, setStartupReady] = useState(false);
  const [houseNumber, setHouseNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [landmark, setLandmark] = useState('');
  const [locationSaveRequest, setLocationSaveRequest] = useState(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartError, setCartError] = useState('');
  const [orderId, setOrderId] = useState('');
  const [orderTotal, setOrderTotal] = useState(0);
  const [products, setProducts] = useState<GroceryProduct[]>(GROCERY_PRODUCTS);
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const [catalogPage, setCatalogPage] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pendingTransition = useRef<ReturnType<typeof setTimeout> | null>(null);
  const permissionRequestActive = useRef(false);
  const waitingForVoiceAccess = useRef(false);
  const voiceMode = useRef<VoiceMode>('welcome');
  const recognizedPhone = useRef('');
  const authIntent = useRef<'signIn' | 'signUp'>('signUp');
  const authFlowActive = useRef(false);
  const otpConfirmation = useRef<FirebaseAuthTypes.ConfirmationResult | null>(null);
  const otpFallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cartRef = useRef<CartItem[]>([]);
  const orderTotalRef = useRef(0);
  const productsRef = useRef<GroceryProduct[]>(GROCERY_PRODUCTS);
  const catalogNarrationCleanup = useRef<(() => void) | null>(null);
  const catalogPageRef = useRef(0);
  const lastAddedProductRef = useRef('');
  cartRef.current = cart;
  orderTotalRef.current = orderTotal;
  productsRef.current = products;

  useEffect(() => {
    blinkVoiceDatabase()
      .ref('products')
      .once('value')
      .then(snapshot => {
        const value = snapshot.val() as Record<string, GroceryProduct> | null;
        if (!value) {
          return;
        }
        const remoteProducts = Object.values(value).filter(
          product => product?.id && product?.name,
        );
        if (remoteProducts.length > 0) {
          setProducts(remoteProducts);
        }
      })
      .catch(error => {
        console.warn('Using local grocery catalog because Firebase could not load products.', error);
      });
  }, []);

  const beginNativeListening = useCallback(
    (mode: VoiceMode) => {
    voiceMode.current = mode;
    setIsListening(true);
    voiceInput.startListening(mode);
  }, []);

  const speakThenListen = useCallback((
    message: string,
    mode: VoiceMode,
  ) => {
    catalogNarrationCleanup.current?.();
    setHighlightedProductId(null);
    let utteranceId = '';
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
    speakWithUtteranceId(message)
      .then(id => {
        utteranceId = id;
        // Some Android TTS engines omit tts-finish. Never leave voice users stuck.
        fallbackTimer = setTimeout(startListeningOnce, 15000);
      })
      .catch(startListeningOnce);
  }, [beginNativeListening]);

  const speakCatalogThenListen = useCallback((mode: 'home' | 'catalog', page = catalogPageRef.current) => {
    catalogNarrationCleanup.current?.();
    const utteranceProducts = new Map<string, string>();
    let finalUtteranceId = '';
    let completed = false;
    let fallbackTimer: ReturnType<typeof setTimeout>;

    const cleanup = () => {
      startSubscription.remove();
      finishSubscription.remove();
      clearTimeout(fallbackTimer);
      if (catalogNarrationCleanup.current === cleanup) {
        catalogNarrationCleanup.current = null;
      }
    };
    const finishNarration = () => {
      if (completed) {
        return;
      }
      completed = true;
      cleanup();
      setHighlightedProductId(null);
      setTimeout(() => beginNativeListening(mode), 700);
    };
    const startSubscription = Tts.addEventListener(
      'tts-start',
      (event: {utteranceId: string | number}) => {
        const productId = utteranceProducts.get(String(event.utteranceId));
        setHighlightedProductId(productId ?? null);
      },
    ) as unknown as {remove: () => void};
    const finishSubscription = Tts.addEventListener(
      'tts-finish',
      (event: {utteranceId: string | number}) => {
        if (String(event.utteranceId) === finalUtteranceId) {
          finishNarration();
        }
      },
    ) as unknown as {remove: () => void};
    catalogNarrationCleanup.current = cleanup;

    Tts.stop().then(async () => {
      await speakWithUtteranceId(
        mode === 'home'
          ? `${VOICE_PROMPTS.HOME_MOCK} Grocery products.`
          : 'Grocery products.',
      );
      const pageStart = page * PRODUCTS_PER_PAGE;
      const pageProducts = productsRef.current.slice(
        pageStart,
        pageStart + PRODUCTS_PER_PAGE,
      );
      for (const [index, product] of pageProducts.entries()) {
        const utteranceId = await speakWithUtteranceId(
          `${pageStart + index + 1}. ${product.name}, ${product.unit}. ${product.description} M R P ${product.mrp} rupees. Offer price ${product.offerPrice} rupees. Expires ${product.expiryDate}.`,
        );
        utteranceProducts.set(utteranceId, product.id);
      }
      finalUtteranceId = await speakWithUtteranceId(
        pageStart + PRODUCTS_PER_PAGE < productsRef.current.length
          ? 'To hear the next three items, say more products. To add an item, say add, quantity, and product name. For example, add sugar.'
          : 'These are the final products. Say more products to return to the first three. To add an item, say add, quantity, and product name.',
      );
      fallbackTimer = setTimeout(finishNarration, 90000);
    }).catch(finishNarration);
  }, [beginNativeListening]);

  const announceCurrentScreen = useCallback(() => {
    voiceInput.stopListening();
    setIsListening(false);
    Tts.stop().then(() => {
      if (screen === 'WELCOME') {
        speakThenListen(
          `${VOICE_PROMPTS.WELCOME} Say sign in or sign up.`,
          'welcome',
        );
      } else if (screen === 'REG_PHONE') {
        speakThenListen(VOICE_PROMPTS.REG_PHONE, 'phone');
      } else if (screen === 'REG_NAME') {
        speakThenListen(
          'Name registration. Please say your full name.',
          'name',
        );
      } else if (screen === 'OTP_VERIFY') {
        speakThenListen(
          DEMO_OTP_ENABLED
            ? 'OTP verification. For this demo, after the vibration speak one two three four five six.'
            : 'OTP verification. After the vibration, speak the six digit OTP sent by Firebase.',
          'otp',
        );
      } else if (screen === 'LOCATION') {
        speakThenListen(
          'Set delivery address. After the vibration, say your house number.',
          'house',
        );
      } else if (screen === 'HOME_MOCK') {
        speakCatalogThenListen('home');
      } else if (screen === 'GROCERY_LIST') {
        speakCatalogThenListen('catalog');
      } else if (screen === 'CART') {
        speakThenListen(
          `${lastAddedProductRef.current ? `${lastAddedProductRef.current} Cart review.` : ''} ${cartSpeech(cartRef.current)} Say place order, remove followed by a product name, clear cart, continue shopping, or go home.`,
          'cart',
        );
      } else if (screen === 'ORDER_SUCCESS') {
        speakThenListen(
          `Order placed successfully. Your Cash on Delivery total is ${orderTotalRef.current} rupees. Say shop again or go home.`,
          'order_success',
        );
      } else {
        Tts.speak(VOICE_PROMPTS[screen]);
      }
    });
  }, [screen, speakCatalogThenListen, speakThenListen]);

  const completeAuthentication = useCallback(() => {
    if (!authFlowActive.current) {
      return;
    }
    authFlowActive.current = false;
    if (otpFallbackTimer.current) {
      clearTimeout(otpFallbackTimer.current);
      otpFallbackTimer.current = null;
    }
    Vibration.vibrate([0, 120, 80, 120]);
    Tts.stop().then(() => Tts.speak('Phone verified successfully.'));
    setOtpError('');
    setScreen(authIntent.current === 'signUp' ? 'REG_NAME' : 'HOME_MOCK');
  }, []);

  const startOtpVerification = useCallback(
    async (digits: string) => {
      const nationalNumber = digits.replace(/^0+/, '');
      const phoneNumber = nationalNumber.startsWith('91')
        ? `+${nationalNumber}`
        : `+91${nationalNumber}`;

      setOtpError('');
      setScreen('OTP_VERIFY');
      authFlowActive.current = true;

      try {
        const confirmation = await auth().signInWithPhoneNumber(phoneNumber);
        if (!authFlowActive.current) {
          return;
        }
        otpConfirmation.current = confirmation;
        Tts.stop().then(() =>
          Tts.speak(
            'OTP sent. Waiting for automatic verification. You do not need to see or type the code.',
          ),
        );
        otpFallbackTimer.current = setTimeout(() => {
          if (!authFlowActive.current) {
            return;
          }
          setOtpError(
            'Automatic verification is taking longer. TalkBack can read the SMS notification.',
          );
          speakThenListen(
            'Automatic verification is taking longer. Open the SMS notification with TalkBack, remember the six digit code, return to BlinkVoice, and speak the code after the vibration.',
            'otp',
          );
        }, 45000);
      } catch (error: unknown) {
        // Firebase may finish automatic verification through
        // onAuthStateChanged before signInWithPhoneNumber settles. Once the
        // flow is completed, this stale request must not navigate backwards.
        if (!authFlowActive.current) {
          return;
        }
        authFlowActive.current = false;
        const firebaseCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String(error.code)
            : 'auth/unknown';
        const firebaseMessage =
          typeof error === 'object' && error !== null && 'message' in error
            ? String(error.message)
            : 'Firebase did not provide an error message.';
        console.warn('Firebase phone authentication failed', {
          code: firebaseCode,
          message: firebaseMessage,
        });

        const spokenError =
          firebaseCode === 'auth/too-many-requests'
            ? 'Firebase temporarily blocked OTP requests because too many attempts were made. Please wait and try again later.'
            : firebaseCode === 'auth/invalid-phone-number'
              ? 'Firebase rejected this mobile number. Please use a valid Indian mobile number.'
              : firebaseCode === 'auth/app-not-authorized' ||
                  firebaseCode === 'auth/invalid-app-credential'
                ? 'Firebase cannot verify this Android app. Add the debug SHA fingerprints in Firebase, download the updated Google services file, and rebuild the app.'
                : `Firebase could not send the OTP. Error ${firebaseCode.replace('auth/', '')}.`;
        setOtpError(`${spokenError} Tap anywhere after the configuration is fixed.`);
        Tts.stop().then(() => Tts.speak(spokenError));
        Vibration.vibrate([0, 120, 80, 120, 80, 120]);
      }
    },
    [speakThenListen],
  );

  const placeCodOrder = useCallback(async () => {
    const items = cartRef.current;
    if (items.length === 0) {
      setCartError('Your cart is empty. Add groceries before placing an order.');
      Vibration.vibrate([0, 90, 70, 90, 70, 90]);
      return;
    }

    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    setCartError('');
    try {
      const saved = await AsyncStorage.getItem(COMPLETED_PROFILE_KEY);
      const savedProfile = saved
        ? (JSON.parse(saved) as {address?: SavedAddress; phone?: string})
        : undefined;
      const customerPhone = (
        phone ||
        savedProfile?.phone ||
        auth().currentUser?.phoneNumber ||
        ''
      ).replace(/\D/g, '');
      if (!customerPhone) {
        throw new Error('Customer phone number is unavailable.');
      }

      const orderReference = blinkVoiceDatabase()
        .ref(`orders/${customerPhone}`)
        .push();
      const publicOrderId = (orderReference.key || String(Date.now())).slice(-8).toUpperCase();
      await orderReference.set({
        address: savedProfile?.address || null,
        createdAt: database.ServerValue.TIMESTAMP,
        customerName: name.trim() || 'Friend',
        customerPhone,
        items: items.map(item => ({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          unit: item.unit,
        })),
        orderId: publicOrderId,
        paymentMethod: 'CASH_ON_DELIVERY',
        status: 'PLACED',
        total,
      });

      setOrderId(publicOrderId);
      setOrderTotal(total);
      setCart([]);
      setScreen('ORDER_SUCCESS');
      Vibration.vibrate([0, 120, 80, 120]);
    } catch (error: unknown) {
      const message =
        'The order could not be saved to Firebase. Your cart is unchanged. Check the database connection and tap anywhere to retry.';
      console.warn('COD order persistence failed', error);
      setCartError(message);
      Tts.stop().then(() => Tts.speak(message));
      Vibration.vibrate([0, 120, 80, 120, 80, 120]);
    }
  }, [name, phone]);

  const completeDemoOtp = useCallback(async () => {
    const normalizedPhone = (phone || recognizedPhone.current).replace(/\D/g, '');
    if (!normalizedPhone) {
      setOtpError('Mobile number is missing. Please restart the login flow.');
      return;
    }

    authFlowActive.current = false;
    if (otpFallbackTimer.current) {
      clearTimeout(otpFallbackTimer.current);
      otpFallbackTimer.current = null;
    }
    const session = {
      authMode: 'DEMO_OTP',
      phone: normalizedPhone,
      signedInAt: Date.now(),
    };
    await AsyncStorage.setItem(LOGIN_SESSION_KEY, JSON.stringify(session));
    blinkVoiceDatabase()
      .ref(`users/${normalizedPhone}`)
      .update({
        authMode: 'DEMO_OTP',
        lastLoginAt: database.ServerValue.TIMESTAMP,
        phone: normalizedPhone,
      })
      .catch(error => {
        console.warn('Demo login metadata could not be saved', error);
      });

    setOtpError('');
    Vibration.vibrate([0, 120, 80, 120]);
    setScreen(authIntent.current === 'signUp' ? 'REG_NAME' : 'HOME_MOCK');
  }, [phone]);

  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(user => {
      if (user && authFlowActive.current) {
        completeAuthentication();
      }
    });
    return unsubscribe;
  }, [completeAuthentication]);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(COMPLETED_PROFILE_KEY),
      AsyncStorage.getItem(LOGIN_SESSION_KEY),
      PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO),
      voiceInput.isVoiceAccessEnabled(),
    ]).then(([savedProfile, savedSession, granted, voiceAccessEnabled]) => {
      const firebaseUser = auth().currentUser;
      if (savedProfile || savedSession || firebaseUser) {
        try {
          const profile = savedProfile
            ? (JSON.parse(savedProfile) as {name?: string; phone?: string})
            : savedSession
              ? (JSON.parse(savedSession) as {name?: string; phone?: string})
              : undefined;
          setName(profile?.name?.trim() || 'Friend');
          setPhone(
            profile?.phone || firebaseUser?.phoneNumber?.replace(/\D/g, '') || '',
          );
        } catch {
          setName('Friend');
        }
        setScreen('HOME_MOCK');
        setStartupReady(true);
        return;
      }
      if (voiceAccessEnabled) {
        const message =
          'Google Voice Access is using the microphone and blocking BlinkVoice commands. TalkBack can stay on. Accessibility settings will open. Turn Voice Access off, then return to BlinkVoice.';
        setPermissionError(message);
        waitingForVoiceAccess.current = true;
        Tts.speak(message);
        setTimeout(() => voiceInput.openVoiceAccessSettings(), 5000);
      } else if (granted) {
        setScreen('WELCOME');
      }
      setStartupReady(true);
    });
  }, []);

  useEffect(() => {
    if (!startupReady) {
      return;
    }
    let active = true;

    Vibration.vibrate(80);
    Tts.getInitStatus()
      .then(() => {
        if (active) {
          announceCurrentScreen();
        }
      })
      .catch(() => {
        // The phone has no enabled TTS engine; keep the UI usable.
      });

    return () => {
      active = false;
    };
  }, [screen, announceCurrentScreen, startupReady]);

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
    const readySubscription = DeviceEventEmitter.addListener(
      'voiceInputReady',
      () => {
        Vibration.vibrate(
          voiceMode.current === 'confirm' ? [0, 70, 70, 70] : 140,
        );
      },
    );
    const resultSubscription = DeviceEventEmitter.addListener(
      'voiceInputResult',
      (spoken: string) => {
        setIsListening(false);
        const command = spoken.trim().toLowerCase();

        if (voiceMode.current === 'welcome') {
          if (/\b(sign up|signup|register|new account)\b/.test(command)) {
            authIntent.current = 'signUp';
            setScreen('SIGN_UP');
          } else if (/\b(sign in|signin|login|log in)\b/.test(command)) {
            authIntent.current = 'signIn';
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

        if (voiceMode.current === 'home') {
          const product = findProduct(command, productsRef.current);
          if (/\b(add|buy|need|want)\b/.test(command) && product) {
            if (!product.available || product.isExpired) {
              speakThenListen(`${product.name} is currently unavailable. Say another product.`, 'home');
              return;
            }
            const quantity = quantityFromSpeech(command);
            setCart(current => {
              const existing = current.find(item => item.id === product.id);
              return existing
                ? current.map(item => item.id === product.id ? {...item, quantity: item.quantity + quantity} : item)
                : [...current, {...product, quantity}];
            });
            setCartError('');
            lastAddedProductRef.current = `Added ${quantity} ${product.name} to your cart.`;
            Vibration.vibrate([0, 100, 70, 100]);
            setScreen('CART');
          } else if (/\b(more|next|continue)\s+(products?|items?|groceries)\b/.test(command)) {
            const nextPage =
              (catalogPageRef.current + 1) * PRODUCTS_PER_PAGE >= productsRef.current.length
                ? 0
                : catalogPageRef.current + 1;
            catalogPageRef.current = nextPage;
            setCatalogPage(nextPage);
            speakCatalogThenListen('home', nextPage);
          } else if (/\b(repeat|read|list|products)\b/.test(command)) {
            speakCatalogThenListen('home');
          } else if (/\b(shop|shopping|groceries|grocery|browse)\b/.test(command)) {
            setScreen('GROCERY_LIST');
          } else if (/\b(cart|basket)\b/.test(command)) {
            setScreen('CART');
          } else if (/\b(log out|logout|sign out)\b/.test(command)) {
            voiceInput.stopListening();
            setIsListening(false);
            Promise.all([
              auth().currentUser ? auth().signOut() : Promise.resolve(),
              AsyncStorage.removeItem(COMPLETED_PROFILE_KEY),
              AsyncStorage.removeItem(LOGIN_SESSION_KEY),
            ]).then(() => {
              setPhone('');
              setName('');
              setHouseNumber('');
              setBuilding('');
              setLandmark('');
              setScreen('WELCOME');
              Vibration.vibrate([0, 120, 80, 120]);
            });
          } else {
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            speakThenListen(
              `I heard ${spoken}. That command was not recognized. Please say add sugar, more products, or open cart.`,
              'home',
            );
          }
          return;
        }

        if (voiceMode.current === 'catalog') {
          if (/\b(cart|basket)\b/.test(command)) {
            setScreen('CART');
            return;
          }
          if (/\b(home|main menu)\b/.test(command)) {
            setScreen('HOME_MOCK');
            return;
          }
          if (/\b(more|next|continue)\s+(products?|items?|groceries)\b/.test(command)) {
            const nextPage =
              (catalogPageRef.current + 1) * PRODUCTS_PER_PAGE >= productsRef.current.length
                ? 0
                : catalogPageRef.current + 1;
            catalogPageRef.current = nextPage;
            setCatalogPage(nextPage);
            speakCatalogThenListen('catalog', nextPage);
            return;
          }
          if (/\b(repeat|read|list|products)\b/.test(command) && !/\badd\b/.test(command)) {
            speakCatalogThenListen('catalog');
            return;
          }

          const product = findProduct(command, productsRef.current);
          if (/\b(add|buy|need|want)\b/.test(command) && product) {
            if (!product.available || product.isExpired) {
              speakThenListen(`${product.name} is currently unavailable. Say another product.`, 'catalog');
              return;
            }
            const quantity = quantityFromSpeech(command);
            setCart(current => {
              const existing = current.find(item => item.id === product.id);
              if (existing) {
                return current.map(item =>
                  item.id === product.id
                    ? {...item, quantity: item.quantity + quantity}
                    : item,
                );
              }
              return [...current, {...product, quantity}];
            });
            setCartError('');
            lastAddedProductRef.current = `Added ${quantity} ${product.name} to your cart.`;
            Vibration.vibrate([0, 100, 70, 100]);
            setScreen('CART');
          } else {
            setCartError('Product command not recognized.');
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            speakThenListen(
              `I heard ${spoken}. I could not match that product. Please say add sugar, more products, or open cart.`,
              'catalog',
            );
          }
          return;
        }

        if (voiceMode.current === 'cart') {
          if (/\b(continue shopping|shop|products|groceries)\b/.test(command)) {
            setScreen('GROCERY_LIST');
            return;
          }
          if (/\b(home|main menu)\b/.test(command)) {
            setScreen('HOME_MOCK');
            return;
          }
          if (/\b(clear|empty)\b/.test(command)) {
            setCart([]);
            setCartError('');
            speakThenListen('Your cart is now empty. Say continue shopping or go home.', 'cart');
            return;
          }
          if (/\b(remove|delete)\b/.test(command)) {
            const product = findProduct(command);
            if (product && cartRef.current.some(item => item.id === product.id)) {
              setCart(current => current.filter(item => item.id !== product.id));
              speakThenListen(`Removed ${product.name}. Say place order or continue shopping.`, 'cart');
            } else {
              setCartError('That product is not in your cart.');
              Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            }
            return;
          }
          if (/\b(place order|checkout|confirm order|order now)\b/.test(command)) {
            if (cartRef.current.length === 0) {
              setCartError('Your cart is empty.');
              Vibration.vibrate([0, 90, 70, 90, 70, 90]);
              return;
            }
            speakThenListen(
              `${cartSpeech(cartRef.current)} Payment is Cash on Delivery. Say yes to place this order, or no to return to your cart.`,
              'order_confirm',
            );
            return;
          }
          Vibration.vibrate([0, 90, 70, 90, 70, 90]);
          return;
        }

        if (voiceMode.current === 'order_confirm') {
          if (/\b(yes|confirm|place|okay|ok)\b/.test(command)) {
            placeCodOrder();
          } else if (/\b(no|cancel|back)\b/.test(command)) {
            speakThenListen('Order not placed. You are back in your cart.', 'cart');
          } else {
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
          }
          return;
        }

        if (voiceMode.current === 'order_success') {
          if (/\b(shop again|shop|groceries|products)\b/.test(command)) {
            setScreen('GROCERY_LIST');
          } else if (/\b(home|main menu)\b/.test(command)) {
            setScreen('HOME_MOCK');
          } else {
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
          }
          return;
        }

        if (voiceMode.current === 'otp') {
          const otp = digitsFromSpeech(spoken);
          if (otp.length !== 6) {
            setOtpError('Please speak the complete six digit OTP.');
            speakThenListen(
              'I could not hear six digits. Please speak the complete six digit OTP.',
              'otp',
            );
            return;
          }

          if (DEMO_OTP_ENABLED) {
            if (otp === DEMO_OTP) {
              completeDemoOtp();
            } else {
              setOtpError('Incorrect demo OTP. Tap anywhere to try again.');
              Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            }
            return;
          }

          if (!otpConfirmation.current) {
            setOtpError('OTP service is still preparing. Tap anywhere to try again.');
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            return;
          }

          otpConfirmation.current
            .confirm(otp)
            .then(() => completeAuthentication())
            .catch(() => {
              // Ignore a stale confirmation error if Firebase's auth listener
              // has already completed the OTP flow.
              if (!authFlowActive.current) {
                return;
              }
              setOtpError('That OTP was incorrect or expired. Please try again.');
              speakThenListen(
                'That OTP was incorrect or expired. Please speak the six digit code again.',
                'otp',
              );
            });
          return;
        }

        if (voiceMode.current === 'name') {
          const spokenName = spoken.trim().replace(/[^a-zA-Z '-]/g, '');
          if (spokenName.length >= 2) {
            setName(spokenName);
            Vibration.vibrate([0, 110, 90, 110]);
            setScreen('LOCATION');
          } else {
            speakThenListen(
              'I could not hear your name clearly. Please say your full name again.',
              'name',
            );
          }
          return;
        }

        if (voiceMode.current === 'house') {
          const value = spoken.trim();
          if (!value) {
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            return;
          }
          setHouseNumber(value);
          speakThenListen(
            `House number ${value}. Now say your building or apartment name.`,
            'building',
          );
          return;
        }

        if (voiceMode.current === 'building') {
          const value = spoken.trim();
          if (!value) {
            Vibration.vibrate([0, 90, 70, 90, 70, 90]);
            return;
          }
          setBuilding(value);
          speakThenListen(
            `Building ${value}. Now say a nearby landmark, or say skip.`,
            'landmark',
          );
          return;
        }

        if (voiceMode.current === 'landmark') {
          const skipped = /\b(skip|none|no landmark|not applicable)\b/i.test(spoken);
          setLandmark(skipped ? '' : spoken.trim());
          Vibration.vibrate([0, 120, 80, 120]);
          Tts.stop().then(() =>
            Tts.speak('Address fields completed. Saving your profile securely.'),
          );
          setLocationSaveRequest(current => current + 1);
          return;
        }

        if (voiceMode.current === 'confirm') {
          const answer = command;
          if (/\b(yes|yeah|correct|confirm|okay|ok)\b/.test(answer)) {
            Vibration.vibrate([0, 110, 90, 110]);
            setPhoneError('');
            if (DEMO_OTP_ENABLED || authIntent.current === 'signUp') {
              otpConfirmation.current = null;
              authFlowActive.current = true;
              setOtpError('');
              setScreen('OTP_VERIFY');
            } else {
              startOtpVerification(recognizedPhone.current);
            }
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

        const digits = normalizeIndianMobileNumber(digitsFromSpeech(spoken));

        if (digits.length !== 10 || !/^[6-9]/.test(digits)) {
          setPhone('');
          setPhoneError('Please say a valid 10 digit Indian mobile number.');
          speakThenListen(
            'I could not hear a valid 10 digit Indian mobile number. Please say it again, one digit at a time.',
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
    const errorSubscription = DeviceEventEmitter.addListener('voiceInputError', (value: string) => {
      setIsListening(false);
      const errorCode = Number(value);
      const message =
        errorCode === 8
          ? 'The Android speech service is busy. Make sure Google Voice Access is off. I will try again.'
          : errorCode === 6 || errorCode === 7
            ? 'I did not hear a clear response. Please try again.'
            : 'Voice recognition was interrupted. Please try again.';
      setPhoneError(message);
      // Do not create a spoken retry loop. The error vibration tells the user
      // to tap anywhere when they are ready to hear the prompt and try again.
      Vibration.vibrate([0, 90, 70, 90, 70, 90]);
    });

    return () => {
      readySubscription.remove();
      resultSubscription.remove();
      errorSubscription.remove();
    };
  }, [completeAuthentication, completeDemoOtp, placeCodOrder, speakCatalogThenListen, speakThenListen, startOtpVerification]);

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

    const timer = setTimeout(() => setScreen('REG_PHONE'), 2500);
    return () => clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    return () => {
      if (pendingTransition.current) {
        clearTimeout(pendingTransition.current);
      }
      if (otpFallbackTimer.current) {
        clearTimeout(otpFallbackTimer.current);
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
    if (
      permissionRequestActive.current ||
      waitingForVoiceAccess.current
    ) {
      return;
    }

    permissionRequestActive.current = true;
    setPermissionBusy(true);
    setPermissionError('');
    Vibration.vibrate(140);
    await Tts.stop();

    try {
      const voiceAccessEnabled = await voiceInput.isVoiceAccessEnabled();
      if (voiceAccessEnabled) {
        const setupMessage =
          'Google Voice Access is using the microphone and blocking BlinkVoice commands. TalkBack can stay enabled. Accessibility settings will open now. Turn Voice Access off, then return to BlinkVoice.';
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

  const saveCompletedProfile = useCallback(
    async (address: SavedAddress) => {
      const normalizedPhone = phone.replace(/\D/g, '');
      if (!normalizedPhone) {
        throw new Error('A phone number is required before saving.');
      }

      const profile = {
        address,
        name: name.trim() || 'Friend',
        phone: normalizedPhone,
        updatedAt: database.ServerValue.TIMESTAMP,
      };
      await blinkVoiceDatabase().ref(`users/${normalizedPhone}`).set(profile);
      await AsyncStorage.setItem(
        COMPLETED_PROFILE_KEY,
        JSON.stringify({...profile, updatedAt: Date.now()}),
      );
      Vibration.vibrate([0, 120, 80, 120]);
      setScreen('HOME_MOCK');
    },
    [name, phone],
  );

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
        <Pressable
          accessible={screen !== 'LOCATION' && screen !== 'PERMISSION_INTRO'}
          accessibilityRole={screen === 'LOCATION' ? undefined : 'button'}
          accessibilityLabel={
            screen === 'LOCATION' ? undefined : 'Replay screen instructions'
          }
          accessibilityHint={
            screen === 'LOCATION'
              ? undefined
              : 'Double-tap anywhere to hear this screen again'
          }
          disabled={screen === 'PERMISSION_INTRO' || screen === 'LOCATION'}
          onPress={
            screen === 'LOCATION' ? undefined : announceCurrentScreen
          }
          style={styles.animatedScreen}>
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
            <LocationScreen
              building={building}
              houseNumber={houseNumber}
              landmark={landmark}
              onBuildingChange={setBuilding}
              onHouseNumberChange={setHouseNumber}
              onLandmarkChange={setLandmark}
              onSave={saveCompletedProfile}
              saveRequest={locationSaveRequest}
            />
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

          {screen === 'OTP_VERIFY' && (
            <OtpVerificationScreen
              demo={DEMO_OTP_ENABLED}
              error={otpError}
              listening={isListening}
            />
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
            <HomeView
              cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
              name={name}
              products={products.slice(
                catalogPage * PRODUCTS_PER_PAGE,
                catalogPage * PRODUCTS_PER_PAGE + PRODUCTS_PER_PAGE,
              )}
              highlightedProductId={highlightedProductId}
            />
          )}

          {screen === 'GROCERY_LIST' && (
            <GroceryListScreen
              cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
              products={products.slice(
                catalogPage * PRODUCTS_PER_PAGE,
                catalogPage * PRODUCTS_PER_PAGE + PRODUCTS_PER_PAGE,
              )}
              highlightedProductId={highlightedProductId}
            />
          )}

          {screen === 'CART' && (
            <CartScreen error={cartError} items={cart} />
          )}

          {screen === 'ORDER_SUCCESS' && (
            <OrderSuccessScreen orderId={orderId} total={orderTotal} />
          )}
          </Animated.View>
        </Pressable>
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
      <Text style={styles.homeMessage}>Your accessible grocery app is ready.</Text>
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>ACCOUNT STATUS</Text>
        <Text style={styles.statusValue}>Setup complete</Text>
        <Text style={styles.statusDescription}>
          You can now start ordering grocery items.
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
