// Products you can buy in the UAE, checked on 5 Dec 2026.
//
// check: 'page'    → price read on the retailer's own product or category page that day.
//        'listing' → price taken from the Amazon.ae listing as shown in search results.
//                    Amazon.ae blocks automated page reads, so treat these as indicative
//                    and confirm on the page before buying.
//
// Add your own entries here (or per item in the app). Prices are AED incl. VAT.

export type Retailer = 'IKEA UAE' | 'Amazon.ae';

export interface Product {
  id: string;
  title: string;
  retailer: Retailer;
  url: string;
  price: number;
  check: 'page' | 'listing';
  checked: string;
  note?: string;
}

const D = '2026-12-05';

export const PRODUCTS: Product[] = [
  // ---- IKEA UAE (prices read on ikea.com/ae) ----
  { id: 'ikea-lagkapten-200', title: 'LAGKAPTEN table top, black-brown, 200×60 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lagkapten-table-top-black-brown-60487017/', price: 195, check: 'page', checked: D },
  { id: 'ikea-lagkapten-120', title: 'LAGKAPTEN table top, black-brown, 120×60 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lagkapten-table-top-black-brown-00487015/', price: 125, check: 'page', checked: D },
  { id: 'ikea-adils-black', title: 'ADILS leg, black, 70 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/adils-leg-black-70217973/', price: 25, check: 'page', checked: D },
  { id: 'ikea-matchspel', title: 'MATCHSPEL gaming chair, Bomstad light grey', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/matchspel-gaming-chair-bomstad-light-grey-90571528/', price: 795, check: 'page', checked: D },
  { id: 'ikea-styrspel-red', title: 'STYRSPEL gaming chair, red', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/styrspel-gaming-chair-red-30613055/', price: 1295, check: 'page', checked: D },
  { id: 'ikea-brannboll-easy', title: 'BRÄNNBOLL gaming easy chair, grey/black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/braennboll-gaming-easy-chair-grey-black-00586336/', price: 345, check: 'page', checked: D },
  { id: 'ikea-skadis-76', title: 'SKÅDIS pegboard, black, 76×56 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/skadis-pegboard-black-50534378/', price: 79, check: 'page', checked: D },
  { id: 'ikea-skadis-shelf', title: 'SKÅDIS shelf, black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/catalog/products/00320803/', price: 10, check: 'page', checked: D },
  { id: 'ikea-lanespelare-mic', title: 'LÅNESPELARE microphone arm, screw mount, anthracite', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-microphone-arm-with-screw-mount-anthracite-90571397/', price: 19, check: 'page', checked: D, note: 'On sale (was Dhs 49)' },
  { id: 'ikea-lanespelare-mug', title: 'LÅNESPELARE mug holder, black (clamps to the desk edge)', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-mug-holder-black-90507844/', price: 50, check: 'page', checked: D },
  { id: 'ikea-lanespelare-headset', title: 'LÅNESPELARE headset stand, ash veneer', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-headset-stand-ash-veneer-80571524/', price: 69, check: 'page', checked: D },
  { id: 'ikea-lanespelare-stand', title: 'LÅNESPELARE accessories stand', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-accessories-stand-60511362/', price: 99, check: 'page', checked: D },
  { id: 'ikea-lanespelare-cart', title: 'LÅNESPELARE computer cart with shelf, black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-computer-cart-with-shelf-black-70613063/', price: 79, check: 'page', checked: D },
  { id: 'ikea-brannboll-shelf', title: 'BRÄNNBOLL shelving unit on castors, white, 56×40×62 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/braennboll-shelving-unit-on-castors-white-60586258/', price: 295, check: 'page', checked: D },
  { id: 'ikea-fjallbo-150', title: 'FJÄLLBO TV bench, black, 150×36×54 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/fjaellbo-tv-bench-black-90339290/', price: 595, check: 'page', checked: D },
  { id: 'ikea-skaftsarv', title: 'SKAFTSÄRV LED decoration lighting, dimmable', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/skaftsaerv-led-decoration-lighting-dimmable-40612828/', price: 19, check: 'page', checked: D },
  { id: 'ikea-arende-rug', title: 'ÄRENDE rug, high pile, grey, 160×230 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/cat/rugs-10653/', price: 229, check: 'page', checked: D, note: 'Price from the IKEA UAE rugs list; search ÄRENDE there' },

  // ---- Amazon.ae (price as shown in the Amazon.ae listing; confirm before buying) ----
  { id: 'amz-odyssey-g5-34', title: 'Samsung Odyssey G5 34" curved ultrawide, 1000R, 165 Hz (LC34G55TWWMXUE)', retailer: 'Amazon.ae', url: 'https://www.amazon.ae/dp/B08V4Y6K2K', price: 999, check: 'listing', checked: D, note: 'Sold by Amazon.ae' },
  { id: 'amz-triple-arm-32', title: 'MOUNT PRO triple monitor arm, gas spring, screens up to 32"', retailer: 'Amazon.ae', url: 'https://www.amazon.ae/dp/B0BN6M3468', price: 615, check: 'listing', checked: D, note: 'Listed between AED 554 and 615' },
  { id: 'amz-xiaomi-lightbar', title: 'Xiaomi computer monitor light bar', retailer: 'Amazon.ae', url: 'https://www.amazon.ae/dp/B08W2C5W59', price: 133.46, check: 'listing', checked: D },
  { id: 'amz-streamdeck-mk2', title: 'Elgato Stream Deck MK.2, 15 keys', retailer: 'Amazon.ae', url: 'https://www.amazon.ae/dp/B09738CV2G', price: 576.56, check: 'listing', checked: D, note: 'Listed between AED 529 and 632' },
  { id: 'amz-footrest', title: 'NEAGLORY ergonomic under-desk footrest, 6 heights', retailer: 'Amazon.ae', url: 'https://www.amazon.ae/dp/B0CL4G6Q3W', price: 49.99, check: 'listing', checked: D },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);
