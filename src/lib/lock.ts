const chains = new Map<string, Promise<unknown>>();

/**
 * Serializa las operaciones con la misma clave dentro de la pestaña. Evita, por
 * ejemplo, que un doble toque sobre un hábito otorgue la XP dos veces: la
 * segunda llamada espera a que termine la primera y ya ve el estado nuevo.
 */
export function serialize<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  const next = previous.then(task, task);
  const tail = next.catch(() => undefined);
  chains.set(key, tail);
  void tail.then(() => {
    if (chains.get(key) === tail) chains.delete(key);
  });
  return next;
}
