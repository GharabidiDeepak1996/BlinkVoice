import React from 'react';
import VoiceOnlyScreen from '../components/VoiceOnlyScreen';

function OrderSuccessScreen({orderId, total}: {orderId: string; total: number}) {
  return (
    <VoiceOnlyScreen
      title="Order placed!"
      message={`Cash on Delivery total ₹${total}. Order ${orderId}.`}
      command='Say “shop again” or “go home”'
    />
  );
}

export default OrderSuccessScreen;
