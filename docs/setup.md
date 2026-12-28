# Setup

Use an account that manages the shared drive, and try it on a test drive first.

1. Create an empty Google Sheet and open **Extensions → Apps Script**.
2. Copy every file in `src/` into the project, or use [clasp](https://github.com/google/clasp) with `.clasp.json.example`.
3. If you copied the files by hand, add **Drive API v3** under **Services**.
4. Reload the sheet, then choose **權限管理 → 建立表格範本** to create the tabs.
5. Fill in the tabs:

| Tab | Contents |
|---|---|
| 設定 | Root folder ID, protected accounts, additive file IDs |
| 層級說明 | Level codes `L0`, `L1`, … in the same order as the folder columns |
| 資料夾權限 | One row per folder: ID, owning team, restricted or not, and roles per level (own team, other teams) |
| 人員名單 | Name, email, team, level, status `啟用` (active) or `停用` (inactive) |
| 個別例外 | Email, folder code, role |

Roles: `編輯` (content manager), `加註` (commenter), `檢視` (viewer), `無` (none).

6. Choose **只預覽，不套用** and check the log. Then choose **套用權限變更**.

Keep the live sheet private: it lists emails and shows where confidential folders are.
