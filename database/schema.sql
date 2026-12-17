PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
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
  ('Soups', 'soups'),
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
  tip TEXT NOT NULL DEFAULT '',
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

CREATE TABLE IF NOT EXISTS RecipeViews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL REFERENCES Recipes(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES Users(id) ON DELETE SET NULL,
  viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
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
CREATE INDEX IF NOT EXISTS idx_recipe_views_recipe_id ON RecipeViews(recipe_id);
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
    ('emma_wilson', 'Roasted tomato soup', 'A comforting roasted tomato soup.', '/images/Recipe photo-5.png', 'soups', 40, 'easy', 4.9),
    ('james_oliver', 'Brown butter cookies', 'Chewy cookies with browned butter.', '/images/Recipe photo-6.png', 'desserts', 30, 'easy', 4.9),
    ('sofia_chen', 'Garden lunch bowl', 'A fresh vegetarian bowl for lunch.', '/images/Recipe photo-1.png', 'vegetarian', 15, 'easy', 4.9),
    ('emma_wilson', 'Creamy spring rigatoni', 'Creamy pasta with bright spring flavors.', '/images/Recipe photo.png', 'dinner', 25, 'easy', 4.9)
)
INSERT INTO Recipes (user_id, title, description, cover_image, category_id, cooking_time, difficulty, rating, status)
SELECT u.id, seed.title, seed.description, seed.cover_image, c.id, seed.cooking_time, seed.difficulty, seed.rating, 'published'
FROM seed
JOIN Users u ON u.username = seed.author_username
JOIN Categories c ON c.slug = seed.category_slug
WHERE NOT EXISTS (
  SELECT 1 FROM Recipes existing
  JOIN Users existing_user ON existing_user.id = existing.user_id
  WHERE existing.title = seed.title
    AND existing_user.username = seed.author_username
);

UPDATE Recipes
SET category_id = (SELECT id FROM Categories WHERE slug = 'soups')
WHERE title = 'Roasted tomato soup'
  AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson')
  AND category_id = (SELECT id FROM Categories WHERE slug = 'dinner');

UPDATE Recipes
SET category_id = (SELECT id FROM Categories WHERE slug = 'dinner')
WHERE title = 'Creamy spring rigatoni'
  AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson');

-- The sample recipes are intentionally complete so the detail view has distinct data.
UPDATE Recipes SET prep_time = 10, cooking_time = 15, servings = 4, difficulty = 'easy',
  description = 'A bright, creamy lemon and ricotta sauce clings to pasta with spinach and peas.'
WHERE title = 'Lemon ricotta pasta' AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson');
UPDATE Recipes SET prep_time = 15, cooking_time = 0, servings = 4, difficulty = 'easy',
  description = 'Chickpeas, crisp vegetables, herbs and feta tossed in a lemony olive-oil dressing.'
WHERE title = 'Mediterranean chickpea salad' AND user_id = (SELECT id FROM Users WHERE username = 'sofia_chen');
UPDATE Recipes SET prep_time = 10, cooking_time = 15, servings = 4, difficulty = 'easy',
  description = 'Tender salmon roasted with lemon, garlic and fresh herbs, served with a quick pan sauce.'
WHERE title = 'Lemon herb salmon' AND user_id = (SELECT id FROM Users WHERE username = 'james_oliver');
UPDATE Recipes SET prep_time = 5, cooking_time = 5, servings = 2, difficulty = 'easy',
  description = 'Golden sourdough topped with ripe avocado, lemon and softly cooked eggs.'
WHERE title = 'The perfect avocado toast' AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson');
UPDATE Recipes SET prep_time = 5, cooking_time = 15, servings = 4, difficulty = 'easy',
  description = 'Fluffy buttermilk pancakes with crisp edges, ready for a slow weekend breakfast.'
WHERE title = 'Sunday morning pancakes' AND user_id = (SELECT id FROM Users WHERE username = 'sofia_chen');
UPDATE Recipes SET prep_time = 10, cooking_time = 40, servings = 4, difficulty = 'easy',
  description = 'Oven-roasted tomatoes, onion and garlic blended into a smooth basil tomato soup.'
WHERE title = 'Roasted tomato soup' AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson');
UPDATE Recipes SET prep_time = 20, cooking_time = 12, servings = 18, difficulty = 'medium',
  description = 'Chewy-centered chocolate chip cookies made with nutty browned butter.'
WHERE title = 'Brown butter cookies' AND user_id = (SELECT id FROM Users WHERE username = 'james_oliver');
UPDATE Recipes SET prep_time = 15, cooking_time = 15, servings = 2, difficulty = 'easy',
  description = 'A colorful quinoa bowl with roasted vegetables, greens and tangy lemon dressing.'
WHERE title = 'Garden lunch bowl' AND user_id = (SELECT id FROM Users WHERE username = 'sofia_chen');
UPDATE Recipes SET prep_time = 10, cooking_time = 15, servings = 4, difficulty = 'easy',
  description = 'A silky spring pasta with asparagus, peas, lemon and parmesan.'
WHERE title = 'Creamy spring rigatoni' AND user_id = (SELECT id FROM Users WHERE username = 'emma_wilson');

DELETE FROM Ingredients WHERE recipe_id IN (
  SELECT r.id FROM Recipes r JOIN Users u ON u.id = r.user_id
  WHERE u.username IN ('emma_wilson', 'sofia_chen', 'james_oliver')
);
DELETE FROM Instructions WHERE recipe_id IN (
  SELECT r.id FROM Recipes r JOIN Users u ON u.id = r.user_id
  WHERE u.username IN ('emma_wilson', 'sofia_chen', 'james_oliver')
);

WITH seed(title, amount, name, sort_order) AS (VALUES
  ('Lemon ricotta pasta','400 g','Rigatoni pasta',1),('Lemon ricotta pasta','250 g','Ricotta',2),('Lemon ricotta pasta','1','Lemon, zest and juice',3),('Lemon ricotta pasta','100 g','Baby spinach',4),('Lemon ricotta pasta','100 g','Frozen peas',5),('Lemon ricotta pasta','40 g','Grated Parmesan',6),('Lemon ricotta pasta','2 tbsp','Olive oil',7),('Lemon ricotta pasta','to taste','Salt and black pepper',8),('Lemon ricotta pasta','small handful','Fresh basil',9),
  ('Mediterranean chickpea salad','2 cans (400 g each)','Chickpeas, rinsed and drained',1),('Mediterranean chickpea salad','1','Cucumber, diced',2),('Mediterranean chickpea salad','250 g','Cherry tomatoes, halved',3),('Mediterranean chickpea salad','1/2','Red onion, thinly sliced',4),('Mediterranean chickpea salad','100 g','Feta, crumbled',5),('Mediterranean chickpea salad','2 tbsp','Chopped parsley',6),('Mediterranean chickpea salad','3 tbsp','Extra-virgin olive oil',7),('Mediterranean chickpea salad','1','Lemon, juiced',8),('Mediterranean chickpea salad','to taste','Salt and black pepper',9),
  ('Lemon herb salmon','4 (150 g)','Salmon fillets',1),('Lemon herb salmon','1','Lemon, sliced',2),('Lemon herb salmon','2 tbsp','Olive oil',3),('Lemon herb salmon','2 cloves','Garlic, minced',4),('Lemon herb salmon','1 tbsp','Chopped dill',5),('Lemon herb salmon','1 tbsp','Chopped parsley',6),('Lemon herb salmon','to taste','Salt and black pepper',7),
  ('The perfect avocado toast','2 thick slices','Sourdough bread',1),('The perfect avocado toast','1 large','Ripe avocado',2),('The perfect avocado toast','1 tsp','Lemon juice',3),('The perfect avocado toast','2','Eggs',4),('The perfect avocado toast','1 tsp','Olive oil',5),('The perfect avocado toast','to taste','Chili flakes, salt and pepper',6),
  ('Sunday morning pancakes','200 g','All-purpose flour',1),('Sunday morning pancakes','2 tbsp','Sugar',2),('Sunday morning pancakes','2 tsp','Baking powder',3),('Sunday morning pancakes','1/2 tsp','Baking soda',4),('Sunday morning pancakes','250 ml','Buttermilk',5),('Sunday morning pancakes','1','Egg',6),('Sunday morning pancakes','30 g','Melted butter',7),('Sunday morning pancakes','to serve','Maple syrup and berries',8),
  ('Roasted tomato soup','1 kg','Ripe tomatoes, halved',1),('Roasted tomato soup','1','Yellow onion, cut into wedges',2),('Roasted tomato soup','4 cloves','Garlic, peeled',3),('Roasted tomato soup','2 tbsp','Olive oil',4),('Roasted tomato soup','500 ml','Vegetable stock',5),('Roasted tomato soup','small handful','Fresh basil',6),('Roasted tomato soup','60 ml','Cream (optional)',7),('Roasted tomato soup','to taste','Salt and black pepper',8),
  ('Brown butter cookies','170 g','Unsalted butter',1),('Brown butter cookies','150 g','Light brown sugar',2),('Brown butter cookies','75 g','Granulated sugar',3),('Brown butter cookies','1','Large egg',4),('Brown butter cookies','1 tsp','Vanilla extract',5),('Brown butter cookies','220 g','All-purpose flour',6),('Brown butter cookies','1/2 tsp','Baking soda',7),('Brown butter cookies','150 g','Dark chocolate chunks',8),('Brown butter cookies','1/2 tsp','Fine salt',9),
  ('Garden lunch bowl','150 g','Quinoa, rinsed',1),('Garden lunch bowl','1','Courgette, diced',2),('Garden lunch bowl','1','Red pepper, diced',3),('Garden lunch bowl','100 g','Cherry tomatoes, halved',4),('Garden lunch bowl','50 g','Baby spinach',5),('Garden lunch bowl','1','Lemon, juiced',6),('Garden lunch bowl','2 tbsp','Olive oil',7),('Garden lunch bowl','40 g','Crumbled feta',8),('Garden lunch bowl','to taste','Salt and black pepper',9),
  ('Creamy spring rigatoni','350 g','Rigatoni pasta',1),('Creamy spring rigatoni','150 g','Asparagus, cut into pieces',2),('Creamy spring rigatoni','100 g','Frozen peas',3),('Creamy spring rigatoni','150 ml','Light cream',4),('Creamy spring rigatoni','40 g','Grated Parmesan',5),('Creamy spring rigatoni','1','Lemon, zest and juice',6),('Creamy spring rigatoni','1 tbsp','Olive oil',7),('Creamy spring rigatoni','to taste','Salt and black pepper',8)
)
INSERT INTO Ingredients (recipe_id, amount, name, sort_order)
SELECT r.id, seed.amount, seed.name, seed.sort_order FROM seed
JOIN Recipes r ON r.title = seed.title
JOIN Users u ON u.id = r.user_id AND u.username IN ('emma_wilson', 'sofia_chen', 'james_oliver');

WITH seed(title, step_number, description) AS (VALUES
  ('Lemon ricotta pasta',1,'Boil the rigatoni in well-salted water until al dente. Add peas for the final 2 minutes, reserve a mug of pasta water, then drain.'),('Lemon ricotta pasta',2,'Whisk ricotta, lemon zest and juice, olive oil and Parmesan in a large bowl. Season with salt and black pepper.'),('Lemon ricotta pasta',3,'Toss the hot pasta, peas and spinach with the ricotta mixture. Add pasta water a splash at a time until the sauce turns silky.'),('Lemon ricotta pasta',4,'Serve with torn basil, extra Parmesan and lemon zest.'),
  ('Mediterranean chickpea salad',1,'Whisk the olive oil, lemon juice, salt and pepper to make a simple dressing.'),('Mediterranean chickpea salad',2,'Combine chickpeas, cucumber, tomatoes, red onion and parsley in a large bowl.'),('Mediterranean chickpea salad',3,'Pour over the dressing and toss well. Fold in the feta and serve, or chill briefly for a colder salad.'),
  ('Lemon herb salmon',1,'Heat the oven to 200°C (400°F). Put the salmon in a lined baking dish and season with salt and pepper.'),('Lemon herb salmon',2,'Mix olive oil, garlic, dill, parsley and lemon juice. Spoon over the fillets and place lemon slices alongside.'),('Lemon herb salmon',3,'Roast for 12–15 minutes, until the salmon flakes easily and is cooked through. Spoon the pan juices over to serve.'),
  ('The perfect avocado toast',1,'Toast the sourdough until crisp and golden.'),('The perfect avocado toast',2,'Fry the eggs in olive oil to your liking. Mash the avocado with lemon juice, salt and pepper.'),('The perfect avocado toast',3,'Spread avocado over the toast, add an egg to each slice and finish with chili flakes.'),
  ('Sunday morning pancakes',1,'Whisk flour, sugar, baking powder and baking soda in a bowl. In another bowl whisk buttermilk, egg and melted butter.'),('Sunday morning pancakes',2,'Stir wet ingredients into dry just until combined; a few small lumps help keep pancakes tender.'),('Sunday morning pancakes',3,'Cook small ladles of batter on a lightly buttered skillet over medium heat. Flip when bubbles appear and cook until golden.'),('Sunday morning pancakes',4,'Serve warm with maple syrup and berries.'),
  ('Roasted tomato soup',1,'Heat the oven to 220°C (425°F). Arrange tomatoes, onion and garlic on a tray, drizzle with olive oil and season.'),('Roasted tomato soup',2,'Roast for 30–35 minutes until soft and browned at the edges.'),('Roasted tomato soup',3,'Transfer the vegetables and their juices to a pot, add stock and simmer for 5 minutes.'),('Roasted tomato soup',4,'Blend until smooth. Stir in basil and optional cream, then adjust seasoning before serving.'),
  ('Brown butter cookies',1,'Melt butter in a saucepan, swirling until golden and nutty. Pour into a bowl and cool for 10 minutes.'),('Brown butter cookies',2,'Whisk brown and granulated sugars into the butter. Mix in egg and vanilla, then fold in flour, baking soda and salt.'),('Brown butter cookies',3,'Fold in chocolate chunks and chill the dough for 30 minutes. Heat oven to 180°C (350°F).'),('Brown butter cookies',4,'Scoop onto lined trays with room to spread. Bake 10–12 minutes until the edges are golden and centers remain soft.'),('Brown butter cookies',5,'Cool on the tray for 5 minutes before moving to a rack.'),
  ('Garden lunch bowl',1,'Cook quinoa in lightly salted water according to its packet directions; fluff with a fork.'),('Garden lunch bowl',2,'Toss courgette and pepper with half the oil, season and roast at 220°C (425°F) for 15 minutes.'),('Garden lunch bowl',3,'Whisk lemon juice with remaining oil, salt and pepper. Divide quinoa and spinach between bowls.'),('Garden lunch bowl',4,'Top with roasted vegetables, tomatoes and feta. Drizzle with lemon dressing.'),
  ('Creamy spring rigatoni',1,'Boil the rigatoni in salted water until nearly al dente. Add asparagus for the final 3 minutes and peas for the final minute; reserve pasta water and drain.'),('Creamy spring rigatoni',2,'Warm the cream in the pasta pot with lemon zest, Parmesan and black pepper.'),('Creamy spring rigatoni',3,'Add pasta and vegetables, tossing with a splash of pasta water until glossy. Stir in lemon juice.'),('Creamy spring rigatoni',4,'Serve immediately with extra Parmesan and freshly ground pepper.')
)
INSERT INTO Instructions (recipe_id, step_number, description)
SELECT r.id, seed.step_number, seed.description FROM seed
JOIN Recipes r ON r.title = seed.title
JOIN Users u ON u.id = r.user_id AND u.username IN ('emma_wilson', 'sofia_chen', 'james_oliver');
