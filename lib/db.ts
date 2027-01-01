import "server-only";
import {Pool,type PoolClient} from "pg";
import {toTransactionPooler} from "./db-url";

const globalForPostgres=globalThis as typeof globalThis & {scholarMatchPool?:Pool};

export function getPool():Pool{
  if(globalForPostgres.scholarMatchPool)return globalForPostgres.scholarMatchPool;

  const connectionString=process.env.DATABASE_URL;
  if(!connectionString){
    throw new Error("PostgreSQL is not configured. Set DATABASE_URL in .env.local.");
  }

  const parsedMax=Number(process.env.PG_POOL_MAX);
  const max=Number.isInteger(parsedMax)&&parsedMax>=1&&parsedMax<=20?parsedMax:3;

  const pool=new Pool({
    connectionString:toTransactionPooler(connectionString),
    max,
    idleTimeoutMillis:15_000,
    connectionTimeoutMillis:10_000,
  });
  pool.on("error",(error)=>{
    console.error("Unexpected PostgreSQL pool client error",error);
  });
  globalForPostgres.scholarMatchPool=pool;
  return pool;
}

/** For catch blocks: a lost connection must not replace the error that caused the rollback. */
export async function rollbackQuietly(connection:PoolClient):Promise<void>{
  try{
    await connection.query("ROLLBACK");
  }catch(error){
    console.error("PostgreSQL rollback failed",error);
  }
}
