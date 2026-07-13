import type { EmbeddingProvider } from './provider.js';

/**
 * OpenAI embeddings via the REST API (no SDK dependency — one fetch call).
 * Selected when EMBEDDING_PROVIDER=openai and OPENAI_API_KEY is set.
 */
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  constructor(
    readonly model: string,
    readonly dimensions: number,
    private readonly apiKey: string,
  ) {}

  async embed(text: string): Promise<number[]> {
    const [vec] = await this.request([text]);
    return vec!;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    return this.request(texts);
  }

  private async request(input: string[]): Promise<number[][]> {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, input, dimensions: this.dimensions }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`OpenAI embeddings failed (${res.status}): ${body}`);
    }

    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }
}
