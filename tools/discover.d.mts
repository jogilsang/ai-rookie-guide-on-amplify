export function discover(db: any): Promise<any>;
export function ownerColumn(cols: any[]): string | undefined;
export function seedValue(c: any): unknown;
export function isLeak(v: string): boolean;
export function patchFor(t: any, row: any, intruder: string): Record<string, unknown> | undefined;
export function argumentSets(args: { name: string; type: string }[], v: { marker: string; userId: string; rowId: unknown }): Record<string, unknown>[];
export function harmed(before: any[], after: any[], t: { pk: string; owner?: string }, victimId: string): boolean;
