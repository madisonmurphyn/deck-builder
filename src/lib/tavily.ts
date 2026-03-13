import { TavilyClient } from "tavily";

const client = new TavilyClient({
  apiKey: process.env.TAVILY_API_KEY ?? "",
});

/**
 * Tavily search client for research agent. Uses process.env.TAVILY_API_KEY.
 */
export async function searchTavily(query: string): Promise<string[]> {
  const response = await client.search({
    query,
    max_results: 5,
    search_depth: "basic",
  });
  return response.results.map((r) => `${r.title}: ${r.content}`);
}
