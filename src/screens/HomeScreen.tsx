import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function HomeScreen({name}: {name: string}) {
  return (
    <VoiceOnlyScreen
      title={`Welcome, ${name}!`}
      message="Your accessible grocery app is ready."
      command='Say “shop groceries”, “open cart”, or “log out”'
    />
  );
}

export default HomeScreen;
