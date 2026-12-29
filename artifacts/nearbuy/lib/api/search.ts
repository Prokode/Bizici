/**
 * Public product search. Returns flat product hits with parent shop info.
 * Category-only browsing is supported when q is empty.
 */
import {
  searchPublicProducts,
  type PublicProductSearchHit,
  type SearchPublicProductsParams,
} from "@workspace/api-client-react";

export type PublicSearchHit = PublicProductSearchHit;

export type SearchPage = Awaited<ReturnType<typeof searchPublicProducts>>;

type SearchParams = SearchPublicProductsParams & {
  signal?: AbortSignal;
};

export async function fetchSearchPage(params: SearchParams): Promise<SearchPage> {
  const { signal, ...query } = params;
  return searchPublicProducts(query, { signal });
}

export async function fetchSearch(params: SearchParams): Promise<PublicSearchHit[]> {
  return (await fetchSearchPage(params)).products;
}
