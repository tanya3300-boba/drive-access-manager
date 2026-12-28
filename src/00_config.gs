/**
 * Role-based access sync for a shared drive.
 *
 * - Only people listed in 人員名單 are managed. Anyone else is never touched.
 * - Only folders are managed. Sharing on individual files is left alone,
 *   except for the "additive" files in 設定, which can only gain access.
 * - Editing the sheet changes nothing until a person reviews and confirms.
 *
 * Order of operations, so nobody is locked out halfway through:
 *   0. Sync the folder list
 *   1. Additive files: re-grant access that is currently inherited
 *   2. Each folder: grant or adjust, then restrict, then remove
 */

const SHEET = {
  people: '人員名單', folders: '資料夾權限', levels: '層級說明',
  exceptions: '個別例外', settings: '設定', log: '執行紀錄',
};
// 資料夾上的「編輯」一律給「內容管理員」（fileOrganizer），不是「協作者」（writer）
const ROLE_MAP = { '編輯': 'fileOrganizer', '內容管理員': 'fileOrganizer', '加註': 'commenter', '檢視': 'reader', '無': null };
const ROLE_LABEL = { writer: '協作者', commenter: '加註', reader: '檢視', fileOrganizer: '內容管理員', organizer: '管理員' };
const RANK = { reader: 1, commenter: 2, writer: 3, fileOrganizer: 4, organizer: 5 };
const FIRST_LEVEL_COL = 6;   // 資料夾權限：G 欄（0-based 6）開始是層級欄
// 新頂層資料夾的預設權限（依層級順序，每層 [本組, 他組]）：同一般組別資料夾
const NEW_FOLDER_DEFAULT = {
  'L0': ['編輯', '編輯'], 'L1': ['編輯', '編輯'], 'L2': ['編輯', '檢視'],
  'L3': ['編輯', '檢視'], 'L4': ['檢視', '無'], 'L5': ['無', '無'],
};
const LEVEL_CODE = /^L\d+$/;
