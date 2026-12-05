// Products you can buy in the UAE, checked on 5 Dec 2026.
//
// check: 'page'    → price read on the retailer's own product or category page that day.
//        'listing' → price taken from the Amazon.ae listing as shown in search results.
//                    Amazon.ae blocks automated page reads, so treat these as indicative
//                    and confirm on the page before buying.
//
// Add your own entries here (or per item in the app). Prices are AED incl. VAT.

export type Retailer = 'IKEA UAE' | 'Amazon.ae';

export interface Look {
  /** builder variant, e.g. chair: basic | high | racing; tvbench: frame | cubes | classic | open | doors */
  style?: string;
  color?: string;
  accent?: string;
}

export interface Product {
  id: string;
  title: string;
  retailer: Retailer;
  url: string;
  price: number;
  check: 'page' | 'listing';
  checked: string;
  note?: string;
  /** products in the same slot can replace each other on an item */
  slot?: string;
  /** real size in metres (w × d × h); approx = size estimated, not from the retailer */
  dims?: { w: number; d: number; h: number; approx?: boolean };
  look?: Look;
  /** online stock on the checked date */
  stock?: 'in' | 'out';
  /** optional glTF/GLB model URL for an exact 3D look */
  model?: string;
}

const D = '2026-12-05';

export const PRODUCTS: Product[] = [
  // ---- IKEA UAE (prices read on ikea.com/ae) ----
  { id: 'ikea-lagkapten-200', title: 'LAGKAPTEN table top, black-brown, 200×60 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lagkapten-table-top-black-brown-60487017/', price: 195, check: 'page', checked: D },
  { id: 'ikea-lagkapten-120', title: 'LAGKAPTEN table top, black-brown, 120×60 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lagkapten-table-top-black-brown-00487015/', price: 125, check: 'page', checked: D },
  { id: 'ikea-adils-black', title: 'ADILS leg, black, 70 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/adils-leg-black-70217973/', price: 25, check: 'page', checked: D },
  // gaming chairs (slot: gaming-chair). IKEA UAE lists no sizes for these, so dims are estimates.
  { id: 'ikea-matchspel', title: 'MATCHSPEL gaming chair, Bomstad light grey', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/matchspel-gaming-chair-bomstad-light-grey-90571528/', price: 795, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.68, d: 0.68, h: 1.3, approx: true }, look: { style: 'high', color: '#b9bcc0', accent: '#8a8f96' } },
  { id: 'ikea-huvudspelare', title: 'HUVUDSPELARE gaming chair, black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/huvudspelare-gaming-chair-black-90507603/', price: 249, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.6, d: 0.6, h: 1.15, approx: true }, look: { style: 'basic', color: '#1e2024', accent: '#1e2024' } },
  { id: 'ikea-loparbana-green', title: 'LÖPARBANA gaming chair, Vissle green', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/loeparbana-gaming-chair-vissle-green-30586325/', price: 495, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.64, d: 0.64, h: 1.22, approx: true }, look: { style: 'high', color: '#4f6b52', accent: '#3b5240' } },
  { id: 'ikea-utklassning', title: 'UTKLASSNING gaming chair, Gräsnäs grey/white', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/utklassning-gaming-chair-graesnaes-grey-white-80629285/', price: 995, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.68, d: 0.68, h: 1.3, approx: true }, look: { style: 'high', color: '#9a9ea3', accent: '#f2f2f2' } },
  { id: 'ikea-styrspel-red', title: 'STYRSPEL gaming chair, red', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/styrspel-gaming-chair-red-30613055/', price: 1295, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.7, d: 0.7, h: 1.38, approx: true }, look: { style: 'racing', color: '#a82820', accent: '#1e2024' } },
  { id: 'ikea-bastboll', title: 'BÄSTBOLL gaming chair, black/Mjuk black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/baestboll-gaming-chair-black-mjuk-black-10586251/', price: 1795, check: 'page', checked: D, stock: 'out',
    slot: 'gaming-chair', dims: { w: 0.7, d: 0.72, h: 1.4, approx: true }, look: { style: 'racing', color: '#1a1b1e', accent: '#3a3d42' } },
  // lounge seats (slot: lounge)
  { id: 'ikea-brannboll-easy', title: 'BRÄNNBOLL gaming easy chair, grey/black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/braennboll-gaming-easy-chair-grey-black-00586336/', price: 345, check: 'page', checked: D, stock: 'in',
    slot: 'lounge', dims: { w: 0.74, d: 0.82, h: 0.75, approx: true }, look: { style: 'easy', color: '#5a6070' } },
  { id: 'ikea-brannboll-lounge', title: 'BRÄNNBOLL gaming lounge chair, Knisa bright blue', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/braennboll-gaming-lounge-chair-knisa-bright-blue-70586615/', price: 595, check: 'page', checked: D, stock: 'out',
    slot: 'lounge', dims: { w: 0.8, d: 0.95, h: 0.85, approx: true }, look: { style: 'lounge', color: '#2f6fd6' } },
  { id: 'ikea-skadis-76', title: 'SKÅDIS pegboard, black, 76×56 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/skadis-pegboard-black-50534378/', price: 79, check: 'page', checked: D },
  { id: 'ikea-skadis-shelf', title: 'SKÅDIS shelf, black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/catalog/products/00320803/', price: 10, check: 'page', checked: D },
  { id: 'ikea-lanespelare-mic', title: 'LÅNESPELARE microphone arm, screw mount, anthracite', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-microphone-arm-with-screw-mount-anthracite-90571397/', price: 19, check: 'page', checked: D, note: 'On sale (was Dhs 49)' },
  { id: 'ikea-lanespelare-mug', title: 'LÅNESPELARE mug holder, black (clamps to the desk edge)', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-mug-holder-black-90507844/', price: 50, check: 'page', checked: D },
  { id: 'ikea-lanespelare-headset', title: 'LÅNESPELARE headset stand, ash veneer', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-headset-stand-ash-veneer-80571524/', price: 69, check: 'page', checked: D },
  { id: 'ikea-lanespelare-stand', title: 'LÅNESPELARE accessories stand', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-accessories-stand-60511362/', price: 99, check: 'page', checked: D },
  { id: 'ikea-lanespelare-cart', title: 'LÅNESPELARE computer cart with shelf, black', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/lanespelare-computer-cart-with-shelf-black-70613063/', price: 79, check: 'page', checked: D },
  { id: 'ikea-brannboll-shelf', title: 'BRÄNNBOLL shelving unit on castors, white, 56×40×62 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/braennboll-shelving-unit-on-castors-white-60586258/', price: 295, check: 'page', checked: D },
  // TV benches (slot: tv-bench), sizes from IKEA UAE
  { id: 'ikea-fjallbo-150', title: 'FJÄLLBO TV bench, black, 150×36×54 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/fjaellbo-tv-bench-black-90339290/', price: 595, check: 'page', checked: D,
    slot: 'tv-bench', dims: { w: 1.5, d: 0.36, h: 0.54 }, look: { style: 'frame', color: '#1c1d20' } },
  { id: 'ikea-vihals-146', title: 'VIHALS TV bench, white, 146×37×50 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/vihals-tv-bench-white-20483295/', price: 365, check: 'page', checked: D, note: 'On sale (was Dhs 495)',
    slot: 'tv-bench', dims: { w: 1.46, d: 0.37, h: 0.5 }, look: { style: 'open', color: '#f2f0ea' } },
  { id: 'ikea-kallax-tv-147', title: 'KALLAX TV storage combination, white, 147×39×60 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/kallax-tv-storage-combination-white-s29560675/', price: 595, check: 'page', checked: D,
    slot: 'tv-bench', dims: { w: 1.47, d: 0.39, h: 0.6 }, look: { style: 'cubes', color: '#f2f2f0' } },
  { id: 'ikea-hemnes-tv-148', title: 'HEMNES TV bench, white stain, 148×47×57 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/hemnes-tv-bench-white-stain-80297021/', price: 895, check: 'page', checked: D, note: 'On sale (was Dhs 1,195)',
    slot: 'tv-bench', dims: { w: 1.48, d: 0.47, h: 0.57 }, look: { style: 'classic', color: '#e9e4da' } },
  { id: 'ikea-besta-tv-120', title: 'BESTÅ TV bench with doors, black-brown / oak veneer, 120×42×48 cm', retailer: 'IKEA UAE', url: 'https://www.ikea.com/ae/en/p/besta-tv-bench-with-doors-black-brown-bjoerkoeviken-stubbarp-brown-stained-oak-veneer-s79419896/', price: 940, check: 'page', checked: D,
    slot: 'tv-bench', dims: { w: 1.2, d: 0.42, h: 0.48 }, look: { style: 'doors', color: '#2b2622', accent: '#7a5a3e' } },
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

export const slotOptions = (slot?: string) => (slot ? PRODUCTS.filter((p) => p.slot === slot) : []);
