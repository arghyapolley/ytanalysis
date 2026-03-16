

const ytInput = document.getElementById("ytApiKey");
const claudeInput = document.getElementById("claudeApiKey");
const saveBtn = document.getElementById("saveBtn");
const testBtn = document.getElementById("testBtn");
const statusMsg = document.getElementById("statusMsg");
const intervalSel = document.getElementById("checkInterval");


chrome.storage.sync.get(["ytApiKey", "claudeApiKey", "checkInterval"], (data) => {
  if (data.ytApiKey) ytInput.value = data.ytApiKey;
  if (data.claudeApiKey) claudeInput.value = data.claudeApiKey;
  if (data.checkInterval) intervalSel.value = data.checkInterval;
});


saveBtn.addEventListener("click", () => {
  const ytKey = ytInput.value.trim();
  const claudeKey = claudeInput.value.trim();
  const interval = parseInt(intervalSel.value);

  if (!ytKey) {
    showMsg("YouTube API key is required", false);
    return;
  }

  chrome.storage.sync.set({ ytApiKey: ytKey, claudeApiKey: claudeKey, checkInterval: interval }, () => {
    showMsg("✓ Saved successfully!", true);

    chrome.runtime.sendMessage({ type: "UPDATE_INTERVAL", interval });
  });
});


testBtn.addEventListener("click", async () => {
  const key = ytInput.value.trim();
  if (!key) { showMsg("Enter a YouTube API key first", false); return; }

  testBtn.disabled = true;
  testBtn.textContent = "Testing...";

  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=dQw4w9WgXcQ&key=${key}`
    );
    const data = await res.json();
    if (data.error) {
      showMsg(`❌ Error: ${data.error.message}`, false);
    } else if (data.items) {
      showMsg("✓ YouTube API key is valid!", true);
    } else {
      showMsg("Unexpected response — check key", false);
    }
  } catch (e) {
    showMsg(`❌ Network error: ${e.message}`, false);
  }

  testBtn.disabled = false;
  testBtn.textContent = "Test Connection";
});

function showMsg(text, ok) {
  statusMsg.textContent = text;
  statusMsg.className = `status-msg ${ok ? "ok" : "err"}`;
  statusMsg.style.display = "inline";
  setTimeout(() => (statusMsg.style.display = "none"), 4000);
}
