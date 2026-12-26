import { AppLanguage, CustomLabel } from '../types';

export interface UIStrings {
  appName: string;
  offlineReady: string;
  offlineMode: string;
  localOnly: string;
  poweredBy: string;

  // Nav
  navHome: string;
  navHistory: string;
  navClose: string;
  navSettings: string;
  addEntry: string;

  // Common
  today: string;
  yesterday: string;
  backToToday: string;
  dakhal: string;
  dakhalSub: string;
  account: string;
  accountSub: string;
  save: string;
  cancel: string;
  clear: string;
  close: string;
  edit: string;
  delete: string;
  manage: string;
  confirm: string;
  note: string;
  date: string;
  time: string;
  all: string;
  open: string;
  closed: string;
  matched: string;
  over: string;
  short: string;
  mismatch: string;

  // Home
  totalBalance: string;
  combinedHint: string;
  dakhalAmount: string;
  accountAmount: string;
  wentOutToday: string;
  wentOutDay: string;
  dakhalGotToday: string;
  dakhalGotDay: string;
  accountGotToday: string;
  accountGotDay: string;
  internalTransfers: string;
  moneyIn: string;
  moneyOut: string;
  transfer: string;
  whatsappReport: string;
  labelsTitle: string;
  totalGone: string;
  ofOutflow: string;
  entriesLabel: string;
  todayEntries: string;
  dayEntries: string;
  noEntriesYet: string;
  noEntriesHint: string;
  noLabelEntries: string;
  tapAgainToClear: string;
  confirmOpeningTitle: string;
  confirmOpeningInitial: string;
  confirmAsIs: string;
  adjustOpening: string;
  closeDayLink: string;
  viewClosingLink: string;
  dayOpenStatus: string;
  dayClosedMatched: string;
  dayClosedMismatch: string;
  dayClosedEdited: string;

  // Entry Modal
  newEntry: string;
  editEntry: string;
  amountPlaceholder: string;
  walletLabel: string;
  directionLabel: string;
  depositHint: string;
  withdrawHint: string;
  transferNoteHint: string;
  labelOptional: string;
  newLabelBtn: string;
  whereFromLabel: string;
  whereFromPlaceholder: string;
  whereToLabel: string;
  whereToPlaceholder: string;
  transferDescPlaceholder: string;
  changeDateTime: string;
  hideDateTime: string;
  saveMoneyIn: string;
  saveMoneyOut: string;
  saveTransfer: string;
  saveChanges: string;
  saving: string;
  auditReasonPlaceholder: string;
  editHistory: string;
  closedDayAuditWarn: string;
  enterValidAmount: string;
  confirmDelete: string;
  tapToChangeLabelName: string;

  // History
  historyTitle: string;
  quick: string;
  exactDay: string;
  customRange: string;
  thisWeek: string;
  thisMonth: string;
  thisYear: string;
  allTime: string;
  startDate: string;
  endDate: string;
  allWallets: string;
  dakhalOnly: string;
  accountOnly: string;
  filterByLabel: string;
  totalMoneyIn: string;
  totalMoneyOut: string;
  netChange: string;
  labelHighlightTotal: string;
  mismatchDays: string;
  noMismatches: string;
  dailyAudit: string;
  entriesTab: string;
  allMonths: string;
  noRecordsRange: string;
  noRecordsHint: string;
  noMatchingEntries: string;
  closingCol: string;
  sendReport: string;

  // Close Day
  closeDayTitle: string;
  closeDaySub: string;
  step1Opening: string;
  confirmed: string;
  pending: string;
  dakhalOpen: string;
  accountOpen: string;
  step2Closing: string;
  dakhalCheck: string;
  accountCheck: string;
  useExpected: string;
  openingBalance: string;
  expectedClosing: string;
  actualDakhalPrompt: string;
  actualAccountPrompt: string;
  actualDakhalPlaceholder: string;
  actualAccountPlaceholder: string;
  closingNotePlaceholder: string;
  closeAndLockBtn: string;
  updateClosingBtn: string;
  dayClosedLocked: string;
  reverify: string;
  postCloseTitle: string;
  postCloseDesc: string;
  expectedCol: string;
  actualCol: string;
  differenceCol: string;
  shareOnWhatsApp: string;

  // Settings
  settingsTitle: string;
  settingsSub: string;
  languageSection: string;
  languageSub: string;
  whatsappSection: string;
  whatsappSub: string;
  addNumber: string;
  contactNamePlaceholder: string;
  phonePlaceholder: string;
  noContactsYet: string;
  sendTodayReport: string;
  customLabelsSection: string;
  customLabelsSub: string;
  englishNameLabel: string;
  urduNameLabel: string;
  backupSection: string;
  backupWhereHint: string;
  exportJsonBtn: string;
  exportCsvBtn: string;
  importJsonBtn: string;
  restoreText: string;
  copyBackupBtn: string;
  resetAllBtn: string;
  lastBackupLabel: string;
  neverBackedUp: string;
  howToRestoreTitle: string;
  aboutSub: string;
  offlineBadgeText: string;
}

const EN: UIStrings = {
  appName: 'DailyHisaab',
  offlineReady: 'Offline Ready',
  offlineMode: 'Offline Mode',
  localOnly: 'Saved Locally',
  poweredBy: 'Powered By',

  navHome: 'Home',
  navHistory: 'History',
  navClose: 'Close Day',
  navSettings: 'Settings',
  addEntry: 'Add',

  today: 'Today',
  yesterday: 'Yesterday',
  backToToday: 'Back to Today',
  dakhal: 'Dakhal',
  dakhalSub: 'Cash drawer',
  account: 'Account',
  accountSub: 'JazzCash',
  save: 'Save',
  cancel: 'Cancel',
  clear: 'Clear',
  close: 'Close',
  edit: 'Edit',
  delete: 'Delete',
  manage: 'Manage',
  confirm: 'Confirm',
  note: 'Note',
  date: 'Date',
  time: 'Time',
  all: 'All',
  open: 'Open',
  closed: 'Closed',
  matched: 'Matched',
  over: 'Over',
  short: 'Short',
  mismatch: 'Mismatch',

  totalBalance: 'Total Balance',
  combinedHint: 'Dakhal + Account',
  dakhalAmount: 'Dakhal Amount',
  accountAmount: 'Account Amount',
  wentOutToday: 'Total Went Out Today',
  wentOutDay: 'Total Went Out',
  dakhalGotToday: 'Dakhal Got Today',
  dakhalGotDay: 'Dakhal Got',
  accountGotToday: 'Account Got Today',
  accountGotDay: 'Account Got',
  internalTransfers: 'Internal Transfers',
  moneyIn: 'Money In',
  moneyOut: 'Money Out',
  transfer: 'Transfer',
  whatsappReport: 'WhatsApp',
  labelsTitle: 'Labels & Spending',
  totalGone: 'Total Gone',
  ofOutflow: 'of outflow',
  entriesLabel: 'entries',
  todayEntries: "Today's Entries",
  dayEntries: 'Entries',
  noEntriesYet: 'No entries yet',
  noEntriesHint: 'Tap Money In, Money Out, or Transfer above to start.',
  noLabelEntries: 'No outflows for this label',
  tapAgainToClear: 'Tap the label again to show all entries.',
  confirmOpeningTitle: 'Check morning opening balance',
  confirmOpeningInitial: 'First day — starting from Rs. 0',
  confirmAsIs: 'Confirm',
  adjustOpening: 'Change',
  closeDayLink: 'Close Day →',
  viewClosingLink: 'View Closing →',
  dayOpenStatus: 'Open Day',
  dayClosedMatched: 'Closed · Matched',
  dayClosedMismatch: 'Closed · Variance',
  dayClosedEdited: 'Closed · Edited',

  newEntry: 'New Entry',
  editEntry: 'Edit Entry',
  amountPlaceholder: '0',
  walletLabel: 'Wallet',
  directionLabel: 'Direction',
  depositHint: 'Cash to JazzCash',
  withdrawHint: 'JazzCash to Cash',
  transferNoteHint: 'Does not change Total Balance or Went Out.',
  labelOptional: 'Label (optional)',
  newLabelBtn: 'New',
  whereFromLabel: 'Note (where it came from)',
  whereFromPlaceholder: 'e.g. Cash sale, Customer payment',
  whereToLabel: 'Note (where it went)',
  whereToPlaceholder: 'e.g. Tea, Electricity bill, Stock',
  transferDescPlaceholder: 'e.g. Deposited cash to JazzCash',
  changeDateTime: 'Change Date/Time',
  hideDateTime: 'Hide Date/Time',
  saveMoneyIn: 'Save Money In',
  saveMoneyOut: 'Save Money Out',
  saveTransfer: 'Save Transfer',
  saveChanges: 'Save Changes',
  saving: 'Saving...',
  auditReasonPlaceholder: 'Reason for edit (optional)',
  editHistory: 'Edit history',
  closedDayAuditWarn: 'Closed day: this edit will be saved in audit history.',
  enterValidAmount: 'Please enter an amount greater than 0.',
  confirmDelete: 'Confirm Delete',
  tapToChangeLabelName: 'Add Urdu/Roman Urdu name (optional)',

  historyTitle: 'History',
  quick: 'Quick',
  exactDay: 'One Day',
  customRange: 'Range',
  thisWeek: 'Week',
  thisMonth: 'Month',
  thisYear: 'Year',
  allTime: 'All',
  startDate: 'Start Date',
  endDate: 'End Date',
  allWallets: 'All',
  dakhalOnly: 'Dakhal',
  accountOnly: 'Account',
  filterByLabel: 'Filter by Label',
  totalMoneyIn: 'Money In',
  totalMoneyOut: 'Money Out',
  netChange: 'Net Change',
  labelHighlightTotal: 'Selected Label Total',
  mismatchDays: 'closing mismatch',
  noMismatches: '0 closing mismatches',
  dailyAudit: 'Days',
  entriesTab: 'Entries',
  allMonths: 'All Months',
  noRecordsRange: 'No records in this period',
  noRecordsHint: 'Pick another date range or clear filters.',
  noMatchingEntries: 'No matching entries',
  closingCol: 'Closing',
  sendReport: 'WhatsApp Report',

  closeDayTitle: 'Close Day',
  closeDaySub: 'Count cash & check balance',
  step1Opening: '1. Morning Opening',
  confirmed: 'Confirmed',
  pending: 'Check Needed',
  dakhalOpen: 'Dakhal Open',
  accountOpen: 'Account Open',
  step2Closing: '2. Count & Close',
  dakhalCheck: 'Dakhal (Drawer)',
  accountCheck: 'Account (JazzCash)',
  useExpected: 'Same as expected',
  openingBalance: 'Opening',
  expectedClosing: 'Expected',
  actualDakhalPrompt: 'Counted cash in Dakhal',
  actualAccountPrompt: 'Balance shown in Account',
  actualDakhalPlaceholder: 'Enter counted cash',
  actualAccountPlaceholder: 'Enter JazzCash balance',
  closingNotePlaceholder: 'Closing note (optional)',
  closeAndLockBtn: 'Close & Lock Day',
  updateClosingBtn: 'Update Closing',
  dayClosedLocked: 'Day Closed & Locked',
  reverify: 'Re-check',
  postCloseTitle: 'Entries changed after closing',
  postCloseDesc: 'Please re-check your counts against the updated expected balance.',
  expectedCol: 'Expected',
  actualCol: 'Counted',
  differenceCol: 'Difference',
  shareOnWhatsApp: 'Send Closing on WhatsApp',

  settingsTitle: 'Settings',
  settingsSub: 'Language, WhatsApp, Labels & Backup',
  languageSection: 'App Language',
  languageSub: 'Switch between English and Roman Urdu anytime.',
  whatsappSection: 'WhatsApp Numbers',
  whatsappSub: 'Save numbers to send daily closing & history reports in 1 tap.',
  addNumber: 'Add Number',
  contactNamePlaceholder: 'Name (e.g. Owner, Brother)',
  phonePlaceholder: '0300 1234567',
  noContactsYet: 'No WhatsApp numbers saved yet. Add a number to send reports faster.',
  sendTodayReport: 'Send Today Report',
  customLabelsSection: 'Custom Labels',
  customLabelsSub: 'Used on Money Out. Add English and Roman Urdu / Urdu names.',
  englishNameLabel: 'English Name',
  urduNameLabel: 'Roman Urdu / Urdu Name (optional)',
  backupSection: 'Backup & Restore',
  backupWhereHint:
    'Exported files save to your device Downloads folder (or share straight to Google Drive / WhatsApp so you never lose months of records).',
  exportJsonBtn: 'Save Full Backup (.json)',
  exportCsvBtn: 'Export Excel Sheet (.csv)',
  importJsonBtn: 'Restore Backup (.json)',
  restoreText: 'Import',
  copyBackupBtn: 'Copy Backup Text',
  resetAllBtn: 'Reset All Data',
  lastBackupLabel: 'Last backup',
  neverBackedUp: 'No backup yet — save one regularly!',
  howToRestoreTitle: 'How to find & restore later',
  aboutSub: 'Dakhal & Account Cashbook',
  offlineBadgeText: '100% offline · data stays only on your phone',
};

const UR_ROMAN: UIStrings = {
  appName: 'DailyHisaab',
  offlineReady: 'Offline Tayar',
  offlineMode: 'Offline Mode',
  localOnly: 'Phone Par Mehfooz',
  poweredBy: 'Powered By',

  navHome: 'Home',
  navHistory: 'Record',
  navClose: 'Din Band',
  navSettings: 'Settings',
  addEntry: 'Entry',

  today: 'Aaj',
  yesterday: 'Kal',
  backToToday: 'Aaj Par Wapas',
  dakhal: 'Dakhal',
  dakhalSub: 'Cash galla',
  account: 'Account',
  accountSub: 'JazzCash',
  save: 'Mehfooz',
  cancel: 'Cancel',
  clear: 'Saaf',
  close: 'Band',
  edit: 'Edit',
  delete: 'Delete',
  manage: 'Manage',
  confirm: 'Confirm',
  note: 'Tafseel',
  date: 'Tareekh',
  time: 'Waqt',
  all: 'Sab',
  open: 'Khula',
  closed: 'Band',
  matched: 'Barabar',
  over: 'Zyada',
  short: 'Kam',
  mismatch: 'Farq',

  totalBalance: 'Kul Balance',
  combinedHint: 'Dakhal + Account',
  dakhalAmount: 'Dakhal Raqam',
  accountAmount: 'Account Raqam',
  wentOutToday: 'Aaj Kul Gaya',
  wentOutDay: 'Kul Gaya',
  dakhalGotToday: 'Aaj Dakhal Aaya',
  dakhalGotDay: 'Dakhal Aaya',
  accountGotToday: 'Aaj Account Aaya',
  accountGotDay: 'Account Aaya',
  internalTransfers: 'Apas Mein Transfer',
  moneyIn: 'Paisa Aaya',
  moneyOut: 'Paisa Gaya',
  transfer: 'Transfer',
  whatsappReport: 'WhatsApp',
  labelsTitle: 'Labels aur Kharchay',
  totalGone: 'Kul Gaya',
  ofOutflow: 'kharch mein se',
  entriesLabel: 'entries',
  todayEntries: 'Aaj Ki Entries',
  dayEntries: 'Entries',
  noEntriesYet: 'Abhi koi entry nahi',
  noEntriesHint: 'Upar Paisa Aaya, Paisa Gaya, ya Transfer dabayein.',
  noLabelEntries: 'Is label mein koi kharch nahi',
  tapAgainToClear: 'Sab dekhne ke liye label dobara dabayein.',
  confirmOpeningTitle: 'Subah ka opening balance check karein',
  confirmOpeningInitial: 'Pehla din — Rs. 0 se shuru',
  confirmAsIs: 'Sahi Hai',
  adjustOpening: 'Tabdeel',
  closeDayLink: 'Din Band Karein →',
  viewClosingLink: 'Closing Dekhein →',
  dayOpenStatus: 'Din Khula Hai',
  dayClosedMatched: 'Band · Barabar',
  dayClosedMismatch: 'Band · Farq Hai',
  dayClosedEdited: 'Band · Edit Hua',

  newEntry: 'Nayi Entry',
  editEntry: 'Entry Edit Karein',
  amountPlaceholder: '0',
  walletLabel: 'Kahan?',
  directionLabel: 'Kis taraf?',
  depositHint: 'Cash → JazzCash',
  withdrawHint: 'JazzCash → Cash',
  transferNoteHint: 'Kul Balance aur Kul Gaya par koi farq nahi parta.',
  labelOptional: 'Label (ikhtiyari)',
  newLabelBtn: 'Naya',
  whereFromLabel: 'Tafseel (kahan se aaya)',
  whereFromPlaceholder: 'e.g. Naqad sale, Wasooli',
  whereToLabel: 'Tafseel (kahan gaya)',
  whereToPlaceholder: 'e.g. Chai, Bijli bill, Maal',
  transferDescPlaceholder: 'e.g. Cash JazzCash mein rakha',
  changeDateTime: 'Tareekh/Waqt Badlein',
  hideDateTime: 'Chhupayein',
  saveMoneyIn: 'Paisa Aaya Save',
  saveMoneyOut: 'Paisa Gaya Save',
  saveTransfer: 'Transfer Save',
  saveChanges: 'Save Karein',
  saving: 'Save ho raha...',
  auditReasonPlaceholder: 'Edit ki wajah (ikhtiyari)',
  editHistory: 'Edit record',
  closedDayAuditWarn: 'Ye din band tha: ye tabdeeli record mein mehfooz hogi.',
  enterValidAmount: '0 se zyada raqam likhein.',
  confirmDelete: 'Haan, Delete',
  tapToChangeLabelName: 'Urdu / Roman Urdu naam (ikhtiyari)',

  historyTitle: 'Record / History',
  quick: 'Jaldi',
  exactDay: 'Ek Din',
  customRange: 'Tareekh Tak',
  thisWeek: 'Hafta',
  thisMonth: 'Maheena',
  thisYear: 'Saal',
  allTime: 'Sab',
  startDate: 'Shuru Tareekh',
  endDate: 'Aakhir Tareekh',
  allWallets: 'Sab',
  dakhalOnly: 'Dakhal',
  accountOnly: 'Account',
  filterByLabel: 'Label Se Dekhein',
  totalMoneyIn: 'Kul Aaya',
  totalMoneyOut: 'Kul Gaya',
  netChange: 'Bachhat / Farq',
  labelHighlightTotal: 'Chune Label Ka Total',
  mismatchDays: 'din mein farq',
  noMismatches: 'Sab din barabar hain',
  dailyAudit: 'Din',
  entriesTab: 'Entries',
  allMonths: 'Sab Maheenay',
  noRecordsRange: 'Is arse mein koi record nahi',
  noRecordsHint: 'Doosri tareekh chunein ya filter saaf karein.',
  noMatchingEntries: 'Koi entry nahi mili',
  closingCol: 'Closing',
  sendReport: 'WhatsApp Report',

  closeDayTitle: 'Din Band Karein',
  closeDaySub: 'Cash ginein aur hisaab milayein',
  step1Opening: '1. Subah Ka Opening',
  confirmed: 'Confirm',
  pending: 'Check Karein',
  dakhalOpen: 'Dakhal Opening',
  accountOpen: 'Account Opening',
  step2Closing: '2. Ginti Aur Closing',
  dakhalCheck: 'Dakhal (Galla)',
  accountCheck: 'Account (JazzCash)',
  useExpected: 'Barabar dalein',
  openingBalance: 'Opening',
  expectedClosing: 'Hona Chahiye',
  actualDakhalPrompt: 'Dakhal mein gina hua cash',
  actualAccountPrompt: 'JazzCash ka asli balance',
  actualDakhalPlaceholder: 'Gina hua cash likhein',
  actualAccountPlaceholder: 'Account balance likhein',
  closingNotePlaceholder: 'Note (ikhtiyari)',
  closeAndLockBtn: 'Din Band Aur Lock Karein',
  updateClosingBtn: 'Closing Update Karein',
  dayClosedLocked: 'Din Band Aur Lock Hai',
  reverify: 'Dobara Check',
  postCloseTitle: 'Din band karne ke baad entry badli hai',
  postCloseDesc: 'Meherbani kar ke naye hisaab ke mutabiq dobara check karein.',
  expectedCol: 'Hona Chahiye',
  actualCol: 'Gina Hua',
  differenceCol: 'Farq',
  shareOnWhatsApp: 'WhatsApp Par Report Bhejein',

  settingsTitle: 'Settings',
  settingsSub: 'Zuban, WhatsApp, Labels aur Backup',
  languageSection: 'App Ki Zuban',
  languageSub: 'English ya Roman Urdu mein se kisi ko bhi chunein.',
  whatsappSection: 'WhatsApp Numbers',
  whatsappSub: 'Rozana hisaab aur report 1 click mein bhejne ke liye numbers save karein.',
  addNumber: 'Number Save Karein',
  contactNamePlaceholder: 'Naam (e.g. Malik, Bhai)',
  phonePlaceholder: '0300 1234567',
  noContactsYet: 'Abhi koi WhatsApp number save nahi. Number add karein taake 1 click mein report jayay.',
  sendTodayReport: 'Aaj Ki Report Bhejein',
  customLabelsSection: 'Custom Labels',
  customLabelsSub: 'Paisa Gaya ke liye labels. English aur Roman Urdu / Urdu naam rakhein.',
  englishNameLabel: 'English Naam',
  urduNameLabel: 'Roman Urdu / Urdu Naam (ikhtiyari)',
  backupSection: 'Backup Aur Restore',
  backupWhereHint:
    'Export file aap ke phone ke Downloads folder mein save hoti hai (ya seedha WhatsApp / Google Drive par save karein taake saalon ka data mehfooz rahay).',
  exportJsonBtn: 'Full Backup Save (.json)',
  exportCsvBtn: 'Excel Sheet Export (.csv)',
  importJsonBtn: 'Backup Restore (.json)',
  restoreText: 'Wapas Layein',
  copyBackupBtn: 'Backup Text Copy',
  resetAllBtn: 'Sara Data Reset',
  lastBackupLabel: 'Aakhri backup',
  neverBackedUp: 'Abhi koi backup nahi — zaroor save kar lein!',
  howToRestoreTitle: 'File kahan milti hai aur wapas kaise layein',
  aboutSub: 'Dakhal aur Account Cashbook',
  offlineBadgeText: '100% offline · data sirf aap ke phone par hai',
};

export function getStrings(lang: AppLanguage): UIStrings {
  return lang === 'ur_roman' ? UR_ROMAN : EN;
}

export function getLocalizedLabelName(
  label: Pick<CustomLabel, 'name' | 'urduName'>,
  lang: AppLanguage
): string {
  if (lang === 'ur_roman' && label.urduName?.trim()) {
    return label.urduName.trim();
  }
  return label.name;
}

export function getLabelDisplayByLang(
  name: string,
  urduName: string | null | undefined,
  lang: AppLanguage | 'ur'
): string {
  if ((lang === 'ur_roman' || lang === 'ur') && urduName?.trim()) {
    return urduName.trim();
  }
  return name;
}
