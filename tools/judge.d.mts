export const OPS: string[];
export function denied(r: { status: number; error?: { code?: string } | null }): boolean;
export function judge(input: { sampled: boolean; seen: Record<string, { anon: boolean; other: boolean; error?: string }> }): Record<string, string>;
export function passed(verdict: Record<string, string>): boolean;
