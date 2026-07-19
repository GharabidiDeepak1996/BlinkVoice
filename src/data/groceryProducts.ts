export type GroceryProduct = {
  id: string;
  name: string;
  unit: string;
  price: number;
  aliases: string[];
};

export const GROCERY_PRODUCTS: GroceryProduct[] = [
  {id: 'rice', name: 'Basmati Rice', unit: '1 kilogram', price: 120, aliases: ['rice', 'basmati']},
  {id: 'atta', name: 'Whole Wheat Atta', unit: '5 kilograms', price: 265, aliases: ['atta', 'wheat flour', 'flour']},
  {id: 'milk', name: 'Fresh Milk', unit: '1 litre', price: 62, aliases: ['milk']},
  {id: 'oil', name: 'Sunflower Oil', unit: '1 litre', price: 145, aliases: ['oil', 'sunflower oil', 'cooking oil']},
  {id: 'dal', name: 'Toor Dal', unit: '1 kilogram', price: 175, aliases: ['dal', 'toor dal', 'lentils']},
  {id: 'sugar', name: 'Sugar', unit: '1 kilogram', price: 48, aliases: ['sugar']},
  {id: 'salt', name: 'Iodised Salt', unit: '1 kilogram', price: 28, aliases: ['salt', 'iodised salt']},
  {id: 'biscuits', name: 'Digestive Biscuits', unit: '400 grams', price: 55, aliases: ['biscuits', 'biscuit', 'cookies']},
];

export type CartItem = GroceryProduct & {quantity: number};

export function findProduct(spoken: string) {
  const normalized = spoken.toLowerCase();
  return GROCERY_PRODUCTS.find(product =>
    product.aliases.some(alias => normalized.includes(alias)),
  );
}

