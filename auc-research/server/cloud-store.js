import { HttpError } from './api.js';

export class CloudStore {
  constructor(db) { this.db=db; }
  async state(actor) {
    const [rows,setting,audit]=await Promise.all([
      this.db.prepare('SELECT payload,revision FROM auc_records WHERE owner_id=? ORDER BY id').bind(actor).all(),
      this.db.prepare('SELECT payload,revision FROM auc_settings WHERE owner_id=?').bind(actor).first(),
      this.db.prepare('SELECT action,record_id AS recordId,revision,occurred_at AS at FROM auc_audit WHERE owner_id=? ORDER BY id DESC LIMIT 200').bind(actor).all()
    ]);
    return {records:rows.results.map(r=>({...JSON.parse(r.payload),revision:r.revision})),settings:setting?JSON.parse(setting.payload):{},settingsRevision:setting?.revision || 0,storage:'cloud',audit:audit.results};
  }
  async saveRecord(actor,record,expected) {
    const now=new Date().toISOString(), next=expected+1, payload=JSON.stringify({...record,updatedAt:now,revision:next});
    const stmt=expected===0
      ?this.db.prepare('INSERT OR IGNORE INTO auc_records(owner_id,id,payload,revision,updated_at) VALUES(?,?,?,1,?)').bind(actor,record.id,payload,now)
      :this.db.prepare('UPDATE auc_records SET payload=?,revision=?,updated_at=? WHERE owner_id=? AND id=? AND revision=?').bind(payload,next,now,actor,record.id,expected);
    const results=await this.db.batch([stmt,this.db.prepare('INSERT INTO auc_audit(owner_id,action,record_id,revision,occurred_at) SELECT ?,?,?,?,? WHERE changes()>0').bind(actor,'save',record.id,next,now)]);
    if(!results[0].meta.changes)throw new HttpError(409,'Ca đã được cập nhật ở phiên khác. Tải lại dữ liệu trước khi lưu; bản nháp hiện tại vẫn còn.');
    return {record:{...record,updatedAt:now,revision:next},revision:next};
  }
  async saveSettings(actor,settings,expected) {
    const now=new Date().toISOString(), next=expected+1,payload=JSON.stringify(settings);
    const stmt=expected===0?this.db.prepare('INSERT OR IGNORE INTO auc_settings(owner_id,payload,revision,updated_at) VALUES(?,?,1,?)').bind(actor,payload,now):this.db.prepare('UPDATE auc_settings SET payload=?,revision=?,updated_at=? WHERE owner_id=? AND revision=?').bind(payload,next,now,actor,expected);
    const out=await this.db.batch([stmt,this.db.prepare('INSERT INTO auc_audit(owner_id,action,record_id,revision,occurred_at) SELECT ?,?,?,?,? WHERE changes()>0').bind(actor,'settings',null,next,now)]);
    if(!out[0].meta.changes)throw new HttpError(409,'Cấu hình đã đổi ở phiên khác. Vui lòng tải lại trước khi lưu.');
    return {settings,revision:next};
  }
  async importRecords(actor,records) {
    if(!records.length)return {imported:0,skipped:0};
    const now=new Date().toISOString();
    const packed=JSON.stringify(records.map(r=>({id:r.id,payload:JSON.stringify({...r,revision:1,updatedAt:now})})));
    const stmt=this.db.prepare("INSERT OR IGNORE INTO auc_records(owner_id,id,payload,revision,updated_at) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.payload'),1,? FROM json_each(?)").bind(actor,now,packed);
    const out=await this.db.batch([stmt,this.db.prepare('INSERT INTO auc_audit(owner_id,action,record_id,revision,occurred_at) SELECT ?,?,?,?,? WHERE changes()>0').bind(actor,'import',null,null,now)]);
    const imported=out[0].meta.changes || 0;
    return {imported,skipped:records.length-imported};
  }
}
