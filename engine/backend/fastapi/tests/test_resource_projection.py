from pluff.runtime.http import resource_transform
from pluff.engine.generate import generate


def test_resource_transform_projects_rows_and_paginated_data():
    row = {
        "id": 7,
        "name": "Ada",
        "created_at": "2026-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
        "deleted_at": None,
    }

    projected = resource_transform(row)
    assert projected == {
        "id": 7,
        "name": "Ada",
        "created_at": "2026-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
    }

    page = resource_transform({"current_page": 2, "data": [row], "total": 3})
    assert page == {
        "current_page": 2,
        "data": [projected],
        "total": 3,
    }

    row_with_data = resource_transform({"id": 8, "data": [1, 2], "deleted_at": None})
    assert row_with_data == {"id": 8, "data": [1, 2]}


def test_resource_enabled_api_routes_use_projection():
    payload = {
        "name": "resource-projection-test",
        "databases": [{
            "table": "notes",
            "columns": {"title": {"type": "string"}},
            "softDeletes": True,
        }],
        "apis": [{
            "model": "Note",
            "controller": "NoteController",
            "resource": True,
            "endpoints": {
                "index": {
                    "method": "GET",
                    "route": "/",
                    "response": {"type": "array"},
                },
                "show": {"method": "GET", "route": "/{id}"},
            },
        }],
    }

    source = generate(payload)["files"]["controllers.py"]
    assert "resource_transform(await query.order_by('created_at', 'desc').get())" in source
    assert "resource_transform(note)" in source
