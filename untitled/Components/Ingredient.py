from Components import sqlconnector

def ingredient_file(category_name):

    mydb = sqlconnector.myfunc()
    mycursor = mydb.cursor()

    sql = "SELECT category, question, choice_a, choice_b, choice_c, answer FROM foodtrivia WHERE category = %s"
    mycursor.execute(sql, (category_name,))
    result = mycursor.fetchall()

    ingredients_list = []

    if result:
        for rivi in result:

            question_data = [rivi[1], rivi[2], rivi[3], rivi[4], rivi[5]]
            ingredients_list.append(question_data)


    return {category_name: ingredients_list}