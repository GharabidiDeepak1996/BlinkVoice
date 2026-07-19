export type GroceryProduct = {
  id: string;
  name: string;
  unit: string;
  price: number;
  mrp: number;
  offerPrice: number;
  description: string;
  imageUrl: string;
  expiryDate: string;
  isExpired: boolean;
  available: boolean;
  aliases: string[];
};

export const GROCERY_PRODUCTS: GroceryProduct[] = [
  {id: 'rice', name: 'Basmati Rice', unit: '1 kilogram', price: 120, mrp: 145, offerPrice: 120, description: 'Premium long-grain basmati rice, suitable for biryani and everyday meals.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Basmati+Rice', expiryDate: '2027-06-30', isExpired: false, available: true, aliases: ['rice', 'basmati']},
  {id: 'atta', name: 'Whole Wheat Atta', unit: '5 kilograms', price: 265, mrp: 310, offerPrice: 265, description: 'Whole wheat flour for soft rotis, chapatis, and home cooking.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Whole+Wheat+Atta', expiryDate: '2027-01-31', isExpired: false, available: true, aliases: ['atta', 'wheat flour', 'flour']},
  {id: 'milk', name: 'Fresh Milk', unit: '1 litre', price: 62, mrp: 68, offerPrice: 62, description: 'Pasteurised fresh milk for drinking, tea, coffee, and cooking.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Fresh+Milk', expiryDate: '2026-07-25', isExpired: false, available: true, aliases: ['milk']},
  {id: 'oil', name: 'Sunflower Oil', unit: '1 litre', price: 145, mrp: 175, offerPrice: 145, description: 'Refined sunflower cooking oil for frying and everyday meal preparation.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Sunflower+Oil', expiryDate: '2027-05-31', isExpired: false, available: true, aliases: ['oil', 'sunflower oil', 'cooking oil']},
  {id: 'dal', name: 'Toor Dal', unit: '1 kilogram', price: 175, mrp: 205, offerPrice: 175, description: 'Protein-rich split pigeon peas for dal, sambar, and traditional Indian meals.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Toor+Dal', expiryDate: '2027-04-30', isExpired: false, available: true, aliases: ['dal', 'toor dal', 'lentils']},
  {id: 'sugar', name: 'Sugar', unit: '1 kilogram', price: 48, mrp: 55, offerPrice: 48, description: 'Fine white sugar for beverages, desserts, and everyday cooking.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Sugar', expiryDate: '2027-07-31', isExpired: false, available: true, aliases: ['sugar']},
  {id: 'salt', name: 'Iodised Salt', unit: '1 kilogram', price: 28, mrp: 32, offerPrice: 28, description: 'Iodised table salt for daily cooking and seasoning.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Iodised+Salt', expiryDate: '2027-12-31', isExpired: false, available: true, aliases: ['salt', 'iodised salt']},
  {id: 'biscuits', name: 'Digestive Biscuits', unit: '400 grams', price: 55, mrp: 65, offerPrice: 55, description: 'Crunchy wheat digestive biscuits for snacks and tea time.', imageUrl: 'https://placehold.co/600x600/000000/FFD700.png?text=Digestive+Biscuits', expiryDate: '2027-02-28', isExpired: false, available: true, aliases: ['biscuits', 'biscuit', 'cookies']},
];

export type CartItem = GroceryProduct & {quantity: number};

function editDistance(left: string, right: string) {
  const previous = Array.from({length: right.length + 1}, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] +
          (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[right.length];
}

export function findProduct(spoken: string, products = GROCERY_PRODUCTS) {
  const normalized = spoken.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const exact = products.find(product =>
    product.aliases.some(alias => normalized.includes(alias)),
  );
  if (exact) {
    return exact;
  }

  const spokenWords = normalized
    .split(/\s+/)
    .filter(word => word.length >= 3 && !['add', 'buy', 'need', 'want'].includes(word));
  return products.find(product =>
    product.aliases.some(alias => {
      const aliasWords = alias.toLowerCase().split(/\s+/);
      return aliasWords.some(aliasWord =>
        aliasWord.length >= 4 &&
        spokenWords.some(word => editDistance(word, aliasWord) <= 2),
      );
    }),
  );
}

export function productsSpeech(products: GroceryProduct[]) {
  return products
    .filter(product => product.available && !product.isExpired)
    .map(
      (product, index) =>
        `${index + 1}, ${product.name}, ${product.unit}. ${product.description} M R P ${product.mrp} rupees, offer price ${product.offerPrice} rupees, expires ${product.expiryDate}`,
    )
    .join('. ');
}
