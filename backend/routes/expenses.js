const express = require("express");
const router = express.Router();
const Expense = require("../models/Expense");

const CATEGORIES = ["Food", "Travel", "Cinema", "Study", "Bills", "Shopping", "Other"];
function validDate(date) { return /^\d{4}-\d{2}-\d{2}$/.test(String(date || "")) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)); }
function validCategory(category) { return CATEGORIES.includes(category); }

function validMonth(month) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

function addMonthFilter(filter, month) {
  if (month && validMonth(month)) {
    filter.date = { $gte: `${month}-01`, $lt: `${nextMonth(month)}-01` };
  }
}

function nextMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

router.get("/", async (req, res) => {
  try {
    const { search, category, sort, month } = req.query;
    const filter = { user: req.user._id };
    addMonthFilter(filter, month);

    if (search) filter.title = { $regex: String(search).slice(0, 80), $options: "i" };
    if (category && category !== "All") filter.category = category;

    let sortOption = { date: -1, createdAt: -1 };
    if (sort === "amountAsc") sortOption = { amount: 1 };
    if (sort === "amountDesc") sortOption = { amount: -1 };
    if (sort === "dateAsc") sortOption = { date: 1 };
    if (sort === "dateDesc") sortOption = { date: -1 };

    const expenses = await Expense.find(filter).sort(sortOption);
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch expenses" });
  }
});

router.get("/stats", async (req, res) => {
  try {
    const filter = { user: req.user._id };
    addMonthFilter(filter, req.query.month);
    const expenses = await Expense.find(filter);

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    const transactionCount = expenses.length;
    const categoryTotals = {};

    for (const e of expenses) {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    }

    let topCategory = "None";
    let max = 0;
    for (const cat in categoryTotals) {
      if (categoryTotals[cat] > max) {
        max = categoryTotals[cat];
        topCategory = cat;
      }
    }

    res.json({ total, transactionCount, topCategory, categoryTotals });
  } catch (err) {
    res.status(500).json({ message: "Failed to compute stats" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;
    const cleanTitle = String(title || "").trim();
    const numericAmount = Number(amount);

    if (!cleanTitle || !validDate(date) || !validCategory(category) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: "Title, date and a valid amount are required" });
    }

    const expense = new Expense({
      user: req.user._id,
      title: cleanTitle,
      amount: numericAmount,
      category,
      date,
      notes: String(notes || "").trim().slice(0, 300),
    });
    const saved = await expense.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: "Failed to create expense" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { title, amount, category, date, notes } = req.body;
    const numericAmount = Number(amount);
    if (!title || !validDate(date) || !validCategory(category) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: "Title, date and a valid amount are required" });
    }

    const updated = await Expense.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      {
        title: String(title).trim(),
        amount: numericAmount,
        category,
        date,
        notes: String(notes || "").trim().slice(0, 300),
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: "Expense not found" });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: "Failed to update expense" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Expense.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: "Expense not found" });
    res.json({ message: "Expense deleted", id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete expense" });
  }
});

module.exports = router;
