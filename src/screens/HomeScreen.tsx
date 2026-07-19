import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function HomeScreen({name}: {name: string}) {
  return (
    <VoiceOnlyScreen
      title={`Welcome, ${name}!`}
      message="Your smart pantry is ready."
      command="Voice control active"
    />
  );
}

export default HomeScreen;
