from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit
from room_logics import RoomManager

app = Flask(__name__)
rmg = RoomManager()
socketio = SocketIO(app, cors_allowed_origins="*")


@app.route('/')
def index():
    return render_template('index.html')


@socketio.on('create_room')
def handle_create_room(data):
    """Создание новой комнаты (хост)"""
    board_size = data.get('board_size', 6)

    code = rmg.create_room(board_size=board_size)
    room = rmg.get_room(code)
    room.host_sid = request.sid
    room.status = 'waiting'
    room.current_player = 0
    room.board_size = board_size

    emit('room_created', {
        'room_code': code,
        'player_index': 0,
        'player_color': 'red',
        'board_size': room.board_size
    })


@socketio.on('update_room_size')
def handle_update_room_size(data):
    room_code = data.get('room_code')
    new_size = data.get('board_size')

    if room_code not in rmg.rooms:
        return

    room = rmg[room_code]

    room.board_size = new_size

    room._init_game_field()
    room.current_player = 0
    room.status = 'waiting' if room.player_sid is None else 'playing'

    print(f"📏 Размер поля в комнате {room_code} изменён на {new_size}")

    # Рассылаем обновление всем в комнате
    socketio.emit('room_size_updated', {
        'board_size': new_size
    }, room=room_code)


@socketio.on('join_room')
def handle_join_room(data):
    room_code = data.get('room_code')

    if room_code not in rmg.rooms:
        emit('join_error', {'error': 'Комната не найдена'}, to=request.sid)
        return

    room = rmg[room_code]
    room.status = 'playing'
    room.current_player = 0

    emit('game_init', {
        'player_index': 1,
        'player_color': 'blue',
        'current_player': room.current_player,
        'board_size': room.board_size  # 👈 отправляем размер
    }, to=request.sid)

    if room.host_sid:
        socketio.emit('start_game', {
            'room_code': room_code,
            'current_player': room.current_player,
            'board_size': room.board_size  # 👈 отправляем размер
        }, to=room.host_sid)


@socketio.on('make_move')
def handle_make_move(data):
    """Сделан ход"""
    room_code = data.get('room_code')
    col = data.get('col')
    player_index = data.get('player_index')

    room = rmg[room_code]
    success, row, error, winner, is_draw = room.make_move(col, player_index)

    if not success:
        emit('move_error', {'error': error}, to=request.sid)
        return

    socketio.emit('move_made', {
        'board': room.field,
        'current_player': room.current_player,
        'winner': winner,
        'draw': is_draw
    }, to=room.host_sid)
    socketio.emit('move_made', {
        'board': room.field,
        'current_player': room.current_player,
        'winner': winner,
        'draw': is_draw
    }, to=room.player_sid)


@socketio.on('rematch')
def handle_rematch(data):
    """Реванш"""
    room_code = data.get('room_code')

    if room_code not in rmg.rooms:
        return

    room = rmg[room_code]

    for row in range(room.board_size):
        for col in range(room.board_size + 1):
            room.field[row][col] = None

    room.status = 'playing'
    room.current_player = 0
    room.winner = None

    socketio.emit('rematch_accepted', {
        'board_size': room.board_size
    }, to=room.player_sid)
    socketio.emit('rematch_accepted', {
        'board_size': room.board_size
    }, to=room.host_sid)


@socketio.on('update_skin')
def handle_update_skin(data):
    room_code = data.get('room_code')
    color = data.get('color')
    skin_id = data.get('skin_id')

    room = rmg.get_room(room_code)
    if not room:
        return

    # Рассылаем всем в комнате (обоим игрокам)
    socketio.emit('skin_updated', {
        'color': color,
        'skin_id': skin_id
    }, to=room.host_sid)
    socketio.emit('skin_updated', {
        'color': color,
        'skin_id': skin_id
    }, to=room.player_sid)


@socketio.on('create_local_room')
def handle_create_local_room(data):
    board_size = data.get('board_size', 6)
    print(f"🎮 СОЗДАНИЕ ЛОКАЛЬНОЙ КОМНАТЫ, размер={board_size}")

    code = rmg.create_room(board_size=board_size)
    room = rmg.get_room(code)
    room.host_sid = request.sid
    room.status = 'waiting'
    room.current_player = 0
    room.is_local = True

    print(f"✅ Комната создана: {code}")
    emit('local_room_created', {
        'room_code': code,
        'board_size': board_size
    }, to=request.sid)


@socketio.on('register_local_player')
def handle_register_local_player(data):
    room_code = data.get('room_code')
    player_index = data.get('player_index')
    print(f"📝 РЕГИСТРАЦИЯ: комната={room_code}, игрок={player_index}")

    if room_code not in rmg.rooms:
        print(f"❌ Комната {room_code} не найдена")
        return

    room = rmg[room_code]

    if player_index == 0:
        room.host_sid = request.sid
        print(f"   Хост зарегистрирован: {request.sid}")
    else:
        room.player_sid = request.sid
        room.status = 'playing'
        room.current_player = 0
        print(f"   Игрок зарегистрирован: {request.sid}")

    emit('local_player_registered', {'player_index': player_index}, to=request.sid)


@socketio.on('start_local_game')
def handle_start_local_game(data):
    room_code = data.get('room_code')
    print(f"🚀 СТАРТ ЛОКАЛЬНОЙ ИГРЫ: комната={room_code}")

    if room_code not in rmg.rooms:
        print(f"❌ Комната {room_code} не найдена")
        return

    room = rmg[room_code]
    print(f"   board_size={room.board_size}")

    emit('local_game_started', {
        'board_size': room.board_size
    }, to=request.sid)


@socketio.on('local_make_move')
def handle_local_make_move(data):
    game_id = data.get('game_id')
    col = data.get('col')
    print(f"🎯 ХОД: game_id={game_id}, col={col}")

    if game_id not in rmg.rooms:
        print(f"❌ Комната {game_id} не найдена")
        emit('local_move_error', {'error': 'Комната не найдена'}, to=request.sid)
        return

    room = rmg[game_id]
    print(f"   До хода: current_player={room.current_player}, status={room.status}")

    room.status = 'playing'
    success, row, error, winner, is_draw = room.make_move(col, room.current_player)

    print(f"   Результат: success={success}, row={row}, winner={winner}, draw={is_draw}")

    if not success:
        print(f"   ❌ Ошибка: {error}")
        emit('local_move_error', {'error': error}, to=request.sid)
        return

    print(f"   ✅ Отправляем local_move_made")
    emit('local_move_made', {
        'board': room.field,
        'current_player': room.current_player,
        'winner': winner,
        'draw': is_draw
    }, to=request.sid)


@socketio.on('local_reset_game')
def handle_local_reset_game(data):
    room_code = data.get('game_id')
    print(f"🔄 РЕСЕТ ЛОКАЛЬНОЙ ИГРЫ: {room_code}")

    if room_code not in rmg.rooms:
        print(f"❌ Комната {room_code} не найдена")
        return

    room = rmg[room_code]

    # Очищаем поле
    rows = room.board_size
    cols = room.board_size + 1
    room.field = [[None] * cols for _ in range(rows)]
    room.status = 'playing'
    room.current_player = 0
    room.winner = None

    print(f"✅ Поле очищено, current_player={room.current_player}")

    # Отправляем обновление клиенту
    emit('local_game_reset', {
        'board_size': room.board_size
    }, to=request.sid)

if __name__ == '__main__':
    socketio.run(app, debug=True, port=5000, allow_unsafe_werkzeug=True, use_reloader=False)