// SUNSET COAST RUSH — cars, rivals and traffic.
// Every vehicle is a named dict: no positional lists, so a reader can tell
// what each number means without counting columns.

/** The three player cars. topSpeed/accel/grip are multipliers on the base. */
export const CARS = {
  COMET_GT: {
    id: 'comet-gt',
    name: 'COMET GT',
    color: '#ffc93c',
    dark: '#a67c00',
    glass: '#1c2733',
    topSpeed: 1.0,
    accel: 1.0,
    grip: 1.0,
    blurb: 'Balanced all-rounder.',
  },
  FALCON_S: {
    id: 'falcon-s',
    name: 'FALCON S',
    color: '#e5484d',
    dark: '#7d1a1d',
    glass: '#2b1c33',
    topSpeed: 1.13,
    accel: 0.94,
    grip: 0.82,
    blurb: 'Fastest on the straight, wide in bends.',
  },
  TERRIER: {
    id: 'terrier',
    name: 'TERRIER',
    color: '#3fa7ff',
    dark: '#0f4d8f',
    glass: '#12262b',
    topSpeed: 0.92,
    accel: 1.16,
    grip: 1.22,
    blurb: 'Corners flat, tops out early.',
  },
};

/** The seven rivals. skill is a multiplier on the player's top speed. */
export const RIVALS = [
  { name: 'VEX', color: '#e5484d', dark: '#7d1a1d', skill: 0.99 },
  { name: 'NOVA', color: '#ff9f1c', dark: '#8a5200', skill: 0.97 },
  { name: 'ORLA', color: '#7ee787', dark: '#1f6b2d', skill: 0.95 },
  { name: 'JUNO', color: '#c678dd', dark: '#5e2a72', skill: 0.93 },
  { name: 'KIP', color: '#3fa7ff', dark: '#0f4d8f', skill: 0.91 },
  { name: 'MIRA', color: '#f778ba', dark: '#7a2350', skill: 0.89 },
  { name: 'ASH', color: '#c9d1d9', dark: '#5c6670', skill: 0.87 },
];

/** Slow cruiser traffic: one paint job per car, all gentle. */
export const CRUISER_COLORS = ['#c9d1d9', '#8a94a6', '#d8b25c', '#7fb069', '#b08968', '#9b7ede'];

/** Lanes the autopilot and rivals think in: left, centre, right offsets. */
export const LANES = [
  { id: 'left', offset: -0.62 },
  { id: 'centre', offset: 0 },
  { id: 'right', offset: 0.62 },
];
