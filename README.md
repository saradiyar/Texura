# **Texura \- Read What You Watch**

*(This logo is hosted. You can also add your logo file to the repository and change the path, e.g., ./icons/logo-256.png)*

Texura is a Chrome extension, built for the **Google Chrome Built-in AI Challenge 2025**, that transforms video content into structured, readable text.

We all process information differently. Some learn best from watching videos, while others absorb information by reading. Texura is for those who find themselves needing to watch a video but *wishing* they could just read it. It bridges the gap for text-based learners, turning any video into a structured document that’s easier to read, scan, and retain.

## **🌟 Key Features**

* **Automatic Transcript Extraction:** Injects into YouTube pages to find and extract the full video transcript.  
* **AI Content Analysis:** Uses the on-device LanguageModel API to classify the video's type (e.g., Tutorial, Lecture, Recipe) and domain (e.g., Software Development, Cooking).  
* **Intelligent Structuring:** Dynamically reformats the raw transcript into the most logical format—turning tutorials into **step-by-step guides**, lectures into **class notes**, and recipes into **ingredients lists and instructions**.  
* **100% On-Device & Private:** All AI processing happens locally using Chrome's built-in LanguageModel API. No data ever leaves your browser.  
* **Real-Time Streaming:** The structured text is streamed to the side panel element-by-element, providing a responsive "live" generation effect.  
* **Tab-Specific Panels:** Each side panel is tied to a specific tab, so you can generate notes for multiple videos across different tabs without them interfering.

## **🎯 Why Texura?**

Unlike a simple summarizer that just gives you the "short version," Texura is designed for **deep comprehension**. It solves the "information mismatch" for text-based learners.

Do you find your focus drifting during long video lectures? Texura provides the *entire* set of information, just in the format you prefer. It rewrites the full transcript, removing filler words and "ums," and intelligently restructures it into a high-quality, professional document. You get all the detail, but in a format you can actually read and retain.

## **⚡ Prerequisites**

Before installing, please ensure your system meets the requirements for the LanguageModel API. **This is essential for the judges to test the extension.**

1. **Google Chrome Version**  
   * Install **Chrome Dev** or **Canary** channel.  
   * Version must be 138.0.x.x or newer.  
2. **System Requirements**  
   * **Storage:** Minimum **22 GB of free disk space** for the AI model download.  
   * **RAM:** 16 GB of RAM or more.  
3. **Policy Acknowledgment**  
   * Review and acknowledge Google's Generative AI Prohibited Uses Policy.

## **🚀 Installation & Setup **

Please follow these 3 steps precisely to enable the on-device AI model.

### **Step 1: Enable Chrome AI Flags**

You must enable the on-device model and the API.

1. Open Chrome and navigate to chrome://flags.  
2. Find **\#optimization-guide-on-device-model**  
   * Set it to **Enabled BypassPerfRequirement**  
   * (This is the most important step and bypasses hardware checks.)  
3. Find **\#prompt-api-for-gemini-nano**  
   * Set it to **Enabled**  
4. Click the **"Relaunch"** button at the bottom of the page.

### **Step 2: Force Download the AI Model**

After relaunching, you must verify the model is downloaded.

1. Open a new tab and go to chrome://components.  
2. Look for **"Optimization Guide On Device Model"**.  
3. Click the **"Check for update"** button. The status should change to "Downloading" and then "Up-to-date" (This may take several minutes).  
4. **Troubleshooting:** If the component is **not on the list**, open any webpage, press **F12** to open DevTools, go to the **Console**, and run:  
   await LanguageModel.availability()

   This command will trigger the component to appear. Go back to chrome://components and repeat Step 3\.

### **Step 3: Install the Texura Extension**

1. Clone this repository:  
   ```bash
   git clone https://github.com/saradiyar/Texura.git
   ```
2. Open Chrome and navigate to chrome://extensions/.  
3. Enable **"Developer mode"** (using the toggle in the top-right corner).  
4. Click **"Load unpacked"**.  
5. Select the texura directory you just cloned.  
6. The Texura icon will appear in your toolbar.

## **⚙️ How to Use**

1. Navigate to any YouTube video that has a transcript (e.g., a tutorial or lecture).  
2. Click on the Texura icon in your toolbar to open side panel.   
3. Click the **"Textify this Video"** button.  
4. The AI will begin processing and streaming the structured HTML notes directly into the side panel.

## **💡 How It Works (Technical Pipeline)**

Texura uses a sophisticated, multi-step AI pipeline to process video content:

1. **Inject & Scrape:** When "Textify this Video" is clicked, content-script.js is injected into the active tab. It finds and programmatically clicks the "Show transcript" button, scrapes all segments, and sends the full text to the service-worker.js.  
2. **Create Session:** The service-worker.js creates a new LanguageModel.create() session.  
3. **Classify:** A session.prompt() call is made with the first 1500 characters of the transcript and a responseConstraint (JSON Schema). This forces the AI to return a clean JSON object: {"vidType": "Tutorial", "vidDomain": "Software"}.  
4. **Refine & Stream:** A final, powerful session.promptStreaming() call is made. This prompt receives the **classification** (Type/Domain) and the **full Transcript text**. It is instructed to *refine* this messy transcript text into a cohesive, professional HTML document, adopting the correct tone and format.  
5. **Buffer & Render:** The service-worker.js buffers the incoming stream from the AI, breaking it at each HTML closing tag (e.g., \</p\>, \</li\>). It sends these complete elements one-by-one to the sidepanel.js, which uses insertAdjacentHTML to render them for a "live typing" effect.  
6. **Cleanup:** The session.destroy() method is called to free up resources.

## **🔒 Privacy & Security**

**Privacy is paramount.**

* **100% On-Device:** All AI processing is handled by the LanguageModel API, which runs entirely on your machine.  
* **No Data Transmission:** No transcript data or personal information is *ever* sent to an external server.  
* **No Tracking:** The extension performs no tracking or data collection.

## **📝 License**

This project is open-source and available under the **MIT License**. See the LICENSE file for more details.

## **⚠️ Troubleshooting**

* **Error: AI Error: AI model is not ready. Status: downloadable**  
  * **Fix:** The model is pending download. Go to chrome://components, find "Optimization Guide On Device Model," and click "Check for update."  
* **Error: AI Error: AI model is not ready. Status: unavailable**  
  * **Fix:** Double-check that you have completed **Step 1 (Flags)** and **Step 2 (Model Download)**. Ensure you have \>22GB of free disk space and are using a compatible Chrome Dev build.  
* **Error: Transcript Error: Couldn't find the 'Show transcript' button.**  
  * **Fix:** This means the video you are on does not have a transcript available, or YouTube has updated its page layout. Try a different video.

Made for the Google Chrome Built-in AI Challenge 2025\.
