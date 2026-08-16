const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Session = require("../models/Session");
const {
  createPasswordHash,
  verifyPassword,
  createSession,
  hashToken,
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
} = require("../auth");

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
  };
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 8 && password.length <= 128;
}

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ message: "Name must be between 2 and 80 characters" });
    }
    if (!validEmail(cleanEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    if (!validPassword(password)) {
      return res.status(400).json({ message: "Password must be between 8 and 128 characters" });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: "An account with that email already exists" });
    }

    const { passwordHash, passwordSalt } = await createPasswordHash(password);
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      passwordSalt,
    });

    const session = await createSession(user._id);
    setSessionCookie(res, session.token, session.expiresAt);
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ message: "Could not create account" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!cleanEmail || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const session = await createSession(user._id);
    setSessionCookie(res, session.token, session.expiresAt);
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: "Could not log in" });
  }
});

router.post("/logout", requireAuth, async (req, res) => {
  await Session.deleteOne({ _id: req.session._id });
  clearSessionCookie(res);
  res.json({ message: "Logged out successfully" });
});

router.post("/logout-all", requireAuth, async (req, res) => {
  await Session.deleteMany({ user: req.user._id });
  clearSessionCookie(res);
  res.json({ message: "All sessions have been logged out" });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

module.exports = router;
