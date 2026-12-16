document.getElementById('runBtn').addEventListener('click', async () => {
  const msg = document.getElementById('msg');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || !tab.url.includes('instagram.com')) {
    msg.textContent = 'Abra https://www.instagram.com nesta aba primeiro.';
    msg.style.color = '#fda4af';
    return;
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      files: ['analyzer.js']
    });
    msg.textContent = 'Painel aberto na página do Instagram!';
    msg.style.color = '#6ee7b7';
    setTimeout(() => window.close(), 900);
  } catch (err) {
    msg.textContent = 'Erro: ' + err.message;
    msg.style.color = '#fda4af';
  }
});
