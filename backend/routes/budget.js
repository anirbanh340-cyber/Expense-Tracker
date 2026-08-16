const express = require("express");
const router = express.Router();
const Budget = require("../models/Budget");

function isValidMonth(month) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

function getMonth(value) {
  const month = String(value || "");
  return isValidMonth(month) ? month : null;
}

router.get("/", async (req, res) => {
  try {
    const month = getMonth(req.query.month);
    if (!month) return res.status(400).json({ message: "A valid month (YYYY-MM) is required" });

    const budget = await Budget.findOne({ user: req.user._id, month });
    res.json({ month, amount: budget?.amount || 0 });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch budget" });
  }
});

router.put("/", async (req, res) => {
  try {
    const month = getMonth(req.body.month);
    const amount = Number(req.body.amount);

    if (!month) return res.status(400).json({ message: "A valid month (YYYY-MM) is required" });
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({ message: "Please provide a valid budget amount" });
    }

    const budget = await Budget.findOneAndUpdate(
      { user: req.user._id, month },
      { user: req.user._id, month, amount },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json(budget);
  } catch (err) {
    res.status(400).json({ message: "Failed to update budget" });
  }
});

module.exports = router;
