using WarLike.Runtime;

public sealed class AnimatorStateMonitor : MonoBehaviour {
    public bool idle;
    public float progress;
    public bool transition;
    private void Update() {
        var animator = GetComponent<Animator>();
        if (animator == null) return;
        var info = animator.GetCurrentAnimatorStateInfo(0);
        idle = info.IsName("idle");
        progress = info.normalizedTime;
        transition = animator.IsInTransition(0);
    }
}
