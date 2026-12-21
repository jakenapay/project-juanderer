/// <reference types="vite/client" />

declare global {
  interface Window {
    __BRAND_CONFIG__?: unknown;   // brand.json as written: src/game/00-brand.js checks every value, so nothing here is trusted yet
    webkitAudioContext?: typeof AudioContext;   // older Safari
    __gameTest?: {                                                          // the tests' window into the game
      snapshot?: (fn: (full?: boolean) => unknown) => void;
      goTo?: (fn: (x: number, z: number, heading?: number) => void) => void;  // test harness only: places the bike
    };
  }
}

export {};
