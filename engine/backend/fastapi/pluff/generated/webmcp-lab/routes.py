# ARKZEN GENERATED ROUTES: webmcp-lab
from pluff.runtime import *
from .models import Room
from . import controllers as C
from .middleware import middleware_fns


def build_router():
    S = "webmcp-lab"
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

    r.add("GET", "/api/webmcp-lab/rooms", [], handle(S, C.RoomController.index))
    r.add("PUT", "/api/webmcp-lab/{id}", [], handle(S, C.RoomController.update))
    return r
