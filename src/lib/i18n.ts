export type Locale = "en" | "id";

export interface Messages {
  // Auth / Login
  personalNas: string;
  signInTitle: string;
  signInSubtitle: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  signInBtn: string;
  checkingBtn: string;
  signInFailed: string;
  serverUnreachable: string;
  // TopBar & Sidebar
  searchPlaceholder: string;
  listView: string;
  gridView: string;
  signOut: string;
  newBtn: string;
  newFolder: string;
  newTextFile: string;
  textFileNameLabel: string;
  textFileNamePlaceholder: string;
  editBtn: string;
  saveChangesBtn: string;
  savingBtn: string;
  textSaved: string;
  trashRetentionTitle: string;
  trashRetentionDesc: string;
  retentionNever: string;
  retentionDays: (n: number) => string;
  uploadFiles: string;
  uploadFolder: string;
  importZip: string;
  duplicate: string;
  shareLink: string;
  shareTitle: string;
  shareExpiryLabel: string;
  sharePinLabel: string;
  sharePinPlaceholder: string;
  createShareBtn: string;
  copyLinkBtn: string;
  copiedMsg: string;
  webdavTitle: string;
  webdavDesc: string;
  duplicatesTitle: string;
  serverStatusTitle: string;
  hostLabel: string;
  memoryLabel: string;
  uptimeLabel: string;
  loadLabel: string;
  storageBreakdownTitle: string;
  recentActivityTitle: string;
  noActivityYet: string;
  duplicatesEmpty: string;
  scanningDuplicates: string;
  prevItem: string;
  nextItem: string;
  myDrive: string;
  allFiles: string;
  recent: string;
  starred: string;
  trash: string;
  categories: string;
  images: string;
  videos: string;
  audio: string;
  documents: string;
  archives: string;
  sidebarFolders: string;
  noFoldersYet: string;
  addToStarred: string;
  removeFromStarred: string;
  details: string;
  fileDetailsTitle: string;
  pathLabel: string;
  typeLabel: string;
  folderType: string;
  refreshBtn: string;
  filterType: string;
  filterDate: string;
  sortBy: string;
  typeAll: string;
  typeFolder: string;
  dateAll: string;
  dateToday: string;
  date7d: string;
  date30d: string;
  dateYear: string;
  dateCustom: string;
  sortNameAsc: string;
  sortNameDesc: string;
  sortNewest: string;
  sortOldest: string;
  sortLargest: string;
  sortSmallest: string;
  resetFilters: string;
  closeMenu: string;
  openMenu: string;
  // Storage
  storage: string;
  loadingStorage: string;
  usedOf: (used: string, max: string) => string;
  remainingQuota: (rem: string) => string;
  // Workspace
  searchResults: string;
  selectedCount: (n: number) => string;
  downloadZip: string;
  move: string;
  delete: string;
  cancel: string;
  loadingFolder: string;
  noSearchResults: string;
  emptyFolder: string;
  emptyFolderHint: string;
  folders: string;
  files: string;
  rename: string;
  openItem: string;
  moreActions: string;
  nameCol: string;
  sizeCol: string;
  modifiedCol: string;
  actionsCol: string;
  // Trash
  trashHint: string;
  emptyTrash: string;
  loadingTrash: string;
  trashEmpty: string;
  trashEmptyHint: string;
  originalLocation: string;
  deletedAt: string;
  restore: string;
  deleteForever: string;
  // Dialogs
  newFolderTitle: string;
  folderNameLabel: string;
  folderNamePlaceholder: string;
  createBtn: string;
  renameTitle: string;
  newNameLabel: string;
  saveBtn: string;
  moveTitle: (n: number) => string;
  moveDesc: string;
  destFolderLabel: string;
  destFolderPlaceholder: string;
  moveBtn: string;
  moveHereBtn: string;
  upFolder: string;
  noSubfolders: string;
  selectAll: string;
  replaceTitle: string;
  replaceMsg: (name: string) => string;
  replaceBtn: string;
  skipBtn: string;
  deletePermanentTitle: string;
  deletePermanentMsg: string;
  emptyTrashTitle: string;
  emptyTrashMsg: string;
  moveToTrashTitle: (n: number) => string;
  moveToTrashMsg: string;
  moveToTrashBtn: string;
  // Preview & Upload
  download: string;
  close: string;
  unsupportedCodec: string;
  unsupportedCodecHint: string;
  downloadVideo: string;
  previewUnavailable: string;
  downloadFile: string;
  uploadingCount: (n: number) => string;
  clear: string;
  done: string;
  failed: string;
  // Settings
  settings: string;
  quotaCapTitle: string;
  quotaCapDesc: string;
  quotaCapLabel: string;
  saveQuotaBtn: string;
  quotaSaved: string;
  changePasswordTitle: string;
  currentPasswordLabel: string;
  newPasswordLabel: string;
  confirmPasswordLabel: string;
  updatePasswordBtn: string;
  passwordMismatch: string;
  passwordSaved: string;
}

export const DICT: Record<Locale, Messages> = {
  en: {
    personalNas: "Personal NAS",
    signInTitle: "Sign in to your Drive",
    signInSubtitle: "Enter the owner password to access local storage.",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter password",
    showPassword: "Show",
    hidePassword: "Hide",
    signInBtn: "Sign in",
    checkingBtn: "Checking...",
    signInFailed: "Sign in failed",
    serverUnreachable: "Unable to connect to server",
    searchPlaceholder: "Search in Storis",
    listView: "List view",
    gridView: "Grid view",
    signOut: "Sign out",
    newBtn: "New",
    newFolder: "New folder",
    newTextFile: "New text file",
    textFileNameLabel: "File name",
    textFileNamePlaceholder: "e.g. notes.md",
    editBtn: "Edit",
    saveChangesBtn: "Save",
    savingBtn: "Saving...",
    textSaved: "Saved.",
    trashRetentionTitle: "Trash auto-purge",
    trashRetentionDesc: "Automatically delete items in Trash after a number of days.",
    retentionNever: "Never (manual only)",
    retentionDays: (n) => `After ${n} days`,
    uploadFiles: "Upload files",
    uploadFolder: "Upload folder",
    importZip: "Import & extract ZIP",
    duplicate: "Make a copy",
    shareLink: "Share link",
    shareTitle: "Create local share link",
    shareExpiryLabel: "Expires in",
    sharePinLabel: "Optional PIN",
    sharePinPlaceholder: "Leave empty for no PIN",
    createShareBtn: "Create link",
    copyLinkBtn: "Copy link",
    copiedMsg: "Link copied.",
    webdavTitle: "WebDAV access (Network Drive)",
    webdavDesc: "Mount Storis as a network drive using your owner password and this URL:",
    duplicatesTitle: "Duplicate files",
    serverStatusTitle: "Server status",
    hostLabel: "Host",
    memoryLabel: "Memory",
    uptimeLabel: "Uptime",
    loadLabel: "CPU Load",
    storageBreakdownTitle: "Storage breakdown",
    recentActivityTitle: "Recent activity",
    noActivityYet: "No activity recorded yet.",
    duplicatesEmpty: "No duplicate files found.",
    scanningDuplicates: "Scanning files...",
    prevItem: "Previous",
    nextItem: "Next",
    myDrive: "My Drive",
    allFiles: "All Files",
    recent: "Recent",
    starred: "Starred",
    trash: "Trash",
    categories: "Categories",
    images: "Images",
    videos: "Videos",
    audio: "Audio",
    documents: "Documents",
    archives: "Archives",
    sidebarFolders: "Folders",
    noFoldersYet: "No folders yet",
    addToStarred: "Add to Starred",
    removeFromStarred: "Remove from Starred",
    details: "Details",
    fileDetailsTitle: "Item details",
    pathLabel: "Path",
    typeLabel: "Type",
    folderType: "Folder",
    refreshBtn: "Refresh",
    filterType: "Type",
    filterDate: "Modified",
    sortBy: "Sort",
    typeAll: "All types",
    typeFolder: "Folders",
    dateAll: "Any time",
    dateToday: "Today",
    date7d: "Last 7 days",
    date30d: "Last 30 days",
    dateYear: "This year",
    dateCustom: "Custom range",
    sortNameAsc: "Name (A–Z)",
    sortNameDesc: "Name (Z–A)",
    sortNewest: "Newest first",
    sortOldest: "Oldest first",
    sortLargest: "Largest first",
    sortSmallest: "Smallest first",
    resetFilters: "Reset",
    closeMenu: "Close menu",
    openMenu: "Open navigation menu",
    storage: "Storage",
    loadingStorage: "Loading capacity...",
    usedOf: (used, max) => `${used} of ${max} used`,
    remainingQuota: (rem) => `${rem} remaining`,
    searchResults: "Search results",
    selectedCount: (n) => `${n} selected`,
    downloadZip: "Download ZIP",
    move: "Move",
    delete: "Delete",
    cancel: "Cancel",
    loadingFolder: "Loading folder...",
    noSearchResults: "No matching files or folders",
    emptyFolder: "This folder is empty",
    emptyFolderHint: "Drag and drop files here or click upload to store data.",
    folders: "Folders",
    files: "Files",
    rename: "Rename",
    openItem: "Open",
    moreActions: "More actions",
    nameCol: "Name",
    sizeCol: "Size",
    modifiedCol: "Last modified",
    actionsCol: "Actions",
    trashHint:
      "Items in Trash still count toward the 80% storage limit until permanently deleted.",
    emptyTrash: "Empty Trash",
    loadingTrash: "Loading Trash...",
    trashEmpty: "Trash is empty",
    trashEmptyHint:
      "Files or folders you delete will appear here before permanent removal.",
    originalLocation: "Original location",
    deletedAt: "Deleted",
    restore: "Restore",
    deleteForever: "Delete forever",
    newFolderTitle: "New folder",
    folderNameLabel: "Folder name",
    folderNamePlaceholder: "e.g. Vacation Photos",
    createBtn: "Create",
    renameTitle: "Rename",
    newNameLabel: "New name",
    saveBtn: "Save",
    moveTitle: (n) => `Move ${n} item${n > 1 ? "s" : ""}`,
    moveDesc:
      "Enter the destination folder path inside My Drive (leave empty for root).",
    destFolderLabel: "Destination folder",
    destFolderPlaceholder: "e.g. Documents/2026",
    moveBtn: "Move",
    moveHereBtn: "Move here",
    upFolder: "Up",
    noSubfolders: "No subfolders here",
    selectAll: "Select all",
    replaceTitle: "File already exists",
    replaceMsg: (name) =>
      `"${name}" already exists in this folder. Do you want to replace it?`,
    replaceBtn: "Replace",
    skipBtn: "Skip",
    deletePermanentTitle: "Delete forever?",
    deletePermanentMsg:
      "This item will be permanently deleted from disk and cannot be recovered.",
    emptyTrashTitle: "Empty Trash?",
    emptyTrashMsg:
      "All items in Trash will be permanently deleted from disk and cannot be recovered.",
    moveToTrashTitle: (n) => `Move ${n} item${n > 1 ? "s" : ""} to Trash?`,
    moveToTrashMsg:
      "Items moved to Trash can still be restored until permanently deleted.",
    moveToTrashBtn: "Move to Trash",
    download: "Download",
    close: "Close",
    unsupportedCodec: "This video format or codec is not supported by your browser.",
    unsupportedCodecHint: "You can still download the original file to play it locally.",
    downloadVideo: "Download video",
    previewUnavailable: "Preview is not available for this file type.",
    downloadFile: "Download file",
    uploadingCount: (n) => `Uploading (${n})`,
    clear: "Clear",
    done: "Done",
    failed: "Failed",
    settings: "Settings",
    quotaCapTitle: "Storage quota limit",
    quotaCapDesc:
      "Maximum percentage of disk capacity Storis is allowed to use (1–100%).",
    quotaCapLabel: "Limit (%)",
    saveQuotaBtn: "Save limit",
    quotaSaved: "Storage limit updated.",
    changePasswordTitle: "Change owner password",
    currentPasswordLabel: "Current password",
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm new password",
    updatePasswordBtn: "Update password",
    passwordMismatch: "New passwords do not match.",
    passwordSaved: "Password updated.",
  },
  id: {
    personalNas: "Personal NAS",
    signInTitle: "Masuk ke Drive Anda",
    signInSubtitle: "Masukkan password pemilik untuk mengakses penyimpanan lokal.",
    passwordLabel: "Password",
    passwordPlaceholder: "Masukkan password",
    showPassword: "Lihat",
    hidePassword: "Sembunyi",
    signInBtn: "Masuk",
    checkingBtn: "Memeriksa...",
    signInFailed: "Gagal masuk",
    serverUnreachable: "Tidak dapat terhubung ke server",
    searchPlaceholder: "Telusuri di Storis",
    listView: "Tampilan daftar",
    gridView: "Tampilan grid",
    signOut: "Keluar",
    newBtn: "Baru",
    newFolder: "Folder baru",
    newTextFile: "File teks baru",
    textFileNameLabel: "Nama file",
    textFileNamePlaceholder: "Misal: catatan.md",
    editBtn: "Edit",
    saveChangesBtn: "Simpan",
    savingBtn: "Menyimpan...",
    textSaved: "Tersimpan.",
    trashRetentionTitle: "Hapus otomatis Sampah",
    trashRetentionDesc: "Hapus permanen item di Sampah secara otomatis setelah beberapa hari.",
    retentionNever: "Tidak pernah (manual)",
    retentionDays: (n) => `Setelah ${n} hari`,
    uploadFiles: "Upload file",
    uploadFolder: "Upload folder",
    importZip: "Import & ekstrak ZIP",
    duplicate: "Duplikat",
    shareLink: "Bagikan link",
    shareTitle: "Buat link berbagi lokal",
    shareExpiryLabel: "Berlaku selama",
    sharePinLabel: "PIN opsional",
    sharePinPlaceholder: "Kosongkan jika tanpa PIN",
    createShareBtn: "Buat link",
    copyLinkBtn: "Salin link",
    copiedMsg: "Link disalin.",
    webdavTitle: "Akses WebDAV (Network Drive)",
    webdavDesc: "Mount Storis sebagai drive jaringan memakai password pemilik dan URL ini:",
    duplicatesTitle: "File duplikat",
    serverStatusTitle: "Status server",
    hostLabel: "Host",
    memoryLabel: "Memori",
    uptimeLabel: "Uptime",
    loadLabel: "Beban CPU",
    storageBreakdownTitle: "Rincian penyimpanan",
    recentActivityTitle: "Aktivitas terbaru",
    noActivityYet: "Belum ada aktivitas tercatat.",
    duplicatesEmpty: "Tidak ditemukan file duplikat.",
    scanningDuplicates: "Memindai file...",
    prevItem: "Sebelumnya",
    nextItem: "Berikutnya",
    myDrive: "Drive Saya",
    allFiles: "Semua File",
    recent: "Terbaru",
    starred: "Favorit",
    trash: "Sampah",
    categories: "Kategori",
    images: "Gambar",
    videos: "Video",
    audio: "Audio",
    documents: "Dokumen",
    archives: "Arsip ZIP",
    sidebarFolders: "Folder",
    noFoldersYet: "Belum ada folder",
    addToStarred: "Tambah ke Favorit",
    removeFromStarred: "Hapus dari Favorit",
    details: "Detail",
    fileDetailsTitle: "Detail item",
    pathLabel: "Lokasi",
    typeLabel: "Tipe",
    folderType: "Folder",
    refreshBtn: "Muat ulang",
    filterType: "Tipe",
    filterDate: "Tanggal",
    sortBy: "Urutkan",
    typeAll: "Semua tipe",
    typeFolder: "Folder",
    dateAll: "Kapan saja",
    dateToday: "Hari ini",
    date7d: "7 hari terakhir",
    date30d: "30 hari terakhir",
    dateYear: "Tahun ini",
    dateCustom: "Rentang khusus",
    sortNameAsc: "Nama (A–Z)",
    sortNameDesc: "Nama (Z–A)",
    sortNewest: "Terbaru dulu",
    sortOldest: "Terlama dulu",
    sortLargest: "Terbesar dulu",
    sortSmallest: "Terkecil dulu",
    resetFilters: "Reset",
    closeMenu: "Tutup menu",
    openMenu: "Buka menu navigasi",
    storage: "Penyimpanan",
    loadingStorage: "Memuat kapasitas...",
    usedOf: (used, max) => `${used} dari ${max} terpakai`,
    remainingQuota: (rem) => `Sisa kuota ${rem}`,
    searchResults: "Hasil Pencarian",
    selectedCount: (n) => `${n} dipilih`,
    downloadZip: "Download ZIP",
    move: "Pindah",
    delete: "Hapus",
    cancel: "Batal",
    loadingFolder: "Memuat isi folder...",
    noSearchResults: "Tidak ada hasil yang cocok",
    emptyFolder: "Folder ini kosong",
    emptyFolderHint:
      "Seret file ke area ini atau tekan tombol upload untuk menyimpan file.",
    folders: "Folder",
    files: "File",
    rename: "Ubah nama",
    openItem: "Buka",
    moreActions: "Menu aksi",
    nameCol: "Nama",
    sizeCol: "Ukuran",
    modifiedCol: "Terakhir diubah",
    actionsCol: "Aksi",
    trashHint:
      "Item di Sampah tetap dihitung ke dalam batas kuota 80% sampai dihapus permanen.",
    emptyTrash: "Kosongkan Sampah",
    loadingTrash: "Memuat isi Sampah...",
    trashEmpty: "Sampah kosong",
    trashEmptyHint:
      "File atau folder yang Anda hapus akan muncul di sini sebelum dihapus permanen.",
    originalLocation: "Lokasi Asal",
    deletedAt: "Dihapus",
    restore: "Pulihkan",
    deleteForever: "Hapus Permanen",
    newFolderTitle: "Folder baru",
    folderNameLabel: "Nama folder",
    folderNamePlaceholder: "Misal: Foto Liburan",
    createBtn: "Buat",
    renameTitle: "Ubah nama",
    newNameLabel: "Nama baru",
    saveBtn: "Simpan",
    moveTitle: (n) => `Pindahkan ${n} item`,
    moveDesc:
      "Masukkan path folder tujuan di dalam Drive Saya (kosongkan untuk memindahkan ke root).",
    destFolderLabel: "Folder tujuan",
    destFolderPlaceholder: "Contoh: Dokumen/2026",
    moveBtn: "Pindahkan",
    moveHereBtn: "Pindahkan ke sini",
    upFolder: "Naik",
    noSubfolders: "Tidak ada subfolder di sini",
    selectAll: "Pilih semua",
    replaceTitle: "File sudah ada",
    replaceMsg: (name) =>
      `"${name}" sudah ada di folder ini. Ingin menimpanya?`,
    replaceBtn: "Timpa",
    skipBtn: "Lewati",
    deletePermanentTitle: "Hapus permanen?",
    deletePermanentMsg:
      "Item ini akan dihapus permanen dari disk dan tidak bisa dipulihkan lagi.",
    emptyTrashTitle: "Kosongkan Sampah?",
    emptyTrashMsg:
      "Seluruh item di Sampah akan dihapus permanen dari disk dan tidak bisa dipulihkan lagi.",
    moveToTrashTitle: (n) => `Pindahkan ${n} item ke Sampah?`,
    moveToTrashMsg:
      "Item yang dipindahkan ke Sampah masih bisa dipulihkan kapan saja sebelum dihapus permanen.",
    moveToTrashBtn: "Pindahkan ke Sampah",
    download: "Download",
    close: "Tutup",
    unsupportedCodec:
      "Format atau codec video ini tidak didukung oleh browser.",
    unsupportedCodecHint:
      "Anda tetap dapat mengunduh file aslinya untuk diputar di perangkat.",
    downloadVideo: "Download Video",
    previewUnavailable: "Preview tidak tersedia untuk jenis file ini.",
    downloadFile: "Download File",
    uploadingCount: (n) => `Mengupload (${n})`,
    clear: "Bersihkan",
    done: "Selesai",
    failed: "Gagal",
    settings: "Pengaturan",
    quotaCapTitle: "Batas kuota penyimpanan",
    quotaCapDesc:
      "Persentase maksimal kapasitas disk yang boleh digunakan Storis (1–100%).",
    quotaCapLabel: "Batas (%)",
    saveQuotaBtn: "Simpan batas",
    quotaSaved: "Batas penyimpanan diperbarui.",
    changePasswordTitle: "Ubah password pemilik",
    currentPasswordLabel: "Password saat ini",
    newPasswordLabel: "Password baru",
    confirmPasswordLabel: "Konfirmasi password baru",
    updatePasswordBtn: "Perbarui password",
    passwordMismatch: "Konfirmasi password baru tidak cocok.",
    passwordSaved: "Password berhasil diperbarui.",
  },
};
