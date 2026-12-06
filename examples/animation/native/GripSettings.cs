using System.Numerics;
using WarLike.Runtime;

public sealed class GripSettings : MonoBehaviour {
    public bool gripEnabled = false;
    public Vector3 gripOffset = Vector3.Zero;
    public Vector3 gripRotation = Vector3.Zero;
    public float gripWeight = 1f;
    public float rotationWeight = 1f;

    private void Start() {
        var animator = GetComponent<Animator>();
        if (animator == null) return;
        animator.SetGripOffset(gripOffset);
        animator.SetGripRotation(gripRotation);
        animator.SetGripWeight(gripWeight);
        animator.SetGripRotationWeight(rotationWeight);
        animator.SetGripEnabled(gripEnabled);
    }
}
