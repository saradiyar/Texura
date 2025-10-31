// content-script.js

/**
 * Wait for an element to appear in the DOM.
 */
function waitForElement(selector, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    function check() {
      const element = document.querySelector(selector);
      if (element) resolve(element);
      else if (Date.now() - startTime > timeout)
        reject(new Error(`Element "${selector}" not found after ${timeout}ms`));
      else requestAnimationFrame(check);
    }
    check();
  });
}

/**
 * Find an element by exact text content (case-insensitive).
 */
function findElementByText(selector, text) {
  const elements = document.querySelectorAll(selector);
  for (const el of elements) {
    if (el.textContent.trim().toLowerCase() === text.toLowerCase()) return el;
  }
  return null;
}

/**
 * Find & Toggle between Chapters and Transcript buttons if they existed.
 */
async function ensureTranscriptActive() {
  // Query both buttons by their aria-label attributes
  const chaptersBtn = document.querySelector('button[aria-label="Chapters"]')||document.querySelector('button[aria-label="Timeline"]');
  const transcriptBtn = document.querySelector('button[aria-label="Transcript"]');

  // Check if the transcript button exists at all
  if (!transcriptBtn) {
    console.warn("Transcript button not found — transcript may be unavailable.");
    return false;
  }

  // If there’s a Chapters button, click it first to trigger YouTube’s lazy load
  if (chaptersBtn) {
    chaptersBtn.click();
    console.log("Clicked Chapters button to trigger transcript panel.");
    // Now click the Transcript button
    transcriptBtn.click();
    console.log("Clicked Transcript button to load transcript.");


    return true;
  }
}

async function getTranscript() {
  try {
    // 1. Click "...more" if needed to reveal all menu items
    const moreButton = document.querySelector('tp-yt-paper-button#expand');
    if (moreButton) {
      moreButton.click();
      await new Promise(r => setTimeout(r, 500));
    }

    // 2. Click the "Show transcript" button (new style)
    let showTranscriptBtn = findElementByText(
      'button.yt-spec-button-shape-next span.yt-core-attributed-string',
      'Show transcript'
    );

    if (!showTranscriptBtn) {
      throw new Error("Couldn't find the 'Show transcript' button.");
    }

    showTranscriptBtn.closest('button').click();
    console.log("Clicked 'Show transcript' button.");

    // 3. Wait for transcript panel to load
    await waitForElement(
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
    );
    // 4. Toggle between Chapters and Transcript button if existed in transcript panel
    ensureTranscriptActive();

    // 5. Wait for transcript segments container
    await waitForElement('#segments-container');

    // 6. Extract transcript data
    const segments = document.querySelectorAll('ytd-transcript-segment-renderer');
    if (segments.length === 0) throw new Error('No transcript segments found.');

    let transcriptData = [];
    segments.forEach(seg => {
      const timeEl = seg.querySelector('.segment-timestamp');
      const textEl = seg.querySelector('.segment-text');
      if (timeEl && textEl) {
        transcriptData.push({
          time: timeEl.innerText.trim(),
          text: textEl.innerText.trim(),
        });
      }
    });

    if (transcriptData.length === 0) {
      throw new Error('Transcript elements found, but no valid text extracted.');
    }

    // 7. Combine full text (optional)
    const fullTranscript = transcriptData.map(s => s.text).join(' ');

    // 8. Send to background/service worker
    chrome.runtime.sendMessage({
      action: 'processTranscript',
      data: {
        fullText: fullTranscript,
        segments: transcriptData,
      },
    });

  } catch (error) {
    console.error('Transcript Error:', error);
    chrome.runtime.sendMessage({
      action: 'transcriptError',
      error: error.message,
    });
  }
}

// Execute
getTranscript();
