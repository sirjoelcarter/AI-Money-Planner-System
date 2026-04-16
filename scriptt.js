const API_KEY = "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"; // <-- Aha ushyiremo API Key yawe

const chatBox = document.getElementById('chatBox');
let voiceOutputEnabled = true;
let currentUtterance = null;

// Listen for toggle changes
window.addEventListener('DOMContentLoaded', () => {
  const voiceToggle = document.getElementById('voiceToggle');
  if (voiceToggle) {
    voiceOutputEnabled = voiceToggle.checked;
    voiceToggle.addEventListener('change', (e) => {
      voiceOutputEnabled = e.target.checked;
      if (!voiceOutputEnabled && window.speechSynthesis) {
        window.speechSynthesis.cancel(); // Stop any ongoing speech immediately
      }
    });
  }
});

function sendMessage() {
  const userInput = document.getElementById('userInput');
  const message = userInput.value.trim();
  if (message === '') return;

  appendMessage('You', message);
  userInput.value = '';

  showTypingAnimation().then(() => {
    getAIResponse(message).then(aiResponse => {
      appendMessage('Advisor AI', aiResponse);
    }).catch(error => {
      appendMessage('Advisor AI', "Error getting response: " + error.message);
    });
  });
}

function appendMessage(sender, text) {
  const messageDiv = document.createElement('div');
  messageDiv.classList.add('message');
  if (sender === 'You') messageDiv.classList.add('user');
  if (sender === 'Advisor AI') messageDiv.classList.add('ai');
  if (sender === 'Advisor AI') {
    text = formatKeyPoints(text);
    setTimeout(() => {
      if (voiceOutputEnabled) speakText(stripHtml(text));
    }, 100);
  }
  messageDiv.innerHTML = `<strong>${sender}:</strong> ${text}`;
  chatBox.appendChild(messageDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
  // Add end-of-response indicator for AI
  if (sender === 'Advisor AI') {
    const endDiv = document.createElement('div');
    endDiv.className = 'response-end-indicator';
    endDiv.textContent = '--- End of Response ---';
    chatBox.appendChild(endDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
  }
}

// Enhanced formatting for numbered and bulleted lists
function formatKeyPoints(text) {
  // Format numbered lists: 1. Computer: ...
  let formatted = text.replace(/(\n|^)(\d+\.)\s+/g, '<br><span class="list-number">$2</span> ');
  // Format bullet lists: - ... or * ...
  formatted = formatted.replace(/(\n|^)([-*])\s+/g, '<br><span class="list-bullet">•</span> ');
  return formatted;
}

function showTypingAnimation() {
  return new Promise((resolve) => {
    const typingDiv = document.createElement('div');
    typingDiv.classList.add('message');
    typingDiv.setAttribute('id', 'typing');
    typingDiv.innerHTML = `<strong>Advisor AI:</strong> <em>typing...</em>`;
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    setTimeout(() => {
      typingDiv.remove();
      resolve();
    }, 1000);
  });
}

async function getAIResponse(userInput) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${API_KEY}`,
        "HTTP-Referer": "https://your-site.com",
        "X-Title": "Investment-Advisor-AI"
      },
      body: JSON.stringify({
        model: "mistralai/mistral-7b-instruct:free",
        messages: [
          {
            role: "system",
            content: "You are a helpful, concise investment and business advisor. Your answers must be 100% relevant to the user's question, with no unrelated information. If you cannot answer, say so directly. Keep answers as short and direct as possible. Never add extra context or disclaimers. Always answer as quickly as possible, aiming for under 2 seconds. If you explain multiple points, organize them clearly: mention the first point, explain it, then move to the next line for the second, and so on. Use numbered or bulleted lists if appropriate."
          },
          { role: "user", content: userInput }
        ],
        temperature: 0.3
      })
    });

    if (!response.ok) {
      throw new Error('Failed to fetch response');
    }

    const data = await response.json();

    if (data.choices && data.choices.length > 0 && data.choices[0].message && data.choices[0].message.content) {
      return data.choices[0].message.content.trim();
    } else if (data.error) {
      throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
    } else {
      throw new Error("Unexpected response format");
    }
  } catch (error) {
    console.error("API Request failed:", error);
    throw new Error("Unable to get response. Please try again later.");
  }
}

// Speak text using Web Speech API, cancel previous utterance if needed
function speakText(text) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel(); // Stop any previous speech
    currentUtterance = new SpeechSynthesisUtterance(text);
    currentUtterance.lang = 'en-US';
    window.speechSynthesis.speak(currentUtterance);
  }
}

// Utility to strip HTML tags for speech
function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

// Voice Input function
function startVoiceInput() {
  if (!('webkitSpeechRecognition' in window)) {
    alert('Voice recognition not supported. Please use Google Chrome.');
    return;
  }

  const recognition = new webkitSpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.start();

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    document.getElementById('userInput').value = transcript;
  };

  recognition.onerror = (event) => {
    alert('Voice recognition error: ' + event.error);
  };
}

// Download chat as PDF
function downloadChatPDF() {
  const chatContent = Array.from(document.querySelectorAll('.message'))
    .map(msg => msg.textContent)
    .join('\n');
  const win = window.open('', '', 'width=800,height=900');
  win.document.write('<html><head><title>Chat History</title></head><body style="font-family:Segoe UI,Arial,sans-serif;white-space:pre-line;">');
  win.document.write('<h2>Chat History</h2>');
  win.document.write('<pre>' + chatContent + '</pre>');
  win.document.write('</body></html>');
  win.document.close();
  win.print();
}

// Download chat as Excel (CSV)
function downloadChatExcel() {
  let csv = 'Sender,Message\n';
  document.querySelectorAll('.message').forEach(msg => {
    const text = msg.textContent;
    const sender = text.startsWith('You:') ? 'You' : 'Advisor AI';
    const message = text.replace(/^You:|^Advisor AI:/, '').replace(/\n/g, ' ').replace(/"/g, '""');
    csv += `"${sender}","${message.trim()}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'chat_history.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Download chat as text file (default)
function downloadChat() {
  let chatContent = '';
  document.querySelectorAll('.message').forEach(msg => {
    chatContent += msg.textContent + '\n';
  });
  const blob = new Blob([chatContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'chat_history.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
