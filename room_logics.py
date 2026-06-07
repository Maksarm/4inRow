import time
import random


class Room:
    """Класс для хранения данных одной комнаты"""

    def __init__(self, code, board_size=6):
        self.code = code
        self.board_size = board_size
        self.players = []
        self.status = 'waiting'
        self.created_at = time.time()
        self.winner = None
        self.field = None
        self.current_player = 0 # 0 - хост, 1 - гость
        self.is_active = True
        self.host_sid = None
        self.player_sid = None
        self.host_color = 'red'
        self.player_color = 'blue'
        self.red_skin = 'default'
        self.blue_skin = 'default'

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

    def make_move(self, col, player_index):
        if self.status != 'playing':
            return False, None, "Игра не активна", None, False

        if self.current_player != player_index:
            return False, None, "Не ваш ход", None, False

        cols = self.board_size + 1
        if col < 0 or col >= cols:
            return False, None, "Неверная колонка", None, False

        row = self._drop_piece(col)
        if row is None:
            return False, None, "Колонка заполнена", None, False

        piece = 'red' if player_index == 0 else 'blue'
        self.field[row][col] = piece

        winner = self._check_win(row, col, piece)
        if winner:
            self.status = 'finished'
            self.winner = piece
            return True, row, None, piece, False

        is_draw = self._check_draw()
        if is_draw:
            self.status = 'finished'
            return True, row, None, None, True

        self.current_player = 1 - self.current_player
        return True, row, None, None, False

    def _drop_piece(self, col):
        rows = self.board_size
        for row in range(rows - 1, -1, -1):
            if self.field[row][col] is None:
                return row
        return None

    def _check_win(self, row, col, piece):
        rows = self.board_size
        cols = self.board_size + 1

        print(f"🔍 ПРОВЕРКА: piece={piece} на [{row}][{col}]")

        # Горизонталь
        count = 1
        # Влево
        for c in range(col - 1, -1, -1):
            if self.field[row][c] == piece:
                count += 1
                print(f"   влево [{row}][{c}] = {self.field[row][c]}, count={count}")
            else:
                break
        # Вправо
        for c in range(col + 1, cols):
            if self.field[row][c] == piece:
                count += 1
                print(f"   вправо [{row}][{c}] = {self.field[row][c]}, count={count}")
            else:
                break
        print(f"   горизонталь: count={count}")
        if count >= 4:
            print("🏆 ПОБЕДА ПО ГОРИЗОНТАЛИ!")
            return True

        # Вертикаль
        count = 1
        for r in range(row - 1, -1, -1):
            if self.field[r][col] == piece:
                count += 1
                print(f"   вверх [{r}][{col}] = {self.field[r][col]}, count={count}")
            else:
                break
        print(f"   вертикаль: count={count}")
        if count >= 4:
            print("🏆 ПОБЕДА ПО ВЕРТИКАЛИ!")
            return True

        # Диагональ \
        count = 1
        # Вверх-влево
        for r in range(row + 1, rows):
            if self.field[r][col] == piece:
                count += 1
                print(f"   вниз [{r}][{col}] = {self.field[r][col]}, count={count}")
            else:
                break
        for i in range(1, min(rows, cols)):
            if row - i >= 0 and col - i >= 0 and self.field[row - i][col - i] == piece:
                count += 1
                print(f"   диагональ \\ вверх-влево [{row - i}][{col - i}], count={count}")
            else:
                break
        # Вниз-вправо
        for i in range(1, min(rows, cols)):
            if row + i < rows and col + i < cols and self.field[row + i][col + i] == piece:
                count += 1
                print(f"   диагональ \\ вниз-вправо [{row + i}][{col + i}], count={count}")
            else:
                break
        print(f"   диагональ \\: count={count}")
        if count >= 4:
            print("🏆 ПОБЕДА ПО ДИАГОНАЛИ \\!")
            return True

        # Диагональ /
        count = 1
        # Вверх-вправо
        for i in range(1, min(rows, cols)):
            if row - i >= 0 and col + i < cols and self.field[row - i][col + i] == piece:
                count += 1
                print(f"   диагональ / вверх-вправо [{row - i}][{col + i}], count={count}")
            else:
                break
        # Вниз-влево
        for i in range(1, min(rows, cols)):
            if row + i < rows and col - i >= 0 and self.field[row + i][col - i] == piece:
                count += 1
                print(f"   диагональ / вниз-влево [{row + i}][{col - i}], count={count}")
            else:
                break
        print(f"   диагональ /: count={count}")
        if count >= 4:
            print("🏆 ПОБЕДА ПО ДИАГОНАЛИ /!")
            return True

        return False

    def _check_draw(self):
        rows = self.board_size
        cols = self.board_size + 1
        for row in range(rows):
            for col in range(cols):
                if self.field[row][col] is None:
                    return False
        return True

    def reset_game(self):
        """Сброс игры для реванша"""
        self._init_game_field()
        self.status = 'playing'
        self.current_player = 0
        self.winner = None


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