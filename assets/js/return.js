/* When the explanation is opened from the voting screen, its exits lead back there instead of to landing.
   The voting screen stores its URL under this key; landing clears it. */
const RETURN_KEY = 'kolenu.return';

if (document.querySelector('.landing')) sessionStorage.removeItem(RETURN_KEY);

const returnTo = sessionStorage.getItem(RETURN_KEY);
if (returnTo) {
  const target = new URL(returnTo, location.href).href;
  document.querySelectorAll('[data-return]').forEach((a) => {
    a.href = returnTo;
    /* Go back in history to the voting screen instead of opening it again, so its own
       back button still leads where it did before the explanation was opened. */
    a.addEventListener('click', (e) => {
      const nav = window.navigation;
      if (nav?.entries) {
        const entries = nav.entries();
        for (let i = nav.currentEntry.index - 1; i >= 0; i--) {
          if (entries[i].url === target) {
            e.preventDefault();
            nav.traverseTo(entries[i].key);
            return;
          }
        }
      } else if (document.referrer === target) {
        e.preventDefault();
        history.back();
      }
    });
  });
}
