'use strict';
const {initialState,migrate}=require('./game');
class MemoryStore{constructor(){this.map=new Map();this.postbacks=new Map()}
 async get(id){if(!this.map.has(id))this.map.set(id,initialState());return structuredClone(this.map.get(id))}
 async set(id,v){this.map.set(id,structuredClone(v));return v}
 async recordPostback(tx,v){if(this.postbacks.has(tx))return{duplicate:true,value:this.postbacks.get(tx)};this.postbacks.set(tx,v);return{duplicate:false,value:v}}}
class PostgresStore{constructor(url){const{Pool}=require('pg');this.pool=new Pool({connectionString:url,ssl:url.includes('railway')?{rejectUnauthorized:false}:undefined});this.ready=this.init()}
 async init(){await this.pool.query(`CREATE TABLE IF NOT EXISTS game_state(id text PRIMARY KEY,state jsonb NOT NULL,updated_at timestamptz DEFAULT now());
 CREATE TABLE IF NOT EXISTS postbacks(tx_id text PRIMARY KEY,network text NOT NULL,payload jsonb NOT NULL,created_at timestamptz DEFAULT now())`)}
 async get(id){await this.ready;const r=await this.pool.query('SELECT state FROM game_state WHERE id=$1',[id]);if(r.rows[0])return migrate(r.rows[0].state);const s=initialState();await this.set(id,s);return s}
 async set(id,v){await this.ready;await this.pool.query('INSERT INTO game_state(id,state) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET state=EXCLUDED.state,updated_at=now()',[id,v]);return v}
 async recordPostback(tx,v){await this.ready;const r=await this.pool.query('INSERT INTO postbacks(tx_id,network,payload) VALUES($1,$2,$3) ON CONFLICT(tx_id) DO NOTHING RETURNING tx_id',[tx,v.network,v]);return{duplicate:r.rowCount===0,value:v}}}
function createStore(){return process.env.DATABASE_URL?new PostgresStore(process.env.DATABASE_URL):new MemoryStore()}
module.exports={createStore,MemoryStore};
