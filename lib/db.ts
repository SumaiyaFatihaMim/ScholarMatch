import "server-only";
import {Pool} from "pg";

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
    connectionString,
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
