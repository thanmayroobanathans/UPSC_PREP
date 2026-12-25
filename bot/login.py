"""Run this once on your own phone or computer. It logs in to Telegram and prints a session key for bot/channels.py.

The key opens your whole Telegram account. Put it only in GitHub's secrets. Never send it to anyone or paste it in a chat.
To cancel it at any time: Telegram, Settings, Devices, "AIR 1 portal", Terminate.
"""
from getpass import getpass
from telethon.sync import TelegramClient
from telethon.sessions import StringSession

print('Get an API id and hash from https://my.telegram.org (API development tools).\n')
api_id, api_hash = int(input('API id: ').strip()), getpass('API hash (hidden as you type): ').strip()
with TelegramClient(StringSession(), api_id, api_hash, device_model='AIR 1 portal') as client:
    print(f'\nLogged in as {client.get_me().first_name}. Save the next line as the secret TG_SESSION, then clear this screen:\n')
    print(client.session.save())
