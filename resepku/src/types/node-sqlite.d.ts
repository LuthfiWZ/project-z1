declare module "node:sqlite" {
  export interface StatementResultingChanges {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }

  export class StatementSync {
    get(...namedOrPositionalParams: Array<string | number | bigint | Uint8Array | null>): unknown;
    all(...namedOrPositionalParams: Array<string | number | bigint | Uint8Array | null>): unknown[];
    run(...namedOrPositionalParams: Array<string | number | bigint | Uint8Array | null>): StatementResultingChanges;
  }

  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
