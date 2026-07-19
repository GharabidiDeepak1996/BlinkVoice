import React from 'react';
import VoiceFlowController from './VoiceFlowController';
import {MAPPLS_MAP_SDK_KEY} from '../config/mappls.local';
import {
  MAPPLS_ATLAS_CLIENT_ID,
  MAPPLS_ATLAS_CLIENT_SECRET,
} from '../config/mappls-auth.local';
import {configureMappls} from '../services/mappls';

configureMappls(
  MAPPLS_MAP_SDK_KEY,
  MAPPLS_ATLAS_CLIENT_ID,
  MAPPLS_ATLAS_CLIENT_SECRET,
);

/**
 * Navigation boundary for BlinkVoice.
 *
 * The current onboarding experience is a voice-driven state flow. Keeping it
 * behind this boundary makes it straightforward to add React Navigation later
 * without coupling the native entry point to individual screens.
 */
function AppNavigator() {
  return <VoiceFlowController />;
}

export default AppNavigator;
