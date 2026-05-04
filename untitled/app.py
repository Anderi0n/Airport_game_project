import os
import random
from flask import Flask, render_template, jsonify, request, send_from_directory, session
from Components import sqlconnector, Ingredient

app = Flask(__name__)
app.secret_key = 'cloud_covered_cuisine_2024'


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/img/<path:filename>')
def serve_img(filename):
    return send_from_directory(os.path.join(os.path.dirname(__file__), 'Img'), filename)


def get_game_id():
    return session.get('game_id')


@app.route('/api/new_game', methods=['POST'])
def new_game():
    data = request.json
    username = (data.get('username') or 'Pilot').strip() or 'Pilot'
    try:
        mydb = sqlconnector.myfunc()
        cursor = mydb.cursor()
        cursor.execute("SELECT DISTINCT dish_name FROM recipe_master")
        dishes = [row[0] for row in cursor.fetchall()]
        cursor.close()
        mydb.close()

        chosen_dish = random.choice(dishes)

        # Delete any existing game for this username first
        old_id = sqlconnector.get_game_id_by_username(username)
        if old_id:
            sqlconnector.delete_game(old_id)

        mydb = sqlconnector.myfunc()
        cursor = mydb.cursor()
        cursor.execute(
            "INSERT INTO game (screen_name, heart, location, current_dish, trivia_points, correct_count) VALUES (%s, %s, %s, %s, %s, %s)",
            (username, 3, 'FI', chosen_dish, 0, 0)
        )
        new_id = cursor.lastrowid
        cursor.close()
        mydb.close()

        session['game_id'] = new_id
        return jsonify({"status": "ok", "dish": chosen_dish, "username": username})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/continue_game', methods=['POST'])
def continue_game():
    try:
        data = request.json
        username = (data.get('username') or '').strip()
        if not username:
            return jsonify({"error": "Enter your pilot name to continue"}), 400

        game_id = sqlconnector.get_game_id_by_username(username)
        if not game_id:
            return jsonify({"error": f"No saved game found for '{username}'"}), 404

        state = sqlconnector.get_saved_state(game_id)
        session['game_id'] = game_id
        return jsonify({
            "status": "ok",
            "username": state[6],
            "dish": state[2],
            "lives": state[0],
            "location": state[1]
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/get_hud')
def get_hud():
    try:
        game_id = get_game_id()
        if not game_id:
            return jsonify({"error": "no active game"}), 404
        state = sqlconnector.get_saved_state(game_id)
        if not state:
            return jsonify({"error": "no state"}), 404
        return jsonify({
            "lives": state[0],
            "location": state[1],
            "location_name": sqlconnector.get_country_name(state[1]),
            "dish": state[2],
            "username": state[6]
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/next_dish')
def next_dish():
    try:
        game_id = get_game_id()
        state = sqlconnector.get_saved_state(game_id)
        current_dish = state[2]

        mydb = sqlconnector.myfunc()
        cursor = mydb.cursor()

        cursor.execute(
            "INSERT INTO inventory (ingredient_name, game_id) VALUES (%s, %s)",
            (f"DISH_DONE:{current_dish}", game_id)
        )
        cursor.execute(
            "DELETE FROM inventory WHERE game_id = %s AND ingredient_name NOT LIKE 'DISH_DONE:%%'",
            (game_id,)
        )

        cursor.execute("SELECT DISTINCT dish_name FROM recipe_master")
        all_dishes = [row[0] for row in cursor.fetchall()]

        cursor.execute(
            "SELECT ingredient_name FROM inventory WHERE game_id = %s AND ingredient_name LIKE 'DISH_DONE:%%'",
            (game_id,)
        )
        completed = {row[0].replace('DISH_DONE:', '') for row in cursor.fetchall()}
        remaining = [d for d in all_dishes if d not in completed]

        cursor.close()
        mydb.close()

        if not remaining:
            return jsonify({"status": "ALL_DONE", "dishes_done": len(completed)})

        new_dish = random.choice(remaining)
        sqlconnector.update_game_state(game_id, state[0], state[1], new_dish, None, 0, 0)
        return jsonify({
            "status": "ok",
            "dish": new_dish,
            "dishes_done": len(completed),
            "total": len(all_dishes)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/get_mission_status')
def get_mission_status():
    try:
        game_id = get_game_id()
        state = sqlconnector.get_saved_state(game_id)
        if not state:
            return jsonify({"error": "No save data found"}), 404

        target_dish = state[2]
        recipe_steps = sqlconnector.get_recipe(target_dish)

        for ingredient, country_code in recipe_steps:
            if not sqlconnector.check_inventory(ingredient, game_id):
                sqlconnector.update_game_state(game_id, state[0], state[1], state[2], ingredient, 0, 0)
                return jsonify({
                    "status": "NEXT_MISSION",
                    "ingredient": ingredient,
                    "location": country_code,
                    "location_name": sqlconnector.get_country_name(country_code),
                    "lives": state[0]
                })

        return jsonify({"status": "VICTORY", "dish": target_dish})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/fly/<country_code>')
def fly(country_code):
    try:
        game_id = get_game_id()
        state = sqlconnector.get_saved_state(game_id)
        sqlconnector.update_game_state(game_id, state[0], country_code, state[2], state[3], state[4], state[5])
        return jsonify({
            "status": "arrived",
            "location": country_code,
            "location_name": sqlconnector.get_country_name(country_code)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/get_question')
def get_question():
    game_id = get_game_id()
    state = sqlconnector.get_saved_state(game_id)
    ingredient = state[3]
    progress = state[4]

    if not ingredient:
        return jsonify({"error": "No active ingredient"}), 400

    data = Ingredient.ingredient_file(ingredient)
    questions = data.get(ingredient, [])

    if not questions:
        return jsonify({"error": f"No trivia found for '{ingredient}'"}), 400

    if progress >= len(questions):
        progress = 0
        sqlconnector.update_game_state(game_id, state[0], state[1], state[2], ingredient, 0, state[5])

    q = questions[progress]
    return jsonify({
        "question": q[0],
        "choices": {"a": q[1], "b": q[2], "c": q[3]},
        "correct": q[4],
        "progress": progress + 1,
        "total": len(questions),
        "ingredient": ingredient
    })


@app.route('/api/check_answer', methods=['POST'])
def check_answer():
    data = request.json
    user_ans = data.get('answer')
    correct_ans = data.get('correct')

    game_id = get_game_id()
    state = sqlconnector.get_saved_state(game_id)
    lives = state[0]
    loc = state[1]
    dish = state[2]
    ing = state[3]
    prog = state[4]
    corr = state[5]

    if user_ans == correct_ans:
        corr += 1
        res = "correct"
    else:
        res = "wrong"

    prog += 1
    sqlconnector.update_game_state(game_id, lives, loc, dish, ing, prog, corr)

    if prog >= 3:
        if corr >= 2:
            sqlconnector.add_to_inventory(ing, game_id)
            sqlconnector.update_game_state(game_id, lives, loc, dish, None, 0, 0)
            res = "ingredient_complete"
        else:
            lives -= 1
            if lives <= 0:
                sqlconnector.delete_game(game_id)
                session.pop('game_id', None)
                res = "game_over"
            else:
                sqlconnector.update_game_state(game_id, lives, loc, dish, None, 0, 0)
                res = "ingredient_failed"

    return jsonify({"result": res, "lives": lives})


if __name__ == '__main__':
    app.run(debug=True, port=3000)
