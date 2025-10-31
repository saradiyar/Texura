// service-worker.js

// 1. Set the default behavior: OPEN_SIDEPANEL
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'openSidePanel',
    title: 'Open FocusTube Notes',
    contexts: ['all']
  });
  // Set the default action for the icon click to open the side panel
  chrome.action.enable()
});

// 2. Open the side panel on extension icon click
chrome.action.onClicked.addListener((tab) => {
  // This logic ensures it works even if the default behavior is overridden
  chrome.sidePanel.setOptions({
    tabId: tab.id,
    path: 'sidepanel.html',
    enabled: true
  });
  chrome.sidePanel.open({ tabId: tab.id });
});

// 3. (Optional but good) Also open on context menu click
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'openSidePanel') {
    await chrome.sidePanel.setOptions({
      tabId: tab.id,
      path: 'sidepanel.html',
      enabled: true
    });
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// 1. Listen for messages from the side panel (to start) and content script (with data/error)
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
        // --- NEW: ROBUSTNESS CHECK ---
        if (typeof chrome.ai === 'undefined' || !chrome.ai.canCreateTextSession) {
          throw new Error("The chrome.ai API is not available. Ensure all flags (Prompt, Writer, Summarizer) are enabled and the on-device model is downloaded via chrome://components.");
        }
        // --- 0. Check if AI is available ---
        const aiAvailable = await chrome.ai.canCreateTextSession();
        if (aiAvailable !== "readily") {
          throw new Error("Built-in AI is not available. Please enable it in Chrome flags.");
        }

        const transcript = request.data;

        // Notify side panel we are working
        chrome.runtime.sendMessage({ action: "displayLoading" });

        // --- 1. CLASSIFY (Prompt API) ---
        const analysisPrompt = `
          Analyze the following transcript excerpt and classify its type.
          Respond with ONLY a single JSON object.
          Example: {"type": "Tutorial", "domain": "Software"} or {"type": "Lecture", "domain": "History"}
          
          Transcript: ${transcript.substring(0, 1500)}
        `;
        
        let analysisJSON = await chrome.ai.prompt(analysisPrompt);
        // Clean up potential markdown code fences
        analysisJSON = analysisJSON.replace(/```json\n|\n```/g, '').trim(); 
        const classification = JSON.parse(analysisJSON);
        
        // --- 2. SUMMARIZE (Summarizer API) ---
        const summary = await chrome.ai.summarizer(transcript, { length: 'short' });

        // --- 3. WRITE (Writer API) ---
        let writerPrompt;
        let tone;

        if (classification.type.toLowerCase() === "tutorial") {
          writerPrompt = `
            You are an expert technical writer. 
            Convert the following video transcript into a clear, step-by-step guide.
            Use Markdown formatting. Identify each distinct step.
            Ignore conversational filler. Start directly with the first step.
            
            Transcript: ${transcript}
          `;
          tone = 'instructional';
        } else { // Default to Lecture/Explanatory
          writerPrompt = `
            You are an expert note-taker. 
            Convert the following lecture transcript into a hierarchical outline using Markdown.
            Identify main topics (##), sub-topics (###), and key definitions or facts (* bullet points).
            
            Transcript: ${transcript}
          `;
          tone = 'educational';
        }
        
        const structuredText = await chrome.ai.writer(writerPrompt);

        // --- 4. REFINE (Rewriter API) ---
        // This makes the text flow better and ensures the tone is perfect.
        const refinedText = await chrome.ai.rewriter(structuredText, { 
          tone: tone, 
          clarity: 'high',
          length: 'unchanged'
        });

        // --- 5. (Optional) PROOFREAD ---
        // Good for a final polish
        const finalText = await chrome.ai.proofreader(refinedText);

        // --- 6. Send final result to side panel ---
        chrome.runtime.sendMessage({ 
          action: "displayResult", 
          summary: summary, 
          content: finalText 
        });

      } catch (error) {
        console.error("AI processing failed:", error);
        chrome.runtime.sendMessage({ 
          action: "displayError", 
          error: `AI Error: ${error.message}` 
        });
      }
    })();
    return true; // Async response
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