(function () {
  "use strict";

  const text = {
    newNote: "\u65b0\u5efa\u7b14\u8bb0",
    untitled: "\u672a\u547d\u540d\u6587\u672c",
    emptyFilesTitle: "\u6ca1\u6709\u53ef\u5bfc\u5165\u6587\u4ef6",
    emptyFilesBody: "\u8bf7\u9009\u62e9 .txt \u6587\u4ef6\u6216\u5305\u542b TXT \u7684\u6587\u4ef6\u5939\u3002",
    importing: "\u6b63\u5728\u5bfc\u5165",
    parsing: "\u6b63\u5728\u89e3\u6790\uff1a",
    importDone: "\u5bfc\u5165\u5b8c\u6210",
    successImport: "\u6210\u529f\u5bfc\u5165",
    txtFiles: "\u4e2a TXT \u6587\u4ef6\u3002",
    listPlaceholder: "",
    statsPlaceholder: "\u7b14\u8bb0\u6570\u91cf\u7edf\u8ba1\u5c55\u793a",
    totalPrefix: "\u5171",
    notesUnit: "\u6761\u7b14\u8bb0",
    charsUnit: "\u5b57",
    deleteTitle: "\u5220\u9664\u6b64\u7b14\u8bb0",
    edit: "\u7f16\u8f91",
    moveToTrash: "\u79fb\u5165\u5783\u573e\u7bb1",
    restore: "\u6062\u590d",
    deleteForever: "\u6c38\u4e45\u5220\u9664",
    trash: "\u5783\u573e\u7bb1",
    duplicateSkipped: "\u5185\u5bb9\u91cd\u590d\u5df2\u8df3\u8fc7"
  };

  const state = {
    notes: [],
    trash: [],
    activeId: null,
    editingId: null,
    contextNoteId: null,
    view: "notes"
  };

  const els = {
    dropArea: document.getElementById("dropArea"),
    importMenuBtn: document.getElementById("importMenuBtn"),
    importMenu: document.getElementById("importMenu"),
    chooseTxtBtn: document.getElementById("chooseTxtBtn"),
    chooseFolderBtn: document.getElementById("chooseFolderBtn"),
    fileInput: document.getElementById("fileInput"),
    folderInput: document.getElementById("folderInput"),
    newNoteBtn: document.getElementById("newNoteBtn"),
    exportMenuBtn: document.getElementById("exportMenuBtn"),
    exportMenu: document.getElementById("exportMenu"),
    noteContextMenu: document.getElementById("noteContextMenu"),
    editNoteBtn: document.getElementById("editNoteBtn"),
    deleteNoteBtn: document.getElementById("deleteNoteBtn"),
    statsBar: document.getElementById("statsBar"),
    noteList: document.getElementById("noteList"),
    noteRows: document.getElementById("noteRows"),
    trashToggleBtn: document.getElementById("trashToggleBtn"),
    titleInput: document.getElementById("titleInput"),
    contentEditor: document.getElementById("contentEditor"),
    exportAllTxtBtn: document.getElementById("exportAllTxtBtn"),
    exportSelectedTxtBtn: document.getElementById("exportSelectedTxtBtn"),
    notesViewBtn: document.getElementById("notesViewBtn"),
    clearBtn: document.getElementById("clearBtn"),
    progressModal: document.getElementById("progressModal"),
    modalTitle: document.getElementById("modalTitle"),
    modalText: document.getElementById("modalText"),
    progressBar: document.getElementById("progressBar"),
    successCount: document.getElementById("successCount"),
    skipCount: document.getElementById("skipCount"),
    failCount: document.getElementById("failCount"),
    resultList: document.getElementById("resultList"),
    closeModalBtn: document.getElementById("closeModalBtn")
  };

  els.importMenuBtn.addEventListener("click", () => {
    els.importMenu.classList.toggle("show");
    els.importMenu.setAttribute("aria-hidden", String(!els.importMenu.classList.contains("show")));
    hideExportMenu();
  });

  els.exportMenuBtn.addEventListener("click", () => {
    if (els.exportMenuBtn.disabled) return;
    els.exportMenu.classList.toggle("show");
    els.exportMenu.setAttribute("aria-hidden", String(!els.exportMenu.classList.contains("show")));
    hideImportMenu();
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu-wrap")) {
      hideImportMenu();
      hideExportMenu();
    }
    if (!event.target.closest("#noteContextMenu")) hideContextMenu();
  });

  els.chooseTxtBtn.addEventListener("click", () => {
    hideImportMenu();
    els.fileInput.click();
  });

  els.chooseFolderBtn.addEventListener("click", () => {
    hideImportMenu();
    els.folderInput.click();
  });

  els.fileInput.addEventListener("change", () => importFiles(els.fileInput.files));
  els.folderInput.addEventListener("change", () => importFiles(els.folderInput.files));
  els.newNoteBtn.addEventListener("click", createNote);
  els.titleInput.addEventListener("input", updateActiveNote);
  els.contentEditor.addEventListener("input", updateActiveNote);
  els.exportAllTxtBtn.addEventListener("click", () => exportMergedTxt(exportableNotes(), "txt-notes-merged.txt"));
  els.exportSelectedTxtBtn.addEventListener("click", () => exportMergedTxt(selectedNoteArray(), "txt-note-selected.txt"));
  if (els.clearBtn) els.clearBtn.addEventListener("click", clearAll);
  els.closeModalBtn.addEventListener("click", hideProgress);
  els.editNoteBtn.addEventListener("click", editContextNote);
  els.deleteNoteBtn.addEventListener("click", deleteContextNote);
  els.trashToggleBtn.addEventListener("click", toggleTrashView);
  els.notesViewBtn.addEventListener("click", showNotesView);

  ["dragenter", "dragover"].forEach((eventName) => {
    els.dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      els.dropArea.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    els.dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      els.dropArea.classList.remove("dragover");
    });
  });

  els.dropArea.addEventListener("drop", (event) => importFiles(event.dataTransfer.files));
  render();

  function hideImportMenu() {
    els.importMenu.classList.remove("show");
    els.importMenu.setAttribute("aria-hidden", "true");
  }

  function hideExportMenu() {
    els.exportMenu.classList.remove("show");
    els.exportMenu.setAttribute("aria-hidden", "true");
  }

  function createNote() {
    const note = {
      id: createId(),
      title: text.newNote,
      content: "",
      encoding: "UTF-8",
      createdAt: new Date().toISOString(),
      importedAt: null,
      sourceModifiedAt: null,
      updatedAt: null
    };

    state.notes.unshift(note);
    state.activeId = note.id;
    state.editingId = note.id;
    state.view = "notes";
    render();
    els.titleInput.focus();
    els.titleInput.select();
  }

  async function importFiles(fileList) {
    const files = Array.from(fileList || []).filter(isTxtFile);
    const stats = { success: 0, skip: 0, fail: 0, reasons: [] };

    if (files.length === 0) {
      stats.reasons.push(text.emptyFilesBody);
      showFinished(text.emptyFilesTitle, text.emptyFilesBody, stats);
      return;
    }

    showProgress();

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      updateProgress(index, files.length, stats, `${text.parsing}${file.name}`);

      try {
        const parsed = await parseTxtFile(file);
        const importedNotes = expandImportedNotes(parsed);
        if (importedNotes.length === 0) {
          stats.skip += 1;
          stats.reasons.push(`${file.name}: \u7a7a\u6587\u4ef6\u6216\u65e0\u6709\u6548\u5185\u5bb9`);
        } else {
          for (let noteIndex = importedNotes.length - 1; noteIndex >= 0; noteIndex -= 1) {
            const importedNote = importedNotes[noteIndex];
            if (isDuplicateContent(importedNote.content)) {
              stats.skip += 1;
              stats.reasons.push(`${file.name}: ${importedNote.title} - ${text.duplicateSkipped}`);
              continue;
            }
            const now = new Date().toISOString();
            state.notes.unshift({
              id: createId(`${index}-${noteIndex}`),
              title: uniqueTitle(importedNote.title),
              content: importedNote.content,
              encoding: parsed.encoding,
              sourceName: file.name,
              createdAt: now,
              importedAt: now,
              sourceModifiedAt: file.lastModified ? new Date(file.lastModified).toISOString() : null,
              updatedAt: null
            });
            stats.success += 1;
          }
        }
      } catch (error) {
        stats.fail += 1;
        stats.reasons.push(`${file.name}: ${error.message || "\u89e3\u6790\u5931\u8d25"}`);
      }

      if (index % 8 === 0) await waitFrame();
    }

    state.view = "notes";
    if (state.notes.length > 0) state.activeId = state.notes[0].id;
    state.editingId = null;
    updateProgress(files.length, files.length, stats, text.importDone);
    showFinished(text.importDone, `${text.successImport} ${stats.success} ${text.txtFiles}`, stats);
    els.fileInput.value = "";
    els.folderInput.value = "";
    render();
  }

  function isTxtFile(file) {
    return file.type === "text/plain" || /\.txt$/i.test(file.name);
  }

  async function parseTxtFile(file) {
    const buffer = await file.arrayBuffer();
    const decoded = decodeText(new Uint8Array(buffer));
    return {
      title: file.name.replace(/\.[^.]+$/, "").trim() || text.untitled,
      content: decoded.text.replace(/\r\n/g, "\n"),
      encoding: decoded.encoding
    };
  }

  function decodeText(bytes) {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      return { text: new TextDecoder("utf-8").decode(bytes.subarray(3)), encoding: "UTF-8 BOM" };
    }

    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return { text: new TextDecoder("utf-16le").decode(bytes.subarray(2)), encoding: "UTF-16 LE" };
    }

    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      return { text: new TextDecoder("utf-16be").decode(bytes.subarray(2)), encoding: "UTF-16 BE" };
    }

    try {
      return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "UTF-8" };
    } catch (error) {
      for (const label of ["gb18030", "gbk", "big5"]) {
        try {
          return { text: new TextDecoder(label).decode(bytes), encoding: label.toUpperCase() };
        } catch (innerError) {
          continue;
        }
      }
    }

    return { text: new TextDecoder().decode(bytes), encoding: "Auto" };
  }

  function expandImportedNotes(parsed) {
    const content = parsed.content.trim();
    if (!content) return [];

    const separatorPattern = /\n\s*-{10,}\s*\n/g;
    if (!separatorPattern.test(content)) {
      return [{ title: parsed.title, content: parsed.content }];
    }

    return content
      .split(separatorPattern)
      .map((section, index) => parseMergedSection(section, parsed.title, index))
      .filter((note) => note.content.trim() || note.title.trim());
  }

  function parseMergedSection(section, fallbackTitle, index) {
    const normalized = section.replace(/^\s+|\s+$/g, "");
    const lines = normalized.split("\n");
    const firstLine = (lines[0] || "").trim();

    if (firstLine.startsWith("# ")) {
      return {
        title: firstLine.slice(2).trim() || fallbackTitle,
        content: lines.slice(1).join("\n").replace(/^\n+/, "")
      };
    }

    return {
      title: index === 0 ? fallbackTitle : `${fallbackTitle} (${index + 1})`,
      content: normalized
    };
  }

  function uniqueTitle(title) {
    const titles = new Set(state.notes.map((note) => note.title));
    if (!titles.has(title)) return title;

    let index = 2;
    let candidate = `${title} (${index})`;
    while (titles.has(candidate)) {
      index += 1;
      candidate = `${title} (${index})`;
    }
    return candidate;
  }

  function updateActiveNote() {
    const note = editingNote();
    if (!note) return;

    note.title = els.titleInput.value.trim() || text.untitled;
    note.content = els.contentEditor.value;
    note.updatedAt = new Date().toISOString();
    renderListOnly();
    updateStats();
  }

  function activeNote() {
    return currentList().find((note) => note.id === state.activeId);
  }

  function editingNote() {
    return state.notes.find((note) => note.id === state.editingId);
  }

  function selectNote(id) {
    state.activeId = id;
    state.editingId = null;
    hideContextMenu();
    render();
  }

  function deleteNote(id) {
    const deletedIndex = state.notes.findIndex((note) => note.id === id);
    if (deletedIndex < 0) return;

    const [deletedNote] = state.notes.splice(deletedIndex, 1);
    deletedNote.deletedAt = new Date().toISOString();
    state.trash.unshift(deletedNote);
    if (state.activeId === id) {
      state.activeId = state.notes[deletedIndex]?.id || state.notes[deletedIndex - 1]?.id || null;
    }
    if (state.editingId === id) state.editingId = null;
    if (state.contextNoteId === id) state.contextNoteId = null;
    hideContextMenu();
    render();
  }

  function restoreNote(id) {
    const index = state.trash.findIndex((note) => note.id === id);
    if (index < 0) return;
    const [note] = state.trash.splice(index, 1);
    note.deletedAt = null;
    state.notes.unshift(note);
    state.view = "notes";
    state.activeId = note.id;
    state.editingId = null;
    hideContextMenu();
    render();
  }

  function deleteForever(id) {
    const index = state.trash.findIndex((note) => note.id === id);
    if (index < 0) return;
    state.trash.splice(index, 1);
    state.activeId = state.trash[index]?.id || state.trash[index - 1]?.id || null;
    state.editingId = null;
    hideContextMenu();
    render();
  }

  function openContextMenu(event, id) {
    event.preventDefault();
    state.activeId = id;
    state.editingId = null;
    state.contextNoteId = id;
    renderListOnly();
    renderEditor();
    els.editNoteBtn.textContent = state.view === "trash" ? text.restore : text.edit;
    els.deleteNoteBtn.textContent = state.view === "trash" ? text.deleteForever : text.moveToTrash;

    const menuWidth = 132;
    const menuHeight = 76;
    const left = Math.min(event.clientX, window.innerWidth - menuWidth - 8);
    const top = Math.min(event.clientY, window.innerHeight - menuHeight - 8);
    els.noteContextMenu.style.left = `${Math.max(8, left)}px`;
    els.noteContextMenu.style.top = `${Math.max(8, top)}px`;
    els.noteContextMenu.classList.add("show");
    els.noteContextMenu.setAttribute("aria-hidden", "false");
  }

  function hideContextMenu() {
    els.noteContextMenu.classList.remove("show");
    els.noteContextMenu.setAttribute("aria-hidden", "true");
  }

  function editContextNote() {
    if (!state.contextNoteId) return;
    if (state.view === "trash") {
      restoreNote(state.contextNoteId);
      return;
    }
    state.activeId = state.contextNoteId;
    state.editingId = state.contextNoteId;
    hideContextMenu();
    render();
    els.titleInput.focus();
  }

  function deleteContextNote() {
    if (!state.contextNoteId) return;
    if (state.view === "trash") {
      deleteForever(state.contextNoteId);
      return;
    }
    deleteNote(state.contextNoteId);
  }

  function toggleTrashView() {
    state.view = "trash";
    state.editingId = null;
    state.contextNoteId = null;
    const list = sortedCurrentList();
    state.activeId = list[0]?.id || null;
    hideContextMenu();
    render();
  }

  function showNotesView() {
    state.view = "notes";
    state.editingId = null;
    state.contextNoteId = null;
    state.activeId = sortedCurrentList()[0]?.id || null;
    hideContextMenu();
    render();
  }

  function render() {
    renderListOnly();
    renderEditor();
    updateStats();
    updateActions();
  }

  function renderListOnly() {
    els.noteRows.replaceChildren();
    els.trashToggleBtn.textContent = state.trash.length > 0 ? `${text.trash} ${state.trash.length}` : text.trash;
    els.trashToggleBtn.classList.toggle("active", state.view === "trash");
    els.notesViewBtn.classList.toggle("active", state.view === "notes");
    const list = sortedCurrentList();

    if (list.length === 0) {
      const placeholder = document.createElement("div");
      placeholder.className = "list-placeholder";
      placeholder.textContent = state.view === "trash" ? `${text.trash} 0` : text.listPlaceholder;
      els.noteRows.appendChild(placeholder);
      appendBlankRows(7);
      return;
    }

    list.forEach((note) => {
      const row = document.createElement("div");
      row.className = `note-row${note.id === state.activeId ? " active" : ""}${note.id === state.editingId ? " editing" : ""}${state.view === "trash" ? " trashed" : ""}`;
      row.setAttribute("role", "button");
      row.setAttribute("tabindex", "0");
      row.addEventListener("click", () => selectNote(note.id));
      row.addEventListener("contextmenu", (event) => openContextMenu(event, note.id));
      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectNote(note.id);
        }
      });

      const title = document.createElement("strong");
      title.textContent = note.title;

      const time = document.createElement("span");
      time.textContent = formatTime(displayTime(note));

      row.append(title, time);
      els.noteRows.appendChild(row);
    });

    appendBlankRows(Math.max(0, 8 - list.length));
  }

  function appendBlankRows(count) {
    for (let index = 0; index < count; index += 1) {
      const row = document.createElement("div");
      row.className = "blank-row";
      els.noteRows.appendChild(row);
    }
  }

  function renderEditor() {
    const note = activeNote();
    const isEditing = Boolean(note && note.id === state.editingId);
    els.titleInput.disabled = !isEditing;
    els.contentEditor.disabled = !isEditing;
    els.titleInput.value = note ? note.title : "";
    els.contentEditor.value = note ? note.content : "";
  }

  function updateStats() {
    const total = state.notes.length;
    const chars = state.notes.reduce((sum, note) => sum + note.content.length, 0);
    els.statsBar.textContent = total === 0 && state.trash.length === 0
      ? text.statsPlaceholder
      : `${text.totalPrefix} ${total} ${text.notesUnit} / ${text.trash} ${state.trash.length} / ${chars} ${text.charsUnit}`;
  }

  function updateActions() {
    const allDisabled = exportableNotes().length === 0;
    const selectedDisabled = selectedNoteArray().length === 0;
    els.exportMenuBtn.disabled = allDisabled;
    els.exportAllTxtBtn.disabled = allDisabled;
    els.exportSelectedTxtBtn.disabled = selectedDisabled;
    if (els.clearBtn) els.clearBtn.disabled = allDisabled;
  }

  function formatTime(value) {
    const date = new Date(value);
    const pad = (num) => String(num).padStart(2, "0");
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function exportMergedTxt(notes, fileName) {
    hideExportMenu();
    if (!notes.length) return;
    const merged = notes
      .map((note) => `# ${note.title}\n\n${note.content}`)
      .join("\n\n------------------------------\n\n");
    downloadFile(fileName, merged, "text/plain;charset=utf-8");
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function clearAll() {
    state.notes = [];
    state.trash = [];
    state.activeId = null;
    state.editingId = null;
    state.contextNoteId = null;
    hideContextMenu();
    render();
  }

  function showProgress() {
    els.progressModal.classList.add("show");
    els.progressModal.setAttribute("aria-hidden", "false");
    els.closeModalBtn.disabled = true;
    els.modalTitle.textContent = text.importing;
    renderResultReasons([]);
  }

  function hideProgress() {
    els.progressModal.classList.remove("show");
    els.progressModal.setAttribute("aria-hidden", "true");
  }

  function updateProgress(done, total, stats, message) {
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    els.progressBar.style.width = `${percent}%`;
    els.modalText.textContent = message;
    els.successCount.textContent = String(stats.success);
    els.skipCount.textContent = String(stats.skip);
    els.failCount.textContent = String(stats.fail);
    renderResultReasons(stats.reasons || []);
  }

  function showFinished(title, message, stats) {
    els.progressModal.classList.add("show");
    els.progressModal.setAttribute("aria-hidden", "false");
    els.modalTitle.textContent = title;
    els.modalText.textContent = message;
    els.progressBar.style.width = "100%";
    els.successCount.textContent = String(stats.success);
    els.skipCount.textContent = String(stats.skip);
    els.failCount.textContent = String(stats.fail);
    renderResultReasons(stats.reasons || []);
    els.closeModalBtn.disabled = false;
  }

  function renderResultReasons(reasons) {
    els.resultList.replaceChildren();
    reasons.forEach((reason) => {
      const item = document.createElement("li");
      item.textContent = reason;
      els.resultList.appendChild(item);
    });
  }

  function waitFrame() {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  function createId(suffix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return `${Date.now()}-${suffix || Math.random().toString(16).slice(2)}`;
  }

  function currentList() {
    return state.view === "trash" ? state.trash : state.notes;
  }

  function sortedCurrentList() {
    return currentList().slice().sort((left, right) => {
      return new Date(displayTime(right) || 0).getTime() - new Date(displayTime(left) || 0).getTime();
    });
  }

  function exportableNotes() {
    return state.view === "trash" ? state.trash : state.notes;
  }

  function selectedNoteArray() {
    const note = activeNote();
    return note ? [note] : [];
  }

  function normalizedContent(content) {
    return content.replace(/\r\n/g, "\n").trim();
  }

  function isDuplicateContent(content) {
    const incoming = normalizedContent(content);
    if (!incoming) return false;
    return state.notes.some((note) => normalizedContent(note.content) === incoming);
  }

  function displayTime(note) {
    if (note.updatedAt) return note.updatedAt;
    if (note.sourceName) return note.sourceModifiedAt || note.importedAt || note.createdAt;
    return note.createdAt || note.importedAt || note.sourceModifiedAt || note.deletedAt;
  }
})();
