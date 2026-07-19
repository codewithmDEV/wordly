/**
 * Wordly — Single Page Application Dictionary
 * ---------------------------------------------
 * Fetches word data from the Free Dictionary API and renders it dynamically.
 * Features: search, pronunciation playback, save/favorite words, theme toggle.
 */

// ---------------------------------------------------------------------------
// DOM REFERENCES
// ---------------------------------------------------------------------------
const searchForm = document.getElementById("search-form");
const wordInput = document.getElementById("word-input");
const statusMessage = document.getElementById("status-message");
const wordCard = document.getElementById("word-card");
const wordTitle = document.getElementById("word-title");
const wordPhonetic = document.getElementById("word-phonetic");
const playAudioBtn = document.getElementById("play-audio");
const saveWordBtn = document.getElementById("save-word");
const meaningsContainer = document.getElementById("meanings");
const savedList = document.getElementById("saved-list");
const emptySavedMsg = document.getElementById("empty-saved");
const themeToggleBtn = document.getElementById("theme-toggle");

// ---------------------------------------------------------------------------
// STATE
// ---------------------------------------------------------------------------
let savedWords = []; // array of saved word strings
let currentWord = null; // the word currently displayed
let currentAudioUrl = null; // pronunciation audio URL, if available

const API_BASE = "https://api.dictionaryapi.dev/api/v2/entries/en/";

// ---------------------------------------------------------------------------
// API CALL
// ---------------------------------------------------------------------------

/**
 * Fetches dictionary data for a given word from the Free Dictionary API.
 * @param {string} word - The word to search for.
 * @returns {Promise<Array<object>>} - Resolves with the API response array.
 * @throws {Error} - If the word is not found or the request fails.
 */
async function fetchWordData(word) {
  const response = await fetch(`${API_BASE}${encodeURIComponent(word)}`);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`No definitions found for "${word}". Try another word.`);
    }
    throw new Error("Something went wrong while fetching the definition.");
  }

  return response.json();
}

// ---------------------------------------------------------------------------
// RENDERING
// ---------------------------------------------------------------------------

/**
 * Shows a status message to the user (loading, error, or cleared).
 * @param {string} message - The text to display.
 * @param {"loading"|"error"|""} type - Message style type.
 */
function setStatus(message, type = "") {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
}

/**
 * Builds the HTML for a single meaning block (part of speech + definitions).
 * Uses map() to transform definition objects into list item strings.
 * @param {object} meaning - A "meaning" object from the API response.
 * @returns {string} - HTML string for this meaning block.
 */
function renderMeaning(meaning) {
  const definitionItems = meaning.definitions
    .map((def) => {
      const example = def.example
        ? `<div class="example">e.g. "${def.example}"</div>`
        : "";
      return `<li>${def.definition}${example}</li>`;
    })
    .join("");

  // Gather synonyms from all definitions in this meaning, using filter + flat.
  const synonyms = meaning.synonyms && meaning.synonyms.length > 0
    ? `<div class="synonyms"><span>Synonyms:</span> ${meaning.synonyms.slice(0, 6).join(", ")}</div>`
    : "";

  return `
    <div class="meaning-block">
      <span class="part-of-speech">${meaning.partOfSpeech}</span>
      <ul class="definition-list">${definitionItems}</ul>
      ${synonyms}
    </div>
  `;
}

/**
 * Renders a full word entry (title, phonetic, audio, meanings) to the DOM.
 * @param {object} entry - A single word entry object from the API.
 */
function renderWordCard(entry) {
  currentWord = entry.word;
  wordTitle.textContent = entry.word;

  // Phonetic text — fall back gracefully if not provided.
  const phoneticText = entry.phonetic || (entry.phonetics.find((p) => p.text)?.text) || "";
  wordPhonetic.textContent = phoneticText;

  // Find first phonetic entry that has an audio file.
  const phoneticWithAudio = entry.phonetics.find((p) => p.audio);
  currentAudioUrl = phoneticWithAudio ? phoneticWithAudio.audio : null;
  playAudioBtn.classList.toggle("hidden", !currentAudioUrl);

  // Render all meanings using map(), then join into one HTML string.
  meaningsContainer.innerHTML = entry.meanings.map(renderMeaning).join("");

  // Reflect saved state on the save button.
  updateSaveButtonState();

  wordCard.classList.remove("hidden");
}

/**
 * Updates the save button's appearance depending on whether the current
 * word is already saved.
 */
function updateSaveButtonState() {
  const isSaved = savedWords.includes(currentWord);
  saveWordBtn.textContent = isSaved ? "❤️" : "🤍";
  saveWordBtn.classList.toggle("saved", isSaved);
  saveWordBtn.setAttribute("aria-label", isSaved ? "Remove word from favorites" : "Save word to favorites");
}

/**
 * Re-renders the saved words list in the DOM based on the savedWords array.
 */
function renderSavedList() {
  // Clear existing list items except the empty-state placeholder.
  savedList.innerHTML = "";

  if (savedWords.length === 0) {
    savedList.appendChild(emptySavedMsg);
    emptySavedMsg.classList.remove("hidden");
    return;
  }

  savedWords.forEach((word) => {
    const li = document.createElement("li");
    li.textContent = word;
    li.setAttribute("tabindex", "0");
    li.setAttribute("role", "button");
    li.setAttribute("aria-label", `Look up saved word ${word}`);

    // Clicking the word re-searches it.
    li.addEventListener("click", () => {
      wordInput.value = word;
      searchWord(word);
    });

    // Small remove (x) button inside each saved tag.
    const removeBtn = document.createElement("button");
    removeBtn.textContent = "✕";
    removeBtn.setAttribute("aria-label", `Remove ${word} from saved words`);
    removeBtn.addEventListener("click", (event) => {
      event.stopPropagation(); // don't trigger the li's click (re-search)
      toggleSaveWord(word);
    });

    li.appendChild(removeBtn);
    savedList.appendChild(li);
  });
}

// ---------------------------------------------------------------------------
// EVENT HANDLERS / LOGIC
// ---------------------------------------------------------------------------

/**
 * Adds or removes a word from the savedWords array, then re-renders.
 * @param {string} word - The word to toggle.
 */
function toggleSaveWord(word) {
  if (savedWords.includes(word)) {
    savedWords = savedWords.filter((w) => w !== word); // filter() removes it
  } else {
    savedWords.push(word);
  }
  renderSavedList();
  if (word === currentWord) {
    updateSaveButtonState();
  }
}

/**
 * Runs a full search: fetches data for a word and updates the UI.
 * Handles loading state and errors gracefully.
 * @param {string} rawWord - The word typed by the user.
 */
async function searchWord(rawWord) {
  const word = rawWord.trim();

  if (!word) {
    setStatus("Please enter a word to search.", "error");
    return;
  }

  setStatus(`Searching for "${word}"...`, "loading");
  wordCard.classList.add("hidden");

  try {
    const data = await fetchWordData(word);
    renderWordCard(data[0]); // API returns an array; use the first entry
    setStatus("", "");
  } catch (error) {
    setStatus(error.message, "error");
  }
}

// Handle form submission (Enter key or Search button click)
searchForm.addEventListener("submit", (event) => {
  event.preventDefault(); // prevent page reload — keeps this an SPA
  searchWord(wordInput.value);
});

// Play pronunciation audio
playAudioBtn.addEventListener("click", () => {
  if (currentAudioUrl) {
    const audio = new Audio(currentAudioUrl);
    audio.play().catch(() => {
      setStatus("Unable to play audio for this word.", "error");
    });
  }
});

// Save/unsave the currently displayed word
saveWordBtn.addEventListener("click", () => {
  if (currentWord) {
    toggleSaveWord(currentWord);
  }
});

// Toggle dark/light theme
themeToggleBtn.addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark-theme");
  themeToggleBtn.textContent = isDark ? "☀️ Light Mode" : "🌙 Dark Mode";
});

// Initialize saved list on page load
renderSavedList();