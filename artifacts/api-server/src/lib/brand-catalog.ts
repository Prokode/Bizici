import { normalizeBrandName, parseBrandName } from "./brand-name";

// Starter suggestions across common product categories. Sellers can still add
// any brand, and legacy product brands remain part of the shared catalog.
export const DEFAULT_BRANDS = [
  // Clothing and accessories
  "Adidas", "A.P.C.", "A|X Armani Exchange", "Atelier Denim", "Bershka",
  "Calvin Klein", "Celio", "Chanel", "Converse", "Diesel", "G-Star RAW",
  "Gap", "Gucci", "H&M", "Hermès", "Hugo Boss", "Kiabi", "Lacoste",
  "Levi's", "Louis Vuitton", "Mango", "New Look", "Nike", "Puma",
  "Ralph Lauren", "Shein", "Tommy Hilfiger", "Uniqlo", "Zara",
  "Burberry", "Cartier", "Coach", "Dior", "Rolex", "Tiffany & Co.",
  // Shoes
  "Aldo", "Bata", "Birkenstock", "Clarks", "Crocs", "Dr. Martens",
  "Geox", "New Balance", "Skechers", "Timberland", "Vans",
  // Cars and utility vehicles
  "Audi", "BMW", "BYD", "Chevrolet", "Dacia", "Ford", "Honda",
  "Hyundai", "Isuzu", "Jeep", "Kia", "Land Rover", "Lexus", "Mazda",
  "Mercedes-Benz", "Mitsubishi", "Nissan", "Peugeot", "Renault",
  "Porsche", "Subaru", "Suzuki", "Tata Motors", "Tesla", "Toyota",
  "Volkswagen", "Volvo", "Buick", "Cadillac", "Ferrari", "Geely", "Haval",
  // Motorcycles and scooters
  "Aprilia", "Bajaj", "BMW Motorrad", "Ducati", "Harley-Davidson",
  "Hero", "KTM", "Piaggio", "Royal Enfield", "TVS", "Vespa", "Yamaha",
  // Phones, computers, and electronics
  "Acer", "Anker", "Apple", "Asus", "Canon", "Dell", "DJI", "Hisense",
  "Huawei", "Infinix", "itel", "JBL", "Lenovo", "LG", "Logitech",
  "Motorola", "Nikon", "Nokia", "OnePlus", "Oppo", "Philips", "Realme",
  "Samsung", "Sony", "Tecno", "TCL", "Vivo", "Xiaomi", "HP", "Intel",
  "Nvidia", "Nintendo", "PlayStation", "Xbox",
  // Home appliances and household goods
  "Beko", "Black+Decker", "Bosch", "Electrolux", "Haier", "Midea",
  "Moulinex", "Panasonic", "Rowenta", "Sharp", "Siemens", "Tefal",
  "Whirlpool", "Daikin", "Gree", "Hitachi",
  // Beauty and personal care
  "Avène", "CeraVe", "Dove", "Fenty Beauty", "Garnier", "Kiko Milano",
  "La Roche-Posay", "Lamazuna", "L'Oréal Paris", "MAC", "Maybelline",
  "Neutrogena", "Nivea", "Olay", "The Ordinary", "Vaseline",
  "Yves Rocher", "Clinique", "Estée Lauder", "Guerlain", "Gillette",
  // Sports and outdoor
  "Asics", "Decathlon", "Fila", "Kipsta", "Quechua", "Reebok",
  "The North Face", "Under Armour",
  // Baby and children's products
  "Chicco", "Huggies", "Johnson's Baby", "Mustela", "Pampers",
  "Philips Avent",
  // Pet products
  "Purina",
  // Food and drinks
  "Chiquita", "Coca-Cola", "Danone", "FanMilk", "Nestlé", "Pepsi",
  "San Benedetto", "Sprite", "Budweiser", "Corona", "Domino's Pizza",
  "Dunkin'", "Gatorade", "Heineken", "Kellogg's", "KFC", "Lay's",
  "McDonald's", "Mengniu", "Moutai", "Monster", "Nescafé", "Quaker",
  "Red Bull", "Starbucks", "Subway", "Taco Bell", "Wendy's", "Wrigley",
  "Wuliangye", "Yili", "Pizza Hut",
  // Furniture, office, and tools
  "IKEA", "JYSK", "Makita", "Stanley", "Total", "Würth",
] as const;

export type BrandOption = { name: string };

export function buildBrandOptions(
  registeredNames: readonly string[],
  legacyProductBrands: readonly unknown[],
  rawQuery = "",
): BrandOption[] {
  const names = new Map<string, string>();
  for (const value of [...DEFAULT_BRANDS, ...registeredNames, ...legacyProductBrands]) {
    const parsed = parseBrandName(value);
    if (!parsed.name) continue;
    const key = normalizeBrandName(parsed.name);
    if (!names.has(key)) names.set(key, parsed.name);
  }

  const query = normalizeBrandName(rawQuery);
  return [...names.values()]
    .filter((name) => !query || normalizeBrandName(name).includes(query))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name }));
}
