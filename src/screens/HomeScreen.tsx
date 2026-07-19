import React, {useEffect, useRef} from 'react';
import {Image, ScrollView, StyleSheet, Text, View} from 'react-native';
import type {GroceryProduct} from '../data/groceryProducts';

type Props = {
  name: string;
  products: GroceryProduct[];
  cartCount: number;
  highlightedProductId: string | null;
};

function HomeScreen({name, products, cartCount, highlightedProductId}: Props) {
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
    <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>
        Welcome, {name || 'Friend'}!
      </Text>
      <Text style={styles.tagline}>Speak. Shop. Simplify—with BlinkVoice AI.</Text>
      <Text style={styles.help}>
        Voice-only shopping. Say “add sugar”, “more products”, or “open cart”.
      </Text>
      <View accessibilityLiveRegion="polite" style={styles.cartStatus}>
        <Text style={styles.cartStatusText}>CART: {cartCount} ITEMS</Text>
      </View>

      <Text accessibilityRole="header" style={styles.catalogTitle}>Grocery products</Text>
      {products.map((product, index) => {
        const unavailable = !product.available || product.isExpired;
        const highlighted = highlightedProductId === product.id;
        const label = `${index + 1}. ${product.name}. ${product.unit}. ${product.description} M R P ${product.mrp} rupees. Offer price ${product.offerPrice} rupees. Expiry date ${product.expiryDate}. ${unavailable ? 'Currently unavailable.' : 'Available. To add this product, say add followed by quantity and product name.'}`;
        return (
          <View
            accessible
            accessibilityLabel={label}
            accessibilityRole="summary"
            accessibilityState={{selected: highlighted}}
            key={product.id}
            onLayout={event => {
              productOffsets.current[product.id] = event.nativeEvent.layout.y;
            }}
            style={[
              styles.product,
              highlighted && styles.highlightedProduct,
              unavailable && styles.unavailable,
            ]}>
            <Image
              accessible={false}
              source={{uri: product.imageUrl}}
              style={styles.image}
            />
            <View style={styles.productBody}>
              <Text style={[styles.name, highlighted && styles.highlightedText]}>{product.name}</Text>
              <Text style={[styles.unit, highlighted && styles.highlightedText]}>{product.unit}</Text>
              <Text style={[styles.description, highlighted && styles.highlightedText]}>{product.description}</Text>
              <View style={styles.priceRow}>
                <Text style={styles.mrp}>MRP ₹{product.mrp}</Text>
                <Text style={[styles.offer, highlighted && styles.highlightedText]}>₹{product.offerPrice}</Text>
              </View>
              <Text style={styles.expiry}>Expires: {product.expiryDate}</Text>
              <Text style={styles.voiceHint}>
                {unavailable ? 'UNAVAILABLE' : `SAY “ADD ${product.name.toUpperCase()}”`}
              </Text>
            </View>
          </View>
        );
      })}
      <View accessible accessibilityLabel="Say more products to show and hear the next three grocery items" style={styles.moreHint}>
        <Text style={styles.moreHintText}>SAY “MORE PRODUCTS”</Text>
        <Text style={styles.moreHintSubtext}>Shows and speaks the next 3 items</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {backgroundColor: '#000000', flex: 1},
  content: {padding: 20, paddingBottom: 80},
  title: {color: '#FFFFFF', fontSize: 36, fontWeight: '900'},
  tagline: {color: '#FFD700', fontSize: 21, fontWeight: '800', lineHeight: 29, marginTop: 8},
  help: {color: '#FFFFFF', fontSize: 18, lineHeight: 26, marginTop: 14},
  cartStatus: {backgroundColor: '#FFD700', borderRadius: 10, marginTop: 18, padding: 14},
  cartStatusText: {color: '#000000', fontSize: 18, fontWeight: '900', textAlign: 'center'},
  catalogTitle: {color: '#FFD700', fontSize: 28, fontWeight: '900', marginTop: 28, marginBottom: 12},
  product: {borderColor: '#FFD700', borderRadius: 14, borderWidth: 2, flexDirection: 'row', marginBottom: 18, overflow: 'hidden', padding: 12},
  highlightedProduct: {backgroundColor: '#FFD700', borderColor: '#FFFFFF', borderWidth: 5},
  highlightedText: {color: '#000000'},
  unavailable: {opacity: 0.55},
  image: {backgroundColor: '#111111', borderRadius: 10, height: 112, marginRight: 14, width: 112},
  productBody: {flex: 1},
  name: {color: '#FFFFFF', fontSize: 21, fontWeight: '900'},
  unit: {color: '#FFD700', fontSize: 15, fontWeight: '700', marginTop: 3},
  description: {color: '#D7D7D7', fontSize: 14, lineHeight: 20, marginTop: 7},
  priceRow: {alignItems: 'center', flexDirection: 'row', marginTop: 8},
  mrp: {color: '#AAAAAA', fontSize: 14, marginRight: 12, textDecorationLine: 'line-through'},
  offer: {color: '#FFD700', fontSize: 22, fontWeight: '900'},
  expiry: {color: '#FFFFFF', fontSize: 13, marginTop: 5},
  voiceHint: {color: '#000000', backgroundColor: '#FFD700', fontSize: 12, fontWeight: '900', marginTop: 9, padding: 7, textAlign: 'center'},
  moreHint: {borderColor: '#FFD700', borderRadius: 12, borderStyle: 'dashed', borderWidth: 3, padding: 18},
  moreHintText: {color: '#FFD700', fontSize: 20, fontWeight: '900', textAlign: 'center'},
  moreHintSubtext: {color: '#FFFFFF', fontSize: 15, marginTop: 6, textAlign: 'center'},
});

export default HomeScreen;
