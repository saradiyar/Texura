// sidepanel.js


function cleanAIHTML(output) {
  // Remove code fences like ```html or ``` and trim whitespace
  return output
    .replace(/```html\s*/gi, '')   // remove opening fence with optional spaces/newlines
    .replace(/```/g, '')           // remove closing fence
    .trim();
}
let isStreamStarted = false;
document.getElementById('getNotesButton').addEventListener('click', () => {
  const loading = document.getElementById('loading');
  const error = document.getElementById('error');
  const contentDiv = document.getElementById('result-content');
  const divider = document.getElementById('result-divider');
  const getNotesButton=document.getElementById('getNotesButton');
  
  loading.style.display = 'block';
  getNotesButton.style.display="none";
  error.style.display = 'none';
  contentDiv.innerHTML = '';
  divider.style.display = 'none';
  isStreamStarted = false;

  chrome.runtime.sendMessage({ action: "startProcessing" }, (response) => {
    if (chrome.runtime.lastError) {
      loading.style.display = 'none';
      error.style.display = 'block';
      if(chrome.runtime.lastError.message!="A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received"){
        error.textContent = `Error: ${chrome.runtime.lastError.message}`;
        console.error(chrome.runtime.lastError.message);
      }
      
    }
  });
});

chrome.runtime.onMessage.addListener((request) => {
  const loading = document.getElementById('loading');
  const error = document.getElementById('error');
  const contentDiv = document.getElementById('result-content');
  const divider = document.getElementById('result-divider');

  // Clear loading and error states
  loading.style.display = 'none';
  error.style.display = 'none';

  if (request.action === "streamChunk") {
    loading.style.display = 'none';
    
    if (!isStreamStarted) {
      isStreamStarted = true;
    }
    
    // **** CRITICAL CHANGE ****
    // We are now inserting HTML directly, not plain text.
    // This is the key to rendering the AI's HTML output.
    contentDiv.insertAdjacentHTML('beforeend', cleanAIHTML(request.data));
    contentDiv.classList.add("fade-in"); 
  } else if (request.action === "streamEnd") {
    // We are done! No final conversion is needed.
    // We just reset the state.
    isStreamStarted = false;
  } else if (request.action === "displayError") {
    error.style.display = 'block';
    error.textContent = `Error: ${request.error}`;
    
  } else if (request.action === "displayLoading") {
    loading.style.display = 'block';
    error.style.display = 'none';
    contentDiv.innerHTML = '';
    divider.style.display = 'none';
  }
});