// Android "back": svaki otvoreni ekran/prozor dodaje zapis u povijest preglednika.
// Back gumb zatvara samo najgornji; bez zapisa aplikacija se tek tada zatvara.
export function createBackStack(history, onPop) {
  const stack = [];
  let ignore = 0;
  onPop(() => {
    if (ignore) { ignore--; return; }
    stack.pop()?.onBack();
  });
  return {
    /** Registriraj ekran. Vraća release() – pozovi kad se ekran zatvori iz sučelja. */
    push(onBack) {
      const entry = { onBack };
      stack.push(entry);
      history.pushState({ gym: stack.length }, '');
      return () => {
        const i = stack.indexOf(entry);
        if (i === -1) return;
        stack.splice(i, 1);
        ignore++;
        history.back();
      };
    },
    size: () => stack.length,
  };
}

export const backStack = typeof window === 'undefined'
  ? null
  : createBackStack(window.history, fn => window.addEventListener('popstate', fn));
