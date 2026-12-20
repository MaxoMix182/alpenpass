import bpy, bmesh, sys
import numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-2])
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in objects: o.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
lo = min(v.co.z for o in objects for v in o.data.vertices)
for o in objects:
    for v in o.data.vertices:
        v.co = Vector((-v.co.x, -v.co.y, v.co.z-lo))
wheel_parts = [o for o in objects if o.active_material and
               any(s in o.active_material.name for s in ('sidewall','wheel_hub','discs'))]
root = bpy.data.objects.new('RB22', None)
bpy.context.collection.objects.link(root)
steering = bpy.data.objects.new('RB22_Steering', None)
bpy.context.collection.objects.link(steering)
steering.parent = root
steering.location = Vector((0,.72,.61))
output = [root, steering]
def reduce(obj, target):
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new('Simplify','DECIMATE')
    mod.ratio = min(1,target/max(1,len(obj.data.polygons)))
    bpy.ops.object.modifier_apply(modifier=mod.name)
for o in objects:
    if o in wheel_parts: continue
    material = o.active_material.name if o.active_material else ''
    ratio = .057 if 'paint' in material else .024
    bounds = [Vector(v) for v in o.bound_box]
    on_wheel = all(abs(v.x)<.17 and .6<v.y<.85 and .45<v.z<.74 for v in bounds)
    reduce(o, max(16, len(o.data.polygons)*ratio))
    o.parent=steering if on_wheel else root
    if on_wheel:
        o.location=-steering.location
    output.append(o)
for name, xsign, ysign in [('LF',-1,1),('RF',1,1),('LR',-1,-1),('RR',1,-1)]:
    parts=[]
    for src in wheel_parts:
        obj=src.copy()
        obj.data=src.data.copy()
        bpy.context.collection.objects.link(obj)
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x*xsign<0 or v.co.y*ysign<0],context='VERTS')
        bm.to_mesh(obj.data)
        bm.free()
        if len(obj.data.polygons):
            reduce(obj, max(20, len(obj.data.polygons)*.073))
            parts.append(obj)
    tire=next(o for o in parts if 'sidewall' in o.active_material.name)
    coords=[v.co for v in tire.data.vertices]
    pivot=Vector([(min(p[i] for p in coords)+max(p[i] for p in coords))/2 for i in range(3)])
    hub=bpy.data.objects.new('RB22_'+name,None)
    bpy.context.collection.objects.link(hub)
    hub.parent=root
    hub.location=pivot
    output.append(hub)
    for o in parts:
        o.parent=hub
        o.location=-pivot
        output.append(o)
paint = next(m for m in bpy.data.materials if m.name.startswith('redbull_paint'))
shader = next(n for n in paint.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
paint_input = shader.inputs['Base Color']
paint_map = paint_input.links[0].from_node.image
for image in bpy.data.images:
    w,h=image.size
    if max(w,h)>512:
        image.scale(max(1,round(w*512/max(w,h))),max(1,round(h*512/max(w,h))))
        if image != paint_map:
            image.pack()
# Keep the coloured insignia, using warm white paint for the navy panels.
pixels = np.empty(len(paint_map.pixels), dtype=np.float32)
paint_map.pixels.foreach_get(pixels)
rgba = pixels.reshape(-1,4)
red, green, blue = rgba[:,:3].T.copy()
navy = (blue >= red*.97) & (blue >= green*.94) & (blue < .72)
rgba[navy,:3] = [.96,.945,.895]
paint_map.pixels.foreach_set(pixels)
paint_map.update()
paint_map.pack()
bpy.ops.object.select_all(action='DESELECT')
for o in output: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], use_selection=True, export_animations=False)
