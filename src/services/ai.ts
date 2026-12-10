// Adapters around Workers AI and Vectorize: specs/003-events-recommendation FR-SEM-01, FR-RAG-01, FR-TEST-01.
// Services depend on these small ports, so tests inject fakes and never call remote AI or Vectorize.
export const EMBEDDING_MODEL = '@cf/baai/bge-small-en-v1.5';
export const EMBEDDING_DIMENSIONS = 384;
// Default only; the approved model is set by the GENERATION_MODEL var in wrangler.jsonc (checked with `wrangler ai models`).
export const DEFAULT_GENERATION_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export type ChatMessage = {role: 'system' | 'user'; content: string};
export type AiPort = {
  embed(texts: string[]): Promise<number[][]>;
  generate(messages: ChatMessage[]): Promise<string>;
};
export type VectorMatch = {id: string; score: number};
export type VectorPort = {
  query(vector: number[], topK: number): Promise<VectorMatch[]>;
  upsert(records: {id: string; values: number[]}[]): Promise<void>;
};

export function validVector(v: unknown): v is number[] {
  return Array.isArray(v) && v.length === EMBEDDING_DIMENSIONS && v.every(x => typeof x === 'number' && Number.isFinite(x));
}

export function aiFromEnv(env: Env): AiPort {
  return {
    async embed(texts) {
      const result = await env.AI.run(EMBEDDING_MODEL, {text: texts}) as {data?: unknown[]};
      const vectors = result.data ?? [];
      if (vectors.length !== texts.length || !vectors.every(validVector)) throw new Error('Invalid embedding response');
      return vectors as number[][];
    },
    async generate(messages) {
      const configured = (env as {GENERATION_MODEL?: unknown}).GENERATION_MODEL;
      const model = (typeof configured === 'string' && configured.startsWith('@cf/') ? configured : DEFAULT_GENERATION_MODEL) as keyof AiModels;
      const result = await (env.AI.run as (m: keyof AiModels, input: unknown) => Promise<unknown>)(model, {messages, max_tokens: 500}) as {response?: unknown};
      // Some models return already-parsed JSON in `response`; normalise to text.
      if (typeof result.response === 'string') return result.response;
      return result.response === undefined ? '' : JSON.stringify(result.response);
    },
  };
}

export function vectorsFromEnv(env: Env): VectorPort {
  return {
    async query(vector, topK) {
      const result = await env.VECTORIZE.query(vector, {topK});
      return result.matches.map(m => ({id: m.id, score: m.score}));
    },
    async upsert(records) {
      await env.VECTORIZE.upsert(records);
    },
  };
}
