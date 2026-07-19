import type {ComponentType} from 'react';
import type {ViewProps} from 'react-native';

type LocationUpdate = {
  coords: {latitude: number; longitude: number};
};

type MapProps = ViewProps & {children?: React.ReactNode};
type CameraProps = {
  centerCoordinate?: [number, number];
  followUserLocation?: boolean;
  followZoomLevel?: number;
  zoomLevel?: number;
};
type UserLocationProps = {
  visible?: boolean;
  onUpdate?: (location: LocationUpdate) => void;
};

// Requiring Mappls through this adapter keeps the SDK's implementation types
// outside our app API.
const sdk = require('mappls-map-react-native') as {
  MapView: ComponentType<MapProps>;
  Camera: ComponentType<CameraProps>;
  UserLocation: ComponentType<UserLocationProps>;
  setMapSDKKey: (key: string) => void;
  setRestAPIKey: (key: string) => void;
  setAtlasClientId: (clientId: string) => void;
  setAtlasClientSecret: (clientSecret: string) => void;
};

let isConfigured = false;

export function configureMappls(
  mapSDKKey: string,
  atlasClientId: string,
  atlasClientSecret: string,
) {
  const key = mapSDKKey.trim();
  const clientId = atlasClientId.trim();
  const clientSecret = atlasClientSecret.trim();

  if (!key || !clientId || !clientSecret || isConfigured) {
    return;
  }

  sdk.setMapSDKKey(key);
  sdk.setRestAPIKey(key);
  sdk.setAtlasClientId(clientId);
  sdk.setAtlasClientSecret(clientSecret);
  isConfigured = true;
}

export const MapplsMapView = sdk.MapView;
export const MapplsCamera = sdk.Camera;
export const MapplsUserLocation = sdk.UserLocation;
