// A mail link does nothing on a computer with no mail app, so the address can also be copied.
{
  const button = document.getElementById("copyMail"), label = button.textContent;
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(button.dataset.mail); button.textContent = button.dataset.done; }
    catch { button.textContent = button.dataset.mail; }
    setTimeout(() => { button.textContent = label; }, 2500);
  };
}
