/**
 * Puerto para operaciones atómicas. El caso de uso decide qué tiene que pasar
 * junto; el adaptador decide cómo (en MySQL, una transacción). Los repositorios
 * que recibe `work` comparten esa transacción.
 */
export interface UnitOfWork<Repositories> {
  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T>;
}
