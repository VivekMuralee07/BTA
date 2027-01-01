extends RefCounted
# Asks Android for a screen rate (0: whatever it likes). Window settings may only be changed on the phone's own screen thread.
func rate(hz: float) -> void:
	if not Engine.has_singleton("AndroidRuntime"): return
	var run = Engine.get_singleton("AndroidRuntime")
	var act = run.getActivity()
	if act == null: return
	var win = act.getWindow()
	var at = win.getAttributes()
	var f = at.getClass().getField("preferredRefreshRate")
	f.setFloat(at, hz)
	act.runOnUiThread(run.createRunnableFromGodotCallable(func(): win.setAttributes(at)))
