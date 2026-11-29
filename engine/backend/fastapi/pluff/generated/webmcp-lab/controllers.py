# ARKZEN GENERATED CONTROLLERS: webmcp-lab
from pluff.runtime import *
from .models import Room
import json
import time
from urllib.parse import quote
from .mails import mail_classes
from .notifications import notification_classes
from .realtime import MessageSentEvents


class RoomController:
    @staticmethod
    async def index(request, response):
        query = Room.query()
        return response.json(await query.order_by('created_at', 'desc').paginate(request.input('per_page', 20), request.input('page', 1), request.url()))

    @staticmethod
    async def update(request, response):
        room = await Room.find_or_fail(request.route('id'))
        validated = await request.validate({'lights_on': 'sometimes|boolean', 'brightness': 'sometimes|integer|min:0|max:100', 'temp_c': 'sometimes|integer|min:16|max:30', 'locked': 'sometimes|boolean'})
        await room.update(validated)
        return response.json(room)


