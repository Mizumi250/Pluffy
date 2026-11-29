# ARKZEN GENERATED MODELS: webmcp-lab (FastAPI). Do not edit.
from pluff.runtime import *

class Room(Model):
    table = "webmcp_lab_rooms"
    connection_name = "webmcp-lab"
    fillable = ['name', 'floor', 'px', 'py', 'pw', 'ph', 'lights_on', 'brightness', 'temp_c', 'locked']
    casts = {'floor': 'integer', 'px': 'integer', 'py': 'integer', 'pw': 'integer', 'ph': 'integer', 'lights_on': 'boolean', 'brightness': 'integer', 'temp_c': 'integer', 'locked': 'boolean'}
    timestamps = True
    soft_deletes = False



