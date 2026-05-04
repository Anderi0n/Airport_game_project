import pymysql

def myfunc():
    mydb = pymysql.connect(
        host='127.0.0.1',
        port=3306,
        user='root',
        password="",
        database="flight_game",
        autocommit=True
    )
    return mydb


def get_saved_state(game_id):
    mydb = myfunc()
    cursor = mydb.cursor()
    sql = "SELECT heart, location, current_dish, current_ingredient, trivia_points, correct_count, screen_name FROM game WHERE id = %s"
    cursor.execute(sql, (game_id,))
    result = cursor.fetchone()
    cursor.close()
    mydb.close()
    return result
    # indices: [0]=heart [1]=location [2]=current_dish [3]=current_ingredient [4]=trivia_points [5]=correct_count [6]=screen_name


def get_game_id_by_username(username):
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute(
        "SELECT id FROM game WHERE screen_name = %s ORDER BY id DESC LIMIT 1",
        (username,)
    )
    row = cursor.fetchone()
    cursor.close()
    mydb.close()
    return row[0] if row else None


def get_country_name(iso_code):
    if not iso_code:
        return iso_code
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute("SELECT name FROM country WHERE iso_country = %s", (iso_code,))
    row = cursor.fetchone()
    cursor.close()
    mydb.close()
    return row[0] if row else iso_code


def add_to_inventory(ingredient_name, game_id):
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute(
        "INSERT INTO inventory (ingredient_name, game_id) VALUES (%s, %s)",
        (ingredient_name, game_id)
    )
    mydb.commit()
    cursor.close()
    mydb.close()


def update_game_state(game_id, lives, loc, dish, ing, progress, correct):
    mydb = myfunc()
    cursor = mydb.cursor()
    sql = """
        UPDATE game SET
        heart = %s, location = %s, current_dish = %s,
        current_ingredient = %s, trivia_points = %s, correct_count = %s
        WHERE id = %s
    """
    cursor.execute(sql, (lives, loc, dish, ing, progress, correct, game_id))
    mydb.commit()
    cursor.close()
    mydb.close()


def get_recipe(dish_name):
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute("SELECT ingredient_name, iso_country FROM recipe_master WHERE dish_name = %s", (dish_name,))
    res = cursor.fetchall()
    cursor.close()
    mydb.close()
    return res


def check_inventory(ingredient_name, game_id):
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute(
        "SELECT id FROM inventory WHERE ingredient_name = %s AND game_id = %s",
        (ingredient_name, game_id)
    )
    result = cursor.fetchone()
    cursor.close()
    mydb.close()
    return result is not None


def delete_game(game_id):
    mydb = myfunc()
    cursor = mydb.cursor()
    cursor.execute("DELETE FROM inventory WHERE game_id = %s", (game_id,))
    cursor.execute("DELETE FROM game WHERE id = %s", (game_id,))
    mydb.commit()
    cursor.close()
    mydb.close()
