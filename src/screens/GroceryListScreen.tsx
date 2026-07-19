import React, {useEffect, useRef} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import type {GroceryProduct} from '../data/groceryProducts';

function GroceryListScreen({cartCount, products, highlightedProductId}: {cartCount: number; products: GroceryProduct[]; highlightedProductId: string | null}) {
  const scrollRef = useRef<ScrollView>(null);
  const productOffsets = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!highlightedProductId) {
      return;
    }
    const y = productOffsets.current[highlightedProductId];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({animated: true, y: Math.max(0, y - 18)});
    }
  }, [highlightedProductId]);

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content} style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>Groceries</Text>
      <Text style={styles.help}>
        Say “add sugar”, “more products”, or “open cart”.
      </Text>
      <View accessibilityLiveRegion="polite" style={styles.cartStatus}>
        <Text style={styles.cartStatusText}>CART: {cartCount} ITEMS</Text>
      </View>
      {products.map((product, index) => {
        const highlighted = highlightedProductId === product.id;
        return (
        <View
          accessible
          accessibilityLabel={`${index + 1}. ${product.name}, ${product.unit}. ${product.description}. M R P ${product.mrp} rupees. Offer price ${product.offerPrice} rupees. Expires ${product.expiryDate}. Add to cart is voice only.`}
          accessibilityState={{selected: highlighted}}
          key={product.id}
          onLayout={event => {
            productOffsets.current[product.id] = event.nativeEvent.layout.y;
          }}
          style={[styles.product, highlighted && styles.highlightedProduct]}>
          <Text style={[styles.number, highlighted && styles.highlightedText]}>{String(index + 1).padStart(2, '0')}</Text>
          <View style={styles.productText}>
            <Text style={[styles.name, highlighted && styles.highlightedText]}>{product.name}</Text>
            <Text style={[styles.unit, highlighted && styles.highlightedText]}>{product.unit}</Text>
          </View>
          <Text style={[styles.price, highlighted && styles.highlightedText]}>₹{product.price}</Text>
        </View>
        );
      })}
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
  highlightedProduct: {backgroundColor: '#FFD700', borderColor: '#FFFFFF', borderRadius: 10, borderWidth: 4, paddingHorizontal: 8},
  highlightedText: {color: '#000000'},
  number: {color: '#FFD700', fontSize: 16, fontWeight: '900', width: 34},
  productText: {flex: 1},
  name: {color: '#FFFFFF', fontSize: 20, fontWeight: '900'},
  unit: {color: '#AAAAAA', fontSize: 15, marginTop: 5},
  price: {color: '#FFD700', fontSize: 21, fontWeight: '900'},
});

export default GroceryListScreen;
