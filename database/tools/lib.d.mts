export function passwordHash(password: string): Promise<string>;
export function verifyPassword(password: string, hash: string): Promise<boolean>;
export function sqlHex(value: string): string;
export function parseEnv(text: string): Record<string, string>;
export function validateConfig(config: Record<string,string>): Record<string,string>;
export function newConfig(): Record<string,string>;
export function redact(text: string,config:Record<string,string>):string;
export const keys: string[];
