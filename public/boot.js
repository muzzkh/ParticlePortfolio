// Start-up helpers, kept in a file of their own so the pages' Content-Security-Policy
// can forbid inline script altogether.
(function () {
  // Web fonts load without holding up the page: the stylesheet starts as media="print"
  // and is switched on once it has arrived (or never, where Google Fonts is blocked).
  var fonts = document.getElementById('fonts');
  if (fonts) {
    var on = function () {
      fonts.media = 'all';
    };
    if (fonts.sheet) on();
    else fonts.addEventListener('load', on);
  }
  var intro = document.getElementById('intro');
  if (!intro) return;
  // The intro's words don't wait for the desert: they show as soon as their fonts are in
  // (so the text doesn't visibly swap), or in system fonts after a moment without them.
  var showWords = function () {
    document.body.classList.add('words');
  };
  setTimeout(showWords, 600);
  if (fonts && document.fonts) {
    var load = function () {
      Promise.all(
        ['700 20px Syncopate', '400 16px Barlow', '600 16px Barlow'].map(function (f) {
          return document.fonts.load(f);
        }),
      ).then(showWords, showWords);
    };
    if (fonts.sheet) load();
    else fonts.addEventListener('load', load);
  }
  // A button pressed before the desert is ready is remembered; ui.js acts on it then.
  intro.addEventListener('click', function (e) {
    var b = e.target.closest('.intro-actions button');
    if (b && !document.body.classList.contains('ready')) document.body.dataset.start = b.id;
  });
  // If the desert never gets going, let go of the loading state after a few seconds.
  setTimeout(function () {
    document.body.classList.add('ready');
  }, 7000);
})();
