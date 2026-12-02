using System.Numerics;
namespace WarLike.Runtime;

/// <summary>Fixed-timestep gravity and ground collision. World Y is vertical.</summary>
public sealed class RigidbodyComponent : WarLikeBehaviour {
    [InspectorField("Gravité (m/s²)", SceneKeys = "gravity", Min = 0, Max = 1000)]
    public float Gravity { get; set; } = 15f;
    [InspectorField("Rebond", SceneKeys = "restitution", Min = 0, Max = 1, Step = .05)]
    public float Restitution { get; set; } = 0.15f;
    [InspectorField("Sol (m)", SceneKeys = "groundHeight", Min = -10000, Max = 10000)]
    public float GroundHeight { get; set; } = 0f;
    [InspectorField("Amortissement horizontal", SceneKeys = "friction", Min = 0, Max = 1, Step = .005)]
    public float HorizontalDamping { get; set; } = 0.985f;
    public override void FixedUpdate(float fixedDeltaTime) {
        if (!float.IsFinite(fixedDeltaTime) || fixedDeltaTime <= 0) return;
        var velocity = Actor.Velocity;
        velocity.Y -= Math.Clamp(Gravity, 0, 1000) * fixedDeltaTime;
        var position = Actor.Position + velocity * fixedDeltaTime;
        if (position.Y < GroundHeight) {
            position.Y = GroundHeight;
            velocity.Y = MathF.Abs(velocity.Y) > 0.5f
                ? -velocity.Y * Math.Clamp(Restitution, 0, 1) : 0;
            var damping = MathF.Pow(Math.Clamp(HorizontalDamping, 0, 1), fixedDeltaTime * 60f);
            velocity.X *= damping;
            velocity.Z *= damping;
        }
        Actor.Position = position;
        Actor.Velocity = velocity;
    }
}
