package com.fayazjamali.dailyhisaab;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Native offline storage bridge for RozKhata:
 * - Auto-creates and continuously updates Documents/RozKhata Data/rozkhata-data.json
 *   and Download/RozKhata/rozkhata-data.json
 * - Exports JSON backups and CSV files reliably across Android 8–15 (MediaStore Documents + Downloads fallback)
 * - Shares exported files via Android FileProvider + ACTION_SEND with ClipData URI permissions
 * - Supports linking the RozKhata Data folder (SAF) so backups can be restored across reinstalls
 * - Opens a universal file picker (*/*) so .json backups are never greyed out by OEM file managers
 */
@CapacitorPlugin(name = "RozKhataStorage")
public class RozKhataStoragePlugin extends Plugin {

    private static final String PREFS_NAME = "rozkhata_storage_prefs";
    private static final String KEY_TREE_URI = "data_folder_tree_uri";
    private static final String FOLDER_NAME = "RozKhata Data";
    private static final String DOWNLOAD_SUBFOLDER = "RozKhata";
    private static final String DEFAULT_DATA_FILE = "rozkhata-data.json";
    private static final String RELATIVE_DOC_PATH = Environment.DIRECTORY_DOCUMENTS + "/" + FOLDER_NAME;
    private static final String RELATIVE_DL_PATH = Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_SUBFOLDER;

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private Uri getSavedTreeUri() {
        String raw = getPrefs().getString(KEY_TREE_URI, null);
        if (raw == null || raw.isEmpty()) return null;
        try {
            return Uri.parse(raw);
        } catch (Exception e) {
            return null;
        }
    }

    private String humanDocPath(String filename) {
        return "Internal Storage → Documents → " + FOLDER_NAME + " → " + filename;
    }

    private String humanDownloadPath(String filename) {
        return "Internal Storage → Download → " + DOWNLOAD_SUBFOLDER + " → " + filename;
    }

    private String cleanMimeType(String raw) {
        if (raw == null || raw.trim().isEmpty()) return "application/octet-stream";
        String base = raw.split(";")[0].trim().toLowerCase();
        return base.isEmpty() ? "application/octet-stream" : base;
    }

    private String stripUtf8Bom(String s) {
        if (s != null && s.startsWith("\uFEFF")) {
            return s.substring(1);
        }
        return s;
    }

    private boolean isTreeWritable(Uri treeUri) {
        if (treeUri == null) return false;
        try {
            String docId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
            try (Cursor c = getContext().getContentResolver().query(
                docUri,
                new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID },
                null,
                null,
                null
            )) {
                return c != null && c.moveToFirst();
            }
        } catch (Exception e) {
            return false;
        }
    }

    private Uri findChildInTree(Uri treeUri, String displayName) {
        try {
            String treeDocId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeDocId);
            try (Cursor c = getContext().getContentResolver().query(
                childrenUri,
                new String[] {
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                },
                null,
                null,
                null
            )) {
                if (c != null) {
                    while (c.moveToNext()) {
                        String childId = c.getString(0);
                        String name = c.getString(1);
                        if (displayName.equalsIgnoreCase(name)) {
                            return DocumentsContract.buildDocumentUriUsingTree(treeUri, childId);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private Uri writeToTreeFolder(Uri treeUri, String filename, String mimeType, byte[] bytes, boolean overwrite) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        Uri existing = overwrite ? findChildInTree(treeUri, filename) : null;
        Uri targetUri = existing;
        if (targetUri == null) {
            String treeDocId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeDocId);
            targetUri = DocumentsContract.createDocument(resolver, parentUri, cleanMimeType(mimeType), filename);
        }
        if (targetUri == null) {
            throw new Exception("Could not create file in linked folder.");
        }
        try (OutputStream out = resolver.openOutputStream(targetUri, "wt")) {
            if (out == null) throw new Exception("Unable to open output stream.");
            out.write(bytes);
            out.flush();
        }
        return targetUri;
    }

    private String readStreamUtf8(InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int len;
        while ((len = in.read(buf)) != -1) {
            bos.write(buf, 0, len);
        }
        return stripUtf8Bom(bos.toString(StandardCharsets.UTF_8.name()));
    }

    private Uri findMediaStoreFile(Uri collection, String relativePath, String filename) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null;
        ContentResolver resolver = getContext().getContentResolver();
        String selection =
            MediaStore.MediaColumns.DISPLAY_NAME + "=? AND (" +
            MediaStore.MediaColumns.RELATIVE_PATH + "=? OR " +
            MediaStore.MediaColumns.RELATIVE_PATH + "=?)";
        String[] args = new String[] { filename, relativePath + "/", relativePath };
        try (Cursor c = resolver.query(
            collection,
            new String[] { MediaStore.MediaColumns._ID },
            selection,
            args,
            MediaStore.MediaColumns.DATE_MODIFIED + " DESC"
        )) {
            if (c != null && c.moveToFirst()) {
                long id = c.getLong(0);
                return ContentUris.withAppendedId(collection, id);
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String writeToMediaStoreCollection(
        Uri collection,
        String relativePath,
        String humanLocation,
        String filename,
        String mimeType,
        byte[] bytes,
        boolean overwrite
    ) throws Exception {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new Exception("MediaStore requires Android 10+");
        }
        ContentResolver resolver = getContext().getContentResolver();
        String cleanMime = cleanMimeType(mimeType);
        Uri existing = overwrite ? findMediaStoreFile(collection, relativePath, filename) : null;
        if (existing != null) {
            try (OutputStream out = resolver.openOutputStream(existing, "wt")) {
                if (out != null) {
                    out.write(bytes);
                    out.flush();
                    return humanLocation;
                }
            } catch (Exception ignored) {
                // File may belong to a previous app install UID; insert a fresh owned entry below
            }
        }

        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
        values.put(MediaStore.MediaColumns.MIME_TYPE, cleanMime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath + "/");
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri uri = resolver.insert(collection, values);
        if (uri == null) {
            throw new Exception("MediaStore insert failed for " + relativePath);
        }
        try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
            if (out == null) throw new Exception("Unable to open MediaStore stream.");
            out.write(bytes);
            out.flush();
        } catch (Exception e) {
            try {
                resolver.delete(uri, null, null);
            } catch (Exception ignored) {}
            throw e;
        } finally {
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            try {
                resolver.update(uri, done, null, null);
            } catch (Exception ignored) {}
        }
        return humanLocation;
    }

    private String writeLegacyPublicFile(File baseDir, String folderName, String humanLocation, String filename, byte[] bytes) throws Exception {
        File dir = new File(baseDir, folderName);
        if (!dir.exists() && !dir.mkdirs()) {
            throw new Exception("Could not create " + folderName + " folder.");
        }
        File target = new File(dir, filename);
        try (FileOutputStream fos = new FileOutputStream(target, false)) {
            fos.write(bytes);
            fos.flush();
        }
        return humanLocation;
    }

    private void writeAppMirror(String filename, byte[] bytes) {
        try {
            File extBase = getContext().getExternalFilesDir(null);
            if (extBase != null) {
                File mirrorDir = new File(extBase, FOLDER_NAME);
                if (!mirrorDir.exists()) mirrorDir.mkdirs();
                File mirrorFile = new File(mirrorDir, filename);
                try (FileOutputStream fos = new FileOutputStream(mirrorFile, false)) {
                    fos.write(bytes);
                    fos.flush();
                }
            }
        } catch (Exception ignored) {}
    }

    private String safeFilename(String raw, String fallback) {
        if (raw == null || raw.trim().isEmpty()) return fallback;
        return raw.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
    }

    private JSObject writeDataInternal(String content, String filename, String mimeType, boolean overwrite) throws Exception {
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        String cleanName = safeFilename(filename, DEFAULT_DATA_FILE);
        String cleanMime = cleanMimeType(mimeType);
        String location = null;
        boolean usedLinkedFolder = false;

        // 1. User-linked SAF folder takes top priority when writable
        Uri treeUri = getSavedTreeUri();
        if (treeUri != null && isTreeWritable(treeUri)) {
            try {
                writeToTreeFolder(treeUri, cleanName, cleanMime, bytes, overwrite);
                location = "Linked Folder → " + cleanName;
                usedLinkedFolder = true;
            } catch (Exception ignored) {}
        }

        // 2. Public Documents/RozKhata Data (or Download/RozKhata fallback on Android 10–15)
        if (location == null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    location = writeToMediaStoreCollection(
                        MediaStore.Files.getContentUri("external"),
                        RELATIVE_DOC_PATH,
                        humanDocPath(cleanName),
                        cleanName,
                        cleanMime,
                        bytes,
                        overwrite
                    );
                } catch (Exception docErr) {
                    // Fallback to MediaStore.Downloads (works across all OEMs & MIME types on Android 10+)
                    location = writeToMediaStoreCollection(
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                        RELATIVE_DL_PATH,
                        humanDownloadPath(cleanName),
                        cleanName,
                        cleanMime,
                        bytes,
                        overwrite
                    );
                }
            } else {
                try {
                    location = writeLegacyPublicFile(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                        FOLDER_NAME,
                        humanDocPath(cleanName),
                        cleanName,
                        bytes
                    );
                } catch (Exception docErr) {
                    location = writeLegacyPublicFile(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                        DOWNLOAD_SUBFOLDER,
                        humanDownloadPath(cleanName),
                        cleanName,
                        bytes
                    );
                }
            }
        }

        // Best-effort secondary Download/RozKhata copy for auto-sync file so it's always easy to find
        if (DEFAULT_DATA_FILE.equals(cleanName) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !usedLinkedFolder) {
            try {
                writeToMediaStoreCollection(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    RELATIVE_DL_PATH,
                    humanDownloadPath(cleanName),
                    cleanName,
                    cleanMime,
                    bytes,
                    true
                );
            } catch (Exception ignored) {}
        }

        // Always keep an up-to-date copy in app-specific external files as extra safety mirror
        writeAppMirror(cleanName, bytes);

        JSObject ret = new JSObject();
        ret.put("success", true);
        ret.put("filename", cleanName);
        ret.put("location", location);
        ret.put("linkedFolder", usedLinkedFolder);
        ret.put("sizeBytes", bytes.length);
        return ret;
    }

    @PluginMethod
    public void getFolderInfo(PluginCall call) {
        Uri treeUri = getSavedTreeUri();
        boolean linked = isTreeWritable(treeUri);
        JSObject ret = new JSObject();
        ret.put("folderPath", "Documents/" + FOLDER_NAME);
        ret.put("dataFile", DEFAULT_DATA_FILE);
        ret.put("humanPath", humanDocPath(DEFAULT_DATA_FILE));
        ret.put("linked", linked);
        ret.put("linkedUri", linked && treeUri != null ? treeUri.toString() : null);
        call.resolve(ret);
    }

    @PluginMethod
    public void syncDataFile(PluginCall call) {
        String content = call.getString("content", "");
        String filename = call.getString("filename", DEFAULT_DATA_FILE);
        if (content == null || content.isEmpty()) {
            call.reject("Empty content.");
            return;
        }
        try {
            JSObject ret = writeDataInternal(content, filename, "application/json", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not sync " + FOLDER_NAME + ": " + e.getMessage());
        }
    }

    @PluginMethod
    public void exportFile(PluginCall call) {
        String content = call.getString("content", "");
        String filename = call.getString("filename", "RozKhata-backup.json");
        String mimeType = cleanMimeType(call.getString("mimeType", "application/json"));
        if (content == null || content.isEmpty()) {
            call.reject("Empty export content.");
            return;
        }
        try {
            JSObject ret = writeDataInternal(content, filename, mimeType, true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Export failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        String content = call.getString("content", "");
        String filename = safeFilename(call.getString("filename", "RozKhata-backup.json"), "RozKhata-backup.json");
        String mimeType = cleanMimeType(call.getString("mimeType", "application/json"));
        String title = call.getString("title", "RozKhata Backup");

        try {
            File exportDir = new File(getContext().getCacheDir(), "exports");
            if (!exportDir.exists()) exportDir.mkdirs();
            File tempFile = new File(exportDir, filename);
            try (FileOutputStream fos = new FileOutputStream(tempFile, false)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            // Also save a persistent copy into Documents/RozKhata Data or Download/RozKhata
            String savedLoc = humanDocPath(filename);
            try {
                JSObject saved = writeDataInternal(content, filename, mimeType, true);
                if (saved.has("location")) savedLoc = saved.getString("location");
            } catch (Exception ignored) {}

            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                tempFile
            );
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType(mimeType);
            sendIntent.putExtra(Intent.EXTRA_STREAM, uri);
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            sendIntent.putExtra(Intent.EXTRA_TEXT, title + " (" + filename + ")");
            sendIntent.setClipData(ClipData.newRawUri("", uri));
            sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(sendIntent, title);
            Activity activity = getActivity();
            if (activity != null) {
                activity.startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(chooser);
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("location", savedLoc);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Share failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void readDataFile(PluginCall call) {
        String filename = safeFilename(call.getString("filename", DEFAULT_DATA_FILE), DEFAULT_DATA_FILE);

        // 1. Linked SAF folder (works reliably across uninstall/reinstall on Android 11+)
        Uri treeUri = getSavedTreeUri();
        if (treeUri != null && isTreeWritable(treeUri)) {
            Uri fileUri = findChildInTree(treeUri, filename);
            if (fileUri != null) {
                try (InputStream in = getContext().getContentResolver().openInputStream(fileUri)) {
                    if (in != null) {
                        JSObject ret = new JSObject();
                        ret.put("found", true);
                        ret.put("filename", filename);
                        ret.put("source", "linked_folder");
                        ret.put("content", readStreamUtf8(in));
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception ignored) {}
            }
        }

        // 2. MediaStore Documents/RozKhata Data
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            Uri msDocUri = findMediaStoreFile(MediaStore.Files.getContentUri("external"), RELATIVE_DOC_PATH, filename);
            if (msDocUri != null) {
                try (InputStream in = getContext().getContentResolver().openInputStream(msDocUri)) {
                    if (in != null) {
                        JSObject ret = new JSObject();
                        ret.put("found", true);
                        ret.put("filename", filename);
                        ret.put("source", "documents");
                        ret.put("content", readStreamUtf8(in));
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception ignored) {}
            }

            // 3. MediaStore Download/RozKhata
            Uri msDlUri = findMediaStoreFile(MediaStore.Downloads.EXTERNAL_CONTENT_URI, RELATIVE_DL_PATH, filename);
            if (msDlUri != null) {
                try (InputStream in = getContext().getContentResolver().openInputStream(msDlUri)) {
                    if (in != null) {
                        JSObject ret = new JSObject();
                        ret.put("found", true);
                        ret.put("filename", filename);
                        ret.put("source", "downloads");
                        ret.put("content", readStreamUtf8(in));
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception ignored) {}
            }
        }

        // 4. Direct File paths (Android 9 and below, or when readable)
        File[] candidates = new File[] {
            new File(new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), FOLDER_NAME), filename),
            new File(new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), DOWNLOAD_SUBFOLDER), filename),
        };
        for (File direct : candidates) {
            try {
                if (direct.exists() && direct.canRead()) {
                    try (FileInputStream fis = new FileInputStream(direct)) {
                        JSObject ret = new JSObject();
                        ret.put("found", true);
                        ret.put("filename", filename);
                        ret.put("source", "documents");
                        ret.put("content", readStreamUtf8(fis));
                        call.resolve(ret);
                        return;
                    }
                }
            } catch (Exception ignored) {}
        }

        // 5. App-specific external files mirror
        try {
            File extBase = getContext().getExternalFilesDir(null);
            if (extBase != null) {
                File mirrorFile = new File(new File(extBase, FOLDER_NAME), filename);
                if (mirrorFile.exists() && mirrorFile.canRead()) {
                    try (FileInputStream fis = new FileInputStream(mirrorFile)) {
                        JSObject ret = new JSObject();
                        ret.put("found", true);
                        ret.put("filename", filename);
                        ret.put("source", "app_mirror");
                        ret.put("content", readStreamUtf8(fis));
                        call.resolve(ret);
                        return;
                    }
                }
            }
        } catch (Exception ignored) {}

        JSObject ret = new JSObject();
        ret.put("found", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void linkDataFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
            Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        startActivityForResult(call, intent, "onFolderLinked");
    }

    @ActivityCallback
    private void onFolderLinked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject ret = new JSObject();
            ret.put("linked", false);
            call.resolve(ret);
            return;
        }
        Uri treeUri = result.getData().getData();
        if (treeUri == null) {
            JSObject ret = new JSObject();
            ret.put("linked", false);
            call.resolve(ret);
            return;
        }
        try {
            int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
            getContext().getContentResolver().takePersistableUriPermission(treeUri, flags);
        } catch (Exception ignored) {}

        getPrefs().edit().putString(KEY_TREE_URI, treeUri.toString()).apply();

        // Check if rozkhata-data.json already exists inside the chosen folder!
        String existingContent = null;
        Uri existingUri = findChildInTree(treeUri, DEFAULT_DATA_FILE);
        if (existingUri != null) {
            try (InputStream in = getContext().getContentResolver().openInputStream(existingUri)) {
                if (in != null) existingContent = readStreamUtf8(in);
            } catch (Exception ignored) {}
        }

        JSObject ret = new JSObject();
        ret.put("linked", true);
        ret.put("uri", treeUri.toString());
        ret.put("hasExistingData", existingContent != null && !existingContent.isEmpty());
        if (existingContent != null) ret.put("content", existingContent);
        call.resolve(ret);
    }

    @PluginMethod
    public void pickJsonFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        // Use */* without EXTRA_MIME_TYPES so OEM file managers never grey out .json files
        intent.setType("*/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call, intent, "onJsonPicked");
    }

    @ActivityCallback
    private void onJsonPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        Uri fileUri = result.getData().getData();
        if (fileUri == null) {
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        try {
            String filename = "backup.json";
            try (Cursor c = getContext().getContentResolver().query(
                fileUri,
                new String[] { OpenableColumns.DISPLAY_NAME },
                null,
                null,
                null
            )) {
                if (c != null && c.moveToFirst()) {
                    String n = c.getString(0);
                    if (n != null && !n.isEmpty()) filename = n;
                }
            }
            try (InputStream in = getContext().getContentResolver().openInputStream(fileUri)) {
                if (in == null) throw new Exception("Unable to read selected file.");
                String content = readStreamUtf8(in);
                JSObject ret = new JSObject();
                ret.put("picked", true);
                ret.put("filename", filename);
                ret.put("content", content);
                call.resolve(ret);
            }
        } catch (Exception e) {
            call.reject("Could not read file: " + e.getMessage());
        }
    }
}
