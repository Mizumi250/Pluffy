# ARKZEN GENERATED CONTROLLERS: ext-side-journal
from pluff.runtime import *
from .models import User, Entry
import json
import time
from urllib.parse import quote
from .mails import mail_classes
from .notifications import notification_classes
from .realtime import MessageSentEvents


class EntryController:
    @staticmethod
    async def index(request, response):
        query = Entry.query()
        return response.json(await query.order_by('created_at', 'desc').paginate(request.input('per_page', 50), request.input('page', 1), request.url()))

    @staticmethod
    async def store(request, response):
        validated = await request.validate({'title': 'required|string|max:255', 'body': 'sometimes|string'})
        entry = await Entry.create(validated)
        return response.json(entry, 201)

    @staticmethod
    async def destroy(request, response):
        entry = await Entry.find_or_fail(request.route('id'))
        await entry.delete()
        return response.json({'message': "Entry deleted"})


