export const schema = `
CREATE TABLE IF NOT EXISTS categories (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE,
 is_default INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS expenses (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 amount_paise INTEGER NOT NULL CHECK(amount_paise > 0 AND amount_paise <= 9007199254740991),
 expense_date TEXT NOT NULL, category_id TEXT NOT NULL REFERENCES categories(id),
 source TEXT NOT NULL CHECK(source IN ('MANUAL','VOICE','IMAGE')),
 capture_id TEXT, source_item_key TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(capture_id, source_item_key)
);
CREATE INDEX IF NOT EXISTS expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS expenses_category_date ON expenses(category_id, expense_date);
CREATE TABLE IF NOT EXISTS monthly_budgets (
 id TEXT PRIMARY KEY, month_key TEXT NOT NULL UNIQUE,
 total_paise INTEGER NOT NULL CHECK(total_paise >= 0 AND total_paise <= 9007199254740991), created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS category_budgets (
 id TEXT PRIMARY KEY, monthly_budget_id TEXT NOT NULL REFERENCES monthly_budgets(id),
 category_id TEXT NOT NULL REFERENCES categories(id), amount_paise INTEGER NOT NULL CHECK(amount_paise >= 0 AND amount_paise <= 9007199254740991),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(monthly_budget_id, category_id)
);
CREATE TABLE IF NOT EXISTS image_scans (
 id TEXT PRIMARY KEY, image_sha256 TEXT NOT NULL, capture_id TEXT NOT NULL UNIQUE, confirmed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS image_scans_hash ON image_scans(image_sha256);
`;
