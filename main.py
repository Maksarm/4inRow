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
def handle_create_room():
    """Создание новой комнаты (хост)"""
    code = rmg.create_room()
    room = rmg.get_room(code)
    room.host_sid = request.sid

    emit('room_created', {
        'room_code': code,
        'player_index': 0,
        'player_color': 'red',
        'board_size': room.board_size
    })


@socketio.on('join_room')
def handle_join_room(data):
    """Вход в существующую комнату (игрок)"""
    room_code = data.get('room_code')

    if room_code not in rmg.rooms:
        return

    room = rmg[room_code]
    room.status = 'playing'


    emit('game_init', {
        'player_index': 1,
        'player_color': 'blue',
        'current_player': room.current_player,
        'board_size': room.board_size
    })

    if room.host_sid:
        socketio.emit('player_joined', {
            'room_code': room_code
        }, to=room.host_sid)

        socketio.emit('start_game', {
            'room_code': room_code
        }, to=room.host_sid)


@socketio.on('make_move')
def handle_make_move(data):
    print(f"🔥 make_move получен: {data}")

    room_code = data.get('room_code')
    col = data.get('col')
    player_index = data.get('player_index')

    print(f"room_code={room_code}, col={col}, player_index={player_index}")

    if room_code not in rmg.rooms:
        print("❌ Комната не найдена")
        emit('move_error', {'error': 'Комната не найдена'}, to=request.sid)
        return

    room = rmg[room_code]
    print(f"room.status={room.status}, room.current_player={room.current_player}")

    # Вызываем метод из room_logics
    success, row, error, winner, is_draw = room.make_move(col, player_index)

    print(f"Результат: success={success}, error={error}, winner={winner}")

    if not success:
        print(f"❌ Ошибка: {error}")
        emit('move_error', {'error': error}, to=request.sid)
        return

    print(f"✅ Ход принят! Теперь current_player={room.current_player}")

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


if __name__ == '__main__':
    socketio.run(app, debug=True, port=5000, allow_unsafe_werkzeug=True, use_reloader=False)