// Attach this WarScript to an actor. No preconfigured Combat component needed.
public int targetId = 20;
public float damage = 15;
Start() {
    Combat.AimAt(targetId);
    Combat.Set("melee", "damage", damage);
    Combat.Set("firearm", "damage", damage);
    Combat.Set("magic", "damage", damage);
}
Update() {
    if (Input.GetKeyDown("f")) { Combat.Melee(); }
    if (Input.GetKeyDown("v")) { Combat.Fire(); }
    if (Input.GetKeyDown("b")) { Combat.Cast("bolt"); }
    if (Input.GetKeyDown("r")) { Combat.Reload(); }
}
