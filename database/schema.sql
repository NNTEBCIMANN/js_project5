PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  profile_image TEXT,
  location TEXT,
  bio TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);

INSERT OR IGNORE INTO Categories (name, slug) VALUES
  ('Breakfast', 'breakfast'),
  ('Lunch', 'lunch'),
  ('Dinner', 'dinner'),
  ('Vegetarian', 'vegetarian'),
  ('Desserts', 'desserts'),
  ('Quick & easy', 'quick-easy');

INSERT OR IGNORE INTO Users (full_name, username, email, password_hash) VALUES
  ('Emma Wilson', 'emma_wilson', 'emma@example.test', 'disabled$seed$account'),
  ('Sofia Chen', 'sofia_chen', 'sofia@example.test', 'disabled$seed$account'),
  ('James Oliver', 'james_oliver', 'james@example.test', 'disabled$seed$account');

CREATE TABLE IF NOT EXISTS Recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_image TEXT,
  category_id INTEGER REFERENCES Categories(id) ON DELETE SET NULL,
  cooking_time INTEGER,
  prep_time INTEGER,
  difficulty TEXT,
  servings INTEGER,
  rating REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL REFERENCES Recipes(id) ON DELETE CASCADE,
  amount TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS Instructions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL REFERENCES Recipes(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS SavedRecipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES Recipes(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, recipe_id)
);

CREATE TABLE IF NOT EXISTS Comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES Recipes(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS AIRecipeGenerations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES Users(id) ON DELETE SET NULL,
  ingredients TEXT NOT NULL,
  dietary_preference TEXT,
  time_limit INTEGER,
  generated_recipe TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recipes_user_id ON Recipes(user_id);
CREATE INDEX IF NOT EXISTS idx_recipes_category_id ON Recipes(category_id);
CREATE INDEX IF NOT EXISTS idx_recipes_status ON Recipes(status);
CREATE INDEX IF NOT EXISTS idx_ingredients_recipe_id ON Ingredients(recipe_id);
CREATE INDEX IF NOT EXISTS idx_instructions_recipe_id ON Instructions(recipe_id);
CREATE INDEX IF NOT EXISTS idx_saved_recipes_user_id ON SavedRecipes(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_recipe_id ON Comments(recipe_id);
CREATE INDEX IF NOT EXISTS idx_ai_generations_user_id ON AIRecipeGenerations(user_id);

WITH seed(author_username, title, description, cover_image, category_slug, cooking_time, difficulty, rating) AS (
  VALUES
    ('emma_wilson', 'Lemon ricotta pasta', 'Creamy lemon ricotta pasta.', '/images/Recipe photo.png', 'vegetarian', 25, 'easy', 4.9),
    ('sofia_chen', 'Mediterranean chickpea salad', 'A bright chickpea salad with Mediterranean flavors.', '/images/Recipe photo-1.png', 'lunch', 15, 'easy', 4.9),
    ('james_oliver', 'Lemon herb salmon', 'Salmon with fresh lemon and herbs.', '/images/Recipe photo-2.png', 'dinner', 35, 'easy', 4.9),
    ('emma_wilson', 'The perfect avocado toast', 'A quick avocado toast for breakfast.', '/images/Recipe photo-4.png', 'breakfast', 10, 'easy', 4.9),
    ('sofia_chen', 'Sunday morning pancakes', 'A home-cook favorite for slow mornings.', '/images/Recipe photo-3.png', 'breakfast', 20, 'easy', 4.9),
    ('emma_wilson', 'Roasted tomato soup', 'A comforting roasted tomato soup.', '/images/Recipe photo-5.png', 'dinner', 40, 'easy', 4.9),
    ('james_oliver', 'Brown butter cookies', 'Chewy cookies with browned butter.', '/images/Recipe photo-6.png', 'desserts', 30, 'easy', 4.9),
    ('sofia_chen', 'Garden lunch bowl', 'A fresh vegetarian bowl for lunch.', '/images/Recipe photo-1.png', 'vegetarian', 15, 'easy', 4.9),
    ('emma_wilson', 'Creamy spring rigatoni', 'Creamy pasta with bright spring flavors.', '/images/Recipe photo.png', 'dinner', 25, 'easy', 4.9)
)
INSERT INTO Recipes (user_id, title, description, cover_image, category_id, cooking_time, difficulty, rating, status)
SELECT u.id, seed.title, seed.description, seed.cover_image, c.id, seed.cooking_time, seed.difficulty, seed.rating, 'published'
FROM seed
JOIN Users u ON u.username = seed.author_username
JOIN Categories c ON c.slug = seed.category_slug
WHERE NOT EXISTS (SELECT 1 FROM Recipes);

WITH seed(title, amount, name) AS (
  VALUES
    ('Lemon ricotta pasta', '400 g', 'Rigatoni pasta'),
    ('Lemon ricotta pasta', '200 g', 'Ricotta'),
    ('Lemon ricotta pasta', '1', 'Lemon'),
    ('Mediterranean chickpea salad', '1 can', 'Chickpeas'),
    ('Mediterranean chickpea salad', '1', 'Cucumber'),
    ('Lemon herb salmon', '4 fillets', 'Salmon'),
    ('The perfect avocado toast', '2 slices', 'Bread'),
    ('The perfect avocado toast', '1', 'Avocado'),
    ('Sunday morning pancakes', '200 g', 'Flour'),
    ('Brown butter cookies', '250 g', 'Flour'),
    ('Roasted tomato soup', '500 g', 'Tomatoes'),
    ('Garden lunch bowl', '1 cup', 'Quinoa'),
    ('Creamy spring rigatoni', '300 g', 'Rigatoni pasta')
)
INSERT INTO Ingredients (recipe_id, amount, name, sort_order)
SELECT r.id, seed.amount, seed.name, 0
FROM seed
JOIN Recipes r ON r.title = seed.title
JOIN Users u ON u.id = r.user_id AND u.username IN ('emma_wilson', 'sofia_chen', 'james_oliver')
WHERE NOT EXISTS (SELECT 1 FROM Ingredients i WHERE i.recipe_id = r.id);
