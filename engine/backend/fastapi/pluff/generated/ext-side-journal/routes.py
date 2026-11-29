# ARKZEN GENERATED ROUTES: ext-side-journal
from pluff.runtime import *
from .models import User, Entry
from . import controllers as C
from .middleware import middleware_fns


def build_router():
    S = "ext-side-journal"
    r = Router(S)

    def mw(name):
        if name == 'auth' or name.startswith('auth:'):
            return auth_middleware(S)
        if name.startswith('role:'):
            return role_middleware(*name[5:].split(','))
        fn = middleware_fns.get(name)
        if fn is None:
            raise Exception('Unknown middleware: ' + name)
        return middleware(S, fn)

    register_auth_routes(r, S, "/api/ext-side-journal", {})
    r.add("GET", "/api/ext-side-journal/entries", [mw("auth:sanctum")], handle(S, C.EntryController.index))
    r.add("POST", "/api/ext-side-journal/entries", [mw("auth:sanctum")], handle(S, C.EntryController.store))
    r.add("DELETE", "/api/ext-side-journal/entries/{id}", [mw("auth:sanctum")], handle(S, C.EntryController.destroy))
    return r
