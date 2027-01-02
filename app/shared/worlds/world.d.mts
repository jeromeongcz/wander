export const builtInWorlds: {
  id: string;
  world: {
    name: string;
    time: string;
    items: {type: string; x: number; z: number; [key: string]: unknown}[];
  };
}[];
