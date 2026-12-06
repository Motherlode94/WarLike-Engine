using WarLike.Runtime;

public sealed class AnimatorParameters : MonoBehaviour {
    public float pace = 0f;
    public bool active = false;
    private void Update() {
        var animator = GetComponent<Animator>();
        if (animator == null) return;
        animator.SetFloat("pace", pace);
        animator.SetBool("active", active);
    }
}
