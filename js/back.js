// Android "back": svaki otvoreni ekran/prozor dodaje zapis u povijest preglednika.
// Back gumb zatvara samo najgornji; bez zapisa aplikacija se tek tada zatvara.
export function createBackStack(history, onPop) {
  const stack = [];
  let ignore = 0;   // popstate događaji koje smo izazvali sami (zatvaranje iz sučelja)
  let toGo = 0;     // zapisi za maknuti – skupljeno u jedan history.go(-n)
  onPop(() => {
    if (ignore) { ignore--; return; }
    stack.pop()?.onBack();
  });
  function flush() {
    const n = toGo;
    toGo = 0;
    if (!n) return;
    ignore++;
    history.go(-n);
  }
  return {
    /** Registriraj ekran. Vraća release() – pozovi kad se ekran zatvori iz sučelja. */
    push(onBack) {
      const entry = { onBack };
      stack.push(entry);
      // Ako je upravo zatvoren neki ekran (skok unatrag još nije izveden), iskoristi njegov zapis.
      if (toGo) { toGo--; history.replaceState({ gym: stack.length }, ''); }
      else history.pushState({ gym: stack.length }, '');
      return () => {
        const i = stack.indexOf(entry);
        if (i === -1) return;
        stack.splice(i, 1);
        if (!toGo) queueMicrotask(flush);
        toGo++;
      };
    },
    size: () => stack.length,
  };
}

export const backStack = typeof window === 'undefined'
  ? null
  : createBackStack(window.history, fn => window.addEventListener('popstate', fn));
