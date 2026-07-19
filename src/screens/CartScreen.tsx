import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import type {CartItem} from '../data/groceryProducts';

type Props = {items: CartItem[]; error: string};

function CartScreen({items, error}: Props) {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>Your cart</Text>
      <Text style={styles.help}>
        Say “place order”, “remove milk”, “clear cart”, or “continue shopping”.
      </Text>
      {items.length === 0 ? (
        <Text style={styles.empty}>Your cart is empty.</Text>
      ) : items.map(item => (
        <View accessible accessibilityLabel={`${item.quantity} ${item.name}, ${item.price * item.quantity} rupees`} key={item.id} style={styles.item}>
          <View style={styles.itemText}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.unit}>{item.quantity} × ₹{item.price}</Text>
          </View>
          <Text style={styles.price}>₹{item.price * item.quantity}</Text>
        </View>
      ))}
      <View style={styles.totalBox}>
        <Text style={styles.totalLabel}>CASH ON DELIVERY TOTAL</Text>
        <Text style={styles.total}>₹{total}</Text>
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Text style={styles.cod}>NO ONLINE PAYMENT • CASH ON DELIVERY ONLY</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1},
  content: {padding: 20, paddingBottom: 70},
  title: {color: '#FFD700', fontSize: 40, fontWeight: '900'},
  help: {color: '#FFFFFF', fontSize: 18, lineHeight: 26, marginTop: 10},
  empty: {borderColor: '#FFD700', borderRadius: 12, borderWidth: 3, color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 28, padding: 28, textAlign: 'center'},
  item: {alignItems: 'center', borderBottomColor: '#333333', borderBottomWidth: 1, flexDirection: 'row', minHeight: 78},
  itemText: {flex: 1},
  name: {color: '#FFFFFF', fontSize: 20, fontWeight: '900'},
  unit: {color: '#AAAAAA', fontSize: 16, marginTop: 4},
  price: {color: '#FFD700', fontSize: 21, fontWeight: '900'},
  totalBox: {backgroundColor: '#FFD700', borderRadius: 12, marginTop: 24, padding: 18},
  totalLabel: {color: '#000000', fontSize: 14, fontWeight: '900'},
  total: {color: '#000000', fontSize: 38, fontWeight: '900', marginTop: 5},
  cod: {color: '#FFD700', fontSize: 15, fontWeight: '900', marginTop: 22, textAlign: 'center'},
  error: {color: '#FF767A', fontSize: 17, fontWeight: '800', marginTop: 18},
});

export default CartScreen;

