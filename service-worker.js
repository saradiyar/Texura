// service-worker.js
const YOUTUBE_ORIGIN = 'https://www.youtube.com/watch';
// Allows users to open the side panel by clicking on the action toolbar icon
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error(error));

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (!tab.url) return;
  const url = new URL(tab.url);
  console.log(url.origin);
  // Enables the side panel on google.com
  if (url.origin === YOUTUBE_ORIGIN) {
    await chrome.sidePanel.setOptions({
      tabId,
      path: 'sidepanel.html',
      enabled: true
    });
  } else {
    // Disables the side panel on all other sites
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: false
    });
  }
});

// Set the default behavior: OPEN_SIDEPANEL
chrome.runtime.onInstalled.addListener(async (tab) => {
  const url = new URL(tab.url);
  if (url.origin === YOUTUBE_ORIGIN) {
  chrome.contextMenus.create({
    id: 'openSidePanel',
    title: 'Open Texura',
    contexts: ['all']
  });
  // Set the default action for the icon click to open the side panel
   chrome.sidePanel.open({ tabId: tab.id });
}else {
    // Disables the side panel on all other sites
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: false
    });
  }
});

// Open the side panel on extension icon click
chrome.action.onClicked.addListener(async (tab) => {
  const url = new URL(tab.url);
  console.log(url);
  // This logic ensures it works even if the default behavior is overridden
  if ((url.origin+url.pathname) === YOUTUBE_ORIGIN) {
  chrome.sidePanel.setOptions({
    tabId: tab.id,
    path: 'sidepanel.html',
    enabled: true
  });
  chrome.sidePanel.open({ tabId: tab.id });
}
else {
    // Disables the side panel on all other sites
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: false
    });
  }
});

//Also open on context menu click
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'openSidePanel') {
    await chrome.sidePanel.setOptions({
      tabId: tab.id,
      path: 'sidepanel.html',
      enabled: true
    });
    chrome.sidePanel.open({ tabId: tab.id });
  }
  else {
    // Disables the side panel on all other sites
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: false
    });
  }
});

//Check if model available on client-side.
async function checkModel(){
  if (!('LanguageModel' in self)) {
      throw new Error('LanguageModel is not supported.');
    }

    const availability = await LanguageModel.availability();
    if (availability === 'unavailable') {
      throw new Error('LanguageModel is not available.');
    }

    let modelNewlyDownloaded = false;
    if (availability !== 'available') {
      modelNewlyDownloaded = true;
    }
    console.log(`LanguageModel is ${availability}.`);
    sessionCreationTriggered = true;

    const llmSession = await LanguageModel.create({
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
           console.log(`Downloaded ${e.loaded * 100}%`);
        });
      },
    });
    return llmSession;
}

// Listen for messages from the side panel (to start) and content script (with data/error)
// Listen for messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

  if (request.action === "startProcessing") {
    (async () => {
      const tab = await getCurrentTab();
      if (tab && tab.url.includes("youtube.com/watch")) {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content-script.js']
        });
      } else {
        chrome.runtime.sendMessage({
          action: "displayError",
          error: "This extension only works on YouTube video pages."
        });
      }
    })();
    return true;
  }

  else if (request.action === "processTranscript") {
    // AI Pipeline starts HERE!
    (async () => {
      try {
        const session = await checkModel();
        const transcript = request.data;

        // Notify side panel we are working
        chrome.runtime.sendMessage({ action: "displayLoading" });
               
        // --- 1. CLASSIFY (Prompt API) ---
        const schema = {
          "type": "object",
          "properties": {
            "vidType": {
              "type": "string"
            },
            "vidDomain": {
              "type": "string"
            }
          },
          "required": ["vidType", "vidDomain"],
          "additionalProperties": false
        };
        const analysisPrompt = `
          Analyze the following transcript excerpt and classify its type, and domain.
          Transcript: ${transcript["fullText"].substring(0, 1500)}
        `;
        //check if we have enough quota remaining before run the prompt
        checkInputQuota(session,analysisPrompt);
        let analysisJSON = await session.prompt(analysisPrompt, {
            responseConstraint: schema,
          });
      
        const classification = JSON.parse(analysisJSON);
        console.log(classification)
        const refinePrompt = `You are an expert content writer.
Given:
- Transcript: ${transcript.fullText}
- Classification:
  - Type: ${classification.vidType}
  - Domain: ${classification.vidDomain}

Your task:
1. Analyze the transcript and its classification.
2. Determine the most appropriate writing format (e.g., "lecture notes", "step-by-step guide", "article", "blog post", "recipe", or another suitable structure) based on the classification type and domain.
3. Rewrite the transcript into a **well-organized, concise, and professional HTML document** that reflects that structure.
4. Use an appropriate tone and style:
   - If the type indicates a tutorial, use an *instructional* tone.
   - If the type indicates a lecture, use an *educational* tone.
   - If the type indicates a conference or presentation, use a *professional summary* tone.
   - If the type indicates an interview, use a *conversational* tone.
   - If the type indicates entertainment or storytelling, use an *engaging* tone.
5. Omit small talk, greetings, and filler phrases.
6. Use **semantic HTML only** — for example:
   - Headings: '<h1>', '<h2>', '<h3>'
   - Paragraphs: '<p>'
   - Lists: '<ul>', '<ol>', '<li>'
   - Code blocks or examples: '<pre><code>'
   - Emphasis: '<strong>', '<em>'
7. Do **not** include any inline CSS,Internal (or Embedded) CSS, style attributes, or classes. Keep it pure semantic HTML.
8. Do **not** include (<!DOCTYPE html>,<html></html>,<head></head>,<body></body>) tags.
9. Begin immediately with the content, not with any explanation of what you’re doing.

Output Format:
A single coherent, clean HTML document suitable for readers interested in the "${classification.vidDomain}" domain.

Output only the HTML document (no Markdown, no extra commentary).
`
        //check if we have enough quota remaining before run the prompt
        checkInputQuota(session,refinePrompt);
        let refinedText = await session.promptStreaming(refinePrompt);
        let textBuffer = "";

        // This regex now looks for any complete HTML block element.
        // It captures (non-greedily) everything up to a closing p, h1-h6, ul, ol, or a self-closing hr tag.
        const paragraphBoundary = /(.*?(?:<\/p>|<\/h[1-6]>|<\/ul>|<\/ol>|<hr\s*\/?>))/gis;

        for await (const chunk of refinedText) {
          console.log(chunk);
          textBuffer += chunk;
          let match = textBuffer.match(paragraphBoundary);
          console.log(match);
          console.log(textBuffer);
          while (match) {
            // The complete HTML element (e.g., "<p>Hello</p>")
            const completeElement = match[0]; // Use group 1 (the content)
            console.log(completeElement);
            await chrome.runtime.sendMessage({
              action: "streamChunk",
              data: completeElement
            });

            // Remove the sent element from the buffer
            textBuffer = textBuffer.substring(completeElement.length);

            // Check for another complete element in the remaining buffer
            match = textBuffer.match(paragraphBoundary);
          }
        }
        // Send any remaining text
        if (textBuffer.length > 0) {
          await chrome.runtime.sendMessage({
            action: "streamChunk",
            data: textBuffer
          });
        }
        // --- END OF NEW BUFFER LOGIC ---
        await chrome.runtime.sendMessage({ action: "streamEnd" });
        session.destroy();
        sendResponse({ success: true });

      } catch (error) {
        console.error("AI processing failed:", error);
        chrome.runtime.sendMessage({
          action: "displayError",
          error: `AI Error: ${error.message}`
        });
      }
    })();
        return true;
  }

  else if (request.action === "transcriptError") {
    chrome.runtime.sendMessage({
      action: "displayError",
      error: request.error
    });
  }

  return true;
});

// Helper function to get the current active tab
async function getCurrentTab() {
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}
//Function to check if we have enough quota remaining before run the prompt
async function checkInputQuota(session,prompt){
  promptOuotaUsage=await session.measureInputUsage(prompt);
        if (promptOuotaUsage > (session.inputQuota-session.inputUsage)) {
          throw new Error("Oops...the video is too long for the extension try shorter video.");
        }
}