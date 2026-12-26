extends Node
# GODOT.01 — isolated proof that an embedded Godot Web runtime shows a 2D and a 3D scene and can be driven
# from the page. Nothing here is the WarLike bridge (GODOT.02): two fixed scenes, one probe, one command.
#   ?scene=2d | 3d        chooses the scene (default 3d)
#   window.warlikeGodotProbe            last state published by Godot (also the « warlike:godot » event)
#   window.warlikeGodotCommand(json)    {"op":"move","name":"Cube","x":..,"y":..,"z":..} moves a named node

var mode := "3d"
var frames := 0
var spinner: Node = null
var named := {}
var _command_ref = null

func _ready() -> void:
	if OS.has_feature("web"):
		var asked = JavaScriptBridge.eval("new URLSearchParams(location.search).get('scene') || '3d'", true)
		if asked is String and asked in ["2d", "3d"]:
			mode = asked
		_command_ref = JavaScriptBridge.create_callback(_on_command)
		JavaScriptBridge.get_interface("window").warlikeGodotCommand = _command_ref
	if mode == "2d":
		_build_2d()
	else:
		_build_3d()
	_publish("ready")

func _process(delta: float) -> void:
	frames += 1
	if spinner is Node3D:
		spinner.rotate_y(delta * 0.8)
	elif spinner is Node2D:
		spinner.rotation += delta * 0.8
	if frames % 20 == 0:
		_publish("frame")

func _build_2d() -> void:
	RenderingServer.set_default_clear_color(Color("#16202b"))
	var root := Node2D.new()
	root.name = "Scene2D"
	add_child(root)
	root.add_child(_polygon("Ground", Color("#3f7d4e"), PackedVector2Array([Vector2(0, 400), Vector2(960, 400), Vector2(960, 540), Vector2(0, 540)]), Vector2.ZERO))
	root.add_child(_polygon("Player", Color("#e2513a"), _box(80, 80), Vector2(240, 360)))
	var star := _polygon("Spinner", Color("#f2c84b"), PackedVector2Array([Vector2(0, -70), Vector2(60, 50), Vector2(-60, 50)]), Vector2(680, 220))
	root.add_child(star)
	spinner = star
	var label := Label.new()
	label.name = "Title"
	label.text = "WarLike · Godot 2D"
	label.position = Vector2(24, 20)
	label.add_theme_font_size_override("font_size", 28)
	root.add_child(label)

func _box(w: float, h: float) -> PackedVector2Array:
	return PackedVector2Array([Vector2(-w / 2, -h / 2), Vector2(w / 2, -h / 2), Vector2(w / 2, h / 2), Vector2(-w / 2, h / 2)])

func _polygon(node_name: String, color: Color, points: PackedVector2Array, at: Vector2) -> Polygon2D:
	var p := Polygon2D.new()
	p.name = node_name
	p.color = color
	p.polygon = points
	p.position = at
	named[node_name] = p
	return p

func _build_3d() -> void:
	var root := Node3D.new()
	root.name = "Scene3D"
	add_child(root)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#16202b")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#8fa3b8")
	env.ambient_light_energy = 0.6
	var world := WorldEnvironment.new()
	world.environment = env
	root.add_child(world)
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	sun.rotation_degrees = Vector3(-50, -35, 0)
	sun.shadow_enabled = true
	root.add_child(sun)
	var camera := Camera3D.new()
	camera.name = "Camera"
	root.add_child(camera)
	camera.look_at_from_position(Vector3(4.5, 3.2, 6.0), Vector3(0, 0.6, 0), Vector3.UP)
	camera.current = true
	var ground_mesh := PlaneMesh.new()
	ground_mesh.size = Vector2(14, 14)
	root.add_child(_mesh("Ground", ground_mesh, Color("#3f7d4e"), Vector3.ZERO))
	var cube := _mesh("Cube", BoxMesh.new(), Color("#e2513a"), Vector3(-1.2, 0.5, 0))
	root.add_child(cube)
	spinner = cube
	var ball_mesh := SphereMesh.new()
	ball_mesh.radius = 0.6
	ball_mesh.height = 1.2
	root.add_child(_mesh("Ball", ball_mesh, Color("#3a7be2"), Vector3(1.4, 0.6, 0.4)))

func _mesh(node_name: String, mesh: Mesh, color: Color, at: Vector3) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.name = node_name
	m.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	m.material_override = material
	m.position = at
	named[node_name] = m
	return m

# Called from the page. Unknown operations and names are reported, never ignored silently.
func _on_command(args: Array) -> void:
	var data = JSON.parse_string(str(args[0])) if args.size() > 0 else null
	if not (data is Dictionary) or data.get("op") != "move" or not named.has(data.get("name", "")):
		_publish("error", "commande refusée : " + str(args))
		return
	var node = named[data["name"]]
	if node is Node3D:
		node.position = Vector3(float(data.get("x", 0)), float(data.get("y", 0)), float(data.get("z", 0)))
	else:
		node.position = Vector2(float(data.get("x", 0)), float(data.get("y", 0)))
	_publish("moved")

func _publish(event: String, message: String = "") -> void:
	if not OS.has_feature("web"):
		return
	var positions := {}
	for key in named:
		var p = named[key].position
		positions[key] = [p.x, p.y, p.z] if p is Vector3 else [p.x, p.y]
	var state := {
		"event": event, "message": message, "mode": mode, "frames": frames,
		"godot": Engine.get_version_info()["string"],
		"renderer": ProjectSettings.get_setting("rendering/renderer/rendering_method"),
		"adapter": RenderingServer.get_video_adapter_name(),
		"nodes": get_tree().get_node_count(), "positions": positions
	}
	JavaScriptBridge.eval("window.warlikeGodotProbe=%s;window.dispatchEvent(new CustomEvent('warlike:godot',{detail:window.warlikeGodotProbe}))" % JSON.stringify(state), true)
