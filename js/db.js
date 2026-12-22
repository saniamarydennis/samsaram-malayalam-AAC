/**
 * സംസാരം (Samsaram) — Local IndexedDB Storage & Backup Engine
 * -----------------------------------------------------------
 * Stores all user-created words, edits/overrides for built-in words,
 * category ordering/visibility, photos, voice recordings, and preferences
 * strictly on this device. Zero backend, zero cloud accounts.
 */

window.AAC_DB = (function () {
  const DB_NAME = "samsaram-malayalam-aac";
  const DB_VERSION = 1;
  const DEFAULT_SETTINGS = {
    gridSize: "regular",      // 'compact' | 'regular' | 'large'
    textSize: "normal",       // 'normal' | 'large' | 'xlarge'
    speechRate: 0.9,          // 0.6 to 1.4
    highContrastDark: false,
    showEnglishHint: false,
    autoSpeakOnTap: true,
    showCoreRow: true,
    usageStats: {}            // { [wordId]: { count, lastUsed } }
  };

  let dbInstance = null;

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is not supported on this browser."));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains("items")) {
          db.createObjectStore("items", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("categories")) {
          db.createObjectStore("categories", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("media")) {
          db.createObjectStore("media", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      };
      req.onsuccess = (event) => {
        dbInstance = event.target.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error || new Error("Failed to open local database."));
    });
  }

  function runTx(storeName, mode, operation) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      try {
        result = operation(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => {
        resolve(result && typeof result.result !== "undefined" ? result.result : undefined);
      };
      tx.onerror = () => reject(tx.error || new Error("Storage operation failed."));
      tx.onabort = () => reject(tx.error || new Error("Storage transaction aborted."));
    }));
  }

  function getAll(storeName) {
    return runTx(storeName, "readonly", (store) => store.getAll()).then((rows) => rows || []);
  }

  function put(storeName, value) {
    return runTx(storeName, "readwrite", (store) => store.put(value));
  }

  function del(storeName, key) {
    return runTx(storeName, "readwrite", (store) => store.delete(key));
  }

  function clearStore(storeName) {
    return runTx(storeName, "readwrite", (store) => store.clear());
  }

  async function loadAllState() {
    const [items, categories, media, settingsRows] = await Promise.all([
      getAll("items"),
      getAll("categories"),
      getAll("media"),
      getAll("settings")
    ]);
    const savedSettings = {};
    for (const row of settingsRows) {
      savedSettings[row.key] = row.value;
    }
    return {
      items,
      categories,
      media,
      settings: Object.assign({}, DEFAULT_SETTINGS, savedSettings)
    };
  }

  async function saveSetting(key, value) {
    return put("settings", { key, value });
  }

  async function saveItemOverride(item) {
    return put("items", item);
  }

  async function deleteItemOverride(id) {
    return del("items", id);
  }

  async function saveCategoryOverride(cat) {
    return put("categories", cat);
  }

  async function saveMedia(id, type, blob, mimeType) {
    // id format: "photo:<itemId>" or "audio:<itemId>"
    return put("media", {
      id,
      type,
      mimeType: mimeType || (blob && blob.type) || "",
      blob,
      updatedAt: Date.now()
    });
  }

  async function deleteMedia(id) {
    return del("media", id);
  }

  // Delete a word completely (override/custom record + any photo/audio blobs)
  async function deleteWordAndMedia(itemId) {
    await del("items", itemId);
    await del("media", "photo:" + itemId);
    await del("media", "audio:" + itemId);
  }

  async function resetAllOverrides() {
    await Promise.all([
      clearStore("items"),
      clearStore("categories"),
      clearStore("media"),
      clearStore("settings")
    ]);
  }

  // Resize & compress uploaded photos client-side to keep IndexedDB & backups fast
  function compressImage(file, maxDimension = 420, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Please select a valid image file."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Could not process image."));
                return;
              }
              resolve(blob);
            },
            "image/jpeg",
            quality
          );
        };
        img.onerror = () => reject(new Error("Could not load selected image."));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Could not read selected file."));
      reader.readAsDataURL(file);
    });
  }

  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Failed to encode media file."));
      reader.readAsDataURL(blob);
    });
  }

  function dataURLToBlob(dataURL, fallbackType) {
    const parts = String(dataURL || "").split(",");
    if (parts.length !== 2) {
      throw new Error("Invalid media data in backup file.");
    }
    const header = parts[0];
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : (fallbackType || "application/octet-stream");
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }

  // Export every custom word, override, category setting, photo, audio clip, and preference
  async function exportBackup() {
    const [items, categories, media, settingsRows] = await Promise.all([
      getAll("items"),
      getAll("categories"),
      getAll("media"),
      getAll("settings")
    ]);
    const encodedMedia = [];
    for (const entry of media) {
      if (entry && entry.blob) {
        const dataUrl = await blobToDataURL(entry.blob);
        encodedMedia.push({
          id: entry.id,
          type: entry.type,
          mimeType: entry.mimeType || entry.blob.type || "",
          dataUrl,
          updatedAt: entry.updatedAt || Date.now()
        });
      }
    }
    const settings = {};
    for (const row of settingsRows) {
      settings[row.key] = row.value;
    }
    return {
      app: "samsaram-malayalam-aac",
      version: 1,
      exportedAt: new Date().toISOString(),
      items,
      categories,
      media: encodedMedia,
      settings
    };
  }

  function validateBackup(data) {
    if (!data || typeof data !== "object") {
      throw new Error("This file is not a valid backup JSON file.");
    }
    if (data.app !== "samsaram-malayalam-aac") {
      throw new Error("This backup file is not from സംസാരം (Samsaram).");
    }
    if (!Array.isArray(data.items) || !Array.isArray(data.categories) || !Array.isArray(data.media)) {
      throw new Error("Backup file is missing required sections.");
    }
    return {
      itemsCount: data.items.length,
      customWordsCount: data.items.filter((i) => i && i.isCustom).length,
      categoriesCount: data.categories.length,
      photosCount: data.media.filter((m) => m && m.type === "photo").length,
      audioCount: data.media.filter((m) => m && m.type === "audio").length,
      exportedAt: data.exportedAt || null
    };
  }

  // Import backup safely ('replace' overwrites all device data; 'merge' keeps existing unless ID matches)
  async function importBackup(data, mode = "replace") {
    validateBackup(data);
    if (mode === "replace") {
      await resetAllOverrides();
    }
    for (const item of data.items) {
      if (item && typeof item.id === "string") {
        await put("items", item);
      }
    }
    for (const cat of data.categories) {
      if (cat && typeof cat.id === "string") {
        await put("categories", cat);
      }
    }
    for (const m of data.media) {
      if (m && typeof m.id === "string" && typeof m.dataUrl === "string") {
        const blob = dataURLToBlob(m.dataUrl, m.mimeType);
        await put("media", {
          id: m.id,
          type: m.type || (m.id.startsWith("audio:") ? "audio" : "photo"),
          mimeType: m.mimeType || blob.type,
          blob,
          updatedAt: m.updatedAt || Date.now()
        });
      }
    }
    if (data.settings && typeof data.settings === "object") {
      for (const [key, value] of Object.entries(data.settings)) {
        if (key in DEFAULT_SETTINGS) {
          await saveSetting(key, value);
        }
      }
    }
  }

  return {
    DEFAULT_SETTINGS,
    openDB,
    loadAllState,
    saveSetting,
    saveItemOverride,
    deleteItemOverride,
    saveCategoryOverride,
    saveMedia,
    deleteMedia,
    deleteWordAndMedia,
    resetAllOverrides,
    compressImage,
    exportBackup,
    validateBackup,
    importBackup
  };
})();
