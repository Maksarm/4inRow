from flask import Flask, render_template, request, jsonify, redirect
from flask_socketio import SocketIO, emit
import random
from room_logics import RoomManager, Room

app = Flask(__name__)

rmg = RoomManager()
socketio = SocketIO(app,  cors_allowed_origins="*")


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/create_room')
def create_room():
    return render_template('create_room.html')


@app.route('/<room_code>')
def enter_room(room_code):
    if room_code not in rmg.rooms.keys():
        return render_template('404.html'), 404
    return render_template('redirector.html', room_code=room_code)


@app.route('/game/<room_code>')
def game_room(room_code):
    return render_template('game_room.html', room_code=room_code)


@app.route('/api/create-room', methods=['POST'])
def api_create_room():
    data = request.get_json()
    host_sid = data.get('host_sid')
    code = rmg.create_room()
    room = rmg.get_room(code)
    room.host_sid = host_sid
    return jsonify({'success': True, 'room_code': code})


@socketio.on('register_player')
def handle_register_player(data):
    room_code = data['room_code']
    player_sid = data['player_sid']
    room = rmg[room_code]

    room.player_sid = player_sid

    if player_sid == room.host_sid:
        emit('game_init', {
            'player_index': 0,
            'player_color': 'red',
            'current_player': room.current_player,
            'board_size': room.board_size
        }, to=room.host_sid)
    else:
        emit('game_init', {
            'player_index': 1,
            'player_color': 'blue',
            'current_player': room.current_player,
            'board_size': room.board_size
        }, to=room.player_sid)

        socketio.emit('player_joined', {'room_code': room_code}, to=room.host_sid)
    emit('registered', {'room_code': room_code}, to=player_sid)



if __name__ == '__main__':
    app.run(debug=True, port=5000)