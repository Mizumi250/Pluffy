import ast

from pluff.engine.generate import generate


def test_factory_flag_generates_model_backed_factory_source():
    payload = {
        "name": "factory-test",
        "databases": [{
            "table": "users",
            "columns": {
                "id": {"type": "integer", "primary": True},
                "name": {"type": "string"},
                "email": {"type": "string"},
                "active": {"type": "boolean"},
                "created_at": {"type": "timestamp"},
            },
        }],
        "apis": [{
            "model": "User",
            "controller": "UserController",
            "factory": True,
            "endpoints": {},
        }],
    }

    files = generate(payload)["files"]
    factory_source = files["factories.py"]

    ast.parse(factory_source)
    assert "class UserFactory(_Factory)" in factory_source
    assert '"email": f"user{index + 1}@example.test"' in factory_source
    assert '"active": index % 2 == 0' in factory_source
    assert '"id":' not in factory_source
    assert '"created_at":' not in factory_source
    assert "async def create_many" in factory_source
    assert "from .factories import factories" in files["__init__.py"]


def test_factory_module_is_omitted_when_flag_is_false():
    payload = {
        "name": "factory-disabled-test",
        "databases": [{
            "table": "users",
            "columns": {"name": {"type": "string"}},
        }],
        "apis": [{
            "model": "User",
            "controller": "UserController",
            "factory": False,
            "endpoints": {},
        }],
    }

    files = generate(payload)["files"]

    assert "factories.py" not in files
    assert "from .factories import factories" not in files["__init__.py"]
