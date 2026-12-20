import bpy
import sys
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-2])
budgets = {'Body': 4000, 'Paint': 5200, 'Glass': 950, 'Cabin': 1050, 'Carbon': 1700,
           'LF': 550, 'RF': 550, 'LR': 550, 'RR': 550}
groups = {name: [] for name in budgets}
centers = {}
bounds = []
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH' or not obj.active_material:
        continue
    material = obj.active_material.name
    cabin = material in {'INT_Seat', 'INT_Cage', 'INT_Dash_Alcantra', 'INT_Steer'}
    trim = material in {'carbon','plastics','MIRROR'}
    if material in ('EXT_Decals', 'EXT_Disc', 'EXT_Mechanics') or not (material.startswith('EXT') or cabin or trim):
        continue
    parent = obj.parent.parent.name if obj.parent and obj.parent.parent else ''
    corner = next((name for name in  {'LF','RF','LR','RR'}
                   if f'_{name}_' in parent and material in ('EXT_Tyre','EXT_RIM')), 'Body')
    if trim:
        corner = 'Carbon'
    elif cabin:
        corner = 'Cabin'
    elif material == 'EXT_Windows':
        corner = 'Glass'
    elif material == 'EXT_Carpaint_Inst':
        corner = 'Paint'
    box = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
    bounds.extend(box)
    if material == 'EXT_Tyre' and corner != 'Body':
        centers[corner] = sum(box, Vector()) / 8
    groups[corner].append(obj)

forward = centers['LF'] - centers['LR']
forward.z = 0
forward.normalize()
side = Vector((-forward.y, forward.x, 0))

def orient(point):
    return Vector((-point.dot(side), point.dot(forward), point.z))

bounds = [orient(point) for point in bounds]
lo, hi = [Vector([fn(v[i] for v in bounds) for i in range(3)]) for fn in (min,max)]
origin = Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
scale = 4.95 / (hi.y-lo.y)
outputs = []
for name, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.editmode_toggle()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.00005)
    bpy.ops.object.editmode_toggle()
    modifier = obj.modifiers.new('Simplify exterior','DECIMATE')
    modifier.ratio = min(1,budgets[name]/len(obj.data.polygons))
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    pivot = orient(centers[name]) if name in centers else origin
    for vertex in obj.data.vertices:
        vertex.co = (orient(vertex.co)-pivot)*scale
    obj.location = (pivot-origin)*scale
    color = obj.data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for polygon in obj.data.polygons:
        material = obj.material_slots[polygon.material_index].material.name
        tint = (.022,.028,.038)
        if 'Carpaint' in material:
            tint = (.94,.91,.84)
        elif 'Windows' in material:
            tint = (.035,.085,.12)
        elif 'RIM' in material:
            tint = (.84,.83,.76)
        elif 'Rear' in material:
            tint = (.88,.015,.008)
        elif 'Glass_Emissive_Front' in material:
            tint = (.105,.15,.17)
        elif 'Front' in material or 'CHROME' in material:
            tint = (.65,.72,.72)
        for i in polygon.loop_indices:
            color.data[i].color = (*tint,1)
    obj.data.materials.clear()
    obj.name = 'BMW_' + name
    outputs.append(obj)

bpy.ops.object.select_all(action='DESELECT')
for obj in outputs:
    obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], use_selection=True,
    export_materials='NONE', export_vertex_color='ACTIVE', export_texcoords=False)
