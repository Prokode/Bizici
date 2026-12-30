export type ProductMessageReference = {
  productId: string;
  productName: string;
  body: string;
};

const productReferencePattern =
  /^\[(?:Product|Produit):\s*(.+?)\s*\|\s*ref:product:([a-f\d]{24})\](?:[ \t]*\r?\n)?/i;

export function parseProductMessageReference(
  text: string,
): ProductMessageReference | null {
  const match = productReferencePattern.exec(text);
  if (!match) return null;

  const productName = match[1].trim();
  if (!productName) return null;

  return {
    productId: match[2],
    productName,
    body: text.slice(match[0].length).trimStart(),
  };
}
