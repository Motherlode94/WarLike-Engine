extends Node
# WarLike <-> Godot bridge. JavaScript sends JSON commands to window.WarlikeGodotBridge.command(json);
# this script answers through window.warlikeGodotMessage(json). Everything is asynchronous and
# addressed by the editor's entity ids (strings), never by Godot node paths.
# Unverified until the .pck is exported with the matching Godot 4.8 editor (see README).

var _window
var _command_callback
var _nodes := {}          # entity id -> Node
var _world2d: Node2D
var _world3d: Node3D
var _camera3d: Camera3D
var _ready_ms := 0
var _frames := 0
var _frame_accum := 0.0

func _ready() -> void:
	_ready_ms = Time.get_ticks_msec()
	if not OS.has_feature("web"):
		push_warning("bridge.gd: not running on the web, JS bridge disabled")
		return
	_window = JavaScriptBridge.get_interface("window")
	_command_callback = JavaScriptBridge.create_callback(_on_command)
	var api = JavaScriptBridge.create_object("Object")
	api.command = _command_callback
	_window.WarlikeGodotBridge = api
	_build_world()
	_send({"type": "ready", "engine": Engine.get_version_info().string, "renderer": RenderingServer.get_video_adapter_name()})

func _build_world() -> void:
	_world2d = Node2D.new(); _world2d.name = "World2D"; add_child(_world2d)
	_world3d = Node3D.new(); _world3d.name = "World3D"; add_child(_world3d)
	_camera3d = Camera3D.new(); _camera3d.position = Vector3(0, 6, 10); _camera3d.rotation_degrees = Vector3(-30, 0, 0)
	_world3d.add_child(_camera3d); _camera3d.current = true
	var light := DirectionalLight3D.new(); light.rotation_degrees = Vector3(-50, 30, 0); _world3d.add_child(light)

func _send(message: Dictionary) -> void:
	if _window != null:
		_window.warlikeGodotMessage(JSON.stringify(message))

func _process(delta: float) -> void:
	_frames += 1; _frame_accum += delta
	if _frame_accum >= 1.0:
		_send({"type": "stats", "fps": Engine.get_frames_per_second(), "frames": _frames,
			"static_memory": OS.get_static_memory_usage(), "objects": _nodes.size(),
			"draw_calls": RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)})
		_frame_accum = 0.0

# ---- JS -> Godot ---------------------------------------------------------------------------
func _on_command(args: Array) -> void:
	var data = JSON.parse_string(str(args[0]))
	if typeof(data) != TYPE_DICTIONARY:
		_send({"type": "error", "message": "bad command"}); return
	var id = str(data.get("id", ""))
	match data.get("cmd", ""):
		"spawn": _spawn(id, data)
		"remove": _remove(id)
		"set_transform": _set_transform(id, data)
		"get_transform": _get_transform(id, data.get("reqId", 0))
		"load_glb": _load_glb(id, data)
		"pause": get_tree().paused = true; _send({"type": "state", "state": "paused"})
		"resume": get_tree().paused = false; _send({"type": "state", "state": "running"})
		"stop": _stop()
		"memory": _send({"type": "memory", "static": OS.get_static_memory_usage(), "peak": OS.get_static_memory_peak_usage(), "objects": _nodes.size(), "orphans": Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)})
		_: _send({"type": "error", "message": "unknown command " + str(data.get("cmd"))})

func _spawn(id: String, d: Dictionary) -> void:
	if _nodes.has(id): _remove(id)
	var node: Node
	match d.get("kind", "box3d"):
		"box3d":
			var mesh := MeshInstance3D.new(); mesh.mesh = BoxMesh.new()
			var body := StaticBody3D.new(); var shape := CollisionShape3D.new(); shape.shape = BoxShape3D.new()
			body.add_child(shape); mesh.add_child(body); node = mesh
			body.set_meta("entity_id", id)
			_world3d.add_child(node)
		"sprite2d":
			var s := Polygon2D.new(); s.polygon = PackedVector2Array([Vector2(-20,-20), Vector2(20,-20), Vector2(20,20), Vector2(-20,20)])
			s.color = Color(0.9, 0.5, 0.2); node = s; _world2d.add_child(node)
		_:
			_send({"type": "error", "message": "unknown kind"}); return
	_nodes[id] = node
	_set_transform(id, d)
	_send({"type": "spawned", "id": id})

func _remove(id: String) -> void:
	if _nodes.has(id):
		_nodes[id].queue_free(); _nodes.erase(id)
		_send({"type": "removed", "id": id})

func _set_transform(id: String, d: Dictionary) -> void:
	var n = _nodes.get(id)
	if n == null: return
	var p = d.get("position", null); var r = d.get("rotation", null); var s = d.get("scale", null)
	if n is Node3D:
		if p: n.position = Vector3(p[0], p[1], p[2])
		if r: n.rotation_degrees = Vector3(r[0], r[1], r[2])
		if s: n.scale = Vector3(s[0], s[1], s[2])
	elif n is Node2D:
		if p: n.position = Vector2(p[0], p[1])
		if r: n.rotation_degrees = float(r[0])
		if s: n.scale = Vector2(s[0], s[1])

func _get_transform(id: String, req_id) -> void:
	var n = _nodes.get(id)
	if n == null:
		_send({"type": "transform", "reqId": req_id, "id": id, "missing": true}); return
	if n is Node3D:
		_send({"type": "transform", "reqId": req_id, "id": id, "position": [n.position.x, n.position.y, n.position.z],
			"rotation": [n.rotation_degrees.x, n.rotation_degrees.y, n.rotation_degrees.z], "scale": [n.scale.x, n.scale.y, n.scale.z]})
	else:
		_send({"type": "transform", "reqId": req_id, "id": id, "position": [n.position.x, n.position.y], "rotation": [n.rotation_degrees], "scale": [n.scale.x, n.scale.y]})

func _load_glb(id: String, d: Dictionary) -> void:
	var t0 := Time.get_ticks_msec()
	var bytes := Marshalls.base64_to_raw(str(d.get("base64", "")))
	var doc := GLTFDocument.new(); var state := GLTFState.new()
	var err := doc.append_from_buffer(bytes, "", state)
	if err != OK:
		_send({"type": "error", "message": "glb import failed", "code": err}); return
	var scene := doc.generate_scene(state)
	if scene == null:
		_send({"type": "error", "message": "glb scene failed"}); return
	if _nodes.has(id): _remove(id)
	_world3d.add_child(scene); _nodes[id] = scene
	_set_transform(id, d)
	_send({"type": "glb_loaded", "id": id, "ms": Time.get_ticks_msec() - t0, "bytes": bytes.size()})

func _stop() -> void:
	for id in _nodes.keys(): _nodes[id].queue_free()
	_nodes.clear()
	get_tree().paused = false
	_send({"type": "state", "state": "stopped"})

# ---- mouse: Godot -> JS --------------------------------------------------------------------
func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and _camera3d != null:
		var from := _camera3d.project_ray_origin(event.position)
		var to := from + _camera3d.project_ray_normal(event.position) * 1000.0
		var query := PhysicsRayQueryParameters3D.create(from, to)
		var hit := _world3d.get_world_3d().direct_space_state.intersect_ray(query)
		var picked = ""
		if hit.has("collider") and hit.collider.has_meta("entity_id"): picked = hit.collider.get_meta("entity_id")
		_send({"type": "mouse", "x": event.position.x, "y": event.position.y, "button": event.button_index, "picked": picked})
