for (const b of document.querySelectorAll("[data-copy]")) b.onclick = () => copy(b.closest(".block").querySelector("pre").textContent);
