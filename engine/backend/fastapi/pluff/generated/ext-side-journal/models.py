# ARKZEN GENERATED MODELS: ext-side-journal (FastAPI). Do not edit.
from pluff.runtime import *

User = user_model_for("ext-side-journal")


class Entry(Model):
    table = "ext_side_journal_entries"
    connection_name = "ext-side-journal"
    fillable = ['title', 'body']
    casts = {}
    timestamps = True
    soft_deletes = False



