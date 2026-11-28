import type {CombatContext, CombatMode} from './api';
export const fields = {targetId: 20, damage: 15};
export function Start(ctx: CombatContext): void {
    ctx.Combat.AimAt(ctx.fields.targetId);
    const modes: CombatMode[] = ['melee', 'firearm', 'magic'];
    for (const mode of modes) ctx.Combat.Set(mode, 'damage', ctx.fields.damage);
}
export function Update(ctx: CombatContext): void {
    if (ctx.Input.GetKeyDown('f')) ctx.Combat.Melee();
    if (ctx.Input.GetKeyDown('v')) ctx.Combat.Fire();
    if (ctx.Input.GetKeyDown('b')) ctx.Combat.Cast('bolt');
    if (ctx.Input.GetKeyDown('r')) ctx.Combat.Reload();
}
