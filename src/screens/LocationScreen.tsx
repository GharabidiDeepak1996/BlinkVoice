import React, {useCallback, useEffect, useRef, useState} from 'react';
import Tts from 'react-native-tts';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import {
  MapplsCamera,
  MapplsMapView,
  MapplsUserLocation,
} from '../services/mappls';
import {voiceInput} from '../services/voiceInput';

export type SavedAddress = {
  houseNumber: string;
  building: string;
  landmark: string;
  currentAddress: string;
  coordinates?: [number, number];
};

type LocationProps = {
  building: string;
  houseNumber: string;
  landmark: string;
  onBuildingChange: (value: string) => void;
  onHouseNumberChange: (value: string) => void;
  onLandmarkChange: (value: string) => void;
  onSave: (address: SavedAddress) => Promise<void>;
  saveRequest: number;
};

function LocationScreen({
  building,
  houseNumber,
  landmark,
  onBuildingChange,
  onHouseNumberChange,
  onLandmarkChange,
  onSave,
  saveRequest,
}: LocationProps) {
  const [coordinates, setCoordinates] = useState<[number, number]>();
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [currentLocationText, setCurrentLocationText] = useState(
    'Finding your current address.',
  );
  const [error, setError] = useState('');
  const handledSaveRequest = useRef(0);

  const pickCurrentLocation = useCallback(async (withHaptic = true) => {
    if (withHaptic) {
      Vibration.vibrate(80);
    }

    const status = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    if (status === PermissionsAndroid.RESULTS.GRANTED) {
      setCoordinates(undefined);
      setCurrentLocationText('Finding your current address.');
      setLocationEnabled(true);
      setError('');
    } else {
      setError('Location permission is required to pick your current location.');
    }
  }, []);

  useEffect(() => {
    pickCurrentLocation(false).catch(() => {
      setError('Unable to start location services. Please try again.');
    });
  }, [pickCurrentLocation]);

  useEffect(() => {
    if (!coordinates) {
      return;
    }

    let cancelled = false;
    const [longitude, latitude] = coordinates;
    setCurrentLocationText('Finding your current address.');

    const timer = setTimeout(() => {
      voiceInput.reverseGeocode(latitude, longitude)
        .then(address => {
          if (cancelled) {
            return;
          }
          setCurrentLocationText(address);
          AccessibilityInfo.announceForAccessibility(
            `Current location: ${address}`,
          );
          Tts.stop()
            .then(() => Tts.speak(`Your current location is ${address}`))
            .catch(() => {
              // TalkBack's accessibility announcement remains the fallback.
            });
        })
        .catch(() => {
          if (!cancelled) {
            setCurrentLocationText(
              'Address unavailable. Select current location again to retry.',
            );
            AccessibilityInfo.announceForAccessibility(
              'Address unavailable. Select current location again to retry.',
            );
          }
        });
    }, 800);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [coordinates]);

  const save = useCallback(async () => {
    Vibration.vibrate(80);
    if (!houseNumber.trim() || !building.trim()) {
      setError('House number and building or apartment are required.');
      return;
    }
    if (!coordinates) {
      setError('Please pick your current location before saving.');
      return;
    }
    try {
      setError('');
      await onSave({
        houseNumber: houseNumber.trim(),
        building: building.trim(),
        landmark: landmark.trim(),
        currentAddress: currentLocationText,
        coordinates,
      });
    } catch {
      const message =
        'Address could not be saved to Firebase. Check Realtime Database configuration and try again.';
      setError(message);
      Tts.stop().then(() => Tts.speak(message));
      Vibration.vibrate([0, 120, 80, 120, 80, 120]);
    }
  }, [building, coordinates, currentLocationText, houseNumber, landmark, onSave]);

  useEffect(() => {
    if (saveRequest <= handledSaveRequest.current) {
      return;
    }
    handledSaveRequest.current = saveRequest;
    save();
  }, [save, saveRequest]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>Set delivery location</Text>
        <Text style={styles.subtitle}>Pick your current location and complete your address.</Text>

        <View style={styles.mapContainer}>
          <MapplsMapView style={styles.map}>
            {locationEnabled ? (
              <MapplsCamera followUserLocation followZoomLevel={16} />
            ) : (
              <MapplsCamera
                centerCoordinate={[77.209, 28.6139]}
                zoomLevel={4}
              />
            )}
            {locationEnabled ? (
              <MapplsUserLocation
                visible
                onUpdate={location => {
                  const {longitude, latitude} = location.coords;
                  setCoordinates(current => current ?? [longitude, latitude]);
                }}
              />
            ) : null}
          </MapplsMapView>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            pickCurrentLocation().catch(() => {
              setError('Unable to start location services. Please try again.');
            });
          }}
          style={({pressed}) => [styles.locationButton, pressed && styles.pressed]}>
          <Text style={styles.locationButtonText}>
            {coordinates ? 'Current location selected' : 'Pick current location'}
          </Text>
        </Pressable>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Current location</Text>
          <Text
            accessibilityLabel={`Current location: ${currentLocationText}`}
            accessibilityLiveRegion="polite"
            accessible
            style={styles.locationText}>
            {currentLocationText}
          </Text>
        </View>

        <AddressField
          label="House No."
          value={houseNumber}
          onChangeText={onHouseNumberChange}
          placeholder="e.g. 42"
        />
        <AddressField
          label="Building / Apartment"
          value={building}
          onChangeText={onBuildingChange}
          placeholder="e.g. Sunrise Apartments"
        />
        <AddressField
          label="Near landmark (optional)"
          value={landmark}
          onChangeText={onLandmarkChange}
          placeholder="e.g. Near City Hospital"
        />

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save address"
          onPress={save}
          style={({pressed}) => [styles.saveButton, pressed && styles.pressed]}>
          <Text style={styles.saveButtonText}>Save Address</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type AddressFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
};

function AddressField({label, value, placeholder, onChangeText}: AddressFieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777777"
        selectionColor="#FFD700"
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1},
  content: {padding: 16, paddingBottom: 80},
  title: {color: '#FFD700', fontSize: 31, fontWeight: '900', lineHeight: 37},
  subtitle: {color: '#FFFFFF', fontSize: 17, lineHeight: 23, marginTop: 6},
  mapContainer: {borderColor: '#FFD700', borderRadius: 14, borderWidth: 3, height: 145, marginTop: 14, overflow: 'hidden'},
  map: {flex: 1},
  locationButton: {alignItems: 'center', borderColor: '#FFD700', borderRadius: 12, borderWidth: 3, marginTop: 10, minHeight: 54, justifyContent: 'center', padding: 10},
  locationButtonText: {color: '#FFD700', fontSize: 19, fontWeight: '900'},
  fieldGroup: {marginTop: 14},
  label: {color: '#FFD700', fontSize: 18, fontWeight: '800', marginBottom: 8},
  input: {backgroundColor: '#111111', borderColor: '#FFD700', borderRadius: 10, borderWidth: 3, color: '#FFFFFF', fontSize: 20, minHeight: 58, paddingHorizontal: 16},
  locationText: {backgroundColor: '#111111', borderColor: '#FFD700', borderRadius: 10, borderWidth: 3, color: '#FFFFFF', fontSize: 17, lineHeight: 23, minHeight: 68, padding: 12},
  error: {color: '#FF767A', fontSize: 17, fontWeight: '700', lineHeight: 24, marginTop: 16},
  saveButton: {alignItems: 'center', backgroundColor: '#FFD700', borderRadius: 12, justifyContent: 'center', marginTop: 26, minHeight: 76, padding: 16},
  saveButtonText: {color: '#000000', fontSize: 23, fontWeight: '900'},
  pressed: {opacity: 0.75},
});

export default LocationScreen;
