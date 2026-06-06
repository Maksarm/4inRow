import time
import random


class Room:
    """Класс для хранения данных одной комнаты"""

    def __init__(self, code, board_size=6):
        self.code = code
        self.board_size = board_size
        self.players = []  # список id игроков
        self.status = 'waiting'  # waiting, playing, finished
        self.created_at = time.time()
        self.winner = None
        self.field = None  # игровое поле (будет создано при старте)
        self.current_player = 0  # 0 или 1
        self.is_active = True  # флаг активности комнаты
        self.host_sid = None
        self.player_sid = None
        self.host_color = 'red'
        self.player_color = 'blue'

        # Сразу создаём поле
        self._init_game_field()

    def add_player(self, player_id):
        """Добавить игрока в комнату"""
        if not self.is_active:
            return False, "Комната неактивна"
        if len(self.players) >= 2:
            return False, "Комната заполнена"
        if player_id in self.players:
            return False, "Игрок уже в комнате"
        self.players.append(player_id)

        # Если набралось 2 игрока - начинаем игру
        if len(self.players) == 2:
            self.status = 'playing'
            self.current_player = 0  # красный ходит первым

        return True, "OK"

    def remove_player(self, player_id):
        """Удалить игрока из комнаты"""
        if player_id in self.players:
            self.players.remove(player_id)
            if len(self.players) == 0:
                return 'empty'  # комната пуста
            else:
                self.status = 'waiting'
                return 'waiting'
        return 'not_found'

    def deactivate(self):
        """Деактивировать комнату"""
        self.is_active = False

    def _init_game_field(self):
        """Создать игровое поле (rows x cols)"""
        rows = self.board_size
        cols = self.board_size + 1
        self.field = [[None] * cols for _ in range(rows)]

    def is_full(self):
        """Проверка, полная ли комната"""
        return len(self.players) >= 2

    def is_empty(self):
        """Проверка, пустая ли комната"""
        return len(self.players) == 0

    def to_dict(self):
        """Преобразовать в словарь для отправки клиенту"""
        return {
            'code': self.code,
            'board_size': self.board_size,
            'players_count': len(self.players),
            'status': self.status,
            'current_player': self.current_player,
            'field': self.field,
            'is_active': self.is_active
        }

    def get_age_seconds(self):
        """Возраст комнаты в секундах"""
        return time.time() - self.created_at


class RoomManager:
    """Менеджер для управления всеми комнатами"""

    def __init__(self):
        self.rooms = {}  # {code: Room}

    def generate_code(self):
        """Генерирует уникальный 4-значный код"""
        while True:
            code = str(random.randint(1000, 9999))
            if code not in self.rooms:
                return code

    def create_room(self, board_size=6, code=None):
        """Создает новую комнату"""
        if code is None:
            code = self.generate_code()
        room = Room(code, board_size)
        self.rooms[code] = room
        return code

    def get_room(self, code):
        """Получить комнату по коду"""
        return self.rooms.get(code)

    def delete_room(self, code):
        """Удалить комнату"""
        if code in self.rooms:
            del self.rooms[code]
            return True
        return False

    def room_exists(self, code):
        """Проверить существование комнаты"""
        return code in self.rooms

    def add_player_to_room(self, code, player_id):
        """Добавить игрока в комнату"""
        room = self.rooms.get(code)
        if not room:
            return False, "Комната не найдена"
        return room.add_player(player_id)

    def remove_player_from_room(self, code, player_id):
        """Удалить игрока из комнаты"""
        room = self.rooms.get(code)
        if not room:
            return False

        result = room.remove_player(player_id)
        if result == 'empty':
            self.delete_room(code)
        return True

    def get_room_info(self, code):
        """Получить информацию о комнате для клиента"""
        room = self.rooms.get(code)
        if not room:
            return None
        return room.to_dict()

    def clean_old_rooms(self, max_age_seconds=3600):
        """Удалить старые комнаты (по умолчанию 1 час)"""
        to_delete = []
        for code, room in self.rooms.items():
            if room.get_age_seconds() > max_age_seconds:
                to_delete.append(code)

        for code in to_delete:
            del self.rooms[code]

        return len(to_delete)

    def get_all_rooms_count(self):
        """Общее количество комнат"""
        return len(self.rooms)

    def __getitem__(self, code):
        """Позволяет писать: room = rmg['1234']"""
        return self.rooms[code]

    def __setitem__(self, code, room):
        """Позволяет писать: rmg['1234'] = room"""
        self.rooms[code] = room