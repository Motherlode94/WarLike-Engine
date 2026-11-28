// Attach this JavaScript to an actor. F melee, V firearm, B magic, R reload.
export const fields = {targetId: 20, damage: 15};
/** @param {import('./api').CombatContext} ctx */
export function Start(ctx) {
    ctx.Combat.AimAt(ctx.fields.targetId);
    for (const mode of ['melee', 'firearm', 'magic']) {
        ctx.Combat.Set(mode, 'damage', ctx.fields.damage);
    }
}
/** @param {import('./api').CombatContext} ctx */
export function Update(ctx) {
    if (ctx.Input.GetKeyDown('f')) ctx.Combat.Melee();
    if (ctx.Input.GetKeyDown('v')) ctx.Combat.Fire();
    if (ctx.Input.GetKeyDown('b')) ctx.Combat.Cast('bolt');
    if (ctx.Input.GetKeyDown('r')) ctx.Combat.Reload();
}
