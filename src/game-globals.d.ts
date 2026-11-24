// For type-checking the game parts only: 00-brand.js uses import.meta, so TypeScript treats it as a module and can't see that it shares these with the other parts.
declare const BRAND: any;
declare const BK: (key: string) => string;
declare const SAVE_KEY: string;
