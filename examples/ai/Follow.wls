int targetId = 40;
float speed = 128;
float stoppingDistance = 64;
void Start() {
 AI.Set("speed", speed);
 AI.Follow(targetId, stoppingDistance);
}
