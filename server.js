const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { DatabaseSync } = require("node:sqlite");
const { createApiHandler } = require("./api");

const appRoot = __dirname;
const envFile = path.join(appRoot, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    const value = match[2].replace(/^(\"|')(.*)\1$/, "$2");
    process.env[match[1]] = value;
  }
}
const databaseDirectory = path.join(appRoot, "database");
const databasePath = path.join(databaseDirectory, "foodie.sqlite");
const schemaPath = path.join(databaseDirectory, "schema.sql");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32);
const scrypt = promisify(crypto.scrypt);

fs.mkdirSync(databaseDirectory, { recursive: true });
const database = new DatabaseSync(databasePath);
database.exec(fs.readFileSync(schemaPath, "utf8"));
const recipeColumns = database.prepare("PRAGMA table_info(Recipes)").all();
if (!recipeColumns.some((column) => column.name === "tip")) {
  database.exec("ALTER TABLE Recipes ADD COLUMN tip TEXT NOT NULL DEFAULT ''");
}
const userColumns = database.prepare("PRAGMA table_info(Users)").all();
if (!userColumns.some((column) => column.name === "role")) {
  database.exec("ALTER TABLE Users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
}
database.exec("PRAGMA journal_mode = WAL;");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
};

const json = (response, status, data, headers = {}) => {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end(JSON.stringify(data));
};

const readJson = (request) =>
  new Promise((resolve, reject) => {
    let body = "";
    let tooLarge = false;
    request.on("data", (chunk) => {
      if (tooLarge) return;
      if (Buffer.byteLength(body) + chunk.length > 1024 * 1024) tooLarge = true;
      else body += chunk;
    });
    request.on("end", () => {
      if (tooLarge) {
        reject(new Error("Request body is too large."));
        return;
      }
      try {
        const value = JSON.parse(body || "{}");
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
        resolve(value);
      } catch {
        reject(new Error("Request body must be a JSON object."));
      }
    });
    request.on("error", reject);
  });

const makePasswordHash = async (password) => {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
};

const checkPassword = async (password, storedHash) => {
  const [algorithm, saltText, hashText] = String(storedHash).split("$");
  if (algorithm !== "scrypt" || !saltText || !hashText) return false;
  const salt = Buffer.from(saltText, "base64url");
  const expected = Buffer.from(hashText, "base64url");
  const actual = await scrypt(password, salt, expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const makeSessionCookie = (userId, remember, request) => {
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  const persistence = remember ? `; Max-Age=${maxAge}` : "";
  const payload = Buffer.from(JSON.stringify({
    userId,
    expiresAt: Date.now() + maxAge * 1000,
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  const secure = request.socket.encrypted ? "; Secure" : "";
  return `foodie_session=${payload}.${signature}; HttpOnly; SameSite=Lax; Path=/${persistence}${secure}`;
};

const clearSessionCookie = (request) =>
  `foodie_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${request.socket.encrypted ? "; Secure" : ""}`;

const getSessionUser = (request) => {
  const cookieHeader = request.headers.cookie || "";
  const token = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("foodie_session="))
    ?.slice("foodie_session=".length);
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator < 1) return null;
  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest();
  let supplied;
  try {
    supplied = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!Number.isInteger(session.userId) || session.expiresAt <= Date.now()) return null;
    return database.prepare("SELECT id, full_name, username, email, role FROM Users WHERE id = ?").get(session.userId) || null;
  } catch {
    return null;
  }
};

const createUsername = (fullName) => {
  const base = fullName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "foodie";
  let username = base;
  let suffix = 1;
  const exists = database.prepare("SELECT 1 FROM Users WHERE username = ?");
  while (exists.get(username)) username = `${base}_${suffix++}`;
  return username;
};

const handleAuth = async (request, response, pathname) => {
  if (request.method !== "POST") {
    json(response, 405, { error: "Method not allowed." }, { Allow: "POST" });
    return;
  }

  let input;
  try {
    input = await readJson(request);
  } catch (error) {
    json(response, 400, { error: error.message });
    return;
  }

  if (pathname === "/api/auth/register" && input.accepted_terms !== true) {
    json(response, 400, { error: "Agree to the Terms of use and Privacy policy to continue." });
    return;
  }

  if (pathname === "/api/auth/register") {
    const fullName = typeof input.full_name === "string" ? input.full_name.trim() : "";
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";

    if (!fullName || !email || !password) {
      json(response, 400, { error: "Complete all required fields." });
      return;
    }
    if (fullName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      json(response, 400, { error: "Enter a valid name and email address." });
      return;
    }
    if (password.length < 8 || !/\d/.test(password)) {
      json(response, 400, { error: "Use at least 8 characters and include a number." });
      return;
    }
    if (database.prepare("SELECT 1 FROM Users WHERE email = ? COLLATE NOCASE").get(email)) {
      json(response, 409, { error: "An account with this email address already exists." });
      return;
    }

    const passwordHash = await makePasswordHash(password);
    const username = createUsername(fullName);
    try {
      database.prepare(`
        INSERT INTO Users (full_name, username, email, password_hash)
        VALUES (?, ?, ?, ?)
      `).run(fullName, username, email, passwordHash);
    } catch (error) {
      if (error.code === "ERR_SQLITE_CONSTRAINT_UNIQUE") {
        json(response, 409, { error: "An account with this email address already exists." });
        return;
      }
      throw error;
    }

    json(response, 201, { message: "Account created." });
    return;
  }

  if (pathname === "/api/auth/login") {
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (!email || !password) {
      json(response, 400, { error: "Enter your email address and password." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      json(response, 400, { error: "Enter a valid email address." });
      return;
    }

    const user = database.prepare(`
      SELECT id, full_name, username, email, password_hash, role
      FROM Users WHERE email = ? COLLATE NOCASE
    `).get(email);
    const valid = user && await checkPassword(password, user.password_hash);
    if (!valid) {
      json(response, 401, { error: "The email address or password is incorrect." });
      return;
    }

    const { password_hash, ...publicUser } = user;
    json(response, 200, { user: publicUser }, {
      "Set-Cookie": makeSessionCookie(user.id, input.remember === true, request),
    });
    return;
  }

  if (pathname === "/api/auth/forgot-password") {
    json(response, 501, { error: "Password reset delivery is not configured for this project." });
    return;
  }

  json(response, 404, { error: "Not found." });
};

const handleDataApi = createApiHandler({ database, getSessionUser, json });

const serveStatic = (request, response, pathname) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname);
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }
  if (relativePath === "/") relativePath = "/index.html";

  const filePath = path.resolve(appRoot, `.${relativePath}`);
  if (!filePath.startsWith(`${appRoot}${path.sep}`) || [__filename, path.join(appRoot, "api.js")].includes(filePath) || filePath.startsWith(databaseDirectory + path.sep)) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  const contentType = mimeTypes[path.extname(filePath).toLowerCase()];
  if (!contentType || ["package.json", ".env"].includes(path.basename(filePath))) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      response.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    response.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : content);
  });
};

const server = http.createServer(async (request, response) => {
  const pathname = new URL(request.url, `http://${request.headers.host || "localhost"}`).pathname;
  try {
    if (pathname === "/api/auth/me" && request.method === "GET") {
      const user = getSessionUser(request);
      if (!user) {
        json(response, 401, { error: "You are not signed in." });
        return;
      }
      json(response, 200, { user }, { "Cache-Control": "no-store" });
      return;
    }
    if (pathname === "/api/auth/logout" && request.method === "POST") {
      json(response, 200, { message: "Signed out." }, {
        "Set-Cookie": clearSessionCookie(request),
      });
      return;
    }
    if (pathname.startsWith("/api/auth/")) {
      await handleAuth(request, response, pathname);
      return;
    }
    if (pathname.startsWith("/api/")) {
      const handled = await handleDataApi(request, response, new URL(request.url, `http://${request.headers.host || "localhost"}`));
      if (handled) return;
      json(response, 404, { error: "API endpoint not found." });
      return;
    }
    serveStatic(request, response, pathname);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) json(response, 500, { error: "A server error occurred." });
    else response.destroy();
  }
});

server.listen(port, host, () => {
  console.log(`Foodie is running at http://${host}:${port}`);
  console.log(`SQLite database: ${databasePath}`);
});

const close = () => {
  server.close(() => {
    database.close();
    process.exit(0);
  });
};
process.on("SIGINT", close);
process.on("SIGTERM", close);
