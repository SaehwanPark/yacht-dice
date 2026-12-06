declare module "@3d-dice/dice-box-threejs" {
  export interface DiceBoxThreeJsConfig {
    assetPath?: string;
    framerate?: number;
    sounds?: boolean;
    volume?: number;
    color_spotlight?: number;
    shadows?: boolean;
    theme_surface?: string;
    sound_dieMaterial?: string;
    theme_customColorset?: {
      name: string;
      foreground: string | string[];
      background: string | string[];
      outline?: string | string[];
      edge?: string | string[];
      texture?: string | string[];
      material?: string;
    } | null;
    theme_colorset?: string;
    theme_texture?: string;
    theme_material?: "none" | "metal" | "wood" | "glass" | "plastic";
    gravity_multiplier?: number;
    light_intensity?: number;
    baseScale?: number;
    strength?: number;
    iterationLimit?: number;
    onRollComplete?: (results: DiceBoxThreeJsRollResult) => void;
  }

  export interface DiceBoxThreeJsDieResult {
    type: string;
    sides: number;
    id: number;
    value: number;
    reason?: string;
  }

  export interface DiceBoxThreeJsRollResult {
    notation: string;
    sets: Array<{
      num: number;
      type: string;
      sides: number;
      rolls: DiceBoxThreeJsDieResult[];
      total: number;
    }>;
    modifier: number;
    total: number;
  }

  export default class DiceBoxThreeJs {
    constructor(selector: string, config?: DiceBoxThreeJsConfig);
    initialize(): Promise<void>;
    roll(notation: string): Promise<DiceBoxThreeJsRollResult | undefined>;
    clearDice(): void;
    updateConfig(config: Partial<DiceBoxThreeJsConfig>): Promise<void>;
    enableShadows(): void;
    disableShadows(): void;
  }
}
