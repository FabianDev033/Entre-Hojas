import type { UnitOfWork } from "../../application/unit-of-work.js";
import type { Database, Transaction } from "./db.js";

/**
 * Abre una transacción y arma los repositorios sobre ella. Si `work` tira un
 * error, Drizzle hace rollback; si termina bien, commit.
 */
export class MySqlUnitOfWork<Repositories> implements UnitOfWork<Repositories> {
  constructor(
    private readonly db: Database,
    private readonly createRepositories: (tx: Transaction) => Repositories,
  ) {}

  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => work(this.createRepositories(tx)));
  }
}
