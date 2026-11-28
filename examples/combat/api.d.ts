export type CombatMode = 'melee' | 'firearm' | 'magic';
export interface CombatSettings {
    enabled: boolean;
    damage: number; range: number; cooldown: number; windup: number;
    arc: number; staminaCost: number;
    magazineSize: number; initialAmmo: number; initialReserve: number; reloadDuration: number;
    spell: 'bolt' | 'nova'; maxMana: number; initialMana: number; manaCost: number;
    manaRegen: number; projectileSpeed: number; blastRadius: number;
}
export interface CombatApi {
    Set<K extends keyof CombatSettings>(mode: CombatMode, key: K, value: CombatSettings[K]): void;
    Get(key: 'ammo' | 'reserve' | 'mana' | 'cooldown' | 'reloadRemaining' | 'lastDamage' | 'lastHitId' | 'accepted'): number;
    AimAt(targetId: number): void;
    Melee(damage?: number, range?: number): void;
    Fire(damage?: number, range?: number): void;
    Cast(spell: 'bolt' | 'nova', damage?: number, range?: number): void;
    Reload(): void;
}
export interface CombatContext {
    fields: {targetId: number; damage: number};
    Combat: CombatApi;
    Input: {
        GetKeyDown(key: string): boolean;
        GetActionDown(name: string): boolean;
    };
}
