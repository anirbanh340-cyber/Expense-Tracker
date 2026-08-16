const crypto = require("crypto");
const { createPasswordHash, verifyPassword, hashToken } = require("./utils/crypto");
const User = require("./models/User");
const Session = require("./models/Session");

const SESSION_COOKIE = "expense_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function createToken() {
  return crypto.randomBytes(32).toString("hex");
}


function parseCookies(req) {
  const header = req.headers.cookie || "";
  return header.split(";").reduce((cookies, part) => {
    const index = part.indexOf("=");
    if (index === -1) return cookies;
    const key = part.slice(0, index).trim();
    const value = decodeURIComponent(part.slice(index + 1).trim());
    cookies[key] = value;
    return cookies;
  }, {});
}

function setSessionCookie(res, token, expiresAt) {
  const maxAge = Math.max(0, expiresAt.getTime() - Date.now());
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Max-Age=${Math.floor(maxAge / 1000)}; Path=/; HttpOnly; SameSite=Lax${secure}`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`
  );
}

async function createSession(userId) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await Session.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt,
  });
  return { token, expiresAt };
}

async function requireAuth(req, res, next) {
  try {
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE];

    if (!token) {
      return res.status(401).json({ message: "Please log in to continue" });
    }

    const session = await Session.findOne({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    }).populate("user");

    if (!session || !session.user) {
      clearSessionCookie(res);
      return res.status(401).json({ message: "Your session has expired. Please log in again." });
    }

    req.session = session;
    req.user = session.user;
    next();
  } catch (err) {
    res.status(500).json({ message: "Authentication failed" });
  }
}

module.exports = {
  SESSION_COOKIE,
  createPasswordHash,
  verifyPassword,
  createSession,
  hashToken,
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
};
