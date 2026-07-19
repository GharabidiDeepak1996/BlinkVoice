import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {GROCERY_PRODUCTS} from '../data/groceryProducts';

function GroceryListScreen({cartCount}: {cartCount: number}) {
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>Groceries</Text>
      <Text style={styles.help}>
        Say “add two rice”, “open cart”, or “repeat products”.
      </Text>
      <View accessibilityLiveRegion="polite" style={styles.cartStatus}>
        <Text style={styles.cartStatusText}>CART: {cartCount} ITEMS</Text>
      </View>
      {GROCERY_PRODUCTS.map((product, index) => (
        <View
          accessible
          accessibilityLabel={`${index + 1}. ${product.name}, ${product.unit}, ${product.price} rupees`}
          key={product.id}
          style={styles.product}>
          <Text style={styles.number}>{String(index + 1).padStart(2, '0')}</Text>
          <View style={styles.productText}>
            <Text style={styles.name}>{product.name}</Text>
            <Text style={styles.unit}>{product.unit}</Text>
          </View>
          <Text style={styles.price}>₹{product.price}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1},
  content: {padding: 20, paddingBottom: 70},
  title: {color: '#FFD700', fontSize: 40, fontWeight: '900'},
  help: {color: '#FFFFFF', fontSize: 18, lineHeight: 26, marginTop: 10},
  cartStatus: {backgroundColor: '#FFD700', borderRadius: 10, marginTop: 18, padding: 14},
  cartStatusText: {color: '#000000', fontSize: 17, fontWeight: '900', textAlign: 'center'},
  product: {alignItems: 'center', borderBottomColor: '#333333', borderBottomWidth: 1, flexDirection: 'row', minHeight: 82, paddingVertical: 12},
  number: {color: '#FFD700', fontSize: 16, fontWeight: '900', width: 34},
  productText: {flex: 1},
  name: {color: '#FFFFFF', fontSize: 20, fontWeight: '900'},
  unit: {color: '#AAAAAA', fontSize: 15, marginTop: 5},
  price: {color: '#FFD700', fontSize: 21, fontWeight: '900'},
});

export default GroceryListScreen;

